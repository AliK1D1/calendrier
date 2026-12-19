-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0030_meetup_share SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0030_meetup_share.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0030_meetup_share ─────────────────────────────────────────────────────

CREATE TABLE "plan_guests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"name" text NOT NULL,
	"guest_key" uuid DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_guests_name_length" CHECK (length("plan_guests"."name") between 1 and 40)
);

CREATE TABLE "plan_shares" (
	"plan_id" uuid PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"shared_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_shares_token_format" CHECK ("plan_shares"."token" ~ '^[0-9a-f]{16}$')
);

ALTER TABLE "plan_guests" ADD CONSTRAINT "plan_guests_plan_id_meetup_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."meetup_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "plan_shares" ADD CONSTRAINT "plan_shares_plan_id_meetup_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."meetup_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "plan_shares" ADD CONSTRAINT "plan_shares_shared_by_profiles_id_fk" FOREIGN KEY ("shared_by") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "plan_guests_plan_key" ON "plan_guests" USING btree ("plan_id","guest_key");
CREATE UNIQUE INDEX "plan_shares_token_key" ON "plan_shares" USING btree ("token");
-- ─── Segment 26 : carte « moment trouvé » ─────────────────────────────────────────────────
-- Une personne invitée à un plan (d'une seule fois, pas annulé, pas fini) crée un lien public
-- /m/<token>. Quiconque a le lien voit le moment (titre, jour, heure, lieu, groupe, nombre de
-- personnes qui y vont) et peut répondre « Je suis là » avec un prénom, SANS compte.
-- Aucun droit direct d'écriture : tout passe par les fonctions ci-dessous (SECURITY DEFINER).
ALTER TABLE public.plan_shares ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.plan_guests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.plan_shares, public.plan_guests FROM PUBLIC, anon, authenticated;

-- Les membres du groupe voient si un plan est partagé (et le lien) et qui a dit « Je suis là »,
-- mais jamais la clé des personnes sans compte (droits par colonne).
GRANT SELECT (plan_id, token, shared_by, created_at) ON public.plan_shares TO authenticated;

GRANT SELECT (id, plan_id, name, created_at) ON public.plan_guests TO authenticated;

CREATE POLICY plan_shares_select ON public.plan_shares FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );

CREATE POLICY plan_guests_select ON public.plan_guests FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );

CREATE INDEX plan_guests_plan_idx ON public.plan_guests USING btree (plan_id, created_at);

-- Crée (ou redonne) le lien public du plan. Réservé aux personnes invitées au plan.
CREATE OR REPLACE FUNCTION public.share_meetup(p_plan uuid)
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := (SELECT auth.uid());
  plan public.meetup_plans%ROWTYPE;
  tok text;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Connecte-toi pour continuer.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = p_plan;
  IF NOT FOUND OR NOT public.is_group_member(plan.group_id) THEN
    RAISE EXCEPTION 'Plan introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.plan_invitees i WHERE i.plan_id = p_plan AND i.user_id = me
  ) THEN
    RAISE EXCEPTION 'Seules les personnes invitées à ce plan peuvent le partager.'
      USING ERRCODE = '42501';
  END IF;
  IF plan.status = 'cancelled' THEN
    RAISE EXCEPTION 'Ce plan est annulé.' USING ERRCODE = '22023';
  END IF;
  IF plan.repeat_unit IS NOT NULL THEN
    RAISE EXCEPTION 'Un plan qui se répète ne peut pas être partagé par lien.'
      USING ERRCODE = '22023';
  END IF;
  IF plan.ends_at <= now() THEN
    RAISE EXCEPTION 'Ce moment est déjà passé.' USING ERRCODE = '22023';
  END IF;

  SELECT s.token INTO tok FROM public.plan_shares s WHERE s.plan_id = p_plan;
  IF tok IS NOT NULL THEN
    RETURN tok;
  END IF;
  tok := substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  INSERT INTO public.plan_shares (plan_id, token, shared_by) VALUES (p_plan, tok, me)
  ON CONFLICT (plan_id) DO NOTHING;
  SELECT s.token INTO tok FROM public.plan_shares s WHERE s.plan_id = p_plan;
  RETURN tok;
END;
$$;

-- Arrête le partage : le lien ne marche plus et les réponses sans compte sont effacées.
-- Réservé à la personne qui a proposé le plan et à celle qui l'a partagé.
CREATE OR REPLACE FUNCTION public.stop_sharing_meetup(p_plan uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  me uuid := (SELECT auth.uid());
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Connecte-toi pour continuer.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.plan_shares s
    JOIN public.meetup_plans p ON p.id = s.plan_id
    WHERE s.plan_id = p_plan AND (s.shared_by = me OR p.created_by = me)
  ) THEN
    RAISE EXCEPTION 'Seules la personne qui a proposé ce plan et celle qui l''a partagé peuvent arrêter le partage.'
      USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.plan_guests g WHERE g.plan_id = p_plan;
  DELETE FROM public.plan_shares s WHERE s.plan_id = p_plan;
END;
$$;

-- Le moment d'un lien public, pour la page /m/<token> et son image (aussi sans compte).
-- NULL si le lien n'existe pas (ou plus). `p_guest_key` : clé du témoin de ce navigateur, pour
-- savoir si la personne a déjà répondu. Aucun nom de membre sauf celui de qui a partagé.
CREATE OR REPLACE FUNCTION public.shared_meetup(p_token text, p_guest_key uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  s public.plan_shares%ROWTYPE;
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{16}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO s FROM public.plan_shares x WHERE x.token = p_token;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = s.plan_id;
  RETURN jsonb_build_object(
    'title', plan.title,
    'location', coalesce(
      nullif(btrim(plan.location), ''),
      (SELECT pl.name FROM public.places pl WHERE pl.id = plan.place_id),
      ''
    ),
    'starts_at', plan.starts_at,
    'ends_at', plan.ends_at,
    'status', plan.status,
    'group_name', (SELECT g.name FROM public.groups g WHERE g.id = plan.group_id),
    'shared_by_name', coalesce(
      (SELECT nullif(btrim(pr.display_name), '') FROM public.profiles pr WHERE pr.id = s.shared_by),
      ''
    ),
    'members_going', (
      SELECT count(*) FROM public.plan_votes v
      JOIN public.plan_invitees i ON i.plan_id = v.plan_id AND i.user_id = v.user_id
      WHERE v.plan_id = plan.id AND v.vote = 'yes'
    ),
    'guests', coalesce((
      SELECT jsonb_agg(g.name ORDER BY g.created_at)
      FROM public.plan_guests g WHERE g.plan_id = plan.id
    ), '[]'::jsonb),
    'my_guest_name', (
      SELECT g.name FROM public.plan_guests g
      WHERE g.plan_id = plan.id AND p_guest_key IS NOT NULL AND g.guest_key = p_guest_key
    ),
    'is_member', public.is_group_member(plan.group_id),
    'plan_id', CASE WHEN public.is_group_member(plan.group_id) THEN plan.id END
  );
END;
$$;

-- « Je suis là » (p_going = true) ou « Finalement, je ne peux pas » (false), sans compte.
-- Renvoie la clé à garder dans le témoin (nouvelle si p_guest_key est nulle ou inconnue),
-- ou NULL quand la personne retire sa réponse. Mêmes règles que validateGuestName
-- (src/lib/plans/share.ts) : prénom de 1 à 40 caractères, sans caractères de contrôle.
CREATE OR REPLACE FUNCTION public.respond_shared_meetup(
  p_token text,
  p_name text,
  p_going boolean,
  p_guest_key uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  s public.plan_shares%ROWTYPE;
  plan public.meetup_plans%ROWTYPE;
  clean text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  k uuid;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{16}$' THEN
    RAISE EXCEPTION 'Ce lien ne marche plus.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO s FROM public.plan_shares x WHERE x.token = p_token;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ce lien ne marche plus.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT coalesce(p_going, false) THEN
    IF p_guest_key IS NOT NULL THEN
      DELETE FROM public.plan_guests g WHERE g.plan_id = s.plan_id AND g.guest_key = p_guest_key;
    END IF;
    RETURN NULL;
  END IF;

  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = s.plan_id;
  IF plan.status = 'cancelled' THEN
    RAISE EXCEPTION 'Ce plan est annulé.' USING ERRCODE = '22023';
  END IF;
  IF plan.ends_at <= now() THEN
    RAISE EXCEPTION 'Ce moment est déjà passé.' USING ERRCODE = '22023';
  END IF;
  IF clean = '' THEN
    RAISE EXCEPTION 'Écris ton prénom.' USING ERRCODE = '22023';
  END IF;
  IF length(clean) > 40 THEN
    RAISE EXCEPTION 'Ton prénom est trop long (40 caractères au maximum).' USING ERRCODE = '22023';
  END IF;
  IF clean ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'Ton prénom contient des caractères invalides.' USING ERRCODE = '22023';
  END IF;

  IF p_guest_key IS NOT NULL THEN
    UPDATE public.plan_guests g SET name = clean
    WHERE g.plan_id = s.plan_id AND g.guest_key = p_guest_key
    RETURNING g.guest_key INTO k;
    IF k IS NOT NULL THEN
      RETURN k;
    END IF;
  END IF;
  IF (SELECT count(*) FROM public.plan_guests g WHERE g.plan_id = s.plan_id) >= 30 THEN
    RAISE EXCEPTION 'Ce moment a déjà 30 réponses sans compte : c''est le maximum.'
      USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.plan_guests (plan_id, name) VALUES (s.plan_id, clean)
  RETURNING guest_key INTO k;
  RETURN k;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.share_meetup(uuid), public.stop_sharing_meetup(uuid)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.share_meetup(uuid), public.stop_sharing_meetup(uuid)
  TO authenticated;

REVOKE EXECUTE ON FUNCTION public.shared_meetup(text, uuid),
  public.respond_shared_meetup(text, text, boolean, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.shared_meetup(text, uuid),
  public.respond_shared_meetup(text, text, boolean, uuid) TO anon, authenticated;

COMMIT;
