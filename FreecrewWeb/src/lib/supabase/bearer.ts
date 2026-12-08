import "server-only";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

import { getSupabaseEnv } from "./env";

/**
 * Client Supabase pour l'app mobile : elle envoie son jeton d'accès (`Authorization: Bearer`)
 * au lieu d'un cookie. Les requêtes passent par la RLS au nom de cette personne, exactement
 * comme sur le site. Clé « anon » seulement.
 */
export function bearerTokenFrom(header: string | null): string | null {
  if (!header) return null;
  const m = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header.trim());
  return m ? m[1] : null;
}

export function createSupabaseBearerClient(accessToken: string): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Client + utilisateur vérifié auprès de Supabase Auth, ou `null` (jeton absent ou expiré). */
export async function bearerContext(
  accessToken: string | null,
): Promise<{ supabase: SupabaseClient; user: User } | null> {
  if (!accessToken) return null;
  const supabase = createSupabaseBearerClient(accessToken);
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}
