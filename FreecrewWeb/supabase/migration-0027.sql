-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0027_connector_places SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0027_connector_places.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0027_connector_places ─────────────────────────────────────────────────

CREATE TABLE "connector_places" (
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"source" text NOT NULL,
	"title" text NOT NULL,
	"place_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connector_places_owner_id_source_title_pk" PRIMARY KEY("owner_id","source","title"),
	CONSTRAINT "connector_places_source" CHECK ("connector_places"."source" in ('google', 'outlook')),
	CONSTRAINT "connector_places_title_length" CHECK (length("connector_places"."title") between 1 and 100)
);

ALTER TABLE "busy_blocks" DROP CONSTRAINT "busy_blocks_outlook_one_off";
ALTER TABLE "busy_blocks" DROP CONSTRAINT "busy_blocks_google_one_off";
ALTER TABLE "connector_places" ADD CONSTRAINT "connector_places_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "connector_places" ADD CONSTRAINT "connector_places_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "connector_places_place_idx" ON "connector_places" USING btree ("place_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_outlook_one_off" CHECK ("busy_blocks"."source"::text <> 'outlook' or "busy_blocks"."weekday" is null);
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_google_one_off" CHECK ("busy_blocks"."source"::text <> 'google' or "busy_blocks"."weekday" is null);

-- ─── Lieu des événements Google Agenda et Outlook, retenu par titre ────────────────────────
-- Avant, un bloc Google ou Outlook n'avait jamais de lieu : le calcul des trajets prenait la
-- maison, même pour un cours au cégep. Maintenant la personne choisit, une fois par titre
-- (« Chimie » → Cégep), un de ses lieux ; set_connector_place retient ce choix et le met sur les
-- blocs de ce titre, et chaque synchro (replace_*_blocks) le remet sur les nouveaux blocs.
-- La table n'est lisible que par son propriétaire et n'est écrite que par la fonction.
ALTER TABLE public.connector_places ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.connector_places FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.connector_places TO authenticated;

CREATE POLICY "connector_places_select_own" ON public.connector_places
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- p_place_id nul : oublie le choix (les blocs de ce titre reviennent à la maison).
CREATE OR REPLACE FUNCTION public.set_connector_place(p_source text, p_title text, p_place_id uuid)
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
  IF p_source IS NULL OR p_source NOT IN ('google', 'outlook') THEN
    RAISE EXCEPTION 'Agenda invalide.' USING ERRCODE = '22023';
  END IF;
  IF p_title IS NULL OR length(p_title) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Titre d''événement invalide.' USING ERRCODE = '22023';
  END IF;
  IF p_place_id IS NULL THEN
    DELETE FROM public.connector_places c
      WHERE c.owner_id = uid AND c.source = p_source AND c.title = p_title;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.places p WHERE p.id = p_place_id AND p.owner_id = uid) THEN
      RAISE EXCEPTION 'Lieu introuvable.' USING ERRCODE = '42501';
    END IF;
    IF (SELECT count(*) FROM public.connector_places c WHERE c.owner_id = uid) >= 500
      AND NOT EXISTS (SELECT 1 FROM public.connector_places c
        WHERE c.owner_id = uid AND c.source = p_source AND c.title = p_title) THEN
      RAISE EXCEPTION 'Trop de lieux d''événements retenus (500 au maximum).' USING ERRCODE = '54000';
    END IF;
    INSERT INTO public.connector_places (owner_id, source, title, place_id)
      VALUES (uid, p_source, p_title, p_place_id)
      ON CONFLICT (owner_id, source, title) DO UPDATE SET place_id = EXCLUDED.place_id;
  END IF;
  UPDATE public.busy_blocks b SET place_id = p_place_id
    WHERE b.owner_id = uid AND b.source::text = p_source AND b.title = p_title;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_connector_place(text, text, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.set_connector_place(text, text, uuid) TO authenticated;

-- Synchro : comme la migration 0025, plus le lieu retenu pour le titre (sinon nul = maison).
CREATE OR REPLACE FUNCTION public.replace_outlook_blocks(p_blocks jsonb)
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
  IF NOT EXISTS (SELECT 1 FROM public.outlook_connections c WHERE c.owner_id = uid) THEN
    RAISE EXCEPTION 'Outlook n''est pas connecté.' USING ERRCODE = '42501';
  END IF;
  IF p_blocks IS NULL OR jsonb_typeof(p_blocks) <> 'array' THEN
    RAISE EXCEPTION 'Blocs Outlook invalides.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_blocks) > 500 THEN
    RAISE EXCEPTION 'Trop d''événements Outlook (500 au maximum)' USING ERRCODE = '54000';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.owner_id = uid AND b.source::text = 'outlook';
  INSERT INTO public.busy_blocks (owner_id, title, place_id, start_time, end_time, weekday,
    valid_from, valid_until, source)
  SELECT uid, x.title, cp.place_id, x.start_time, x.end_time, NULL, x.day, NULL,
    'outlook'::public.block_source
  FROM (
    SELECT left(coalesce(nullif(btrim(e->>'title'), ''), 'Outlook'), 100) AS title,
      (e->>'start')::time AS start_time, (e->>'end')::time AS end_time, (e->>'day')::date AS day
    FROM jsonb_array_elements(p_blocks) AS e
  ) AS x
  LEFT JOIN public.connector_places cp
    ON cp.owner_id = uid AND cp.source = 'outlook' AND cp.title = x.title;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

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
  SELECT uid, x.title, cp.place_id, x.start_time, x.end_time, NULL, x.day, NULL,
    'google'::public.block_source
  FROM (
    SELECT left(coalesce(nullif(btrim(e->>'title'), ''), 'Google'), 100) AS title,
      (e->>'start')::time AS start_time, (e->>'end')::time AS end_time, (e->>'day')::date AS day
    FROM jsonb_array_elements(p_blocks) AS e
  ) AS x
  LEFT JOIN public.connector_places cp
    ON cp.owner_id = uid AND cp.source = 'google' AND cp.title = x.title;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.replace_google_blocks(jsonb)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.replace_google_blocks(jsonb)
  TO authenticated;

COMMIT;
