import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createKeyedLimiter } from "@/lib/geocoding/rateLimiter";

import { getGoogleConfig } from "./config";
import { type GoogleDeps, GOOGLE_TOKEN_REFRESHES_PER_MINUTE } from "./service";
import { supabaseGoogleStore } from "./supabaseStore";

/** Nom du cookie (chiffré) qui garde l'état OAuth pendant l'aller-retour chez Google. */
export const GOOGLE_OAUTH_COOKIE = "google_oauth";
/** Chemin du cookie : seulement les routes du connecteur. */
export const GOOGLE_OAUTH_COOKIE_PATH = "/api/google";

/** Adresse de retour à inscrire dans Google Cloud (« URI de redirection autorisés »). */
export const googleCallbackUrl = (origin: string) => `${origin}/api/google/callback`;

/** Une limite par processus, partagée par la synchro et la liste des agendas. */
const googleLimiter = createKeyedLimiter({
  limit: GOOGLE_TOKEN_REFRESHES_PER_MINUTE,
  windowMs: 60_000,
});

/** Dépendances réelles du service (`null` si Google n'est pas configuré). */
export function googleDeps(supabase: SupabaseClient, userId: string): GoogleDeps | null {
  const config = getGoogleConfig();
  if (!config) return null;
  return {
    store: supabaseGoogleStore(supabase, userId),
    config,
    fetch: (input, init) => fetch(input, init),
    userId,
    now: () => new Date(),
    limiter: googleLimiter,
  };
}
