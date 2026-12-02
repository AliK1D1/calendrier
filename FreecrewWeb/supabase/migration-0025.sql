-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0025_connector_titles SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0025_connector_titles.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0025_connector_titles ─────────────────────────────────────────────────

-- ─── Connecteurs Google et Outlook : le titre de chaque événement ─────────────────────────
-- Avant (migrations 0014 et 0024), chaque bloc s'appelait « Outlook » ou « Google ». Maintenant
-- l'app envoie aussi le titre de l'événement ("title", 100 caractères au plus ; vide ou absent :
-- « Outlook » / « Google »). Le titre n'est montré qu'à la personne : group_busy_blocks donne
-- toujours « Occupé » aux membres de ses groupes pour les sources 'outlook' et 'google'. Le
-- reste est inchangé (toujours sans lieu, 500 blocs au plus, remplacement en une transaction).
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
  SELECT uid, left(coalesce(nullif(btrim(e->>'title'), ''), 'Outlook'), 100), NULL,
    (e->>'start')::time, (e->>'end')::time, NULL, (e->>'day')::date, NULL,
    'outlook'::public.block_source
  FROM jsonb_array_elements(p_blocks) AS e;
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
  SELECT uid, left(coalesce(nullif(btrim(e->>'title'), ''), 'Google'), 100), NULL,
    (e->>'start')::time, (e->>'end')::time, NULL, (e->>'day')::date, NULL,
    'google'::public.block_source
  FROM jsonb_array_elements(p_blocks) AS e;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.replace_google_blocks(jsonb)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.replace_google_blocks(jsonb)
  TO authenticated;

COMMIT;
