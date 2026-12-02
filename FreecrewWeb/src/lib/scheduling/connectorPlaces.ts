/**
 * Lieu des événements d'un agenda connecté (Google Agenda, Outlook), choisi par titre.
 *
 * Google et Outlook ne donnent pas de lieu utilisable pour les trajets : sans choix, un bloc
 * connecté compte comme « à la maison ». L'app regroupe donc les blocs connectés par titre
 * (« Chimie » revient chaque semaine au même endroit) et demande un lieu par titre ; la BD le
 * retient (`connector_places`, migration 0027) et le remet à chaque synchro.
 *
 * Fonctions pures, sans BD ni React.
 */

import type { ValidationResult } from "./weeklyBlocks";

export type ConnectorSource = "google" | "outlook";

/** Ce dont le regroupement a besoin d'un bloc (un `ScheduleBlock` convient). */
export interface ConnectorBlockLike {
  source: string;
  title: string;
  /** Jour du bloc ponctuel, `yyyy-MM-dd`. */
  validFrom?: string | null;
  placeId?: string | null;
}

/** Un titre d'événement d'un agenda connecté, avec ses blocs à venir. */
export interface ConnectorTitleGroup {
  source: ConnectorSource;
  title: string;
  /** Nombre de blocs à venir (aujourd'hui compris). */
  count: number;
  /** Prochain jour, `yyyy-MM-dd`. */
  nextDay: string;
  /** Lieu choisi pour ce titre ; nul : pas encore choisi (la maison par défaut). */
  placeId: string | null;
}

/** Au plus tant de titres listés (les plus proches d'abord). */
export const CONNECTOR_TITLES_MAX = 60;

const isConnector = (s: string): s is ConnectorSource => s === "google" || s === "outlook";

/**
 * Regroupe les blocs Google et Outlook à venir (jour ≥ `today`) par agenda et par titre.
 * Le lieu d'un titre est celui de ses blocs ; si l'un d'eux n'a pas de lieu, le titre est
 * « à choisir ». Ordre : à choisir d'abord, puis par prochain jour, puis par titre.
 */
export function groupConnectorTitles(
  blocks: readonly ConnectorBlockLike[],
  today: string,
  max: number = CONNECTOR_TITLES_MAX,
): ConnectorTitleGroup[] {
  const groups = new Map<string, ConnectorTitleGroup>();
  for (const b of blocks) {
    if (!isConnector(b.source)) continue;
    const day = b.validFrom ?? null;
    if (day == null || day < today) continue;
    const key = `${b.source}\u0000${b.title}`;
    const place = b.placeId ?? null;
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { source: b.source, title: b.title, count: 1, nextDay: day, placeId: place });
      continue;
    }
    g.count += 1;
    if (day < g.nextDay) g.nextDay = day;
    if (place == null) g.placeId = null;
  }
  return [...groups.values()]
    .sort(
      (a, b) =>
        Number(a.placeId != null) - Number(b.placeId != null) ||
        a.nextDay.localeCompare(b.nextDay) ||
        a.title.localeCompare(b.title, "fr") ||
        a.source.localeCompare(b.source),
    )
    .slice(0, Math.max(0, max));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ConnectorPlaceChoice {
  source: ConnectorSource;
  title: string;
  /** Nul : oublier le choix (retour à la maison par défaut). */
  placeId: string | null;
}

/** Valide le choix « ce titre a lieu à cet endroit » envoyé par le formulaire. */
export function validateConnectorPlaceChoice(raw: unknown): ValidationResult<ConnectorPlaceChoice> {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "Choix invalide." };
  const r = raw as Record<string, unknown>;
  if (typeof r.source !== "string" || !isConnector(r.source)) {
    return { ok: false, error: "Agenda invalide." };
  }
  if (typeof r.title !== "string" || r.title.length < 1 || r.title.length > 100) {
    return { ok: false, error: "Titre d'événement invalide." };
  }
  let placeId: string | null = null;
  if (r.placeId != null && r.placeId !== "") {
    if (typeof r.placeId !== "string" || !UUID.test(r.placeId)) {
      return { ok: false, error: "Lieu introuvable." };
    }
    placeId = r.placeId.toLowerCase();
  }
  return { ok: true, value: { source: r.source, title: r.title, placeId } };
}
