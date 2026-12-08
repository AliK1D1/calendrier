/**
 * Signaler un membre d'un groupe (règle 1.2 de l'App Store : contenu créé par les gens).
 * Validation pure, partagée avec l'app mobile. La fonction SQL `report_user` (migration 0029)
 * applique les mêmes règles : la base reste la source de vérité.
 */
import { cleanText, type Result } from "@/lib/places/validation";

import { validateUuid } from "./validation";

/** Raisons possibles (contrainte `user_reports_reason`). */
export const REPORT_REASONS = ["harassment", "inappropriate", "spam", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Longueur maximale des précisions (contrainte `user_reports_details_length`). */
export const REPORT_DETAILS_MAX = 1000;

export interface ReportInput {
  groupId: string;
  reportedId: string;
  reason: ReportReason;
  details: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Valide un signalement. `myId` : la personne qui signale (elle ne peut pas se signaler). */
export function validateReport(raw: unknown, myId: string): Result<ReportInput> {
  if (!isRecord(raw)) return { ok: false, error: "Signalement invalide." };
  const group = validateUuid(raw.groupId);
  if (!group.ok) return group;
  const reported = validateUuid(raw.reportedId, "Membre introuvable.");
  if (!reported.ok) return reported;
  if (reported.value === myId.toLowerCase()) {
    return { ok: false, error: "Tu ne peux pas te signaler toi-même." };
  }
  if (typeof raw.reason !== "string" || !REPORT_REASONS.includes(raw.reason as ReportReason)) {
    return { ok: false, error: "Choisis une raison." };
  }
  const details = typeof raw.details === "string" ? cleanText(raw.details) : "";
  if (details.length > REPORT_DETAILS_MAX) {
    return {
      ok: false,
      error: `Les précisions sont trop longues (${REPORT_DETAILS_MAX} caractères au maximum).`,
    };
  }
  if (raw.reason === "other" && details.length === 0) {
    return { ok: false, error: "Explique en quelques mots ce qui s'est passé." };
  }
  return {
    ok: true,
    value: {
      groupId: group.value,
      reportedId: reported.value,
      reason: raw.reason as ReportReason,
      details,
    },
  };
}

/** Arguments de la fonction SQL `report_user`. */
export function reportRpcArgs(input: ReportInput) {
  return {
    p_group: input.groupId,
    p_reported: input.reportedId,
    p_reason: input.reason,
    p_details: input.details,
  };
}
