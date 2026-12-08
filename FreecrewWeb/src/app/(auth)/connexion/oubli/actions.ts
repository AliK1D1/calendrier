"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { allowLoginAttempt, clientIp, createResetLimiters } from "@/lib/auth/loginLimits";
import { getSiteOrigin } from "@/lib/auth/origin";
import { isPlausibleEmail, RESET_PASSWORD_PATH } from "@/lib/auth/paths";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const resetLimiters = createResetLimiters();

/**
 * « Mot de passe oublié » : Supabase envoie un lien qui revient sur /auth/callback, puis
 * /connexion/nouveau. La réponse est la même qu'un compte existe ou non (on ne révèle pas
 * quels courriels ont un compte).
 */
export async function demanderLien(formData: FormData): Promise<void> {
  const email = (formData.get("email")?.toString() ?? "").trim().toLowerCase();
  if (!isPlausibleEmail(email)) redirect("/connexion/oubli?erreur=courriel");
  if (!allowLoginAttempt(resetLimiters, clientIp(await headers()), email)) {
    redirect("/connexion/oubli?erreur=limite");
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/connexion?erreur=config");

  const origin = await getSiteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`,
  });
  if (error) {
    console.error("Mot de passe oublié :", error.status, error.code, error.message);
    if (error.status === 429) redirect("/connexion/oubli?erreur=limite");
  }
  redirect("/connexion/oubli?envoye=1");
}
