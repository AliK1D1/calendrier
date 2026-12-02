"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, requireUser } from "@/lib/actions";
import { googleDeps } from "@/lib/google/server";
import {
  chooseGoogleCalendars,
  type GoogleSyncOutcome,
  listGoogleCalendarsFor,
  syncGoogle,
} from "@/lib/google/service";
import { supabaseGoogleStore } from "@/lib/google/supabaseStore";

const NOT_CONFIGURED = "Google Agenda n'est pas encore configuré sur ce site.";

function revalidateSchedule() {
  revalidatePath("/profil");
  revalidatePath("/horaire");
  revalidatePath("/etude");
  revalidatePath("/groupes", "layout");
}

/** Message affiché après une synchronisation. */
function syncMessage(r: GoogleSyncOutcome): ActionResult & { text?: string } {
  if (r.status === "synced") {
    if (r.truncated) {
      return {
        ok: true,
        text: `Google Agenda synchronisé (${r.blocks} blocs, les plus proches seulement : il y en avait trop).`,
      };
    }
    if (r.failedCalendars > 0) {
      return {
        ok: true,
        text: "Google Agenda synchronisé, mais certains agendas n'ont pas pu être lus.",
      };
    }
    return { ok: true, text: "Google Agenda synchronisé." };
  }
  if (r.status === "skipped") {
    if (r.reason === "none") return fail("Google Agenda n'est pas connecté.");
    return { ok: true, text: "Déjà à jour : réessaie dans une minute." };
  }
  return fail(r.message);
}

/** Bouton « Actualiser maintenant » (au plus une fois par minute). */
export async function actualiserGoogle(): Promise<ActionResult & { text?: string }> {
  const ctx = await requireUser();
  if (!ctx.ok) return fail(ctx.error);
  const deps = googleDeps(ctx.supabase, ctx.user.id);
  if (!deps) return fail(NOT_CONFIGURED);
  const r = await syncGoogle(deps, { manual: true });
  revalidateSchedule();
  return syncMessage(r);
}

export type GoogleCalendarsResult =
  | {
      ok: true;
      calendars: { id: string; name: string; primary: boolean; owned: boolean }[];
      current: string[];
    }
  | { ok: false; error: string };

/** Agendas du compte Google, pour le choix des agendas. */
export async function listerAgendasGoogle(): Promise<GoogleCalendarsResult> {
  const ctx = await requireUser();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const deps = googleDeps(ctx.supabase, ctx.user.id);
  if (!deps) return { ok: false, error: NOT_CONFIGURED };
  const r = await listGoogleCalendarsFor(deps);
  return r.ok ? r : { ok: false, error: r.message };
}

/** Choisit les agendas lus (1 à 20). */
export async function choisirAgendasGoogle(
  calendarIds: unknown,
): Promise<ActionResult & { text?: string }> {
  if (
    !Array.isArray(calendarIds) ||
    calendarIds.length > 20 ||
    !calendarIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= 1000)
  ) {
    return fail("Agendas invalides.");
  }
  const ctx = await requireUser();
  if (!ctx.ok) return fail(ctx.error);
  const deps = googleDeps(ctx.supabase, ctx.user.id);
  if (!deps) return fail(NOT_CONFIGURED);
  const r = await chooseGoogleCalendars(deps, calendarIds as string[]);
  revalidateSchedule();
  if (!r.ok) return fail(r.message);
  return syncMessage(r.sync);
}

/**
 * « Déconnecter » : retire la connexion (le jeton chiffré) et TOUS les blocs Google. Marche
 * même si Google n'est plus configuré sur le site. (Pour retirer aussi l'accès chez Google :
 * myaccount.google.com → Sécurité → Applications tierces.)
 */
export async function deconnecterGoogle(): Promise<ActionResult> {
  const ctx = await requireUser();
  if (!ctx.ok) return fail(ctx.error);
  try {
    await supabaseGoogleStore(ctx.supabase, ctx.user.id).disconnect();
  } catch (e) {
    console.error("Google : déconnexion :", e instanceof Error ? e.message : e);
    return fail("La déconnexion n'a pas fonctionné. Réessaie.");
  }
  revalidateSchedule();
  return { ok: true };
}
