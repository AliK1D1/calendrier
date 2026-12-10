import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isShareToken, parseSharedMoment, type SharedMoment } from "./share";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Moment d'un lien public (aussi sans compte : `shared_meetup` est permise à anon).
 * `null` : lien inconnu ou arrêté. `guestKey` : clé du témoin de ce navigateur, s'il y en a une.
 */
export async function loadSharedMoment(
  supabase: SupabaseClient,
  token: string,
  guestKey: string | null = null,
): Promise<{ ok: true; moment: SharedMoment | null } | { ok: false }> {
  if (!isShareToken(token)) return { ok: true, moment: null };
  const { data, error } = await supabase.rpc("shared_meetup", {
    p_token: token,
    p_guest_key: guestKey && UUID.test(guestKey) ? guestKey : null,
  });
  if (error) {
    console.error("Moment partagé :", error.code, error.message);
    return { ok: false };
  }
  return { ok: true, moment: parseSharedMoment(data) };
}

export function isGuestKey(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}
