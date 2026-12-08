/**
 * Signalements vus dans le panel /admin (fonction SQL `admin_reports`, migration 0029).
 * Lecture prudente de la réponse JSON : une ligne mal formée est ignorée.
 */
import { REPORT_REASONS, type ReportReason } from "@/lib/groups/report";

export interface AdminReport {
  id: string;
  createdAt: string;
  reason: ReportReason;
  details: string;
  groupName: string | null;
  reporterName: string;
  reporterUsername: string | null;
  reportedName: string;
  reportedUsername: string | null;
  /** Nombre total de signalements contre cette personne. */
  reportedTotal: number;
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

export function parseAdminReports(raw: unknown): AdminReport[] {
  if (!Array.isArray(raw)) return [];
  const out: AdminReport[] = [];
  for (const r of raw) {
    if (typeof r !== "object" || r === null) continue;
    const o = r as Record<string, unknown>;
    const id = str(o.id);
    const createdAt = str(o.created_at);
    const reason = str(o.reason);
    if (!id || !createdAt || !reason || !REPORT_REASONS.includes(reason as ReportReason)) continue;
    out.push({
      id,
      createdAt,
      reason: reason as ReportReason,
      details: str(o.details) ?? "",
      groupName: str(o.group_name),
      reporterName: str(o.reporter_name) ?? "",
      reporterUsername: str(o.reporter_username),
      reportedName: str(o.reported_name) ?? "",
      reportedUsername: str(o.reported_username),
      reportedTotal: typeof o.reported_total === "number" ? o.reported_total : 1,
    });
  }
  return out;
}
