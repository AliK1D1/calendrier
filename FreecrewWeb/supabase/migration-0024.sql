-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0024_google_connector SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0024_google_connector.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0024_google_connector ─────────────────────────────────────────────────

ALTER TYPE "public"."block_source" ADD VALUE 'google';
CREATE TABLE "google_connections" (
	"owner_id" uuid PRIMARY KEY DEFAULT auth.uid() NOT NULL,
	"account_email" text DEFAULT '' NOT NULL,
	"refresh_token_enc" text NOT NULL,
	"calendar_ids" text[],
	"last_attempt_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"last_sync_error" text DEFAULT '' NOT NULL,
	"sync_started_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "google_connections_email_length" CHECK (length("google_connections"."account_email") <= 320),
	CONSTRAINT "google_connections_token_length" CHECK (length("google_connections"."refresh_token_enc") between 1 and 16000),
	CONSTRAINT "google_connections_calendar_ids_count" CHECK ("google_connections"."calendar_ids" is null or (cardinality("google_connections"."calendar_ids") between 1 and 20 and length(array_to_string("google_connections"."calendar_ids", ',')) <= 20000)),
	CONSTRAINT "google_connections_error_length" CHECK (length("google_connections"."last_sync_error") <= 300)
);

ALTER TABLE "google_connections" ADD CONSTRAINT "google_connections_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_google_one_off" CHECK ("busy_blocks"."source"::text <> 'google' or ("busy_blocks"."weekday" is null and "busy_blocks"."place_id" is null));

-- ─── Connecteur Google Agenda : droits et RLS ─────────────────────────────────────────────
-- Même principe qu'Outlook (migration 0014) : une connexion Google n'est visible et
-- modifiable que par la personne elle-même. Les membres de ses groupes ne voient JAMAIS cette
-- table : seulement les blocs « Occupé » qui en sont tirés (busy_blocks, source 'google'). Le
-- jeton est chiffré par le serveur de l'app (clé GOOGLE_TOKEN_KEY, jamais dans la BD).
REVOKE ALL ON public.google_connections FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.google_connections TO authenticated;

GRANT INSERT (owner_id, account_email, refresh_token_enc, calendar_ids)
  ON public.google_connections TO authenticated;

GRANT UPDATE (account_email, refresh_token_enc, calendar_ids, last_attempt_at, last_synced_at,
  last_sync_error, sync_started_at) ON public.google_connections TO authenticated;

ALTER TABLE public.google_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY google_connections_select ON public.google_connections FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY google_connections_insert ON public.google_connections FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY google_connections_update ON public.google_connections FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY google_connections_delete ON public.google_connections FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));


-- ─── Blocs Google : lecture seule pour la personne (comme Outlook et les abonnements) ─────
-- Ils ne s'écrivent que par replace_google_blocks et ne se retirent que par elle ou
-- disconnect_google. Comparaison en texte : la valeur 'google' est ajoutée dans la même
-- transaction. Le reste des politiques est inchangé (migration 0017).
DROP POLICY busy_blocks_update ON public.busy_blocks;

CREATE POLICY busy_blocks_update ON public.busy_blocks FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND meetup_plan_id IS NULL
    AND source::text NOT IN ('outlook', 'subscription', 'google')
  )
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND meetup_plan_id IS NULL
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY busy_blocks_delete ON public.busy_blocks;

CREATE POLICY busy_blocks_delete ON public.busy_blocks FOR DELETE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND meetup_plan_id IS NULL
    AND source::text NOT IN ('outlook', 'subscription', 'google')
  );

DROP POLICY busy_blocks_insert ON public.busy_blocks;

CREATE POLICY busy_blocks_insert ON public.busy_blocks FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND source::text NOT IN ('outlook', 'subscription', 'google')
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );


-- ─── Fonctions ─────────────────────────────────────────────────────────────────────────────
-- Remplace TOUS les blocs Google de la personne connectée par `p_blocks` (tableau JSON de
-- {"day": "yyyy-MM-dd", "start": "HH:mm", "end": "HH:mm"}), en une transaction. Titre fixe
-- « Google », aucun lieu : l'app ne lit que les heures occupées (jamais les titres).
CREATE OR REPLACE FUNCTION public.replace_google_blocks(p_blocks jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
  n integer;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.google_connections c WHERE c.owner_id = uid) THEN
    RAISE EXCEPTION 'Google Agenda n''est pas connecté.' USING ERRCODE = '42501';
  END IF;
  IF p_blocks IS NULL OR jsonb_typeof(p_blocks) <> 'array' THEN
    RAISE EXCEPTION 'Blocs Google invalides.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_blocks) > 500 THEN
    RAISE EXCEPTION 'Trop d''événements Google (500 au maximum)' USING ERRCODE = '54000';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.owner_id = uid AND b.source::text = 'google';
  INSERT INTO public.busy_blocks (owner_id, title, place_id, start_time, end_time, weekday,
    valid_from, valid_until, source)
  SELECT uid, 'Google', NULL, (e->>'start')::time, (e->>'end')::time, NULL,
    (e->>'day')::date, NULL, 'google'::public.block_source
  FROM jsonb_array_elements(p_blocks) AS e;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

-- Déconnexion : retire les blocs Google ET la connexion (le jeton chiffré), en une fois.
CREATE OR REPLACE FUNCTION public.disconnect_google()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.owner_id = uid AND b.source::text = 'google';
  DELETE FROM public.google_connections c WHERE c.owner_id = uid;
END;
$$;

-- Réserve une synchronisation (comme claim_outlook_sync) : 'none', 'recent', 'busy' ou 'ok'
-- avec le jeton chiffré et les calendriers choisis.
CREATE OR REPLACE FUNCTION public.claim_google_sync(p_min_minutes integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
  c public.google_connections;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO c FROM public.google_connections gc WHERE gc.owner_id = uid FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;
  IF c.sync_started_at IS NOT NULL AND c.sync_started_at > now() - interval '2 minutes' THEN
    RETURN jsonb_build_object('status', 'busy');
  END IF;
  IF c.last_attempt_at IS NOT NULL
    AND c.last_attempt_at > now() - make_interval(mins => greatest(coalesce(p_min_minutes, 15), 1)) THEN
    RETURN jsonb_build_object('status', 'recent');
  END IF;
  UPDATE public.google_connections gc
    SET sync_started_at = now(), last_attempt_at = now()
    WHERE gc.owner_id = uid;
  RETURN jsonb_build_object('status', 'ok', 'refresh_token_enc', c.refresh_token_enc,
    'calendar_ids', to_jsonb(c.calendar_ids));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.replace_google_blocks(jsonb), public.disconnect_google(),
  public.claim_google_sync(integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.replace_google_blocks(jsonb), public.disconnect_google(),
  public.claim_google_sync(integer) TO authenticated;


-- ─── Confidentialité : un bloc Google est toujours « Occupé » pour les autres ─────────────
-- Comme Outlook. Même signature que la migration 0022 : le reste est inchangé.
CREATE OR REPLACE FUNCTION public.group_busy_blocks(gid uuid)
RETURNS TABLE (
  id uuid,
  owner_id uuid,
  title text,
  title_hidden boolean,
  place_id uuid,
  start_time time,
  end_time time,
  weekday smallint,
  valid_from date,
  valid_until date,
  repeat_unit text,
  repeat_every smallint,
  skip_days date[],
  is_outing boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription', 'google')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription', 'google')
        OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until,
    b.repeat_unit,
    b.repeat_every,
    b.skip_days,
    b.source::text = 'meetup'
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

COMMIT;
