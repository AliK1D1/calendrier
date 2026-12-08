/**
 * Messages affichés après une synchronisation de Google Agenda ou d'Outlook. Partagés par les
 * actions du site (/profil) et l'API de l'app mobile (/api/mobile/calendriers).
 */
import { type ActionResult, fail } from "@/lib/actions";
import type { GoogleSyncOutcome } from "@/lib/google/service";
import type { SyncOutcome } from "@/lib/outlook/service";

export const GOOGLE_NOT_CONFIGURED = "Google Agenda n'est pas encore configuré sur ce site.";
export const OUTLOOK_NOT_CONFIGURED = "Outlook n'est pas encore configuré sur ce site.";

/** Message affiché après une synchronisation. */
export function googleSyncMessage(r: GoogleSyncOutcome): ActionResult & { text?: string } {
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

/** Message affiché après une synchronisation. */
export function outlookSyncMessage(r: SyncOutcome): ActionResult & { text?: string } {
  if (r.status === "synced") {
    return {
      ok: true,
      text: r.truncated
        ? `Outlook synchronisé (${r.blocks} blocs, les plus proches seulement : il y en avait trop).`
        : "Outlook synchronisé.",
    };
  }
  if (r.status === "skipped") {
    if (r.reason === "none") return fail("Outlook n'est pas connecté.");
    return { ok: true, text: "Déjà à jour : réessaie dans une minute." };
  }
  return fail(r.message);
}
