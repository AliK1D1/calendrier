-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0028_admin_panel SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0028_admin_panel.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0028_admin_panel ──────────────────────────────────────────────────────

CREATE TABLE "app_admins" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "signup_sources" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signup_sources_format" CHECK ("signup_sources"."source" ~ '^[a-z0-9][a-z0-9_-]{0,29}$')
);

ALTER TABLE "app_admins" ADD CONSTRAINT "app_admins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "signup_sources" ADD CONSTRAINT "signup_sources_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
-- ─── Panel admin (/admin) ─────────────────────────────────────────────────────────────────
-- Une page de statistiques réservée aux administrateurs de Freecrew : comptes (vrais et de
-- test), inscriptions par semaine et par source (?src=instagram), groupes, plans, fonctions
-- utilisées. Lecture seule : rien ici ne modifie les données des gens.
--
-- app_admins : qui est admin. Personne ne la lit ni ne l'écrit depuis l'app (aucun droit). On
-- ajoute un admin dans le SQL Editor de Supabase :
--   INSERT INTO public.app_admins (user_id)
--   SELECT id FROM auth.users WHERE email = 'courriel@exemple.com';
-- signup_sources : d'où vient chaque compte, écrit par handle_new_user seulement.
ALTER TABLE public.app_admins ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.signup_sources ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.app_admins, public.signup_sources FROM PUBLIC, anon, authenticated;

-- Même déclencheur que la migration 0020, plus la source d'inscription : le formulaire
-- /inscription la passe dans les métadonnées du compte (`raw_user_meta_data.signup_source`).
-- Une source mal formée est ignorée (le compte est quand même créé).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  wanted text := lower(trim(coalesce(NEW.raw_user_meta_data ->> 'username', '')));
  uname text := CASE WHEN wanted ~ '^[a-z0-9][a-z0-9_.]{2,19}$' THEN wanted END;
  src text := lower(trim(coalesce(NEW.raw_user_meta_data ->> 'signup_source', '')));
BEGIN
  INSERT INTO public.profiles (id, display_name, username)
  VALUES (
    NEW.id,
    left(
      coalesce(
        nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
        nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''),
        uname,
        nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
        ''
      ),
      60
    ),
    uname
  )
  ON CONFLICT (id) DO NOTHING;
  IF src ~ '^[a-z0-9][a-z0-9_-]{0,29}$' THEN
    INSERT INTO public.signup_sources (user_id, source) VALUES (NEW.id, src)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;

-- Vrai si la personne connectée est admin (pour afficher le lien vers /admin).
CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_admins WHERE user_id = (SELECT auth.uid())
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_app_admin() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_app_admin() TO authenticated;

-- Statistiques du panel admin, en un seul objet JSON (forme : AdminDashboard dans
-- src/lib/admin/dashboard.ts). Refusé (42501) à qui n'est pas admin.
-- Comptes de test : courriel en @example.com ou @floriders.com (même règle que
-- TEST_EMAIL_DOMAINS dans src/lib/admin/dashboard.ts). Ils sont exclus partout, sauf si
-- p_include_tests est vrai ; le nombre de comptes de test est toujours donné.
-- Semaines : du lundi au dimanche, heure de Montréal, les 12 dernières (la courante comprise).
-- Actif = connexion ou session rafraîchie dans la période. Aucun courriel n'est renvoyé.
CREATE OR REPLACE FUNCTION public.admin_dashboard(p_include_tests boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  tz constant text := 'America/Toronto';
  this_week date := date_trunc('week', now() AT TIME ZONE 'America/Toronto')::date;
  result jsonb;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Réservé aux administrateurs.' USING ERRCODE = '42501';
  END IF;

  WITH acc AS (
    SELECT
      p.id,
      p.username,
      p.display_name,
      p.created_at,
      p.onboarded_at,
      coalesce(u.email, '') ~* '@(example\.com|floriders\.com)$' AS is_test,
      greatest(
        u.last_sign_in_at,
        (SELECT max(s.updated_at) FROM auth.sessions s WHERE s.user_id = p.id)
      ) AS last_seen_at,
      ss.source
    FROM public.profiles p
    JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.signup_sources ss ON ss.user_id = p.id
  ),
  shown AS (
    SELECT * FROM acc WHERE p_include_tests OR NOT is_test
  ),
  grp AS (
    SELECT g.id, (
      SELECT count(*) FROM public.group_members m
      WHERE m.group_id = g.id AND m.user_id IN (SELECT id FROM shown)
    ) AS members
    FROM public.groups g
    WHERE g.created_by IN (SELECT id FROM shown)
  ),
  pl AS (
    SELECT mp.* FROM public.meetup_plans mp WHERE mp.created_by IN (SELECT id FROM shown)
  )
  SELECT jsonb_build_object(
    'generatedAt', now(),
    'includeTests', p_include_tests,
    'users', jsonb_build_object(
      'total', (SELECT count(*) FROM shown),
      'real', (SELECT count(*) FROM acc WHERE NOT is_test),
      'test', (SELECT count(*) FROM acc WHERE is_test),
      'onboarded', (SELECT count(*) FROM shown WHERE onboarded_at IS NOT NULL),
      'new7', (SELECT count(*) FROM shown WHERE created_at > now() - interval '7 days'),
      'new30', (SELECT count(*) FROM shown WHERE created_at > now() - interval '30 days'),
      'active7', (SELECT count(*) FROM shown WHERE last_seen_at > now() - interval '7 days'),
      'active30', (SELECT count(*) FROM shown WHERE last_seen_at > now() - interval '30 days')
    ),
    'weekly', (
      SELECT jsonb_agg(jsonb_build_object(
        'week', w.week::text,
        'count', (
          SELECT count(*) FROM shown s
          WHERE date_trunc('week', s.created_at AT TIME ZONE tz)::date = w.week
        )
      ) ORDER BY w.week)
      FROM (
        SELECT (this_week - 7 * k) AS week FROM generate_series(0, 11) AS k
      ) w
    ),
    'sources', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('source', x.source, 'count', x.n)
        ORDER BY x.n DESC, x.source NULLS LAST), '[]'::jsonb)
      FROM (SELECT source, count(*) AS n FROM shown GROUP BY source) x
    ),
    'groups', jsonb_build_object(
      'total', (SELECT count(*) FROM grp),
      'withFriends', (SELECT count(*) FROM grp WHERE members >= 2),
      'memberships', (SELECT coalesce(sum(members), 0) FROM grp),
      'usersInGroup', (
        SELECT count(DISTINCT m.user_id) FROM public.group_members m
        WHERE m.user_id IN (SELECT id FROM shown)
      )
    ),
    'plans', jsonb_build_object(
      'total', (SELECT count(*) FROM pl),
      'last30', (SELECT count(*) FROM pl WHERE created_at > now() - interval '30 days'),
      'upcoming', (SELECT count(*) FROM pl WHERE status <> 'cancelled'
                     AND (ends_at > now() OR repeat_unit IS NOT NULL)),
      'cancelled', (SELECT count(*) FROM pl WHERE status = 'cancelled'),
      'yesVotes', (
        SELECT count(*) FROM public.plan_votes v
        WHERE v.vote = 'yes' AND v.plan_id IN (SELECT id FROM pl)
      )
    ),
    'features', jsonb_build_object(
      'schedule', (SELECT count(DISTINCT b.owner_id) FROM public.busy_blocks b
                     WHERE b.owner_id IN (SELECT id FROM shown)),
      'places', (SELECT count(DISTINCT x.owner_id) FROM public.places x
                   WHERE x.group_id IS NULL AND x.owner_id IN (SELECT id FROM shown)),
      'deadlines', (SELECT count(DISTINCT d.owner_id) FROM public.deadlines d
                      WHERE d.owner_id IN (SELECT id FROM shown)),
      'google', (SELECT count(*) FROM public.google_connections c
                   WHERE c.owner_id IN (SELECT id FROM shown)),
      'outlook', (SELECT count(*) FROM public.outlook_connections c
                    WHERE c.owner_id IN (SELECT id FROM shown)),
      'subscriptions', (SELECT count(DISTINCT c.owner_id) FROM public.calendar_subscriptions c
                          WHERE c.owner_id IN (SELECT id FROM shown)),
      'push', (SELECT count(DISTINCT t.user_id) FROM public.push_tokens t
                 WHERE t.user_id IN (SELECT id FROM shown))
    ),
    'recent', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'username', r.username,
        'displayName', r.display_name,
        'createdAt', r.created_at,
        'lastSeenAt', r.last_seen_at,
        'source', r.source,
        'isTest', r.is_test,
        'onboarded', r.onboarded_at IS NOT NULL,
        'groups', (SELECT count(*) FROM public.group_members m WHERE m.user_id = r.id)
      ) ORDER BY r.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM shown ORDER BY created_at DESC LIMIT 25) r
    )
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_dashboard(boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_dashboard(boolean) TO authenticated;

COMMIT;
