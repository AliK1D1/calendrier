import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getAdminDashboard, getAdminReports, isAppAdmin } from "@/lib/admin/queries";
import { getSiteOrigin } from "@/lib/auth/origin";
import { getI18n } from "@/lib/i18n/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { AdminView } from "./admin-view";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.metaTitle, robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

/**
 * /admin : statistiques de Freecrew, en lecture seule, pour les admins seulement
 * (`app_admins`, migration 0028). Quelqu'un d'autre reçoit une page 404 : la page n'existe pas
 * pour lui. La BD refuse de toute façon `admin_dashboard` à qui n'est pas admin.
 */
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ tests?: string | string[] }>;
}) {
  const { tests } = await searchParams;
  const includeTests = tests === "1";
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/connexion?erreur=config&next=/admin");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion?next=/admin");
  if (!(await isAppAdmin(supabase))) notFound();

  const [{ locale, t }, stats, reports, origin] = await Promise.all([
    getI18n(),
    getAdminDashboard(supabase, includeTests),
    getAdminReports(supabase),
    getSiteOrigin(),
  ]);
  return (
    <>
      <SiteHeader />
      <AdminView
        stats={stats}
        reports={reports}
        reasons={t.groups.reportReasons}
        includeTests={includeTests}
        origin={origin}
        locale={locale}
        t={t.admin}
        now={new Date()}
      />
    </>
  );
}
