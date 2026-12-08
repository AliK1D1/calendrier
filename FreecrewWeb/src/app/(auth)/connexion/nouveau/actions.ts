"use server";

import { redirect } from "next/navigation";

import { passwordProblems } from "@/lib/auth/signup";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Nouveau mot de passe, après le lien « Mot de passe oublié » (session de récupération). */
export async function changerMotDePasse(formData: FormData): Promise<void> {
  const password = formData.get("password")?.toString() ?? "";
  const confirm = formData.get("confirm")?.toString() ?? "";
  if (passwordProblems(password).length > 0) redirect("/connexion/nouveau?erreur=motdepasse");
  if (password !== confirm) redirect("/connexion/nouveau?erreur=confirmation");

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/connexion?erreur=config");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion/nouveau");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error("Nouveau mot de passe :", error.status, error.code, error.message);
    const code =
      error.code === "same_password"
        ? "pareil"
        : error.code === "weak_password"
          ? "motdepasse"
          : "echec";
    redirect(`/connexion/nouveau?erreur=${code}`);
  }
  redirect("/connexion/nouveau?ok=1");
}
