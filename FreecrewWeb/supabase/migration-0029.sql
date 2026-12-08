-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0029_user_reports SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0029_user_reports.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0029_user_reports ─────────────────────────────────────────────────────

CREATE TABLE "user_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" uuid NOT NULL,
	"reported_id" uuid NOT NULL,
	"group_id" uuid,
	"reason" text NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_reports_reason" CHECK ("user_reports"."reason" IN ('harassment', 'inappropriate', 'spam', 'other')),
	CONSTRAINT "user_reports_details_length" CHECK (length("user_reports"."details") <= 1000),
	CONSTRAINT "user_reports_not_self" CHECK ("user_reports"."reporter_id" <> "user_reports"."reported_id")
);

ALTER TABLE "user_reports" ADD CONSTRAINT "user_reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_reports" ADD CONSTRAINT "user_reports_reported_id_users_id_fk" FOREIGN KEY ("reported_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_reports" ADD CONSTRAINT "user_reports_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "user_reports_created_idx" ON "user_reports" USING btree ("created_at");
CREATE INDEX "user_reports_reporter_idx" ON "user_reports" USING btree ("reporter_id","created_at");
-- ─── Signaler un membre (règle 1.2 de l'App Store) ───────────────────────────────────────
-- Une personne peut signaler un autre membre d'un groupe dont elle fait partie. Les
-- signalements ne sont lisibles que par les admins de Freecrew (app_admins, migration 0028),
-- jamais par la personne signalée. Aucun droit direct sur la table : tout passe par les
-- fonctions ci-dessous.
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_reports FROM PUBLIC, anon, authenticated;

-- Mêmes règles que validateReport (src/lib/groups/report.ts). Limites : une fois par jour par
-- personne signalée, 10 signalements par jour au plus.
CREATE OR REPLACE FUNCTION public.report_user(
  p_group uuid,
  p_reported uuid,
  p_reason text,
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := (SELECT auth.uid());
  clean text := btrim(regexp_replace(coalesce(p_details, ''), '\s+', ' ', 'g'));
  new_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Connecte-toi pour continuer.' USING ERRCODE = '42501';
  END IF;
  IF p_reported IS NULL OR p_reported = me THEN
    RAISE EXCEPTION 'Tu ne peux pas te signaler toi-même.' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR p_reason NOT IN ('harassment', 'inappropriate', 'spam', 'other') THEN
    RAISE EXCEPTION 'Choisis une raison.' USING ERRCODE = '22023';
  END IF;
  IF length(clean) > 1000 THEN
    RAISE EXCEPTION 'Les précisions sont trop longues (1000 caractères au maximum).'
      USING ERRCODE = '22023';
  END IF;
  IF p_reason = 'other' AND clean = '' THEN
    RAISE EXCEPTION 'Explique en quelques mots ce qui s''est passé.' USING ERRCODE = '22023';
  END IF;
  IF NOT public.is_group_member(p_group) THEN
    RAISE EXCEPTION 'Tu ne fais pas partie de ce groupe.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.group_members m WHERE m.group_id = p_group AND m.user_id = p_reported
  ) THEN
    RAISE EXCEPTION 'Cette personne ne fait pas partie de ce groupe.' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_reports r
    WHERE r.reporter_id = me AND r.reported_id = p_reported
      AND r.created_at > now() - interval '1 day'
  ) THEN
    RAISE EXCEPTION 'Tu as déjà signalé cette personne aujourd''hui.' USING ERRCODE = '22023';
  END IF;
  IF (
    SELECT count(*) FROM public.user_reports r
    WHERE r.reporter_id = me AND r.created_at > now() - interval '1 day'
  ) >= 10 THEN
    RAISE EXCEPTION 'Trop de signalements aujourd''hui. Réessaie demain.' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.user_reports (reporter_id, reported_id, group_id, reason, details)
  VALUES (me, p_reported, p_group, p_reason, clean)
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.report_user(uuid, uuid, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.report_user(uuid, uuid, text, text) TO authenticated;

-- Les 100 derniers signalements, pour le panel /admin. Refusé (42501) à qui n'est pas admin.
-- Noms affichés et noms d'utilisateur seulement : aucun courriel.
CREATE OR REPLACE FUNCTION public.admin_reports()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Réservé aux administrateurs.' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_to_json(x) ORDER BY x.created_at DESC)
    FROM (
      SELECT
        r.id,
        r.created_at,
        r.reason,
        r.details,
        g.name AS group_name,
        coalesce(pr.display_name, '') AS reporter_name,
        pr.username AS reporter_username,
        coalesce(pd.display_name, '') AS reported_name,
        pd.username AS reported_username,
        r.reported_id,
        (SELECT count(*) FROM public.user_reports r2 WHERE r2.reported_id = r.reported_id)
          AS reported_total
      FROM public.user_reports r
      LEFT JOIN public.groups g ON g.id = r.group_id
      LEFT JOIN public.profiles pr ON pr.id = r.reporter_id
      LEFT JOIN public.profiles pd ON pd.id = r.reported_id
      ORDER BY r.created_at DESC
      LIMIT 100
    ) x
  ), '[]'::jsonb);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_reports() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_reports() TO authenticated;

COMMIT;
