/**
 * Connecteur Google Agenda : connexion, synchronisation, choix des agendas. Même principe que
 * le connecteur Outlook (src/lib/outlook/service.ts) : aucun accès BD direct ici (un
 * `GoogleStore` injecté), le réseau par un `fetch` injecté, l'heure par `now`.
 *
 * Synchronisation : on lit les événements des 8 semaines à venir (à partir du lundi de la
 * semaine en cours) et on **remplace** tous les blocs Google de la personne par un bloc par
 * événement, avec son titre (vu seulement par la personne : les groupes voient « Occupé »),
 * sans lieu. Automatique au plus aux 15 min quand l'app est ouverte, ou
 * par le bouton « Actualiser » (au plus une fois par minute).
 */
import { decryptSecret, encryptSecret } from "@/lib/outlook/crypto";
import {
  OUTLOOK_AUTO_SYNC_MINUTES,
  OUTLOOK_MANUAL_SYNC_MINUTES,
  outlookSyncRange,
  rangeInstants,
  titledEventsToDayPieces,
} from "@/lib/scheduling/outlookBusy";
import { formatClock } from "@/lib/scheduling/weeklyBlocks";

import {
  defaultCalendarIds,
  getGoogleEvents,
  GOOGLE_MAX_CALENDARS,
  type GoogleCalendar,
  listGoogleCalendars,
} from "./calendar";
import type { GoogleConfig } from "./config";
import {
  emailFromIdToken,
  exchangeGoogleCode,
  type FetchLike,
  GoogleError,
  refreshGoogleTokens,
  SCOPE_CALENDAR_LIST,
  SCOPE_EVENTS,
} from "./oauth";

/**
 * AAD du jeton de rafraîchissement Google d'une personne : distincte de celle d'Outlook (un
 * jeton chiffré pour un connecteur ne se déchiffre pas pour l'autre).
 */
export const googleRefreshTokenAad = (ownerId: string) => `google-refresh:${ownerId}`;

/** Bloc envoyé à `replace_google_blocks` (migration 0025 : avec son titre). */
export interface GoogleBlockRow {
  day: string;
  start: string;
  end: string;
  title: string;
}

/** Titre d'un événement Google sans titre. */
export const GOOGLE_FALLBACK_TITLE = "Google";

export type GoogleClaimResult =
  | { status: "none" | "recent" | "busy" }
  | { status: "ok"; refreshTokenEnc: string; calendarIds: string[] | null };

/** Accès à la BD, au nom de la personne connectée (RLS). */
export interface GoogleStore {
  claimSync(minMinutes: number): Promise<GoogleClaimResult>;
  readConnection(): Promise<{ refreshTokenEnc: string; calendarIds: string[] | null } | null>;
  /** Crée ou remplace la connexion (nouveau compte : agendas par défaut, jamais synchronisé). */
  saveConnection(input: { accountEmail: string; refreshTokenEnc: string }): Promise<void>;
  saveRefreshToken(refreshTokenEnc: string): Promise<void>;
  /** Change les agendas lus (`null` : par défaut) ; prochaine synchro possible tout de suite. */
  setCalendars(calendarIds: string[] | null): Promise<void>;
  replaceBlocks(blocks: GoogleBlockRow[]): Promise<number>;
  finishSync(result: { ok: true; at: string } | { ok: false; error: string }): Promise<void>;
  disconnect(): Promise<void>;
}

export interface GoogleDeps {
  store: GoogleStore;
  config: GoogleConfig;
  fetch: FetchLike;
  userId: string;
  now: () => Date;
  /** Limite par personne des jetons demandés à Google. Absente : aucune limite (tests). */
  limiter?: { tryAcquire(key: string): boolean };
}

/** Jetons d'accès demandés à Google, par minute et par personne (comme Outlook). */
export const GOOGLE_TOKEN_REFRESHES_PER_MINUTE = 10;

const TOO_MANY = "Trop d'essais avec Google Agenda d'un coup. Attends une minute et réessaie.";
const GENERIC_ERROR =
  "La synchronisation avec Google Agenda n'a pas fonctionné. Réessaie plus tard.";
const MISSING_SCOPES =
  "Google n'a pas donné l'accès à ton agenda. Reconnecte Google Agenda et coche les deux cases d'accès.";

export type GoogleSyncOutcome =
  | { status: "synced"; blocks: number; truncated: boolean; failedCalendars: number }
  | { status: "skipped"; reason: "none" | "recent" | "busy" }
  | { status: "error"; message: string; reauth: boolean };

function errorOutcome(e: unknown): { status: "error"; message: string; reauth: boolean } {
  if (e instanceof GoogleError) {
    return { status: "error", message: e.message.slice(0, 300), reauth: e.kind === "reauth" };
  }
  console.error("Google : synchronisation :", e instanceof Error ? e.message : e);
  return { status: "error", message: GENERIC_ERROR, reauth: false };
}

/** Jeton d'accès frais ; enregistre le nouveau jeton de rafraîchissement s'il a changé. */
async function accessTokenFrom(deps: GoogleDeps, refreshTokenEnc: string): Promise<string> {
  if (deps.limiter && !deps.limiter.tryAcquire(deps.userId)) {
    throw new GoogleError(TOO_MANY, "unavailable");
  }
  const aad = googleRefreshTokenAad(deps.userId);
  const refresh = decryptSecret(refreshTokenEnc, deps.config.tokenKey, aad);
  if (!refresh) {
    throw new GoogleError("Reconnecte Google Agenda pour reprendre la synchronisation.", "reauth");
  }
  const tokens = await refreshGoogleTokens(deps.config, deps.fetch, refresh);
  if (tokens.refreshToken && tokens.refreshToken !== refresh) {
    await deps.store.saveRefreshToken(
      encryptSecret(tokens.refreshToken, deps.config.tokenKey, aad),
    );
  }
  return tokens.accessToken;
}

/** Lit Google et remplace les blocs. Suppose la synchronisation réservée. */
async function pullAndReplace(
  deps: GoogleDeps,
  accessToken: string,
  calendarIds: string[] | null,
): Promise<{ blocks: number; truncated: boolean; failedCalendars: number }> {
  const ids =
    calendarIds && calendarIds.length > 0
      ? calendarIds
      : defaultCalendarIds(await listGoogleCalendars(deps.fetch, accessToken));
  const range = outlookSyncRange(deps.now());
  const {
    events,
    failed,
    truncated: tooManyPages,
  } = await getGoogleEvents(deps.fetch, accessToken, ids, rangeInstants(range));
  const { pieces, truncated } = titledEventsToDayPieces(events, range, {
    fallbackTitle: GOOGLE_FALLBACK_TITLE,
  });
  const rows = pieces.map((p) => ({
    day: p.day,
    start: formatClock(p.startMinute),
    end: formatClock(p.endMinute),
    title: p.title,
  }));
  const blocks = await deps.store.replaceBlocks(rows);
  return { blocks, truncated: truncated || tooManyPages, failedCalendars: failed.length };
}

/**
 * Synchronise si c'est le moment : `manual` (bouton) → au plus une fois par minute ; sinon
 * au plus aux 15 min. Ne lève jamais d'erreur ; l'erreur est aussi notée dans la BD.
 */
export async function syncGoogle(
  deps: GoogleDeps,
  options: { manual: boolean },
): Promise<GoogleSyncOutcome> {
  let claim: GoogleClaimResult;
  try {
    claim = await deps.store.claimSync(
      options.manual ? OUTLOOK_MANUAL_SYNC_MINUTES : OUTLOOK_AUTO_SYNC_MINUTES,
    );
  } catch (e) {
    return errorOutcome(e);
  }
  if (claim.status !== "ok") return { status: "skipped", reason: claim.status };

  try {
    const accessToken = await accessTokenFrom(deps, claim.refreshTokenEnc);
    const r = await pullAndReplace(deps, accessToken, claim.calendarIds);
    await deps.store.finishSync({ ok: true, at: deps.now().toISOString() });
    return { status: "synced", ...r };
  } catch (e) {
    const out = errorOutcome(e);
    await deps.store.finishSync({ ok: false, error: out.message }).catch((err: unknown) => {
      console.error("Google : fin de synchronisation :", err instanceof Error ? err.message : err);
    });
    return out;
  }
}

/**
 * Fin de la connexion (retour de Google) : échange le code, vérifie les permissions
 * accordées, enregistre le jeton chiffré et l'adresse, puis fait une première synchro.
 */
export async function completeGoogleConnection(
  deps: GoogleDeps,
  params: { code: string; redirectUri: string; codeVerifier: string },
): Promise<
  { ok: true; sync: GoogleSyncOutcome } | { ok: false; message: string; missingScopes: boolean }
> {
  try {
    const tokens = await exchangeGoogleCode(deps.config, deps.fetch, params);
    // Google laisse décocher chaque permission : sans les deux, rien ne marcherait.
    if (!tokens.scopes.includes(SCOPE_EVENTS) || !tokens.scopes.includes(SCOPE_CALENDAR_LIST)) {
      return { ok: false, message: MISSING_SCOPES, missingScopes: true };
    }
    if (!tokens.refreshToken) {
      return {
        ok: false,
        message: "Google n'a pas donné l'accès hors ligne. Réessaie.",
        missingScopes: false,
      };
    }
    await deps.store.saveConnection({
      accountEmail: emailFromIdToken(tokens.idToken),
      refreshTokenEnc: encryptSecret(
        tokens.refreshToken,
        deps.config.tokenKey,
        googleRefreshTokenAad(deps.userId),
      ),
    });
  } catch (e) {
    return { ok: false, message: errorOutcome(e).message, missingScopes: false };
  }
  return { ok: true, sync: await syncGoogle(deps, { manual: true }) };
}

/** Agendas du compte connecté, et ceux lus en ce moment (par défaut si rien de choisi). */
export async function listGoogleCalendarsFor(
  deps: GoogleDeps,
): Promise<
  { ok: true; calendars: GoogleCalendar[]; current: string[] } | { ok: false; message: string }
> {
  try {
    const conn = await deps.store.readConnection();
    if (!conn) return { ok: false, message: "Google Agenda n'est pas connecté." };
    const accessToken = await accessTokenFrom(deps, conn.refreshTokenEnc);
    const calendars = await listGoogleCalendars(deps.fetch, accessToken);
    const current =
      conn.calendarIds && conn.calendarIds.length > 0
        ? conn.calendarIds
        : defaultCalendarIds(calendars);
    return { ok: true, calendars, current };
  } catch (e) {
    return { ok: false, message: errorOutcome(e).message };
  }
}

/**
 * Choisit les agendas lus (1 à 20, tous dans le compte, vérifié auprès de Google), puis
 * synchronise tout de suite.
 */
export async function chooseGoogleCalendars(
  deps: GoogleDeps,
  calendarIds: readonly string[],
): Promise<{ ok: true; sync: GoogleSyncOutcome } | { ok: false; message: string }> {
  const unique = [...new Set(calendarIds)];
  if (unique.length === 0) return { ok: false, message: "Choisis au moins un agenda." };
  if (unique.length > GOOGLE_MAX_CALENDARS) {
    return { ok: false, message: "Choisis au plus 20 agendas." };
  }
  const list = await listGoogleCalendarsFor(deps);
  if (!list.ok) return list;
  const known = new Set(list.calendars.map((c) => c.id));
  if (!unique.every((id) => known.has(id))) {
    return { ok: false, message: "Agenda introuvable dans ton compte Google." };
  }
  try {
    await deps.store.setCalendars(unique);
  } catch (e) {
    return { ok: false, message: errorOutcome(e).message };
  }
  return { ok: true, sync: await syncGoogle(deps, { manual: true }) };
}
