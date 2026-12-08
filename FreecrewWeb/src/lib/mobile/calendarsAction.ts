/**
 * Demandes de l'app mobile à /api/mobile/calendriers (fonction pure, testée) : Google Agenda,
 * Outlook et calendriers abonnés. Mêmes règles que les actions du site (/profil).
 */
import type { AppProvider } from "./appHandoff";
import { isAllowedReturnUrl } from "./appHandoff";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CalendarsAction =
  | { action: "connect"; provider: AppProvider; returnUrl: string }
  | { action: "sync"; provider: AppProvider }
  | { action: "disconnect"; provider: AppProvider }
  | { action: "calendars.list"; provider: AppProvider }
  /** Google : 1 à 20 agendas ; Outlook : un seul (ou nul : le calendrier principal). */
  | { action: "calendars.choose"; provider: AppProvider; ids: string[] }
  | { action: "subscription.add"; url: string; name: string; countsAsBusy: boolean }
  | { action: "subscription.sync"; id: string }
  | { action: "subscription.busy"; id: string; countsAsBusy: boolean }
  | { action: "subscription.remove"; id: string };

export type ParsedAction = { ok: true; value: CalendarsAction } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const isProvider = (v: unknown): v is AppProvider => v === "google" || v === "outlook";

export function parseCalendarsAction(raw: unknown): ParsedAction {
  if (!isRecord(raw) || typeof raw.action !== "string")
    return { ok: false, error: "Demande invalide." };
  switch (raw.action) {
    case "connect":
      if (!isProvider(raw.provider)) return { ok: false, error: "Demande invalide." };
      if (!isAllowedReturnUrl(raw.returnUrl))
        return { ok: false, error: "Adresse de retour invalide." };
      return {
        ok: true,
        value: { action: "connect", provider: raw.provider, returnUrl: raw.returnUrl },
      };
    case "sync":
    case "disconnect":
      if (!isProvider(raw.provider)) return { ok: false, error: "Demande invalide." };
      return { ok: true, value: { action: raw.action, provider: raw.provider } };
    case "calendars.list":
      if (!isProvider(raw.provider)) return { ok: false, error: "Demande invalide." };
      return { ok: true, value: { action: "calendars.list", provider: raw.provider } };
    case "calendars.choose": {
      if (!isProvider(raw.provider)) return { ok: false, error: "Demande invalide." };
      const ids = raw.ids;
      const max = raw.provider === "google" ? 20 : 1;
      if (
        !Array.isArray(ids) ||
        ids.length > max ||
        (raw.provider === "google" && ids.length === 0) ||
        !ids.every((id) => typeof id === "string" && id.length > 0 && id.length <= 1000)
      ) {
        return {
          ok: false,
          error: raw.provider === "google" ? "Agendas invalides." : "Calendrier invalide.",
        };
      }
      return {
        ok: true,
        value: { action: "calendars.choose", provider: raw.provider, ids: ids as string[] },
      };
    }
    case "subscription.add":
      if (typeof raw.url !== "string") return { ok: false, error: "Colle le lien du calendrier." };
      if (typeof raw.countsAsBusy !== "boolean") {
        return { ok: false, error: "Choisis si ce calendrier compte comme du temps occupé." };
      }
      return {
        ok: true,
        value: {
          action: "subscription.add",
          url: raw.url.slice(0, 3000),
          name: typeof raw.name === "string" ? raw.name.slice(0, 200) : "",
          countsAsBusy: raw.countsAsBusy,
        },
      };
    case "subscription.sync":
    case "subscription.remove":
      if (typeof raw.id !== "string" || !UUID.test(raw.id)) {
        return { ok: false, error: "Calendrier invalide." };
      }
      return { ok: true, value: { action: raw.action, id: raw.id } };
    case "subscription.busy":
      if (typeof raw.id !== "string" || !UUID.test(raw.id)) {
        return { ok: false, error: "Calendrier invalide." };
      }
      if (typeof raw.countsAsBusy !== "boolean") {
        return { ok: false, error: "Choisis si ce calendrier compte comme du temps occupé." };
      }
      return {
        ok: true,
        value: { action: "subscription.busy", id: raw.id, countsAsBusy: raw.countsAsBusy },
      };
    default:
      return { ok: false, error: "Demande invalide." };
  }
}
