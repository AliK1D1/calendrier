"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, dbErrorMessage, fail, requireUser } from "@/lib/actions";
import { validateConnectorPlaceChoice } from "@/lib/scheduling/connectorPlaces";

/**
 * « Les événements “Chimie” de Google Agenda ont lieu au cégep » : retient le lieu pour ce
 * titre et le met sur ses blocs (fonction `set_connector_place`, migration 0027). Lieu vide :
 * oublie le choix (retour à la maison par défaut). La BD vérifie que le lieu est à moi.
 */
export async function choisirLieuAgenda(input: unknown): Promise<ActionResult> {
  const choice = validateConnectorPlaceChoice(input);
  if (!choice.ok) return fail(choice.error);
  const ctx = await requireUser();
  if (!ctx.ok) return fail(ctx.error);

  const { error } = await ctx.supabase.rpc("set_connector_place", {
    p_source: choice.value.source,
    p_title: choice.value.title,
    p_place_id: choice.value.placeId,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      console.error("Lieu d'agenda :", error.code, error.message);
      return fail(
        "La base de données n'est pas à jour : applique supabase/migration-0027.sql (voir README).",
      );
    }
    if (error.code === "42501" && error.message.includes("Lieu introuvable")) {
      return fail("Lieu introuvable.");
    }
    return fail(dbErrorMessage("Lieu d'agenda", error));
  }
  revalidatePath("/horaire");
  return { ok: true };
}
