import type { SupabaseClient } from "@supabase/supabase-js";

import { type AdminDashboard, parseAdminDashboard } from "./dashboard";
import { type AdminReport, parseAdminReports } from "./reports";

/**
 * Vrai si la personne connectée est admin de Freecrew (table `app_admins`, migration 0028).
 * Faux en cas d'erreur (ex. migration pas encore appliquée) : la page /admin reste cachée.
 */
export async function isAppAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_app_admin");
  return !error && data === true;
}

/** Statistiques du panel admin, ou `null` si la BD les refuse ou ne les a pas. */
export async function getAdminDashboard(
  supabase: SupabaseClient,
  includeTests: boolean,
): Promise<AdminDashboard | null> {
  const { data, error } = await supabase.rpc("admin_dashboard", {
    p_include_tests: includeTests,
  });
  if (error) {
    console.error("Panel admin :", error.code, error.message);
    return null;
  }
  return parseAdminDashboard(data);
}

/** Derniers signalements (migration 0029), ou `null` si la BD les refuse ou ne les a pas. */
export async function getAdminReports(supabase: SupabaseClient): Promise<AdminReport[] | null> {
  const { data, error } = await supabase.rpc("admin_reports");
  if (error) {
    console.error("Panel admin (signalements) :", error.code, error.message);
    return null;
  }
  return parseAdminReports(data);
}
