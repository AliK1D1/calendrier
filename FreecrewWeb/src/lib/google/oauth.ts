/**
 * Connexion à un compte Google pour lire Google Agenda (OAuth 2.0, code d'autorisation + PKCE
 * + secret client). Le `fetch` est injecté (faux dans les tests). Ce n'est pas la connexion
 * au site : la personne reste connectée à Freecrew avec son courriel et son mot de passe.
 *
 * Permissions demandées, en **lecture seule** :
 * - `calendar.events.readonly` : les événements, pour leurs heures et leur titre (le titre
 *   n'est montré qu'à la personne ; on ne lit ni le lieu, ni la description, ni les invités) ;
 * - `calendar.calendarlist.readonly` : la liste des agendas, pour choisir lesquels lire ;
 * - `openid email` : l'adresse du compte, pour l'afficher.
 */
import { createOAuthState, verifyOAuthState } from "@/lib/outlook/oauth";

import type { GoogleConfig } from "./config";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export const SCOPE_EVENTS = "https://www.googleapis.com/auth/calendar.events.readonly";
export const SCOPE_CALENDAR_LIST = "https://www.googleapis.com/auth/calendar.calendarlist.readonly";
export const GOOGLE_SCOPES = `openid email ${SCOPE_CALENDAR_LIST} ${SCOPE_EVENTS}`;

export const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Délai maximal d'un appel à Google. */
export const GOOGLE_TIMEOUT_MS = 10_000;

const STATE_AAD = "google-oauth-state";

/** Erreur Google. `reauth` : il faut reconnecter Google Agenda (accès retiré ou expiré). */
export class GoogleError extends Error {
  constructor(
    message: string,
    readonly kind: "reauth" | "unavailable" | "invalid",
  ) {
    super(message);
    this.name = "GoogleError";
  }
}

/** Nouvel état OAuth (cookie chiffré, `state`, défi PKCE). Même mécanisme qu'Outlook. */
export function createGoogleOAuthState(userId: string, key: Buffer, now: Date) {
  return createOAuthState(userId, key, now, STATE_AAD);
}

/** Vérifie le retour de Google ; renvoie le vérificateur PKCE, ou `null`. */
export function verifyGoogleOAuthState(
  cookie: string | undefined,
  returnedState: string | null,
  userId: string,
  key: Buffer,
  now: Date,
): { codeVerifier: string } | null {
  return verifyOAuthState(cookie, returnedState, userId, key, now, STATE_AAD);
}

/** Adresse de la page de connexion Google. */
export function buildGoogleAuthorizeUrl(
  config: Pick<GoogleConfig, "clientId">,
  params: { redirectUri: string; state: string; codeChallenge: string },
): string {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", GOOGLE_SCOPES);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Jeton de rafraîchissement (synchro sans redemander) ; « consent » : Google le redonne
  // aussi à une reconnexion.
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent select_account");
  return url.toString();
}

export interface GoogleTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Permissions vraiment accordées (Google laisse décocher des cases). */
  scopes: string[];
  /** Jeton d'identité (adresse du compte), seulement à la connexion. */
  idToken: string | null;
}

async function postToken(
  config: GoogleConfig,
  fetch: FetchLike,
  body: Record<string, string>,
): Promise<GoogleTokens> {
  let res: Response;
  try {
    res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        ...body,
      }).toString(),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new GoogleError("Google ne répond pas. Réessaie dans quelques minutes.", "unavailable");
  }
  let json: Record<string, unknown> = {};
  try {
    const parsed: unknown = await res.json();
    if (typeof parsed === "object" && parsed !== null) json = parsed as Record<string, unknown>;
  } catch {
    // Réponse illisible : traitée plus bas.
  }
  if (!res.ok) {
    const code = typeof json.error === "string" ? json.error : `http_${res.status}`;
    // On journalise le code seulement : la description peut contenir des identifiants.
    console.error("Google : jeton refusé :", code);
    if (code === "invalid_grant" || code === "unauthorized_client") {
      throw new GoogleError(
        "Ton accès à Google Agenda a expiré ou a été retiré. Reconnecte Google Agenda.",
        "reauth",
      );
    }
    if (res.status >= 500 || res.status === 429) {
      throw new GoogleError("Google ne répond pas. Réessaie dans quelques minutes.", "unavailable");
    }
    throw new GoogleError("La connexion à Google Agenda n'a pas fonctionné.", "invalid");
  }
  const accessToken = json.access_token;
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new GoogleError("La connexion à Google Agenda n'a pas fonctionné.", "invalid");
  }
  const refresh = json.refresh_token;
  const idToken = json.id_token;
  return {
    accessToken,
    refreshToken: typeof refresh === "string" && refresh.length > 0 ? refresh : null,
    scopes: typeof json.scope === "string" ? json.scope.split(/\s+/).filter(Boolean) : [],
    idToken: typeof idToken === "string" && idToken.length > 0 ? idToken : null,
  };
}

/** Échange le code reçu au retour de Google contre des jetons. */
export function exchangeGoogleCode(
  config: GoogleConfig,
  fetch: FetchLike,
  params: { code: string; redirectUri: string; codeVerifier: string },
): Promise<GoogleTokens> {
  return postToken(config, fetch, {
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });
}

/** Nouveau jeton d'accès (1 h) à partir du jeton de rafraîchissement. */
export function refreshGoogleTokens(
  config: GoogleConfig,
  fetch: FetchLike,
  refreshToken: string,
): Promise<GoogleTokens> {
  return postToken(config, fetch, { grant_type: "refresh_token", refresh_token: refreshToken });
}

/**
 * Adresse du compte lue dans le jeton d'identité. Il vient directement de Google (réponse
 * à notre demande de jeton, en HTTPS) : on lit son contenu sans vérifier la signature. Sert
 * seulement à l'afficher. « » si illisible.
 */
export function emailFromIdToken(idToken: string | null): string {
  if (!idToken) return "";
  const payload = idToken.split(".")[1];
  if (!payload) return "";
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof claims !== "object" || claims === null) return "";
    const email = (claims as Record<string, unknown>).email;
    return typeof email === "string" ? email.slice(0, 320) : "";
  } catch {
    return "";
  }
}
