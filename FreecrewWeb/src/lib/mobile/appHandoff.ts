/**
 * Connexion de Google Agenda ou d'Outlook depuis l'app mobile.
 *
 * L'app n'a pas de session sur le site (pas de cookie) : elle demande d'abord un « billet »
 * à /api/mobile/calendriers avec son jeton d'accès Supabase, puis ouvre
 * `/api/<fournisseur>/connect?app=<billet>` dans le navigateur intégré. Le billet est chiffré
 * (AES-256-GCM, clé du connecteur) et expire vite : le jeton n'apparaît jamais en clair dans
 * une adresse ni dans les journaux. Au retour de Google ou de Microsoft, la route renvoie vers
 * l'app (`freecrew://…`) au lieu de /profil.
 */
import { decryptSecret, encryptSecret } from "@/lib/outlook/crypto";

export type AppProvider = "google" | "outlook";

/** Durée de vie du billet (adresse ouverte par l'app). */
export const APP_TICKET_TTL_MS = 3 * 60_000;
/** Durée de vie du cookie posé pendant l'aller-retour chez Google ou Microsoft. */
export const APP_COOKIE_TTL_MS = 10 * 60_000;
/** Cookie (chiffré) qui garde le billet pendant l'aller-retour. */
export const APP_OAUTH_COOKIE = "freecrew_app_oauth";

export interface AppTicket {
  userId: string;
  accessToken: string;
  /** Adresse de retour dans l'app (freecrew://… ou exp://… dans Expo Go). */
  returnUrl: string;
  expiresAt: number;
}

const aad = (provider: AppProvider, kind: "ticket" | "cookie") => `app-${kind}:${provider}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Adresse de retour permise : le schéma de l'app (freecrew://) ou celui d'Expo Go (exp://,
 * exps://). Jamais http(s) : on ne renvoie pas vers un autre site.
 */
export function isAllowedReturnUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 300) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(url)) return false;
  return /^(freecrew|exps?):\/\/[^/?#]*(\/[^#]*)?$/.test(url);
}

export function sealAppTicket(
  ticket: Omit<AppTicket, "expiresAt">,
  provider: AppProvider,
  key: Buffer,
  now: Date,
  kind: "ticket" | "cookie" = "ticket",
): string {
  const ttl = kind === "ticket" ? APP_TICKET_TTL_MS : APP_COOKIE_TTL_MS;
  const payload: AppTicket = { ...ticket, expiresAt: now.getTime() + ttl };
  return encryptSecret(JSON.stringify(payload), key, aad(provider, kind));
}

/** Ouvre un billet ; `null` s'il est illisible, expiré, modifié ou fait pour autre chose. */
export function openAppTicket(
  sealed: string | null | undefined,
  provider: AppProvider,
  key: Buffer,
  now: Date,
  kind: "ticket" | "cookie" = "ticket",
): AppTicket | null {
  if (!sealed || sealed.length > 8000) return null;
  const plain = decryptSecret(sealed, key, aad(provider, kind));
  if (!plain) return null;
  try {
    const t = JSON.parse(plain) as Partial<AppTicket>;
    if (
      typeof t.userId !== "string" ||
      !UUID.test(t.userId) ||
      typeof t.accessToken !== "string" ||
      t.accessToken.length === 0 ||
      !isAllowedReturnUrl(t.returnUrl) ||
      typeof t.expiresAt !== "number" ||
      t.expiresAt < now.getTime()
    ) {
      return null;
    }
    return {
      userId: t.userId,
      accessToken: t.accessToken,
      returnUrl: t.returnUrl,
      expiresAt: t.expiresAt,
    };
  } catch {
    return null;
  }
}

/** Adresse de retour dans l'app avec le résultat (`?google=connecte`). */
export function appReturnUrl(returnUrl: string, provider: AppProvider, code: string): string {
  const sep = returnUrl.includes("?") ? "&" : "?";
  return `${returnUrl}${sep}${provider}=${encodeURIComponent(code)}`;
}
