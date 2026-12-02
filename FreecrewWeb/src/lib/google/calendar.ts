/**
 * Lecture de Google Agenda (API Calendar v3, lecture seule). Le `fetch` est injecté.
 *
 * On ne lit que deux choses : la liste des agendas (nom, pour les choisir) et les **heures
 * occupées** (`freeBusy`). Google ne nous donne jamais le titre, le lieu, la description ni
 * les invités d'un événement avec ces permissions. Comme dans Google Agenda lui-même, un
 * événement marqué « Disponible » ou refusé n'est pas compté comme occupé.
 */
import type { ExternalBusyEvent } from "@/lib/scheduling/outlookBusy";

import { type FetchLike, GOOGLE_TIMEOUT_MS, GoogleError } from "./oauth";

export const CALENDAR_BASE = "https://www.googleapis.com/calendar/v3";

/** Au plus 20 agendas lus (limite de la BD ; Google en accepte 50 par requête). */
export const GOOGLE_MAX_CALENDARS = 20;

/** Au plus 5 pages de la liste des agendas (250 par page). */
const LIST_MAX_PAGES = 5;

/** `freeBusy` est demandé par tranches de 4 semaines au plus (8 semaines : 2 appels). */
export const FREEBUSY_MAX_DAYS = 28;

export interface GoogleCalendar {
  id: string;
  name: string;
  primary: boolean;
  /** La personne en est propriétaire (ses propres agendas, lus par défaut). */
  owned: boolean;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

async function calendarCall(
  fetch: FetchLike,
  accessToken: string,
  url: string,
  init: { method: "GET" } | { method: "POST"; body: unknown },
): Promise<Record<string, unknown>> {
  // Le jeton n'est envoyé qu'à l'API Calendar.
  if (!url.startsWith(`${CALENDAR_BASE}/`)) {
    throw new GoogleError("Réponse inattendue de Google Agenda.", "invalid");
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(init.method === "POST" ? { "Content-Type": "application/json" } : {}),
      },
      body: init.method === "POST" ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new GoogleError(
      "Google Agenda ne répond pas. Réessaie dans quelques minutes.",
      "unavailable",
    );
  }
  if (!res.ok) {
    console.error("Google : l'API Calendar a répondu", res.status);
    if (res.status === 401 || res.status === 403) {
      throw new GoogleError(
        "Google Agenda refuse l'accès. Reconnecte Google Agenda (et coche les deux cases d'accès).",
        "reauth",
      );
    }
    throw new GoogleError(
      "Google Agenda ne répond pas. Réessaie dans quelques minutes.",
      "unavailable",
    );
  }
  try {
    const json: unknown = await res.json();
    if (isRecord(json)) return json;
  } catch {
    // traité plus bas
  }
  throw new GoogleError("Réponse inattendue de Google Agenda.", "invalid");
}

/** Agendas du compte (principal d'abord, puis les siens, puis les autres). */
export async function listGoogleCalendars(
  fetch: FetchLike,
  accessToken: string,
): Promise<GoogleCalendar[]> {
  const calendars: GoogleCalendar[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < LIST_MAX_PAGES; page++) {
    const params = new URLSearchParams({
      minAccessRole: "freeBusyReader",
      maxResults: "250",
      fields: "items(id,summary,summaryOverride,primary,accessRole),nextPageToken",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const json = await calendarCall(
      fetch,
      accessToken,
      `${CALENDAR_BASE}/users/me/calendarList?${params.toString()}`,
      { method: "GET" },
    );
    for (const c of Array.isArray(json.items) ? json.items : []) {
      if (!isRecord(c) || typeof c.id !== "string" || c.id.length === 0 || c.id.length > 1000) {
        continue;
      }
      const label =
        typeof c.summaryOverride === "string" && c.summaryOverride.trim()
          ? c.summaryOverride
          : c.summary;
      calendars.push({
        id: c.id,
        name: (typeof label === "string" && label.trim() ? label.trim() : "Agenda").slice(0, 255),
        primary: c.primary === true,
        owned: c.accessRole === "owner",
      });
    }
    pageToken =
      typeof json.nextPageToken === "string" && json.nextPageToken ? json.nextPageToken : null;
    if (!pageToken) break;
  }
  return calendars.sort(
    (a, b) => Number(b.primary) - Number(a.primary) || Number(b.owned) - Number(a.owned),
  );
}

/**
 * Agendas lus par défaut (rien de choisi) : ceux dont la personne est propriétaire (le
 * principal en premier), au plus 20. Sans propriétaire : le principal seulement.
 */
export function defaultCalendarIds(calendars: readonly GoogleCalendar[]): string[] {
  const owned = calendars.filter((c) => c.owned || c.primary).map((c) => c.id);
  return (owned.length > 0 ? owned : ["primary"]).slice(0, GOOGLE_MAX_CALENDARS);
}

/** Coupe `range` en tranches d'au plus `FREEBUSY_MAX_DAYS` jours (durée réelle). */
export function splitRange(range: { start: Date; end: Date }): { start: Date; end: Date }[] {
  const max = FREEBUSY_MAX_DAYS * 24 * 60 * 60_000;
  const out: { start: Date; end: Date }[] = [];
  for (let s = range.start.getTime(); s < range.end.getTime(); s += max) {
    out.push({ start: new Date(s), end: new Date(Math.min(s + max, range.end.getTime())) });
  }
  return out;
}

/** Une plage occupée de `freeBusy` → événement ; `null` si illisible ou vide. */
export function toGoogleBusyEvent(raw: unknown): ExternalBusyEvent | null {
  if (!isRecord(raw) || typeof raw.start !== "string" || typeof raw.end !== "string") return null;
  const start = new Date(raw.start);
  const end = new Date(raw.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
  return { kind: "timed", start, end };
}

/**
 * Heures occupées des agendas `calendarIds` entre deux instants (`freeBusy`, récurrences
 * déjà dépliées par Google). `failed` : agendas que Google n'a pas pu lire (supprimés, plus
 * partagés…). Si AUCUN agenda n'a pu être lu, erreur.
 */
export async function getGoogleBusy(
  fetch: FetchLike,
  accessToken: string,
  calendarIds: readonly string[],
  range: { start: Date; end: Date },
): Promise<{ events: ExternalBusyEvent[]; failed: string[] }> {
  const ids = calendarIds.slice(0, GOOGLE_MAX_CALENDARS);
  const events: ExternalBusyEvent[] = [];
  const failed = new Set<string>();
  for (const part of splitRange(range)) {
    const json = await calendarCall(fetch, accessToken, `${CALENDAR_BASE}/freeBusy`, {
      method: "POST",
      body: {
        timeMin: part.start.toISOString(),
        timeMax: part.end.toISOString(),
        items: ids.map((id) => ({ id })),
      },
    });
    const calendars = isRecord(json.calendars) ? json.calendars : {};
    for (const id of ids) {
      const c = calendars[id];
      if (!isRecord(c) || (Array.isArray(c.errors) && c.errors.length > 0)) {
        failed.add(id);
        continue;
      }
      for (const b of Array.isArray(c.busy) ? c.busy : []) {
        const ev = toGoogleBusyEvent(b);
        if (ev) events.push(ev);
      }
    }
  }
  if (ids.length > 0 && failed.size === ids.length) {
    throw new GoogleError(
      "Google Agenda ne donne accès à aucun des agendas choisis. Choisis-en d'autres.",
      "invalid",
    );
  }
  return { events, failed: [...failed] };
}
