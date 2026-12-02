"use server";

import { redirect } from "next/navigation";

import { type ActionResult, dbErrorMessage, fail, requireUser } from "@/lib/actions";

/**
 * « Supprimer mon compte » : efface tout de suite le compte et toutes ses données (fonction SQL
 * delete_my_account, migration 0026), déconnecte, puis renvoie à la page de connexion.
 */
export async function supprimerMonCompte(): Promise<ActionResult> {
  const ctx = await requireUser();
  if (!ctx.ok) return fail(ctx.error);

  const { error } = await ctx.supabase.rpc("delete_my_account");
  if (error) {
    const msg = dbErrorMessage("Suppression du compte", error);
    return fail(
      msg.startsWith("La base de données n'est pas à jour")
        ? msg
        : "La suppression du compte n'a pas fonctionné. Réessaie.",
    );
  }
  // Le compte n'existe plus : on retire seulement la session de ce navigateur (témoins).
  await ctx.supabase.auth.signOut({ scope: "local" });
  redirect("/connexion?compte=supprime");
}
