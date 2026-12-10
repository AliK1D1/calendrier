"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { dbErrorMessage } from "@/lib/actions";
import { guestCookieName, isShareToken, sharePath, validateGuestName } from "@/lib/plans/share";
import { isGuestKey } from "@/lib/plans/shareQueries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type MomentResult = { ok: true } | { ok: false; error: string };

/** Témoin gardé 90 jours, seulement pour la page de ce moment. */
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 90;

/**
 * « Je suis là » (going = true, avec un prénom) ou « Finalement, je ne peux pas » (false),
 * sans compte. La clé rendue par la BD est gardée dans un témoin pour changer d'avis.
 */
export async function repondreMoment(
  token: unknown,
  name: unknown,
  going: unknown,
): Promise<MomentResult> {
  if (!isShareToken(token)) return { ok: false, error: "Ce lien ne marche plus." };
  if (typeof going !== "boolean") return { ok: false, error: "Réponse invalide." };
  let clean = "";
  if (going) {
    const v = validateGuestName(name);
    if (!v.ok) return v;
    clean = v.value;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Le site n'est pas configuré." };
  const store = await cookies();
  const cookieName = guestCookieName(token);
  const current = store.get(cookieName)?.value;
  const { data, error } = await supabase.rpc("respond_shared_meetup", {
    p_token: token,
    p_name: clean,
    p_going: going,
    p_guest_key: isGuestKey(current) ? current : null,
  });
  if (error) {
    const own = error.code === "22023" || error.code === "54000" || error.code === "P0002";
    if (own) {
      console.error("Répondre au moment :", error.code, error.message);
      return { ok: false, error: error.message };
    }
    return { ok: false, error: dbErrorMessage("Répondre au moment", error) };
  }
  const path = sharePath(token);
  if (isGuestKey(data)) {
    store.set(cookieName, data, {
      maxAge: COOKIE_MAX_AGE_S,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path,
    });
  } else {
    store.delete({ name: cookieName, path });
  }
  revalidatePath(path);
  return { ok: true };
}
