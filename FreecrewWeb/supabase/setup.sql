-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : mise en place complète de la base de données Supabase.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/*.sql : ne pas le modifier
-- à la main (modifier src/lib/db/schema.ts ou drizzle/0001_rls_triggers.sql, puis régénérer).
--
-- À exécuter UNE SEULE FOIS sur une base vide : Supabase → SQL Editor → New query →
-- coller tout le fichier → Run. Tout se fait dans une transaction : en cas d'erreur, rien
-- n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── Migration 0000_schema ───────────────────────────────────────────────────────────

CREATE TYPE "public"."block_source" AS ENUM('manual', 'ics', 'image', 'study');
CREATE TYPE "public"."group_role" AS ENUM('admin', 'member');
CREATE TYPE "public"."plan_status" AS ENUM('proposed', 'confirmed', 'cancelled');
CREATE TYPE "public"."travel_mode" AS ENUM('walk', 'bike', 'transit', 'car');
CREATE TYPE "public"."vote" AS ENUM('yes', 'no', 'maybe');
CREATE TABLE "busy_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"place_id" uuid,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"weekday" smallint,
	"valid_from" date,
	"valid_until" date,
	"source" "block_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "busy_blocks_time_order" CHECK ("busy_blocks"."end_time" > "busy_blocks"."start_time"),
	CONSTRAINT "busy_blocks_weekday_range" CHECK ("busy_blocks"."weekday" is null or "busy_blocks"."weekday" between 1 and 7),
	CONSTRAINT "busy_blocks_validity_order" CHECK ("busy_blocks"."valid_from" is null or "busy_blocks"."valid_until" is null or "busy_blocks"."valid_until" >= "busy_blocks"."valid_from"),
	CONSTRAINT "busy_blocks_one_off_has_day" CHECK ("busy_blocks"."weekday" is not null or ("busy_blocks"."valid_from" is not null and ("busy_blocks"."valid_until" is null or "busy_blocks"."valid_until" = "busy_blocks"."valid_from")))
);

CREATE TABLE "group_members" (
	"group_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "group_role" DEFAULT 'member' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_members_group_id_user_id_pk" PRIMARY KEY("group_id","user_id")
);

CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"invite_code" text DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) NOT NULL,
	"created_by" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "groups_name_not_blank" CHECK (length(trim("groups"."name")) > 0)
);

CREATE TABLE "meetup_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"place_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "plan_status" DEFAULT 'proposed' NOT NULL,
	"created_by" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meetup_plans_time_order" CHECK ("meetup_plans"."ends_at" > "meetup_plans"."starts_at")
);

CREATE TABLE "places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"name" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"is_group_favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_lat_range" CHECK ("places"."lat" between -90 and 90),
	CONSTRAINT "places_lng_range" CHECK ("places"."lng" between -180 and 180),
	CONSTRAINT "places_name_not_blank" CHECK (length(trim("places"."name")) > 0)
);

CREATE TABLE "plan_votes" (
	"plan_id" uuid NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"vote" "vote" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_votes_plan_id_user_id_pk" PRIMARY KEY("plan_id","user_id")
);

CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"travel_mode" "travel_mode" DEFAULT 'transit' NOT NULL,
	"home_place_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "groups" ADD CONSTRAINT "groups_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "places" ADD CONSTRAINT "places_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "plan_votes" ADD CONSTRAINT "plan_votes_plan_id_meetup_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."meetup_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "plan_votes" ADD CONSTRAINT "plan_votes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_home_place_id_places_id_fk" FOREIGN KEY ("home_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "busy_blocks_owner_idx" ON "busy_blocks" USING btree ("owner_id");
CREATE INDEX "group_members_user_idx" ON "group_members" USING btree ("user_id");
CREATE UNIQUE INDEX "groups_invite_code_key" ON "groups" USING btree ("invite_code");
CREATE INDEX "meetup_plans_group_idx" ON "meetup_plans" USING btree ("group_id");
CREATE INDEX "places_owner_idx" ON "places" USING btree ("owner_id");

-- ─── Migration 0001_rls_triggers ─────────────────────────────────────────────────────

-- Migration écrite à la main : fonctions, triggers, droits et politiques RLS.
-- Règle : un utilisateur voit ses données et celles des membres de ses groupes ;
-- il ne modifie que les siennes.
--
-- Les fonctions d'aide sont SECURITY DEFINER : elles lisent group_members sans repasser par
-- ses propres politiques RLS (sinon une politique de group_members qui lit group_members
-- boucle à l'infini : « infinite recursion detected in policy »).
-- search_path vide + noms qualifiés : recommandé par Supabase pour les SECURITY DEFINER.

-- ─── Fonctions d'aide ──────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_group_member(gid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members m
    WHERE m.group_id = gid AND m.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(gid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members m
    WHERE m.group_id = gid AND m.user_id = (SELECT auth.uid()) AND m.role = 'admin'
  );
$$;

-- Vrai si `other` est l'utilisateur connecté ou partage au moins un groupe avec lui.
CREATE OR REPLACE FUNCTION public.shares_group_with(other uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT other = (SELECT auth.uid()) OR EXISTS (
    SELECT 1
    FROM public.group_members mine
    JOIN public.group_members theirs ON theirs.group_id = mine.group_id
    WHERE mine.user_id = (SELECT auth.uid()) AND theirs.user_id = other
  );
$$;

-- Rejoindre un groupe avec son code d'invitation (un non-membre ne peut pas lire `groups`).
CREATE OR REPLACE FUNCTION public.join_group_by_code(code text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  gid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  SELECT g.id INTO gid FROM public.groups g WHERE g.invite_code = trim(code);
  IF gid IS NULL THEN
    RAISE EXCEPTION 'Code d''invitation invalide' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (gid, uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN gid;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_group_member(uuid) FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.is_group_admin(uuid) FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.shares_group_with(uuid) FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.join_group_by_code(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_group_member(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_group_admin(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.shares_group_with(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.join_group_by_code(text) TO authenticated;


-- ─── Triggers ──────────────────────────────────────────────────────────────────────────────

-- Création du profil à l'inscription (lien magique ou Google).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    coalesce(
      nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
      ''
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Le créateur d'un groupe en devient l'administrateur.
CREATE OR REPLACE FUNCTION public.handle_new_group()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (NEW.id, NEW.created_by, 'admin')
  ON CONFLICT (group_id, user_id) DO UPDATE SET role = 'admin';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_group_created ON public.groups;

CREATE TRIGGER on_group_created
  AFTER INSERT ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_group();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS plan_votes_touch ON public.plan_votes;

CREATE TRIGGER plan_votes_touch
  BEFORE UPDATE ON public.plan_votes
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.handle_new_group() FROM PUBLIC;


-- ─── Droits sur les tables ─────────────────────────────────────────────────────────────────
-- Les visiteurs non connectés (anon) n'ont accès à rien ; RLS filtre le reste.

REVOKE ALL ON public.profiles, public.places, public.busy_blocks, public.groups,
  public.group_members, public.meetup_plans, public.plan_votes FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.places, public.busy_blocks,
  public.groups, public.group_members, public.meetup_plans, public.plan_votes TO authenticated;


-- ─── Row Level Security ────────────────────────────────────────────────────────────────────

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.busy_blocks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.meetup_plans ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.plan_votes ENABLE ROW LEVEL SECURITY;


-- profiles : je vois mon profil et ceux des membres de mes groupes ; je modifie le mien.
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING (public.shares_group_with(id));

CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (
    id = (SELECT auth.uid())
    AND (
      home_place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = home_place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );


-- places : mêmes règles.
CREATE POLICY places_select ON public.places FOR SELECT TO authenticated
  USING (public.shares_group_with(owner_id));

CREATE POLICY places_insert ON public.places FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY places_update ON public.places FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY places_delete ON public.places FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));


-- busy_blocks : l'horaire. Lisible par moi et les membres de mes groupes seulement.
CREATE POLICY busy_blocks_select ON public.busy_blocks FOR SELECT TO authenticated
  USING (public.shares_group_with(owner_id));

CREATE POLICY busy_blocks_insert ON public.busy_blocks FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY busy_blocks_update ON public.busy_blocks FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY busy_blocks_delete ON public.busy_blocks FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));


-- groups : visibles par leurs membres (et leur créateur, pour INSERT … RETURNING).
CREATE POLICY groups_select ON public.groups FOR SELECT TO authenticated
  USING (public.is_group_member(id) OR created_by = (SELECT auth.uid()));

CREATE POLICY groups_insert ON public.groups FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()));

CREATE POLICY groups_update ON public.groups FOR UPDATE TO authenticated
  USING (public.is_group_admin(id))
  WITH CHECK (public.is_group_admin(id));

CREATE POLICY groups_delete ON public.groups FOR DELETE TO authenticated
  USING (public.is_group_admin(id));


-- group_members : on entre par join_group_by_code (ou en créant le groupe) ; pas d'INSERT
-- direct. On peut quitter un groupe ; l'admin peut retirer un membre ou changer un rôle.
CREATE POLICY group_members_select ON public.group_members FOR SELECT TO authenticated
  USING (public.is_group_member(group_id));

CREATE POLICY group_members_update ON public.group_members FOR UPDATE TO authenticated
  USING (public.is_group_admin(group_id))
  WITH CHECK (public.is_group_admin(group_id));

CREATE POLICY group_members_delete ON public.group_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_group_admin(group_id));


-- meetup_plans : visibles par les membres du groupe ; créés par un membre, modifiés par
-- leur créateur. Le lieu doit appartenir à un membre du groupe.
CREATE POLICY meetup_plans_select ON public.meetup_plans FOR SELECT TO authenticated
  USING (public.is_group_member(group_id));

CREATE POLICY meetup_plans_insert ON public.meetup_plans FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.is_group_member(group_id)
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        JOIN public.group_members gm ON gm.user_id = p.owner_id
        WHERE p.id = place_id AND gm.group_id = meetup_plans.group_id
      )
    )
  );

CREATE POLICY meetup_plans_update ON public.meetup_plans FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid()))
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.is_group_member(group_id)
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        JOIN public.group_members gm ON gm.user_id = p.owner_id
        WHERE p.id = place_id AND gm.group_id = meetup_plans.group_id
      )
    )
  );

CREATE POLICY meetup_plans_delete ON public.meetup_plans FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()));


-- plan_votes : visibles par les membres du groupe du plan ; chacun gère son propre vote.
CREATE POLICY plan_votes_select ON public.plan_votes FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );

CREATE POLICY plan_votes_insert ON public.plan_votes FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );

CREATE POLICY plan_votes_update ON public.plan_votes FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );

CREATE POLICY plan_votes_delete ON public.plan_votes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ─── Migration 0002_review_hardening ─────────────────────────────────────────────────

-- Migration de la revue sécurité (segment 6).
--
-- Faille corrigée : les politiques group_members_update et groups_update vérifient seulement
-- que l'auteur est admin du groupe. Or un UPDATE peut changer n'importe quelle colonne. Un
-- admin (donc n'importe qui : il suffit de créer un groupe) pouvait réécrire une ligne de
-- membre « UPDATE group_members SET user_id = <inconnu> » et ajouter de force un inconnu à
-- son groupe, puis lire son horaire et ses lieux (shares_group_with devient vrai).
--
-- Correctif : droits par colonne. Sur group_members, on ne peut modifier que le rôle ; sur
-- groups, que le nom et le code d'invitation. Les politiques RLS restent les mêmes.

REVOKE UPDATE ON public.group_members FROM authenticated;

GRANT UPDATE (role) ON public.group_members TO authenticated;

REVOKE UPDATE ON public.groups FROM authenticated;

GRANT UPDATE (name, invite_code) ON public.groups TO authenticated;


-- Supabase donne par défaut EXECUTE sur les nouvelles fonctions à anon (droits par défaut du
-- schéma public), ce que « REVOKE … FROM PUBLIC » n'enlève pas. Les visiteurs non connectés
-- n'ont besoin d'aucune de ces fonctions.
REVOKE EXECUTE ON FUNCTION public.is_group_member(uuid), public.is_group_admin(uuid),
  public.shares_group_with(uuid), public.join_group_by_code(text),
  public.handle_new_user(), public.handle_new_group() FROM anon;

-- ─── Migration 0003_onboarding ───────────────────────────────────────────────────────

ALTER TABLE "profiles" ADD COLUMN "onboarded_at" timestamp with time zone;
ALTER TABLE "places" ADD CONSTRAINT "places_name_length" CHECK (length("places"."name") <= 100);


-- ─── Accueil de première connexion (écrit à la main) ──────────────────────────────────────
-- Enregistre en une seule transaction la maison, le cégep/école (facultatif) et le mode de
-- transport, puis marque le profil comme accueilli. SECURITY INVOKER : la RLS de places et
-- profiles s'applique normalement (on n'écrit que chez soi). Sans effet si l'accueil est déjà
-- fait (un double envoi du formulaire ne crée pas de lieux en double). Tous les paramètres
-- nuls : « passer pour l'instant ».
CREATE OR REPLACE FUNCTION public.complete_onboarding(
  home_name text DEFAULT NULL,
  home_lat double precision DEFAULT NULL,
  home_lng double precision DEFAULT NULL,
  school_name text DEFAULT NULL,
  school_lat double precision DEFAULT NULL,
  school_lng double precision DEFAULT NULL,
  mode public.travel_mode DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  home_id uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  -- Verrouille la ligne du profil : deux envois simultanés passent l'un après l'autre.
  PERFORM 1 FROM public.profiles WHERE id = uid AND onboarded_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF home_name IS NOT NULL THEN
    INSERT INTO public.places (owner_id, name, lat, lng)
    VALUES (uid, trim(home_name), home_lat, home_lng)
    RETURNING id INTO home_id;
  END IF;
  IF school_name IS NOT NULL THEN
    INSERT INTO public.places (owner_id, name, lat, lng)
    VALUES (uid, trim(school_name), school_lat, school_lng);
  END IF;
  UPDATE public.profiles
  SET travel_mode = coalesce(mode, travel_mode),
      home_place_id = coalesce(home_id, home_place_id),
      onboarded_at = now()
  WHERE id = uid;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_onboarding(text, double precision, double precision, text, double precision, double precision, public.travel_mode) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, double precision, double precision, text, double precision, double precision, public.travel_mode) TO authenticated;

-- ─── Migration 0004_quiet_hours ──────────────────────────────────────────────────────

ALTER TABLE "profiles" ADD COLUMN "unavailable_before" time;
ALTER TABLE "profiles" ADD COLUMN "unavailable_after" time;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_unavailable_order" CHECK ("profiles"."unavailable_before" is null or "profiles"."unavailable_after" is null or "profiles"."unavailable_after" > "profiles"."unavailable_before");

-- ─── Migration 0005_review_limits ────────────────────────────────────────────────────

-- Migration de la revue sécurité (segment 8) : la base applique les mêmes limites que les
-- formulaires. La clé « anon » est publique : une personne connectée peut écrire directement
-- dans Supabase (API REST) sans passer par les actions serveur et leur validation.
-- NOT VALID : la règle vaut pour toute nouvelle écriture, sans échouer sur d'éventuelles
-- lignes déjà enregistrées.
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_title_length" CHECK (length("busy_blocks"."title") <= 100) NOT VALID;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_validity_span" CHECK ("busy_blocks"."valid_from" is null or "busy_blocks"."valid_until" is null or "busy_blocks"."valid_until" - "busy_blocks"."valid_from" < 366) NOT VALID;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_display_name_length" CHECK (length("profiles"."display_name") <= 60) NOT VALID;
-- Le nom tiré du compte Google ou du courriel peut dépasser 60 caractères : on le coupe, sinon
-- la nouvelle limite ferait échouer l'inscription.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    left(
      coalesce(
        nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
        nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''),
        nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
        ''
      ),
      60
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;

-- ─── Migration 0006_groups ───────────────────────────────────────────────────────────

-- Segment 10 : groupes et amis. Début généré par drizzle-kit (colonnes, clé étrangère, index),
-- réordonné pour corriger les données existantes AVANT d'ajouter les contraintes ; suite écrite
-- à la main (fonctions, triggers, droits, politiques RLS).
ALTER TABLE "places" ADD COLUMN "group_id" uuid;
ALTER TABLE "profiles" ADD COLUMN "hide_block_titles" boolean DEFAULT true NOT NULL;
ALTER TABLE "places" ADD CONSTRAINT "places_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "places_group_idx" ON "places" USING btree ("group_id");
-- Code d'invitation : 32 caractères hexadécimaux aléatoires (122 bits) au lieu de 12. Les codes
-- existants trop courts sont remplacés (les anciens liens cessent de marcher).
ALTER TABLE "groups" ALTER COLUMN "invite_code" SET DEFAULT replace(gen_random_uuid()::text, '-', '');
UPDATE "groups" SET "invite_code" = replace(gen_random_uuid()::text, '-', '')
  WHERE "invite_code" !~ '^[0-9a-f]{32}$';
ALTER TABLE "groups" ADD CONSTRAINT "groups_invite_code_format" CHECK ("groups"."invite_code" ~ '^[0-9a-f]{32}$');
-- NOT VALID : un éventuel ancien nom trop long reste, toute nouvelle écriture respecte la limite.
ALTER TABLE "groups" ADD CONSTRAINT "groups_name_length" CHECK (length("groups"."name") <= 60) NOT VALID;
-- `is_group_favorite` n'était utilisé nulle part : il devient « a un groupe ».
UPDATE "places" SET "is_group_favorite" = false WHERE "is_group_favorite" AND "group_id" IS NULL;
ALTER TABLE "places" ADD CONSTRAINT "places_group_favorite_link" CHECK ("places"."is_group_favorite" = ("places"."group_id" is not null));


-- ─── Confidentialité de l'horaire ─────────────────────────────────────────────────────────
-- Avant : les membres d'un groupe lisaient directement busy_blocks des autres (titres
-- compris), par l'API REST avec la clé anon et leur jeton. Masquer le titre dans l'interface
-- ne suffisait donc pas. Maintenant : busy_blocks n'est lisible que par son propriétaire ;
-- l'horaire des autres membres passe par group_busy_blocks, qui remplace le titre par
-- « Occupé » quand le propriétaire l'a choisi (profiles.hide_block_titles, vrai par défaut).
-- Le lieu (place_id) reste visible : c'est le « lieu général » (lisible selon la RLS de places).
DROP POLICY busy_blocks_select ON public.busy_blocks;

CREATE POLICY busy_blocks_select ON public.busy_blocks FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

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
  valid_until date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid()) OR NOT p.hide_block_titles
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid()) AND p.hide_block_titles,
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;


-- ─── Lieux favoris du groupe ──────────────────────────────────────────────────────────────
-- Un lieu de groupe (group_id renseigné) n'est visible que par les membres de ce groupe, pas
-- par ceux qui partagent un AUTRE groupe avec son auteur. On ne peut rattacher un lieu qu'à un
-- groupe dont on est membre. L'auteur ou un admin du groupe peut le supprimer.
DROP POLICY places_select ON public.places;

CREATE POLICY places_select ON public.places FOR SELECT TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (group_id IS NULL AND public.shares_group_with(owner_id))
    OR (group_id IS NOT NULL AND public.is_group_member(group_id))
  );

DROP POLICY places_insert ON public.places;

CREATE POLICY places_insert ON public.places FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (group_id IS NULL OR public.is_group_member(group_id))
  );

DROP POLICY places_update ON public.places;

CREATE POLICY places_update ON public.places FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (group_id IS NULL OR public.is_group_member(group_id))
  );

DROP POLICY places_delete ON public.places;

CREATE POLICY places_delete ON public.places FOR DELETE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin(group_id))
  );

-- Plans : le lieu d'un plan est un lieu d'un membre, et pas le favori d'un autre groupe.
DROP POLICY meetup_plans_insert ON public.meetup_plans;

CREATE POLICY meetup_plans_insert ON public.meetup_plans FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.is_group_member(group_id)
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        JOIN public.group_members gm ON gm.user_id = p.owner_id
        WHERE p.id = place_id AND gm.group_id = meetup_plans.group_id
          AND (p.group_id IS NULL OR p.group_id = meetup_plans.group_id)
      )
    )
  );

DROP POLICY meetup_plans_update ON public.meetup_plans;

CREATE POLICY meetup_plans_update ON public.meetup_plans FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid()))
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.is_group_member(group_id)
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        JOIN public.group_members gm ON gm.user_id = p.owner_id
        WHERE p.id = place_id AND gm.group_id = meetup_plans.group_id
          AND (p.group_id IS NULL OR p.group_id = meetup_plans.group_id)
      )
    )
  );


-- ─── Groupes : créer, voir, code d'invitation ─────────────────────────────────────────────
-- Avant : groups_select laissait aussi voir un groupe à son créateur (pour INSERT …
-- RETURNING), même après l'avoir quitté (nom et code d'invitation compris). Maintenant on
-- crée un groupe avec create_group et seuls les membres voient un groupe.
DROP POLICY groups_select ON public.groups;

CREATE POLICY groups_select ON public.groups FOR SELECT TO authenticated
  USING (public.is_group_member(id));

DROP POLICY groups_insert ON public.groups;

REVOKE INSERT ON public.groups FROM authenticated;

-- L'admin renomme le groupe ; le code ne change que par regenerate_invite_code (toujours
-- aléatoire : pas de code faible ou choisi à la main).
REVOKE UPDATE (invite_code) ON public.groups FROM authenticated;

CREATE OR REPLACE FUNCTION public.create_group(group_name text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  gid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  -- Le trigger on_group_created ajoute le créateur comme admin.
  INSERT INTO public.groups (name, created_by)
  VALUES (trim(group_name), uid)
  RETURNING id INTO gid;
  RETURN gid;
END;
$$;

CREATE OR REPLACE FUNCTION public.regenerate_invite_code(gid uuid)
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  new_code text;
BEGIN
  IF NOT public.is_group_admin(gid) THEN
    RAISE EXCEPTION 'Réservé à l''admin du groupe' USING ERRCODE = '42501';
  END IF;
  UPDATE public.groups SET invite_code = replace(gen_random_uuid()::text, '-', '')
  WHERE id = gid
  RETURNING invite_code INTO new_code;
  RETURN new_code;
END;
$$;

-- Aperçu pour la page /rejoindre/[code] : nom du groupe et nombre de membres, seulement pour
-- qui a le code (un non-membre ne peut pas lire `groups`). Aucune ligne si le code est faux.
CREATE OR REPLACE FUNCTION public.group_invite_preview(code text)
RETURNS TABLE (group_id uuid, name text, member_count integer, already_member boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT g.id, g.name,
    (SELECT count(*)::integer FROM public.group_members m WHERE m.group_id = g.id),
    public.is_group_member(g.id)
  FROM public.groups g
  WHERE (SELECT auth.uid()) IS NOT NULL AND g.invite_code = lower(trim(code));
$$;

CREATE OR REPLACE FUNCTION public.join_group_by_code(code text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  gid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  SELECT g.id INTO gid FROM public.groups g WHERE g.invite_code = lower(trim(code));
  IF gid IS NULL THEN
    RAISE EXCEPTION 'Code d''invitation invalide' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (gid, uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN gid;
END;
$$;


-- ─── Quitter / retirer : jamais de groupe sans admin ──────────────────────────────────────
-- Règle choisie : quand le dernier admin part (ou est retiré), le membre le plus ancien
-- devient admin ; quand le dernier membre part, le groupe est supprimé (avec ses lieux
-- favoris et ses plans). Rétrograder le dernier admin en simple membre est refusé.
CREATE OR REPLACE FUNCTION public.handle_member_removed()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.groups g WHERE g.id = OLD.group_id) THEN
    RETURN NULL; -- groupe en cours de suppression (cascade)
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.group_members m WHERE m.group_id = OLD.group_id) THEN
    DELETE FROM public.groups WHERE id = OLD.group_id;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.group_members m WHERE m.group_id = OLD.group_id AND m.role = 'admin'
  ) THEN
    UPDATE public.group_members SET role = 'admin'
    WHERE group_id = OLD.group_id AND user_id = (
      SELECT m.user_id FROM public.group_members m
      WHERE m.group_id = OLD.group_id
      ORDER BY m.joined_at, m.user_id
      LIMIT 1
    );
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_group_member_removed ON public.group_members;

CREATE TRIGGER on_group_member_removed
  AFTER DELETE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_member_removed();

CREATE OR REPLACE FUNCTION public.ensure_group_has_admin()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.group_members m WHERE m.group_id = NEW.group_id AND m.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Le groupe doit garder au moins un admin' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_group_admin_demoted ON public.group_members;

CREATE TRIGGER on_group_admin_demoted
  AFTER UPDATE OF role ON public.group_members
  FOR EACH ROW WHEN (OLD.role = 'admin' AND NEW.role <> 'admin')
  EXECUTE FUNCTION public.ensure_group_has_admin();


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
-- Supabase donne par défaut EXECUTE à anon sur les nouvelles fonctions du schéma public :
-- on le retire explicitement (en plus de PUBLIC).
REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid), public.create_group(text),
  public.regenerate_invite_code(uuid), public.group_invite_preview(text),
  public.join_group_by_code(text), public.handle_member_removed(),
  public.ensure_group_has_admin(), public.touch_updated_at() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid), public.create_group(text),
  public.regenerate_invite_code(uuid), public.group_invite_preview(text),
  public.join_group_by_code(text) TO authenticated;

-- ─── Migration 0007_review_kick_new_code ─────────────────────────────────────────────

-- Migration de la revue sécurité (segment 10).
--
-- Faille corrigée : un membre retiré du groupe par un admin pouvait revenir aussitôt avec le
-- même lien d'invitation (tous les membres voient le lien), sans que personne ne le remarque,
-- et relire l'horaire et les lieux des membres. Maintenant, quand un membre est retiré par
-- QUELQU'UN D'AUTRE, le code d'invitation est remplacé : l'ancien lien cesse de marcher.
-- Rien ne change quand on quitte soi-même le groupe, ni à la suppression d'un compte (pas de
-- session : auth.uid() est nul).
CREATE OR REPLACE FUNCTION public.handle_member_removed()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.groups g WHERE g.id = OLD.group_id) THEN
    RETURN NULL; -- groupe en cours de suppression (cascade)
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.group_members m WHERE m.group_id = OLD.group_id) THEN
    DELETE FROM public.groups WHERE id = OLD.group_id;
    RETURN NULL;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.group_members m WHERE m.group_id = OLD.group_id AND m.role = 'admin'
  ) THEN
    UPDATE public.group_members SET role = 'admin'
    WHERE group_id = OLD.group_id AND user_id = (
      SELECT m.user_id FROM public.group_members m
      WHERE m.group_id = OLD.group_id
      ORDER BY m.joined_at, m.user_id
      LIMIT 1
    );
  END IF;
  -- Retiré par un admin (et pas parti de lui-même) : nouveau code d'invitation.
  IF (SELECT auth.uid()) IS NOT NULL AND OLD.user_id <> (SELECT auth.uid()) THEN
    UPDATE public.groups SET invite_code = replace(gen_random_uuid()::text, '-', '')
    WHERE id = OLD.group_id;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_member_removed() FROM PUBLIC, anon;

-- ─── Migration 0008_review_row_limits ────────────────────────────────────────────────

-- Migration de la revue sécurité (segment 11).
--
-- Faille corrigée : aucune limite sur le nombre de lieux et de blocs d'horaire. Avec la clé
-- anon (publique) et son jeton, une personne pouvait en créer des dizaines de milliers par
-- l'API REST. Les membres de ses groupes les chargent ensuite à chaque visite de la page du
-- groupe et à chaque recherche de moments. Les limites sont très au-dessus d'un usage normal
-- (un horaire de cégep : 20 à 40 blocs, quelques lieux).
CREATE OR REPLACE FUNCTION public.enforce_row_limits()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME = 'busy_blocks' THEN
    IF (SELECT count(*) FROM public.busy_blocks b WHERE b.owner_id = NEW.owner_id) >= 1000 THEN
      RAISE EXCEPTION 'Trop de blocs dans l''horaire (1000 au maximum)' USING ERRCODE = '54000';
    END IF;
  ELSIF TG_TABLE_NAME = 'places' THEN
    IF TG_OP = 'INSERT'
      AND (SELECT count(*) FROM public.places p WHERE p.owner_id = NEW.owner_id) >= 200 THEN
      RAISE EXCEPTION 'Trop de lieux (200 au maximum)' USING ERRCODE = '54000';
    END IF;
    IF NEW.group_id IS NOT NULL
      AND (TG_OP = 'INSERT' OR OLD.group_id IS DISTINCT FROM NEW.group_id)
      AND (SELECT count(*) FROM public.places p WHERE p.group_id = NEW.group_id) >= 100 THEN
      RAISE EXCEPTION 'Trop de lieux dans ce groupe (100 au maximum)' USING ERRCODE = '54000';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS busy_blocks_row_limit ON public.busy_blocks;

CREATE TRIGGER busy_blocks_row_limit
  BEFORE INSERT ON public.busy_blocks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limits();

DROP TRIGGER IF EXISTS places_row_limit ON public.places;

CREATE TRIGGER places_row_limit
  BEFORE INSERT OR UPDATE OF group_id ON public.places
  FOR EACH ROW EXECUTE FUNCTION public.enforce_row_limits();

REVOKE EXECUTE ON FUNCTION public.enforce_row_limits() FROM PUBLIC, anon;

-- ─── Migration 0009_segment12_meetup_invites ─────────────────────────────────────────

-- Segment 12 : proposer un moment au groupe. Début généré par drizzle-kit (colonnes, table
-- plan_invitees, contraintes ; NOT VALID ajouté là où d'anciennes lignes pourraient ne pas
-- respecter la règle), suite écrite à la main (droits, RLS, fonctions, triggers).
--
-- La valeur 'meetup' est ajoutée au type block_source dans cette même transaction : Postgres
-- interdit de l'utiliser avant le COMMIT. Les contraintes et politiques la comparent donc en
-- texte (source::text), et seules des fonctions plpgsql (lues à leur première exécution)
-- l'écrivent.
ALTER TYPE "public"."block_source" ADD VALUE 'meetup';
CREATE TABLE "plan_invitees" (
	"plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "plan_invitees_plan_id_user_id_pk" PRIMARY KEY("plan_id","user_id")
);

ALTER TABLE "busy_blocks" ADD COLUMN "meetup_plan_id" uuid;
ALTER TABLE "meetup_plans" ADD COLUMN "title" text DEFAULT '' NOT NULL;
ALTER TABLE "meetup_plans" ADD COLUMN "location" text DEFAULT '' NOT NULL;
ALTER TABLE "plan_invitees" ADD CONSTRAINT "plan_invitees_plan_id_meetup_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."meetup_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "plan_invitees" ADD CONSTRAINT "plan_invitees_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "plan_invitees_user_idx" ON "plan_invitees" USING btree ("user_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_meetup_plan_id_meetup_plans_id_fk" FOREIGN KEY ("meetup_plan_id") REFERENCES "public"."meetup_plans"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "busy_blocks_meetup_plan_owner_key" ON "busy_blocks" USING btree ("meetup_plan_id","owner_id");
CREATE INDEX "meetup_plans_created_by_idx" ON "meetup_plans" USING btree ("created_by");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_meetup_link" CHECK (("busy_blocks"."source"::text = 'meetup') = ("busy_blocks"."meetup_plan_id" is not null));
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_title_length" CHECK (length("meetup_plans"."title") <= 80);
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_location_length" CHECK (length("meetup_plans"."location") <= 100);
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_max_duration" CHECK ("meetup_plans"."ends_at" - "meetup_plans"."starts_at" <= interval '12 hours') NOT VALID;
ALTER TABLE "plan_votes" ADD CONSTRAINT "plan_votes_yes_no" CHECK ("plan_votes"."vote" <> 'maybe') NOT VALID;


-- ─── Plans, invités et réponses : lecture seule pour l'app, écriture par fonctions ──────────
-- Avant : on insérait directement dans meetup_plans et plan_votes (n'importe quel membre votait
-- sur n'importe quel plan). Maintenant tout passe par propose_meetup, respond_to_meetup et
-- cancel_meetup (SECURITY DEFINER) qui vérifient : membre du groupe, invité, créateur, limites.
-- Supabase donne par défaut tous les droits sur une nouvelle table à anon et authenticated :
-- on les retire explicitement.
REVOKE ALL ON public.plan_invitees FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.plan_invitees TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.meetup_plans, public.plan_votes FROM authenticated;

DROP POLICY meetup_plans_insert ON public.meetup_plans;

DROP POLICY meetup_plans_update ON public.meetup_plans;

DROP POLICY meetup_plans_delete ON public.meetup_plans;

DROP POLICY plan_votes_insert ON public.plan_votes;

DROP POLICY plan_votes_update ON public.plan_votes;

DROP POLICY plan_votes_delete ON public.plan_votes;

ALTER TABLE public.plan_invitees ENABLE ROW LEVEL SECURITY;

-- Tous les membres du groupe voient qui est invité (comme les plans et les réponses).
CREATE POLICY plan_invitees_select ON public.plan_invitees FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meetup_plans p
      WHERE p.id = plan_id AND public.is_group_member(p.group_id)
    )
  );


-- ─── Blocs « plan » dans l'horaire ─────────────────────────────────────────────────────────
-- Un bloc lié à un plan (meetup_plan_id) n'est créé et retiré que par les fonctions des plans :
-- la personne ne peut pas écrire meetup_plan_id (droits par colonne), ni modifier ou
-- supprimer ce bloc directement (elle refuse le plan à la place). La contrainte
-- busy_blocks_meetup_link empêche aussi d'écrire source = 'meetup' sans plan.
REVOKE INSERT, UPDATE ON public.busy_blocks FROM authenticated;

GRANT INSERT (id, owner_id, title, place_id, start_time, end_time, weekday, valid_from,
  valid_until, source) ON public.busy_blocks TO authenticated;

GRANT UPDATE (title, place_id, start_time, end_time, weekday, valid_from, valid_until)
  ON public.busy_blocks TO authenticated;

DROP POLICY busy_blocks_update ON public.busy_blocks;

CREATE POLICY busy_blocks_update ON public.busy_blocks FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND meetup_plan_id IS NULL)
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
  USING (owner_id = (SELECT auth.uid()) AND meetup_plan_id IS NULL);


-- ─── Fonctions ─────────────────────────────────────────────────────────────────────────────
-- Ajoute à l'horaire de `uid` le bloc ponctuel du plan `pid` (heures locales America/Toronto,
-- comme les autres blocs). Même s'il chevauche d'autres blocs. La limite de 1000 blocs
-- (trigger busy_blocks_row_limit, migration 0008) s'applique. Fonction interne : personne ne
-- peut l'appeler directement.
CREATE OR REPLACE FUNCTION public.add_meetup_block(pid uuid, uid uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  plan public.meetup_plans%ROWTYPE;
  local_start timestamp;
  local_end timestamp;
BEGIN
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = pid;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  local_start := plan.starts_at AT TIME ZONE 'America/Toronto';
  local_end := plan.ends_at AT TIME ZONE 'America/Toronto';
  INSERT INTO public.busy_blocks (owner_id, title, place_id, start_time, end_time, weekday,
    valid_from, valid_until, source, meetup_plan_id)
  VALUES (
    uid,
    left(coalesce(nullif(trim(plan.title), ''), 'Plan de groupe'), 100),
    plan.place_id,
    local_start::time,
    -- Le plan finit le même jour, ou pile à minuit (propose_meetup le vérifie).
    CASE WHEN local_end::date = local_start::date THEN local_end::time ELSE '24:00'::time END,
    NULL,
    local_start::date,
    local_start::date,
    'meetup',
    pid
  )
  ON CONFLICT (meetup_plan_id, owner_id) DO NOTHING;
END;
$$;

-- Propose un moment au groupe. `p_invitees` nul = tout le groupe (membres actuels) ; sinon les
-- membres choisis (le créateur est toujours ajouté). Le créateur a accepté d'office : le bloc
-- est ajouté à son horaire. Renvoie l'identifiant du plan.
CREATE OR REPLACE FUNCTION public.propose_meetup(
  p_group uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_title text,
  p_place uuid DEFAULT NULL,
  p_location text DEFAULT '',
  p_invitees uuid[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  clean_title text := trim(coalesce(p_title, ''));
  clean_location text := trim(coalesce(p_location, ''));
  local_start timestamp;
  local_end timestamp;
  invited uuid[];
  pid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_group IS NULL OR NOT public.is_group_member(p_group) THEN
    RAISE EXCEPTION 'Groupe introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF length(clean_title) = 0 OR length(clean_title) > 80 THEN
    RAISE EXCEPTION 'Le titre doit avoir de 1 à 80 caractères.' USING ERRCODE = '22023';
  END IF;
  IF length(clean_location) > 100 THEN
    RAISE EXCEPTION 'Le lieu doit avoir au plus 100 caractères.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at IS NULL OR p_ends_at IS NULL OR p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'L''heure de fin doit suivre l''heure de début.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at <= now() THEN
    RAISE EXCEPTION 'Ce moment est déjà commencé ou passé.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at > now() + interval '365 days' THEN
    RAISE EXCEPTION 'Propose un moment dans la prochaine année.' USING ERRCODE = '22023';
  END IF;
  IF p_ends_at - p_starts_at < interval '15 minutes'
    OR p_ends_at - p_starts_at > interval '12 hours' THEN
    RAISE EXCEPTION 'Un plan dure de 15 minutes à 12 heures.' USING ERRCODE = '22023';
  END IF;
  local_start := p_starts_at AT TIME ZONE 'America/Toronto';
  local_end := p_ends_at AT TIME ZONE 'America/Toronto';
  IF local_end::date <> local_start::date
    AND NOT (local_end::date = local_start::date + 1 AND local_end::time = '00:00') THEN
    RAISE EXCEPTION 'Un plan finit le même jour (au plus tard à minuit).' USING ERRCODE = '22023';
  END IF;
  -- Lieu : un lieu d'un membre du groupe, ou un favori de CE groupe (pas d'un autre).
  IF p_place IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.places pl
    JOIN public.group_members gm ON gm.user_id = pl.owner_id AND gm.group_id = p_group
    WHERE pl.id = p_place AND (pl.group_id IS NULL OR pl.group_id = p_group)
  ) THEN
    RAISE EXCEPTION 'Lieu introuvable dans ce groupe.' USING ERRCODE = '22023';
  END IF;

  -- Limites contre l'abus (chaque plan apparaît chez tous les membres du groupe).
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.created_by = uid
        AND m.created_at > now() - interval '24 hours') >= 10 THEN
    RAISE EXCEPTION 'Tu as déjà proposé 10 moments dans ce groupe aujourd''hui. Réessaie demain.'
      USING ERRCODE = '54000';
  END IF;
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.created_at > now() - interval '24 hours') >= 30 THEN
    RAISE EXCEPTION 'Ce groupe a déjà reçu 30 propositions aujourd''hui. Réessaie demain.'
      USING ERRCODE = '54000';
  END IF;
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.status = 'proposed' AND m.ends_at > now()) >= 50 THEN
    RAISE EXCEPTION 'Ce groupe a déjà 50 plans à venir. Annule-en avant d''en proposer d''autres.'
      USING ERRCODE = '54000';
  END IF;

  IF p_invitees IS NULL THEN
    SELECT array_agg(gm.user_id) INTO invited
    FROM public.group_members gm WHERE gm.group_id = p_group;
  ELSE
    IF cardinality(p_invitees) > 100 THEN
      RAISE EXCEPTION 'Trop de personnes invitées.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(p_invitees) AS i(id)
      WHERE i.id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.group_members gm WHERE gm.group_id = p_group AND gm.user_id = i.id
      )
    ) THEN
      RAISE EXCEPTION 'On ne peut inviter que des membres du groupe.' USING ERRCODE = '22023';
    END IF;
    SELECT array_agg(DISTINCT x) INTO invited FROM unnest(p_invitees || uid) AS u(x);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM unnest(invited) AS u(x) WHERE x <> uid) THEN
    RAISE EXCEPTION 'Choisis au moins une autre personne du groupe.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.meetup_plans (group_id, place_id, title, location, starts_at, ends_at,
    status, created_by)
  VALUES (p_group, p_place, clean_title, clean_location, p_starts_at, p_ends_at, 'proposed', uid)
  RETURNING id INTO pid;
  INSERT INTO public.plan_invitees (plan_id, user_id)
  SELECT pid, x FROM unnest(invited) AS u(x);
  INSERT INTO public.plan_votes (plan_id, user_id, vote) VALUES (pid, uid, 'yes');
  PERFORM public.add_meetup_block(pid, uid);
  RETURN pid;
END;
$$;

-- Un invité accepte (le bloc est ajouté à SON horaire, même s'il chevauche) ou refuse (le bloc
-- est retiré). On peut changer d'avis tant que le plan n'est pas fini ni annulé.
CREATE OR REPLACE FUNCTION public.respond_to_meetup(p_plan uuid, p_accept boolean)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_accept IS NULL THEN
    RAISE EXCEPTION 'Réponse invalide.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = p_plan FOR UPDATE;
  IF NOT FOUND OR NOT public.is_group_member(plan.group_id) THEN
    RAISE EXCEPTION 'Plan introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.plan_invitees i WHERE i.plan_id = p_plan AND i.user_id = uid
  ) THEN
    RAISE EXCEPTION 'Tu n''es pas invité·e à ce plan.' USING ERRCODE = '42501';
  END IF;
  IF plan.status = 'cancelled' THEN
    RAISE EXCEPTION 'Ce plan a été annulé.' USING ERRCODE = '22023';
  END IF;
  IF plan.ends_at <= now() THEN
    RAISE EXCEPTION 'Ce plan est passé.' USING ERRCODE = '22023';
  END IF;
  IF plan.created_by = uid AND NOT p_accept THEN
    RAISE EXCEPTION 'C''est ta proposition : annule-la plutôt.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.plan_votes (plan_id, user_id, vote)
  VALUES (p_plan, uid, CASE WHEN p_accept THEN 'yes' ELSE 'no' END::public.vote)
  ON CONFLICT (plan_id, user_id) DO UPDATE SET vote = EXCLUDED.vote;
  IF p_accept THEN
    PERFORM public.add_meetup_block(p_plan, uid);
  ELSE
    DELETE FROM public.busy_blocks b WHERE b.meetup_plan_id = p_plan AND b.owner_id = uid;
  END IF;
END;
$$;

-- Le créateur annule son plan : il reste visible (annulé) et son bloc est retiré de l'horaire
-- de tous ceux qui l'avaient accepté.
CREATE OR REPLACE FUNCTION public.cancel_meetup(p_plan uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = p_plan FOR UPDATE;
  IF NOT FOUND OR NOT public.is_group_member(plan.group_id) THEN
    RAISE EXCEPTION 'Plan introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF plan.created_by <> uid THEN
    RAISE EXCEPTION 'Seule la personne qui a proposé ce plan peut l''annuler.'
      USING ERRCODE = '42501';
  END IF;
  IF plan.status = 'cancelled' THEN
    RETURN;
  END IF;
  IF plan.ends_at <= now() THEN
    RAISE EXCEPTION 'Ce plan est passé.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.meetup_plans SET status = 'cancelled' WHERE id = p_plan;
  DELETE FROM public.busy_blocks b WHERE b.meetup_plan_id = p_plan;
END;
$$;

-- Quand quelqu'un quitte un groupe (ou en est retiré), il n'est plus invité à ses plans : ses
-- réponses et les blocs de ces plans dans son horaire sont retirés.
CREATE OR REPLACE FUNCTION public.handle_member_left_plans()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.busy_blocks b
  USING public.meetup_plans m
  WHERE b.meetup_plan_id = m.id AND m.group_id = OLD.group_id AND b.owner_id = OLD.user_id;
  DELETE FROM public.plan_votes v
  USING public.meetup_plans m
  WHERE v.plan_id = m.id AND m.group_id = OLD.group_id AND v.user_id = OLD.user_id;
  DELETE FROM public.plan_invitees i
  USING public.meetup_plans m
  WHERE i.plan_id = m.id AND m.group_id = OLD.group_id AND i.user_id = OLD.user_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_group_member_left_plans ON public.group_members;

CREATE TRIGGER on_group_member_left_plans
  AFTER DELETE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_member_left_plans();


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.add_meetup_block(uuid, uuid),
  public.propose_meetup(uuid, timestamptz, timestamptz, text, uuid, text, uuid[]),
  public.respond_to_meetup(uuid, boolean), public.cancel_meetup(uuid),
  public.handle_member_left_plans() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.propose_meetup(uuid, timestamptz, timestamptz, text, uuid, text, uuid[]),
  public.respond_to_meetup(uuid, boolean), public.cancel_meetup(uuid) TO authenticated;

-- ─── Migration 0010_review_plan_privacy ──────────────────────────────────────────────

-- Migration de la revue sécurité (segment 12).
--
-- 1. Caractères de contrôle dans le titre et le lieu d'un plan. Le formulaire les refuse, mais
--    propose_meetup (appelable directement avec la clé anon) les acceptait. Un retour chariot
--    seul (\r) dans le titre permettait d'ajouter des lignes au fichier .ics des autres
--    membres (rappel, invité, deuxième événement…). Mêmes règles que le formulaire ; NOT VALID :
--    les plans existants ne sont pas revérifiés.
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_title_chars" CHECK ("meetup_plans"."title" !~ '[\x01-\x08\x0b-\x1f\x7f-\x9f]') NOT VALID;
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_location_chars" CHECK ("meetup_plans"."location" !~ '[\x01-\x08\x0b-\x1f\x7f-\x9f]') NOT VALID;


-- 2. Le titre d'un plan sortait de son groupe. Accepter un plan ajoute un bloc portant le
--    titre du plan à l'horaire de la personne. Si elle montre ses titres (hide_block_titles
--    faux), group_busy_blocks montrait ce titre aux membres de ses AUTRES groupes, alors que
--    seuls les membres du groupe du plan peuvent le lire (ex. « Fête surprise pour Dan » vu
--    par Dan dans un autre groupe). Maintenant, dans un autre groupe, ce bloc s'affiche
--    « Occupé ». Rien ne change dans le groupe du plan ni pour les autres blocs.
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
  valid_until date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0011_segment13_study_planner ──────────────────────────────────────────

-- Segment 13 : planificateur d'étude (échéances, séances acceptées dans l'horaire) et
-- préférences d'étude du segment 14. Début généré par drizzle-kit (tables, colonnes,
-- contraintes ; NOT VALID ajouté là où d'anciennes lignes 'study' écrites par l'API REST
-- pourraient ne pas respecter la règle), suite écrite à la main (droits, RLS, triggers,
-- confidentialité des séances dans l'horaire du groupe).
--
-- Les séances PROPOSÉES ne sont jamais écrites : seules les séances acceptées deviennent des
-- blocs busy_blocks (source 'study', deadline_id, movable).
CREATE TYPE "public"."deadline_kind" AS ENUM('exam', 'assignment');
CREATE TABLE "deadlines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"kind" "deadline_kind" DEFAULT 'exam' NOT NULL,
	"course" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"estimated_hours" double precision,
	"difficulty" smallint DEFAULT 2 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deadlines_course_not_blank" CHECK (length(trim("deadlines"."course")) > 0),
	CONSTRAINT "deadlines_course_length" CHECK (length("deadlines"."course") <= 80),
	CONSTRAINT "deadlines_course_chars" CHECK ("deadlines"."course" !~ '[\x01-\x1f\x7f-\x9f]'),
	CONSTRAINT "deadlines_estimated_hours_range" CHECK ("deadlines"."estimated_hours" is null or ("deadlines"."estimated_hours" >= 0.5 and "deadlines"."estimated_hours" <= 60 and "deadlines"."estimated_hours" * 2 = floor("deadlines"."estimated_hours" * 2))),
	CONSTRAINT "deadlines_difficulty_range" CHECK ("deadlines"."difficulty" between 1 and 3),
	CONSTRAINT "deadlines_due_at_range" CHECK ("deadlines"."due_at" >= '2020-01-01' and "deadlines"."due_at" < '2100-01-01')
);

CREATE TABLE "study_preferences" (
	"owner_id" uuid PRIMARY KEY DEFAULT auth.uid() NOT NULL,
	"min_session_minutes" smallint DEFAULT 45 NOT NULL,
	"max_session_minutes" smallint DEFAULT 120 NOT NULL,
	"max_minutes_per_day" smallint DEFAULT 180 NOT NULL,
	"break_minutes" smallint DEFAULT 15 NOT NULL,
	"study_start" time DEFAULT '08:00' NOT NULL,
	"study_end" time DEFAULT '22:00' NOT NULL,
	"eve_cutoff" time DEFAULT '21:00',
	"keep_free_percent" smallint DEFAULT 30 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_preferences_min_session" CHECK ("study_preferences"."min_session_minutes" between 30 and 120 and "study_preferences"."min_session_minutes" % 15 = 0),
	CONSTRAINT "study_preferences_max_session" CHECK ("study_preferences"."max_session_minutes" between "study_preferences"."min_session_minutes" and 240 and "study_preferences"."max_session_minutes" % 15 = 0),
	CONSTRAINT "study_preferences_max_per_day" CHECK ("study_preferences"."max_minutes_per_day" between "study_preferences"."min_session_minutes" and 600 and "study_preferences"."max_minutes_per_day" % 15 = 0),
	CONSTRAINT "study_preferences_break" CHECK ("study_preferences"."break_minutes" between 0 and 60),
	CONSTRAINT "study_preferences_hours" CHECK ("study_preferences"."study_end" - "study_preferences"."study_start" >= make_interval(mins => "study_preferences"."min_session_minutes")),
	CONSTRAINT "study_preferences_keep_free" CHECK ("study_preferences"."keep_free_percent" between 0 and 90)
);

ALTER TABLE "busy_blocks" ADD COLUMN "deadline_id" uuid;
ALTER TABLE "busy_blocks" ADD COLUMN "movable" boolean DEFAULT false NOT NULL;
ALTER TABLE "deadlines" ADD CONSTRAINT "deadlines_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "study_preferences" ADD CONSTRAINT "study_preferences_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "deadlines_owner_idx" ON "deadlines" USING btree ("owner_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_deadline_id_deadlines_id_fk" FOREIGN KEY ("deadline_id") REFERENCES "public"."deadlines"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "busy_blocks_deadline_idx" ON "busy_blocks" USING btree ("deadline_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_study_link" CHECK (("busy_blocks"."source"::text = 'study') = ("busy_blocks"."deadline_id" is not null)) NOT VALID;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_study_one_off" CHECK ("busy_blocks"."source"::text <> 'study' or "busy_blocks"."weekday" is null) NOT VALID;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_movable_study" CHECK (not "busy_blocks"."movable" or "busy_blocks"."source"::text = 'study');


-- ─── Échéances et préférences : visibles et modifiables seulement par leur propriétaire ────
-- Supabase donne par défaut tous les droits sur une nouvelle table à anon et authenticated :
-- on les retire, puis on ne rend que le nécessaire (droits par colonne : owner_id et id ne se
-- modifient pas).
REVOKE ALL ON public.deadlines, public.study_preferences FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.deadlines, public.study_preferences TO authenticated;

GRANT INSERT (owner_id, kind, course, due_at, estimated_hours, difficulty)
  ON public.deadlines TO authenticated;

GRANT UPDATE (kind, course, due_at, estimated_hours, difficulty) ON public.deadlines TO authenticated;

GRANT INSERT (owner_id, min_session_minutes, max_session_minutes, max_minutes_per_day,
  break_minutes, study_start, study_end, eve_cutoff, keep_free_percent)
  ON public.study_preferences TO authenticated;

GRANT UPDATE (min_session_minutes, max_session_minutes, max_minutes_per_day, break_minutes,
  study_start, study_end, eve_cutoff, keep_free_percent)
  ON public.study_preferences TO authenticated;

ALTER TABLE public.deadlines ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.study_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY deadlines_select ON public.deadlines FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY deadlines_insert ON public.deadlines FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY deadlines_update ON public.deadlines FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY deadlines_delete ON public.deadlines FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY study_preferences_select ON public.study_preferences FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY study_preferences_insert ON public.study_preferences FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY study_preferences_update ON public.study_preferences FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY study_preferences_delete ON public.study_preferences FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP TRIGGER IF EXISTS study_preferences_touch ON public.study_preferences;

CREATE TRIGGER study_preferences_touch
  BEFORE UPDATE ON public.study_preferences
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


-- ─── Limites des échéances ─────────────────────────────────────────────────────────────────
-- Comme les lieux et les blocs (0008) : la clé anon est publique, on pourrait sinon créer des
-- milliers d'échéances par l'API REST (chacune est lue à chaque planification). La date est
-- revérifiée seulement quand elle change : on peut corriger le nom d'un examen passé.
CREATE OR REPLACE FUNCTION public.enforce_deadline_limits()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT'
    AND (SELECT count(*) FROM public.deadlines d WHERE d.owner_id = NEW.owner_id) >= 100 THEN
    RAISE EXCEPTION 'Trop d''examens et de travaux (100 au maximum). Supprime les anciens.'
      USING ERRCODE = '54000';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.due_at IS DISTINCT FROM OLD.due_at)
    AND (NEW.due_at < now() - interval '1 day' OR NEW.due_at > now() + interval '366 days') THEN
    RAISE EXCEPTION 'La date doit être dans l''année qui vient.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS deadlines_limits ON public.deadlines;

CREATE TRIGGER deadlines_limits
  BEFORE INSERT OR UPDATE ON public.deadlines
  FOR EACH ROW EXECUTE FUNCTION public.enforce_deadline_limits();


-- ─── Séances acceptées dans busy_blocks ────────────────────────────────────────────────────
-- deadline_id ne peut pointer que vers une échéance de la MÊME personne. La politique
-- d'insertion ne suffit pas : la clé étrangère est vérifiée sans RLS, on pourrait donc viser
-- l'échéance d'un autre (et, par la cascade, voir son bloc disparaître quand il la supprime).
CREATE OR REPLACE FUNCTION public.check_block_deadline_owner()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.deadline_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.deadlines d
    WHERE d.id = NEW.deadline_id AND d.owner_id = NEW.owner_id
  ) THEN
    RAISE EXCEPTION 'Échéance introuvable.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS busy_blocks_deadline_owner ON public.busy_blocks;

CREATE TRIGGER busy_blocks_deadline_owner
  BEFORE INSERT OR UPDATE OF deadline_id, owner_id ON public.busy_blocks
  FOR EACH ROW EXECUTE FUNCTION public.check_block_deadline_owner();

-- On écrit deadline_id et movable en créant une séance ; ensuite seul movable se modifie.
GRANT INSERT (deadline_id, movable) ON public.busy_blocks TO authenticated;

GRANT UPDATE (movable) ON public.busy_blocks TO authenticated;


-- ─── Confidentialité : une séance d'étude est toujours « Occupé » pour les autres ─────────
-- Le titre d'une séance contient le nom du cours, et les échéances sont privées : même si la
-- personne montre ses titres (hide_block_titles faux), les membres de ses groupes voient
-- « Occupé ». Le reste est inchangé (migration 0010).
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
  valid_until date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text = 'study'
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text = 'study' OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.enforce_deadline_limits(),
  public.check_block_deadline_owner() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0012_segment18_availability_slots ─────────────────────────────────────

-- Segment 18 (bonus) : disponibilités ponctuelles (« ce samedi, je suis libre de 13 h à
-- 18 h »). Début généré par drizzle-kit (table, contraintes), suite écrite à la main (droits,
-- RLS, limites, lecture par les membres des groupes).
CREATE TABLE "availability_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"day" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "availability_slots_time_order" CHECK ("availability_slots"."end_time" - "availability_slots"."start_time" >= interval '15 minutes'),
	CONSTRAINT "availability_slots_day_range" CHECK ("availability_slots"."day" >= '2020-01-01' and "availability_slots"."day" < '2100-01-01'),
	CONSTRAINT "availability_slots_note_length" CHECK (length("availability_slots"."note") <= 60),
	CONSTRAINT "availability_slots_note_chars" CHECK ("availability_slots"."note" !~ '[\x01-\x1f\x7f-\x9f]')
);

ALTER TABLE "availability_slots" ADD CONSTRAINT "availability_slots_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "availability_slots_owner_day_idx" ON "availability_slots" USING btree ("owner_id","day");


-- ─── Droits et RLS : seulement la personne elle-même ──────────────────────────────────────
-- Supabase donne par défaut tous les droits sur une nouvelle table à anon et authenticated :
-- on les retire, puis on ne rend que le nécessaire (droits par colonne : id, owner_id et
-- created_at ne se modifient pas).
REVOKE ALL ON public.availability_slots FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.availability_slots TO authenticated;

GRANT INSERT (owner_id, day, start_time, end_time, note) ON public.availability_slots TO authenticated;

GRANT UPDATE (day, start_time, end_time, note) ON public.availability_slots TO authenticated;

ALTER TABLE public.availability_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY availability_slots_select ON public.availability_slots FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY availability_slots_insert ON public.availability_slots FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY availability_slots_update ON public.availability_slots FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY availability_slots_delete ON public.availability_slots FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));


-- ─── Limites ───────────────────────────────────────────────────────────────────────────────
-- Comme les blocs et les échéances : la clé anon est publique, on pourrait sinon créer des
-- milliers de lignes par l'API REST (elles sont lues à chaque recherche des membres des
-- groupes). Seules les disponibilités à venir comptent (les passées ne sont plus lues par
-- group_availability_slots et ne bloquent pas). Le jour est revérifié seulement quand il change.
CREATE OR REPLACE FUNCTION public.enforce_availability_limits()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND (
    SELECT count(*) FROM public.availability_slots a
    WHERE a.owner_id = NEW.owner_id AND a.day >= current_date - 1
  ) >= 100 THEN
    RAISE EXCEPTION 'Trop de disponibilités (100 au maximum). Supprime les anciennes.'
      USING ERRCODE = '54000';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.day IS DISTINCT FROM OLD.day)
    AND (NEW.day < current_date - 1 OR NEW.day > current_date + 366) THEN
    RAISE EXCEPTION 'Le jour doit être dans l''année qui vient.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS availability_slots_limits ON public.availability_slots;

CREATE TRIGGER availability_slots_limits
  BEFORE INSERT OR UPDATE ON public.availability_slots
  FOR EACH ROW EXECUTE FUNCTION public.enforce_availability_limits();


-- ─── Lecture par les membres d'un groupe ──────────────────────────────────────────────────
-- Comme group_busy_blocks : seulement pour un membre du groupe, seulement les lignes des
-- membres, à partir d'hier. Jamais la note (privée).
CREATE OR REPLACE FUNCTION public.group_availability_slots(gid uuid)
RETURNS TABLE (
  id uuid,
  owner_id uuid,
  day date,
  start_time time,
  end_time time
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT a.id, a.owner_id, a.day, a.start_time, a.end_time
  FROM public.availability_slots a
  JOIN public.group_members m ON m.user_id = a.owner_id AND m.group_id = gid
  WHERE public.is_group_member(gid) AND a.day >= current_date - 1
  ORDER BY a.owner_id, a.day, a.start_time;
$$;


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.enforce_availability_limits()
  FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.group_availability_slots(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_availability_slots(uuid) TO authenticated;

-- ─── Migration 0013_review_availability_limit ────────────────────────────────────────

-- Migration de la revue sécurité (segment 18).
--
-- 18.1. La limite de 100 disponibilités à venir par personne n'était vérifiée qu'à l'ajout.
--       Une disponibilité passée ne compte plus ; en changeant son jour (UPDATE, permis par
--       l'API REST), on la ramenait dans l'année qui vient sans passer par la limite. En
--       ajoutant 100 disponibilités par jour puis en les ramenant, on en gardait autant qu'on
--       voulait, et chaque membre de ses groupes les chargeait (page du groupe, « Je suis libre
--       maintenant »). Maintenant, ramener une disponibilité passée compte comme un ajout.
--       Rien d'autre ne change : modifier une disponibilité à venir, ou la note d'une
--       disponibilité passée, reste permis même à 100.
CREATE OR REPLACE FUNCTION public.enforce_availability_limits()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF (TG_OP = 'INSERT' OR (OLD.day < current_date - 1 AND NEW.day >= current_date - 1)) AND (
    SELECT count(*) FROM public.availability_slots a
    WHERE a.owner_id = NEW.owner_id AND a.day >= current_date - 1
  ) >= 100 THEN
    RAISE EXCEPTION 'Trop de disponibilités (100 au maximum). Supprime les anciennes.'
      USING ERRCODE = '54000';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.day IS DISTINCT FROM OLD.day)
    AND (NEW.day < current_date - 1 OR NEW.day > current_date + 366) THEN
    RAISE EXCEPTION 'Le jour doit être dans l''année qui vient.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_availability_limits()
  FROM PUBLIC, anon, authenticated;

-- ─── Migration 0014_outlook_connector ────────────────────────────────────────────────

ALTER TYPE "public"."block_source" ADD VALUE 'outlook';
CREATE TABLE "outlook_connections" (
	"owner_id" uuid PRIMARY KEY DEFAULT auth.uid() NOT NULL,
	"account_email" text DEFAULT '' NOT NULL,
	"refresh_token_enc" text NOT NULL,
	"calendar_id" text,
	"calendar_name" text DEFAULT '' NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"last_sync_error" text DEFAULT '' NOT NULL,
	"sync_started_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outlook_connections_email_length" CHECK (length("outlook_connections"."account_email") <= 320),
	CONSTRAINT "outlook_connections_token_length" CHECK (length("outlook_connections"."refresh_token_enc") between 1 and 16000),
	CONSTRAINT "outlook_connections_calendar_id_length" CHECK ("outlook_connections"."calendar_id" is null or length("outlook_connections"."calendar_id") between 1 and 1024),
	CONSTRAINT "outlook_connections_calendar_name_length" CHECK (length("outlook_connections"."calendar_name") <= 255),
	CONSTRAINT "outlook_connections_error_length" CHECK (length("outlook_connections"."last_sync_error") <= 300)
);

ALTER TABLE "outlook_connections" ADD CONSTRAINT "outlook_connections_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_outlook_one_off" CHECK ("busy_blocks"."source"::text <> 'outlook' or ("busy_blocks"."weekday" is null and "busy_blocks"."place_id" is null));

-- ─── Connecteur Outlook : droits et RLS ───────────────────────────────────────────────────
-- Une connexion Outlook n'est visible et modifiable que par la personne elle-même. Les membres
-- de ses groupes ne voient JAMAIS cette table : seulement les blocs « Occupé » qui en sont
-- tirés (busy_blocks, source 'outlook'). Le jeton est chiffré par le serveur de l'app (clé
-- OUTLOOK_TOKEN_KEY, jamais dans la BD) : même lu par l'API REST, il est inutilisable.
REVOKE ALL ON public.outlook_connections FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.outlook_connections TO authenticated;

GRANT INSERT (owner_id, account_email, refresh_token_enc, calendar_id, calendar_name)
  ON public.outlook_connections TO authenticated;

GRANT UPDATE (account_email, refresh_token_enc, calendar_id, calendar_name, last_attempt_at,
  last_synced_at, last_sync_error, sync_started_at) ON public.outlook_connections TO authenticated;

ALTER TABLE public.outlook_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY outlook_connections_select ON public.outlook_connections FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY outlook_connections_insert ON public.outlook_connections FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY outlook_connections_update ON public.outlook_connections FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY outlook_connections_delete ON public.outlook_connections FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));


-- ─── Blocs Outlook : lecture seule pour la personne ───────────────────────────────────────
-- Les blocs 'outlook' ne s'écrivent que par replace_outlook_blocks et ne se retirent que par
-- elle ou disconnect_outlook : la personne ne peut pas les modifier ni les supprimer un à un
-- (ils reviendraient à la synchro suivante). Comparaison en texte : la valeur 'outlook' est
-- ajoutée dans la même transaction.
DROP POLICY busy_blocks_update ON public.busy_blocks;

CREATE POLICY busy_blocks_update ON public.busy_blocks FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND meetup_plan_id IS NULL AND source::text <> 'outlook')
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
  USING (owner_id = (SELECT auth.uid()) AND meetup_plan_id IS NULL AND source::text <> 'outlook');

-- On ne peut pas non plus créer un bloc 'outlook' à la main (seulement par la fonction).
DROP POLICY busy_blocks_insert ON public.busy_blocks;

CREATE POLICY busy_blocks_insert ON public.busy_blocks FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND source::text <> 'outlook'
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );


-- ─── Fonctions ─────────────────────────────────────────────────────────────────────────────
-- Remplace TOUS les blocs Outlook de la personne connectée par `p_blocks` (tableau JSON de
-- {"day": "yyyy-MM-dd", "start": "HH:mm", "end": "HH:mm"}), en une transaction : si un bloc
-- est refusé, les anciens restent. Titre fixe « Outlook », aucun lieu : on ne garde jamais le
-- titre, le lieu ni les participants des événements. Les contraintes de busy_blocks et la
-- limite de 1000 blocs (trigger busy_blocks_row_limit) s'appliquent.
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
  SELECT uid, 'Outlook', NULL, (e->>'start')::time, (e->>'end')::time, NULL,
    (e->>'day')::date, NULL, 'outlook'::public.block_source
  FROM jsonb_array_elements(p_blocks) AS e;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

-- Déconnexion : retire les blocs Outlook ET la connexion (le jeton chiffré), en une fois.
CREATE OR REPLACE FUNCTION public.disconnect_outlook()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.owner_id = uid AND b.source::text = 'outlook';
  DELETE FROM public.outlook_connections c WHERE c.owner_id = uid;
END;
$$;

-- Réserve une synchronisation pour la personne connectée et renvoie de quoi la faire.
-- `p_min_minutes` : délai minimal depuis le dernier essai (15 automatique, 1 bouton), au
-- moins 1. Statut : 'none' (pas connecté), 'recent' (trop tôt), 'busy' (une autre synchro
-- est en cours depuis moins de 2 min) ou 'ok' (réservée : le verrou est posé).
CREATE OR REPLACE FUNCTION public.claim_outlook_sync(p_min_minutes integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
  c public.outlook_connections;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO c FROM public.outlook_connections oc WHERE oc.owner_id = uid FOR UPDATE;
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
  UPDATE public.outlook_connections oc
    SET sync_started_at = now(), last_attempt_at = now()
    WHERE oc.owner_id = uid;
  RETURN jsonb_build_object('status', 'ok', 'refresh_token_enc', c.refresh_token_enc,
    'calendar_id', c.calendar_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.disconnect_outlook(),
  public.claim_outlook_sync(integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.replace_outlook_blocks(jsonb), public.disconnect_outlook(),
  public.claim_outlook_sync(integer) TO authenticated;


-- ─── Confidentialité : un bloc Outlook est toujours « Occupé » pour les autres ────────────
-- Même si la personne montre ses titres (hide_block_titles faux). Le reste est inchangé
-- (migration 0011).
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
  valid_until date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook')
        OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0015_custom_recurrence ────────────────────────────────────────────────

ALTER TABLE "busy_blocks" DROP CONSTRAINT "busy_blocks_validity_span";
ALTER TABLE "busy_blocks" DROP CONSTRAINT "busy_blocks_one_off_has_day";
ALTER TABLE "busy_blocks" ADD COLUMN "repeat_unit" text;
ALTER TABLE "busy_blocks" ADD COLUMN "repeat_every" smallint DEFAULT 1 NOT NULL;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_repeat_every_range" CHECK ("busy_blocks"."repeat_every" between 1 and 99);
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_repeat_shape" CHECK (("busy_blocks"."repeat_unit" is null and "busy_blocks"."repeat_every" = 1) or ("busy_blocks"."repeat_unit" is not null and (("busy_blocks"."repeat_unit" = 'week' and "busy_blocks"."weekday" is not null and "busy_blocks"."valid_from" is not null) or ("busy_blocks"."repeat_unit" in ('day', 'month', 'year') and "busy_blocks"."weekday" is null and "busy_blocks"."valid_from" is not null))));
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_repeat_manual" CHECK ("busy_blocks"."repeat_unit" is null or "busy_blocks"."source"::text = 'manual');
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_validity_span" CHECK ("busy_blocks"."valid_from" is null or "busy_blocks"."valid_until" is null or "busy_blocks"."valid_until" - "busy_blocks"."valid_from" < (case when "busy_blocks"."repeat_unit" is null then 366 else 3660 end)) NOT VALID;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_one_off_has_day" CHECK ("busy_blocks"."weekday" is not null or "busy_blocks"."repeat_unit" is not null or ("busy_blocks"."valid_from" is not null and ("busy_blocks"."valid_until" is null or "busy_blocks"."valid_until" = "busy_blocks"."valid_from")));

-- ─── Story 2 : répétition personnalisée (« tous les X jours / semaines / mois / ans ») ────
-- Droits par colonne (migration 0009) : la personne peut écrire la répétition de ses blocs.
GRANT INSERT (repeat_unit, repeat_every), UPDATE (repeat_unit, repeat_every)
  ON public.busy_blocks TO authenticated;


-- L'horaire du groupe renvoie aussi la répétition (sinon un bloc « toutes les 2 semaines »
-- compterait chaque semaine pour les autres). Le type de retour change : on recrée la
-- fonction. Le reste est inchangé (migration 0014).
DROP FUNCTION public.group_busy_blocks(uuid);

CREATE FUNCTION public.group_busy_blocks(gid uuid)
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
  repeat_every smallint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook')
        OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until,
    b.repeat_unit,
    b.repeat_every
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0016_review_repeat_weight ─────────────────────────────────────────────

-- Migration de la revue sécurité (story 2, répétition personnalisée).
--
-- 1. Un bloc « tous les jours » compte pour 7 dans la limite de 1000 blocs (migration 0008).
--    La limite comptait les lignes. Un bloc hebdomadaire revient une fois par semaine, mais un
--    bloc « tous les jours » revient 7 fois : 1000 blocs « tous les jours » donnaient
--    7000 blocs par semaine à déplier pour chaque membre de ses groupes (recherche de moments,
--    « Je suis libre maintenant », 2,6 s → 6,6 s). Maintenant, un bloc « tous les X jours »
--    compte pour ceil(7 / X) : au plus 1000 blocs par semaine, comme avant. Sans bloc
--    « tous les jours », rien ne change (tous les poids valent 1).
CREATE OR REPLACE FUNCTION public.busy_block_weight(unit text, every integer)
RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT CASE WHEN unit = 'day' THEN ceil(7.0 / greatest(coalesce(every, 1), 1))::integer ELSE 1 END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_repeat_weight()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  w integer := public.busy_block_weight(NEW.repeat_unit, NEW.repeat_every);
BEGIN
  IF TG_OP = 'UPDATE' AND w <= public.busy_block_weight(OLD.repeat_unit, OLD.repeat_every) THEN
    RETURN NEW;
  END IF;
  IF w + (
    SELECT coalesce(sum(public.busy_block_weight(b.repeat_unit, b.repeat_every)), 0)
    FROM public.busy_blocks b
    WHERE b.owner_id = NEW.owner_id AND (TG_OP = 'INSERT' OR b.id <> NEW.id)
  ) > 1000 THEN
    RAISE EXCEPTION 'Trop de blocs dans l''horaire (1000 au maximum ; un bloc « tous les jours » compte pour 7)'
      USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS busy_blocks_repeat_weight ON public.busy_blocks;

CREATE TRIGGER busy_blocks_repeat_weight
  BEFORE INSERT OR UPDATE OF repeat_unit, repeat_every ON public.busy_blocks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_repeat_weight();

REVOKE EXECUTE ON FUNCTION public.enforce_repeat_weight(), public.busy_block_weight(text, integer)
  FROM PUBLIC, anon, authenticated;

-- ─── Migration 0017_subscribed_calendars ─────────────────────────────────────────────

ALTER TYPE "public"."block_source" ADD VALUE 'subscription';
CREATE TABLE "calendar_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid DEFAULT auth.uid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"url" text,
	"outlook_calendar_id" text,
	"counts_as_busy" boolean NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"last_sync_error" text DEFAULT '' NOT NULL,
	"sync_started_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_subscriptions_kind" CHECK ("calendar_subscriptions"."kind" in ('ics', 'outlook')),
	CONSTRAINT "calendar_subscriptions_shape" CHECK (("calendar_subscriptions"."kind" = 'ics' and "calendar_subscriptions"."url" is not null and "calendar_subscriptions"."outlook_calendar_id" is null) or ("calendar_subscriptions"."kind" = 'outlook' and "calendar_subscriptions"."url" is null and "calendar_subscriptions"."outlook_calendar_id" is not null)),
	CONSTRAINT "calendar_subscriptions_url_format" CHECK ("calendar_subscriptions"."url" is null or (length("calendar_subscriptions"."url") <= 2000 and "calendar_subscriptions"."url" ~ '^https?://')),
	CONSTRAINT "calendar_subscriptions_outlook_id_length" CHECK ("calendar_subscriptions"."outlook_calendar_id" is null or length("calendar_subscriptions"."outlook_calendar_id") between 1 and 1024),
	CONSTRAINT "calendar_subscriptions_name_length" CHECK (length("calendar_subscriptions"."name") between 1 and 100),
	CONSTRAINT "calendar_subscriptions_error_length" CHECK (length("calendar_subscriptions"."last_sync_error") <= 300)
);

CREATE TABLE "subscription_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subscription_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"weekday" smallint,
	"valid_from" date NOT NULL,
	"valid_until" date,
	CONSTRAINT "subscription_events_time_order" CHECK ("subscription_events"."end_time" > "subscription_events"."start_time"),
	CONSTRAINT "subscription_events_weekday_range" CHECK ("subscription_events"."weekday" is null or "subscription_events"."weekday" between 1 and 7),
	CONSTRAINT "subscription_events_validity" CHECK ("subscription_events"."valid_until" is null or ("subscription_events"."valid_until" >= "subscription_events"."valid_from" and "subscription_events"."valid_until" - "subscription_events"."valid_from" < 366)),
	CONSTRAINT "subscription_events_one_off" CHECK ("subscription_events"."weekday" is not null or "subscription_events"."valid_until" is null or "subscription_events"."valid_until" = "subscription_events"."valid_from"),
	CONSTRAINT "subscription_events_title_length" CHECK (length("subscription_events"."title") <= 100)
);

ALTER TABLE "busy_blocks" ADD COLUMN "subscription_id" uuid;
ALTER TABLE "calendar_subscriptions" ADD CONSTRAINT "calendar_subscriptions_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "subscription_events" ADD CONSTRAINT "subscription_events_subscription_id_calendar_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."calendar_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "subscription_events" ADD CONSTRAINT "subscription_events_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "calendar_subscriptions_owner_idx" ON "calendar_subscriptions" USING btree ("owner_id");
CREATE UNIQUE INDEX "calendar_subscriptions_owner_url_key" ON "calendar_subscriptions" USING btree ("owner_id","url");
CREATE UNIQUE INDEX "calendar_subscriptions_owner_outlook_key" ON "calendar_subscriptions" USING btree ("owner_id","outlook_calendar_id");
CREATE INDEX "subscription_events_subscription_idx" ON "subscription_events" USING btree ("subscription_id");
CREATE INDEX "subscription_events_owner_idx" ON "subscription_events" USING btree ("owner_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_subscription_id_calendar_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."calendar_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "busy_blocks_subscription_idx" ON "busy_blocks" USING btree ("subscription_id");
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_subscription_link" CHECK (("busy_blocks"."source"::text = 'subscription') = ("busy_blocks"."subscription_id" is not null));
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_subscription_no_place" CHECK ("busy_blocks"."source"::text <> 'subscription' or "busy_blocks"."place_id" is null);

-- ─── Story 3 : calendriers en ligne abonnés ─────────────────────────────────────────────
-- Un calendrier abonné (lien iCalendar ou calendrier du compte Outlook) et ses événements ne
-- sont visibles que par la personne. Si elle a choisi « compte comme occupé », les
-- événements sont aussi copiés dans busy_blocks (source 'subscription') : les membres de ses
-- groupes n'y voient que « Occupé ». Sinon, ils restent dans subscription_events, affichés
-- dans son horaire seulement, et ne bloquent rien.
--
-- Personne ne modifie un abonnement directement : on l'ajoute (INSERT), on le retire
-- (DELETE : ses événements et ses blocs partent avec lui), et tout le reste passe par les
-- fonctions ci-dessous (synchro, « compte comme occupé »). L'adresse n'est lue que par le
-- serveur de l'app, qui la vérifie avant chaque téléchargement (pas d'adresse interne).
REVOKE ALL ON public.calendar_subscriptions, public.subscription_events
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.calendar_subscriptions TO authenticated;

GRANT INSERT (owner_id, kind, name, url, outlook_calendar_id, counts_as_busy)
  ON public.calendar_subscriptions TO authenticated;

GRANT SELECT ON public.subscription_events TO authenticated;

ALTER TABLE public.calendar_subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY calendar_subscriptions_select ON public.calendar_subscriptions FOR SELECT
  TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE POLICY calendar_subscriptions_insert ON public.calendar_subscriptions FOR INSERT
  TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY calendar_subscriptions_delete ON public.calendar_subscriptions FOR DELETE
  TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE POLICY subscription_events_select ON public.subscription_events FOR SELECT
  TO authenticated USING (owner_id = (SELECT auth.uid()));


-- Au plus 10 calendriers abonnés par personne.
CREATE OR REPLACE FUNCTION public.enforce_subscription_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF (SELECT count(*) FROM public.calendar_subscriptions s WHERE s.owner_id = NEW.owner_id) >= 10 THEN
    RAISE EXCEPTION 'Trop de calendriers abonnés (10 au maximum)' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER calendar_subscriptions_limit
  BEFORE INSERT ON public.calendar_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_limit();

REVOKE EXECUTE ON FUNCTION public.enforce_subscription_limit() FROM PUBLIC, anon, authenticated;


-- ─── Blocs d'abonnement : lecture seule pour la personne (comme Outlook) ──────────────────
-- Ils ne s'écrivent que par les fonctions ci-dessous et partent avec leur abonnement.
DROP POLICY busy_blocks_update ON public.busy_blocks;

CREATE POLICY busy_blocks_update ON public.busy_blocks FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND meetup_plan_id IS NULL
    AND source::text NOT IN ('outlook', 'subscription')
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
    AND source::text NOT IN ('outlook', 'subscription')
  );

DROP POLICY busy_blocks_insert ON public.busy_blocks;

CREATE POLICY busy_blocks_insert ON public.busy_blocks FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND source::text NOT IN ('outlook', 'subscription')
    AND (
      place_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.places p
        WHERE p.id = place_id AND p.owner_id = (SELECT auth.uid())
      )
    )
  );


-- ─── Fonctions ─────────────────────────────────────────────────────────────────────────────
-- Copie (ou retire) les événements d'un abonnement dans busy_blocks selon counts_as_busy.
-- Interne : appelée seulement par les fonctions ci-dessous.
CREATE OR REPLACE FUNCTION public.mirror_subscription_blocks(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.busy_blocks b WHERE b.subscription_id = p_id;
  INSERT INTO public.busy_blocks (owner_id, title, place_id, start_time, end_time, weekday,
    valid_from, valid_until, source, subscription_id)
  SELECT e.owner_id, e.title, NULL, e.start_time, e.end_time, e.weekday, e.valid_from,
    e.valid_until, 'subscription'::public.block_source, e.subscription_id
  FROM public.subscription_events e
  JOIN public.calendar_subscriptions s ON s.id = e.subscription_id
  WHERE e.subscription_id = p_id AND s.counts_as_busy
  ORDER BY e.valid_from, e.start_time;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mirror_subscription_blocks(uuid) FROM PUBLIC, anon, authenticated;


-- Réserve la synchronisation des abonnements de la personne connectée qui sont dus : dernier
-- essai il y a au moins `p_min_minutes` (360 automatique, 2 bouton ; au moins 1), et pas de
-- synchro en cours depuis moins de 2 min. `p_id` : un seul abonnement (bouton). Au plus 5 à
-- la fois. Renvoie un tableau JSON [{id, kind, url, outlook_calendar_id}] (vide : rien à faire).
CREATE OR REPLACE FUNCTION public.claim_subscription_syncs(p_min_minutes integer, p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
  result jsonb;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  WITH due AS (
    SELECT s.id FROM public.calendar_subscriptions s
    WHERE s.owner_id = uid
      AND (p_id IS NULL OR s.id = p_id)
      AND (s.sync_started_at IS NULL OR s.sync_started_at <= now() - interval '2 minutes')
      AND (s.last_attempt_at IS NULL OR s.last_attempt_at
        <= now() - make_interval(mins => greatest(coalesce(p_min_minutes, 360), 1)))
    ORDER BY s.last_attempt_at NULLS FIRST, s.created_at
    LIMIT 5
    FOR UPDATE
  ), claimed AS (
    UPDATE public.calendar_subscriptions s
      SET sync_started_at = now(), last_attempt_at = now()
      FROM due WHERE s.id = due.id
      RETURNING s.id, s.kind, s.url, s.outlook_calendar_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'url', c.url,
      'outlook_calendar_id', c.outlook_calendar_id)), '[]'::jsonb)
    INTO result FROM claimed c;
  RETURN result;
END;
$$;


-- Remplace les événements d'un abonnement de la personne par `p_events` (tableau JSON de
-- {"title", "start": "HH:mm", "end": "HH:mm", "weekday": 1-7 ou null, "from": "yyyy-MM-dd",
-- "until": "yyyy-MM-dd" ou null}), en une transaction : si un événement est refusé (ou si la
-- limite de 1000 blocs est dépassée), l'ancienne version reste. Note la synchro réussie.
CREATE OR REPLACE FUNCTION public.replace_subscription_events(p_id uuid, p_events jsonb)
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
  PERFORM 1 FROM public.calendar_subscriptions s
    WHERE s.id = p_id AND s.owner_id = uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Calendrier abonné introuvable.' USING ERRCODE = '42501';
  END IF;
  IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array' THEN
    RAISE EXCEPTION 'Événements invalides.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_events) > 300 THEN
    RAISE EXCEPTION 'Trop d''événements dans ce calendrier (300 au maximum)' USING ERRCODE = '54000';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.subscription_id = p_id;
  DELETE FROM public.subscription_events e WHERE e.subscription_id = p_id;
  INSERT INTO public.subscription_events (subscription_id, owner_id, title, start_time,
    end_time, weekday, valid_from, valid_until)
  SELECT p_id, uid, left(coalesce(e->>'title', ''), 100), (e->>'start')::time,
    (e->>'end')::time, (e->>'weekday')::smallint, (e->>'from')::date, (e->>'until')::date
  FROM jsonb_array_elements(p_events) AS e;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM public.mirror_subscription_blocks(p_id);
  UPDATE public.calendar_subscriptions s
    SET last_synced_at = now(), last_sync_error = '', sync_started_at = NULL,
      last_attempt_at = coalesce(s.last_attempt_at, now())
    WHERE s.id = p_id;
  RETURN n;
END;
$$;


-- Synchro ratée (lien brisé, calendrier illisible…) : on garde la dernière version connue et
-- on note l'erreur, affichée à la personne.
CREATE OR REPLACE FUNCTION public.fail_subscription_sync(p_id uuid, p_error text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.calendar_subscriptions s
    SET last_sync_error = left(coalesce(nullif(p_error, ''), 'Synchronisation impossible.'), 300),
      sync_started_at = NULL
    WHERE s.id = p_id AND s.owner_id = uid;
END;
$$;


-- « Compte comme occupé » : change le choix et ajoute ou retire tout de suite les blocs.
CREATE OR REPLACE FUNCTION public.set_subscription_busy(p_id uuid, p_busy boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  IF p_busy IS NULL THEN
    RAISE EXCEPTION 'Choix invalide.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.calendar_subscriptions s SET counts_as_busy = p_busy
    WHERE s.id = p_id AND s.owner_id = uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Calendrier abonné introuvable.' USING ERRCODE = '42501';
  END IF;
  PERFORM public.mirror_subscription_blocks(p_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_subscription_syncs(integer, uuid),
  public.replace_subscription_events(uuid, jsonb), public.fail_subscription_sync(uuid, text),
  public.set_subscription_busy(uuid, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.claim_subscription_syncs(integer, uuid),
  public.replace_subscription_events(uuid, jsonb), public.fail_subscription_sync(uuid, text),
  public.set_subscription_busy(uuid, boolean) TO authenticated;


-- Déconnecter Outlook retire aussi les calendriers abonnés lus par Outlook (et leurs blocs).
-- Le reste est inchangé (migration 0014).
CREATE OR REPLACE FUNCTION public.disconnect_outlook()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.busy_blocks b WHERE b.owner_id = uid AND b.source::text = 'outlook';
  DELETE FROM public.calendar_subscriptions s WHERE s.owner_id = uid AND s.kind = 'outlook';
  DELETE FROM public.outlook_connections c WHERE c.owner_id = uid;
END;
$$;


-- ─── Confidentialité : un bloc d'abonnement est toujours « Occupé » pour les autres ───────
-- Même si la personne montre ses titres. Le reste est inchangé (migration 0015).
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
  repeat_every smallint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
        OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until,
    b.repeat_unit,
    b.repeat_every
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0018_story5_recurring_plans ───────────────────────────────────────────

-- Story 5 : plans récurrents partagés (« le gym tous les 2 jours avec Sam »). Début généré par
-- drizzle-kit (colonnes de répétition des plans ; les blocs « plan » peuvent maintenant se
-- répéter), suite écrite à la main (fonctions).
ALTER TABLE "busy_blocks" DROP CONSTRAINT "busy_blocks_repeat_manual";
ALTER TABLE "meetup_plans" ADD COLUMN "repeat_unit" text;
ALTER TABLE "meetup_plans" ADD COLUMN "repeat_every" smallint DEFAULT 1 NOT NULL;
ALTER TABLE "meetup_plans" ADD COLUMN "repeat_until" date;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_repeat_manual" CHECK ("busy_blocks"."repeat_unit" is null or "busy_blocks"."source"::text in ('manual', 'meetup'));
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_repeat_every_range" CHECK ("meetup_plans"."repeat_every" between 1 and 99);
ALTER TABLE "meetup_plans" ADD CONSTRAINT "meetup_plans_repeat_shape" CHECK (("meetup_plans"."repeat_unit" is null and "meetup_plans"."repeat_every" = 1 and "meetup_plans"."repeat_until" is null) or ("meetup_plans"."repeat_unit" is not null and "meetup_plans"."repeat_unit" in ('day', 'week', 'month', 'year')));

-- ─── Un plan est-il fini ? ─────────────────────────────────────────────────────────────────
-- Une seule fois : quand il est terminé. Récurrent : quand son dernier jour (repeat_until, heure
-- locale) est passé ; sans fin, jamais. Fonction interne.
CREATE OR REPLACE FUNCTION public.meetup_plan_over(p_ends_at timestamptz, p_unit text, p_until date)
RETURNS boolean
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_unit IS NULL THEN p_ends_at <= now()
    ELSE p_until IS NOT NULL AND p_until < (now() AT TIME ZONE 'America/Toronto')::date
  END;
$$;


-- ─── Bloc « plan » dans l'horaire ──────────────────────────────────────────────────────────
-- Comme avant (migration 0009), mais un plan récurrent donne UN bloc qui se répète (mêmes
-- colonnes que la répétition personnalisée de la story 2), ancré sur la première fois. Il
-- compte donc comme occupé partout (recherche de moments, « libre maintenant », étude). Un
-- bloc « tous les jours » compte pour 7 dans la limite de 1000 blocs (migration 0016).
CREATE OR REPLACE FUNCTION public.add_meetup_block(pid uuid, uid uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  plan public.meetup_plans%ROWTYPE;
  local_start timestamp;
  local_end timestamp;
BEGIN
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = pid;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  local_start := plan.starts_at AT TIME ZONE 'America/Toronto';
  local_end := plan.ends_at AT TIME ZONE 'America/Toronto';
  INSERT INTO public.busy_blocks (owner_id, title, place_id, start_time, end_time, weekday,
    valid_from, valid_until, source, meetup_plan_id, repeat_unit, repeat_every)
  VALUES (
    uid,
    left(coalesce(nullif(trim(plan.title), ''), 'Plan de groupe'), 100),
    plan.place_id,
    local_start::time,
    -- Le plan finit le même jour, ou pile à minuit (propose_meetup le vérifie).
    CASE WHEN local_end::date = local_start::date THEN local_end::time ELSE '24:00'::time END,
    -- Chaque semaine : le jour de semaine de la première fois (1 = lundi … 7 = dimanche).
    CASE WHEN plan.repeat_unit = 'week' THEN extract(isodow FROM local_start)::smallint END,
    local_start::date,
    CASE WHEN plan.repeat_unit IS NULL THEN local_start::date ELSE plan.repeat_until END,
    'meetup',
    pid,
    plan.repeat_unit,
    plan.repeat_every
  )
  ON CONFLICT (meetup_plan_id, owner_id) DO NOTHING;
END;
$$;


-- ─── Proposer un plan récurrent ────────────────────────────────────────────────────────────
-- Mêmes règles que propose_meetup (qui fait toutes ses vérifications et limites) pour la
-- première fois, puis « tous les X jours / semaines / mois / ans » jusqu'à `p_repeat_until`
-- (nul = sans fin ; au plus 10 ans après la première fois). Le créateur est inscrit d'office.
CREATE OR REPLACE FUNCTION public.propose_recurring_meetup(
  p_group uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_title text,
  p_repeat_unit text,
  p_repeat_every integer,
  p_repeat_until date DEFAULT NULL,
  p_place uuid DEFAULT NULL,
  p_location text DEFAULT '',
  p_invitees uuid[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  first_day date;
  pid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_repeat_unit IS NULL OR p_repeat_unit NOT IN ('day', 'week', 'month', 'year') THEN
    RAISE EXCEPTION 'Répétition invalide.' USING ERRCODE = '22023';
  END IF;
  IF p_repeat_every IS NULL OR p_repeat_every NOT BETWEEN 1 AND 99 THEN
    RAISE EXCEPTION 'La répétition va de 1 à 99.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at IS NOT NULL AND p_repeat_until IS NOT NULL THEN
    first_day := (p_starts_at AT TIME ZONE 'America/Toronto')::date;
    IF p_repeat_until < first_day OR p_repeat_until - first_day >= 3650 THEN
      RAISE EXCEPTION 'La fin doit être après la première fois (10 ans au plus).'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  pid := public.propose_meetup(p_group, p_starts_at, p_ends_at, p_title, p_place, p_location,
    p_invitees);
  UPDATE public.meetup_plans
  SET repeat_unit = p_repeat_unit, repeat_every = p_repeat_every, repeat_until = p_repeat_until
  WHERE id = pid;
  -- Le bloc du créateur a été ajouté sans répétition : on le remplace.
  DELETE FROM public.busy_blocks b WHERE b.meetup_plan_id = pid;
  PERFORM public.add_meetup_block(pid, uid);
  RETURN pid;
END;
$$;


-- ─── Répondre ──────────────────────────────────────────────────────────────────────────────
-- Comme avant (migration 0009). Un plan récurrent reste ouvert tant que sa série n'est pas
-- finie : on peut l'accepter (toute la série) ou le quitter (« Refuser ») à tout moment.
CREATE OR REPLACE FUNCTION public.respond_to_meetup(p_plan uuid, p_accept boolean)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_accept IS NULL THEN
    RAISE EXCEPTION 'Réponse invalide.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = p_plan FOR UPDATE;
  IF NOT FOUND OR NOT public.is_group_member(plan.group_id) THEN
    RAISE EXCEPTION 'Plan introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.plan_invitees i WHERE i.plan_id = p_plan AND i.user_id = uid
  ) THEN
    RAISE EXCEPTION 'Tu n''es pas invité·e à ce plan.' USING ERRCODE = '42501';
  END IF;
  IF plan.status = 'cancelled' THEN
    RAISE EXCEPTION 'Ce plan a été annulé.' USING ERRCODE = '22023';
  END IF;
  IF public.meetup_plan_over(plan.ends_at, plan.repeat_unit, plan.repeat_until) THEN
    RAISE EXCEPTION 'Ce plan est passé.' USING ERRCODE = '22023';
  END IF;
  IF plan.created_by = uid AND NOT p_accept THEN
    RAISE EXCEPTION 'C''est ta proposition : annule-la plutôt.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.plan_votes (plan_id, user_id, vote)
  VALUES (p_plan, uid, CASE WHEN p_accept THEN 'yes' ELSE 'no' END::public.vote)
  ON CONFLICT (plan_id, user_id) DO UPDATE SET vote = EXCLUDED.vote;
  IF p_accept THEN
    PERFORM public.add_meetup_block(p_plan, uid);
  ELSE
    DELETE FROM public.busy_blocks b WHERE b.meetup_plan_id = p_plan AND b.owner_id = uid;
  END IF;
END;
$$;


-- ─── Annuler un plan / arrêter une série ───────────────────────────────────────────────────
-- Comme avant (migration 0009) : le plan reste visible (annulé) et son bloc est retiré de
-- l'horaire de tous. Une série récurrente peut aussi être arrêtée par une personne qui l'a
-- acceptée (ex. les deux amis du gym), pas seulement par son créateur.
CREATE OR REPLACE FUNCTION public.cancel_meetup(p_plan uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = p_plan FOR UPDATE;
  IF NOT FOUND OR NOT public.is_group_member(plan.group_id) THEN
    RAISE EXCEPTION 'Plan introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF plan.created_by <> uid AND NOT (
    plan.repeat_unit IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.plan_votes v
      WHERE v.plan_id = p_plan AND v.user_id = uid AND v.vote = 'yes'
    )
  ) THEN
    IF plan.repeat_unit IS NOT NULL THEN
      RAISE EXCEPTION 'Seules les personnes inscrites à cette série peuvent l''arrêter.'
        USING ERRCODE = '42501';
    END IF;
    RAISE EXCEPTION 'Seule la personne qui a proposé ce plan peut l''annuler.'
      USING ERRCODE = '42501';
  END IF;
  IF plan.status = 'cancelled' THEN
    RETURN;
  END IF;
  IF public.meetup_plan_over(plan.ends_at, plan.repeat_unit, plan.repeat_until) THEN
    RAISE EXCEPTION 'Ce plan est passé.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.meetup_plans SET status = 'cancelled' WHERE id = p_plan;
  DELETE FROM public.busy_blocks b WHERE b.meetup_plan_id = p_plan;
END;
$$;


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.meetup_plan_over(timestamptz, text, date),
  public.add_meetup_block(uuid, uuid),
  public.propose_recurring_meetup(uuid, timestamptz, timestamptz, text, text, integer, date, uuid,
    text, uuid[]),
  public.respond_to_meetup(uuid, boolean), public.cancel_meetup(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.propose_recurring_meetup(uuid, timestamptz, timestamptz, text, text, integer, date, uuid,
    text, uuid[]),
  public.respond_to_meetup(uuid, boolean), public.cancel_meetup(uuid) TO authenticated;

-- ─── Migration 0019_review_series_limit ──────────────────────────────────────────────

-- Revue story 5 : la limite « 50 plans à venir » par groupe comptait seulement les plans dont
-- la PREMIÈRE fois n'était pas passée (`ends_at > now()`). Une série récurrente sortait donc du
-- compte dès sa première fois, alors qu'elle continue d'apparaître chez tous les membres. Avec
-- 30 propositions par jour et par groupe, le nombre de séries en cours n'avait plus de limite.
-- Maintenant, un plan compte tant qu'il n'est pas fini (`meetup_plan_over`, migration 0018).
-- Seule cette condition change ; le reste est identique à la migration 0009.
CREATE OR REPLACE FUNCTION public.propose_meetup(
  p_group uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_title text,
  p_place uuid DEFAULT NULL,
  p_location text DEFAULT '',
  p_invitees uuid[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  clean_title text := trim(coalesce(p_title, ''));
  clean_location text := trim(coalesce(p_location, ''));
  local_start timestamp;
  local_end timestamp;
  invited uuid[];
  pid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_group IS NULL OR NOT public.is_group_member(p_group) THEN
    RAISE EXCEPTION 'Groupe introuvable.' USING ERRCODE = 'P0002';
  END IF;
  IF length(clean_title) = 0 OR length(clean_title) > 80 THEN
    RAISE EXCEPTION 'Le titre doit avoir de 1 à 80 caractères.' USING ERRCODE = '22023';
  END IF;
  IF length(clean_location) > 100 THEN
    RAISE EXCEPTION 'Le lieu doit avoir au plus 100 caractères.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at IS NULL OR p_ends_at IS NULL OR p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'L''heure de fin doit suivre l''heure de début.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at <= now() THEN
    RAISE EXCEPTION 'Ce moment est déjà commencé ou passé.' USING ERRCODE = '22023';
  END IF;
  IF p_starts_at > now() + interval '365 days' THEN
    RAISE EXCEPTION 'Propose un moment dans la prochaine année.' USING ERRCODE = '22023';
  END IF;
  IF p_ends_at - p_starts_at < interval '15 minutes'
    OR p_ends_at - p_starts_at > interval '12 hours' THEN
    RAISE EXCEPTION 'Un plan dure de 15 minutes à 12 heures.' USING ERRCODE = '22023';
  END IF;
  local_start := p_starts_at AT TIME ZONE 'America/Toronto';
  local_end := p_ends_at AT TIME ZONE 'America/Toronto';
  IF local_end::date <> local_start::date
    AND NOT (local_end::date = local_start::date + 1 AND local_end::time = '00:00') THEN
    RAISE EXCEPTION 'Un plan finit le même jour (au plus tard à minuit).' USING ERRCODE = '22023';
  END IF;
  -- Lieu : un lieu d'un membre du groupe, ou un favori de CE groupe (pas d'un autre).
  IF p_place IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.places pl
    JOIN public.group_members gm ON gm.user_id = pl.owner_id AND gm.group_id = p_group
    WHERE pl.id = p_place AND (pl.group_id IS NULL OR pl.group_id = p_group)
  ) THEN
    RAISE EXCEPTION 'Lieu introuvable dans ce groupe.' USING ERRCODE = '22023';
  END IF;

  -- Limites contre l'abus (chaque plan apparaît chez tous les membres du groupe).
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.created_by = uid
        AND m.created_at > now() - interval '24 hours') >= 10 THEN
    RAISE EXCEPTION 'Tu as déjà proposé 10 moments dans ce groupe aujourd''hui. Réessaie demain.'
      USING ERRCODE = '54000';
  END IF;
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.created_at > now() - interval '24 hours') >= 30 THEN
    RAISE EXCEPTION 'Ce groupe a déjà reçu 30 propositions aujourd''hui. Réessaie demain.'
      USING ERRCODE = '54000';
  END IF;
  IF (SELECT count(*) FROM public.meetup_plans m
      WHERE m.group_id = p_group AND m.status = 'proposed'
        AND NOT public.meetup_plan_over(m.ends_at, m.repeat_unit, m.repeat_until)) >= 50 THEN
    RAISE EXCEPTION 'Ce groupe a déjà 50 plans à venir. Annule-en avant d''en proposer d''autres.'
      USING ERRCODE = '54000';
  END IF;

  IF p_invitees IS NULL THEN
    SELECT array_agg(gm.user_id) INTO invited
    FROM public.group_members gm WHERE gm.group_id = p_group;
  ELSE
    IF cardinality(p_invitees) > 100 THEN
      RAISE EXCEPTION 'Trop de personnes invitées.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(p_invitees) AS i(id)
      WHERE i.id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.group_members gm WHERE gm.group_id = p_group AND gm.user_id = i.id
      )
    ) THEN
      RAISE EXCEPTION 'On ne peut inviter que des membres du groupe.' USING ERRCODE = '22023';
    END IF;
    SELECT array_agg(DISTINCT x) INTO invited FROM unnest(p_invitees || uid) AS u(x);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM unnest(invited) AS u(x) WHERE x <> uid) THEN
    RAISE EXCEPTION 'Choisis au moins une autre personne du groupe.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.meetup_plans (group_id, place_id, title, location, starts_at, ends_at,
    status, created_by)
  VALUES (p_group, p_place, clean_title, clean_location, p_starts_at, p_ends_at, 'proposed', uid)
  RETURNING id INTO pid;
  INSERT INTO public.plan_invitees (plan_id, user_id)
  SELECT pid, x FROM unnest(invited) AS u(x);
  INSERT INTO public.plan_votes (plan_id, user_id, vote) VALUES (pid, uid, 'yes');
  PERFORM public.add_meetup_block(pid, uid);
  RETURN pid;
END;
$$;

-- ─── Migration 0020_usernames ────────────────────────────────────────────────────────

ALTER TABLE "profiles" ADD COLUMN "username" text;
CREATE UNIQUE INDEX "profiles_username_key" ON "profiles" USING btree ("username");
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_username_format" CHECK ("profiles"."username" ~ '^[a-z0-9][a-z0-9_.]{2,19}$');
-- Création de compte avec nom d'utilisateur et mot de passe (plus de lien par courriel).
-- Le formulaire /inscription passe le nom dans les métadonnées du compte
-- (`raw_user_meta_data.username`) ; le déclencheur le copie dans le profil. S'il est déjà pris
-- (deux inscriptions en même temps), l'index unique fait échouer l'inscription : le compte
-- n'est pas créé. Un nom absent ou mal formé (compte Google) laisse `username` vide.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  wanted text := lower(trim(coalesce(NEW.raw_user_meta_data ->> 'username', '')));
  uname text := CASE WHEN wanted ~ '^[a-z0-9][a-z0-9_.]{2,19}$' THEN wanted END;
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
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;

-- ─── Migration 0021_skip_days ────────────────────────────────────────────────────────

ALTER TABLE "busy_blocks" ADD COLUMN "skip_days" date[] DEFAULT '{}'::date[] NOT NULL;
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_skip_days_count" CHECK (cardinality("busy_blocks"."skip_days") <= 60);
ALTER TABLE "busy_blocks" ADD CONSTRAINT "busy_blocks_skip_days_recurring" CHECK (cardinality("busy_blocks"."skip_days") = 0 or "busy_blocks"."weekday" is not null or "busy_blocks"."repeat_unit" is not null);

-- ─── « Cours annulé cette fois-ci » : annuler une occurrence d'un bloc qui revient ────────
-- `skip_days` : les jours où le bloc n'a PAS lieu. Droits par colonne (migration 0009) : la
-- personne écrit les jours annulés de ses propres blocs (la RLS limite déjà aux siens ; un
-- bloc de plan de groupe ne se modifie pas directement, migration 0009).
GRANT UPDATE (skip_days) ON public.busy_blocks TO authenticated;


-- L'horaire du groupe renvoie aussi les jours annulés (sinon un cours annulé compterait encore
-- comme occupé pour les autres). Le type de retour change : on recrée la fonction. Le reste
-- est inchangé (migration 0017).
DROP FUNCTION public.group_busy_blocks(uuid);

CREATE FUNCTION public.group_busy_blocks(gid uuid)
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
  skip_days date[]
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    b.id,
    b.owner_id,
    CASE WHEN b.owner_id = (SELECT auth.uid())
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
        OR coalesce(mp.group_id <> gid, false)),
    b.place_id,
    b.start_time,
    b.end_time,
    b.weekday,
    b.valid_from,
    b.valid_until,
    b.repeat_unit,
    b.repeat_every,
    b.skip_days
  FROM public.busy_blocks b
  JOIN public.group_members m ON m.user_id = b.owner_id AND m.group_id = gid
  JOIN public.profiles p ON p.id = b.owner_id
  LEFT JOIN public.meetup_plans mp ON mp.id = b.meetup_plan_id
  WHERE public.is_group_member(gid)
  ORDER BY b.owner_id, b.weekday NULLS LAST, b.valid_from, b.start_time;
$$;

REVOKE EXECUTE ON FUNCTION public.group_busy_blocks(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.group_busy_blocks(uuid) TO authenticated;

-- ─── Migration 0022_outing_limits ────────────────────────────────────────────────────

ALTER TABLE "profiles" ADD COLUMN "max_outings_per_day" smallint;
ALTER TABLE "profiles" ADD COLUMN "max_outings_per_week" smallint;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_max_outings_per_day_range" CHECK ("profiles"."max_outings_per_day" is null or "profiles"."max_outings_per_day" between 1 and 5);
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_max_outings_per_week_range" CHECK ("profiles"."max_outings_per_week" is null or "profiles"."max_outings_per_week" between 1 and 21);

-- ─── Limite de sorties : « pas plus d'une sortie par jour / de 3 par semaine » ────────────
-- Les deux colonnes sont dans `profiles` (la personne écrit son profil, RLS de la 0001 ; les
-- membres de ses groupes le lisent déjà, comme les heures où elle ne sort pas).
-- Pour compter les sorties des autres membres, l'horaire du groupe dit maintenant si un bloc
-- est une sortie (un plan de groupe, de ce groupe ou d'un autre) : `is_outing`. Ni le titre ni
-- le groupe d'un plan d'ailleurs ne sont révélés (toujours « Occupé », migration 0010). Le type
-- de retour change : on recrée la fonction. Le reste est inchangé (migration 0021).
DROP FUNCTION public.group_busy_blocks(uuid);

CREATE FUNCTION public.group_busy_blocks(gid uuid)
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
        OR NOT (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
          OR coalesce(mp.group_id <> gid, false))
      THEN b.title ELSE 'Occupé' END,
    b.owner_id <> (SELECT auth.uid())
      AND (p.hide_block_titles OR b.source::text IN ('study', 'outlook', 'subscription')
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

-- ─── Migration 0023_push_notifications ───────────────────────────────────────────────

CREATE TABLE "push_tokens" (
	"token" text PRIMARY KEY NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"platform" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_tokens_platform" CHECK ("push_tokens"."platform" in ('ios', 'android')),
	CONSTRAINT "push_tokens_format" CHECK (length("push_tokens"."token") <= 200 and "push_tokens"."token" ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$')
);

ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "push_tokens_user_idx" ON "push_tokens" USING btree ("user_id");

-- ─── Notifications poussées de l'app mobile ─────────────────────────────────────────────
-- Chaque téléphone inscrit garde un jeton Expo dans push_tokens. La personne voit et retire
-- ses propres jetons ; elle en ajoute un seulement par register_push_token (un téléphone passe
-- au nouveau compte quand on change de compte sur l'app).
--
-- Les notifications partent de la BD elle-même, quoi que la personne utilise (site ou app) :
--   * un plan est proposé : les invités (sauf la personne qui propose) ;
--   * un invité accepte ou refuse : la personne qui a proposé ;
--   * un plan est annulé (ou une série arrêtée) : les invités qui n'avaient pas refusé.
-- L'envoi passe par l'extension pg_net de Supabase (requête HTTP vers le service Expo, faite
-- APRÈS la fin de la transaction, et jamais si elle échoue). Sans pg_net, rien ne part et
-- rien ne casse. Un envoi raté n'empêche jamais de proposer, répondre ou annuler.
REVOKE ALL ON public.push_tokens FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON public.push_tokens TO authenticated;

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY push_tokens_select ON public.push_tokens FOR SELECT
  TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY push_tokens_delete ON public.push_tokens FOR DELETE
  TO authenticated USING (user_id = (SELECT auth.uid()));


-- pg_net : déjà offert par Supabase (Database → Extensions). Ailleurs (tests), on continue
-- sans lui.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_net;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'Extension pg_net absente : aucune notification poussée ne partira (%).', SQLERRM;
END;
$$;


-- ─── Inscrire ce téléphone ─────────────────────────────────────────────────────────────────
-- Au plus 10 téléphones par personne : les plus anciens partent.
CREATE OR REPLACE FUNCTION public.register_push_token(p_token text, p_platform text)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;
  IF p_token IS NULL OR length(p_token) > 200
    OR p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' THEN
    RAISE EXCEPTION 'Jeton de notification invalide.' USING ERRCODE = '22023';
  END IF;
  IF p_platform IS NULL OR p_platform NOT IN ('ios', 'android') THEN
    RAISE EXCEPTION 'Appareil invalide.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.push_tokens (token, user_id, platform)
  VALUES (p_token, uid, p_platform)
  ON CONFLICT (token) DO UPDATE
    SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = now();
  DELETE FROM public.push_tokens t
  WHERE t.user_id = uid AND t.token IN (
    SELECT o.token FROM public.push_tokens o
    WHERE o.user_id = uid
    ORDER BY o.updated_at DESC, o.token
    OFFSET 10
  );
END;
$$;


-- ─── « jeudi 14 novembre à 18 h 30 » (heure de Montréal) ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.push_when_fr(p_at timestamptz)
RETURNS text
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT (ARRAY['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi',
      'dimanche'])[extract(isodow FROM l)::int]
    || ' ' || extract(day FROM l)::int
    || CASE WHEN extract(day FROM l) = 1 THEN 'er' ELSE '' END
    || ' ' || (ARRAY['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
      'septembre', 'octobre', 'novembre', 'décembre'])[extract(month FROM l)::int]
    || ' à ' || extract(hour FROM l)::int || ' h'
    || CASE WHEN extract(minute FROM l) = 0 THEN '' ELSE ' ' || to_char(l, 'MI') END
  FROM (SELECT p_at AT TIME ZONE 'America/Toronto' AS l) s;
$$;


-- Nom affiché d'une personne (« Quelqu'un » s'il est vide).
CREATE OR REPLACE FUNCTION public.push_name(p_user uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT coalesce(
    (SELECT nullif(trim(p.display_name), '') FROM public.profiles p WHERE p.id = p_user),
    'Quelqu''un');
$$;


-- ─── Envoyer ───────────────────────────────────────────────────────────────────────────────
-- Une requête au service Expo par tranche de 100 téléphones. Renvoie le nombre de téléphones
-- visés (0 sans pg_net). Appelée seulement par les déclencheurs ci-dessous.
CREATE OR REPLACE FUNCTION public.send_push(
  p_users uuid[],
  p_title text,
  p_body text,
  p_data jsonb DEFAULT '{}'::jsonb
)
RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  tokens text[];
  i integer;
BEGIN
  SELECT array_agg(t.token ORDER BY t.token) INTO tokens
  FROM public.push_tokens t WHERE t.user_id = ANY (p_users);
  IF tokens IS NULL OR to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
    RETURN 0;
  END IF;
  FOR i IN 0 .. (cardinality(tokens) - 1) / 100 LOOP
    EXECUTE 'SELECT net.http_post(url => $1, body => $2)'
    USING 'https://exp.host/--/api/v2/push/send',
      jsonb_build_object(
        'to', to_jsonb(tokens[i * 100 + 1 : i * 100 + 100]),
        'title', left(p_title, 100),
        'body', left(p_body, 240),
        'data', coalesce(p_data, '{}'::jsonb),
        'sound', 'default',
        'priority', 'high',
        'channelId', 'plans',
        'threadId', coalesce(p_data ->> 'planId', 'plans'));
  END LOOP;
  RETURN cardinality(tokens);
EXCEPTION WHEN others THEN
  RAISE WARNING 'Notification poussée non envoyée : %', SQLERRM;
  RETURN 0;
END;
$$;


-- ─── Nouveau plan ──────────────────────────────────────────────────────────────────────────
-- Déclencheur différé (fin de transaction) : les invités et la répétition d'une série sont
-- écrits après le plan, dans la même fonction (propose_meetup, propose_recurring_meetup).
CREATE OR REPLACE FUNCTION public.notify_plan_proposed()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  plan public.meetup_plans%ROWTYPE;
  targets uuid[];
  grp text;
BEGIN
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = NEW.id;
  IF NOT FOUND OR plan.status <> 'proposed' THEN
    RETURN NULL;
  END IF;
  SELECT array_agg(i.user_id) INTO targets
  FROM public.plan_invitees i WHERE i.plan_id = plan.id AND i.user_id <> plan.created_by;
  IF targets IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT g.name INTO grp FROM public.groups g WHERE g.id = plan.group_id;
  PERFORM public.send_push(
    targets,
    'Nouveau plan : ' || plan.title,
    public.push_name(plan.created_by) || ' propose '
      || CASE WHEN plan.repeat_unit IS NULL THEN '' ELSE 'une série, dès ' END
      || public.push_when_fr(plan.starts_at)
      || coalesce(' (' || grp || ')', '') || '. Tu y vas ?',
    jsonb_build_object('url', '/plans', 'planId', plan.id, 'kind', 'proposed'));
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER meetup_plans_notify_proposed
  AFTER INSERT ON public.meetup_plans
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.notify_plan_proposed();


-- ─── Réponse à mon plan ────────────────────────────────────────────────────────────────────
-- Contre le harcèlement (accepter, refuser, accepter…) : un changement de réponse moins de
-- 10 minutes après la réponse précédente ne fait pas de notification.
CREATE OR REPLACE FUNCTION public.notify_plan_vote()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  plan public.meetup_plans%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.vote = NEW.vote OR OLD.updated_at > now() - interval '10 minutes') THEN
    RETURN NULL;
  END IF;
  SELECT * INTO plan FROM public.meetup_plans m WHERE m.id = NEW.plan_id;
  IF NOT FOUND OR plan.created_by = NEW.user_id OR plan.status = 'cancelled' THEN
    RETURN NULL;
  END IF;
  PERFORM public.send_push(
    ARRAY[plan.created_by],
    public.push_name(NEW.user_id)
      || CASE WHEN NEW.vote = 'yes' THEN ' a accepté ton plan'
        WHEN plan.repeat_unit IS NOT NULL AND TG_OP = 'UPDATE' THEN ' a quitté ta série'
        ELSE ' a refusé ton plan' END,
    '« ' || plan.title || ' » · '
      || CASE WHEN plan.repeat_unit IS NULL THEN public.push_when_fr(plan.starts_at)
        ELSE 'série dès ' || public.push_when_fr(plan.starts_at) END,
    jsonb_build_object('url', '/plans', 'planId', plan.id, 'kind', 'vote'));
  RETURN NULL;
END;
$$;

CREATE TRIGGER plan_votes_notify
  AFTER INSERT OR UPDATE OF vote ON public.plan_votes
  FOR EACH ROW EXECUTE FUNCTION public.notify_plan_vote();


-- ─── Plan annulé ───────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_plan_cancelled()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  who uuid := coalesce(auth.uid(), NEW.created_by);
  targets uuid[];
BEGIN
  SELECT array_agg(i.user_id) INTO targets
  FROM public.plan_invitees i
  WHERE i.plan_id = NEW.id AND i.user_id <> who
    AND NOT EXISTS (
      SELECT 1 FROM public.plan_votes v
      WHERE v.plan_id = NEW.id AND v.user_id = i.user_id AND v.vote = 'no'
    );
  IF targets IS NULL THEN
    RETURN NULL;
  END IF;
  PERFORM public.send_push(
    targets,
    CASE WHEN NEW.repeat_unit IS NULL THEN 'Plan annulé : ' ELSE 'Série arrêtée : ' END
      || NEW.title,
    public.push_name(who)
      || CASE WHEN NEW.repeat_unit IS NULL
        THEN ' a annulé « ' || NEW.title || ' » (' || public.push_when_fr(NEW.starts_at) || ').'
        ELSE ' a arrêté la série « ' || NEW.title || ' ».' END,
    jsonb_build_object('url', '/plans', 'planId', NEW.id, 'kind', 'cancelled'));
  RETURN NULL;
END;
$$;

CREATE TRIGGER meetup_plans_notify_cancelled
  AFTER UPDATE OF status ON public.meetup_plans
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'cancelled')
  EXECUTE FUNCTION public.notify_plan_cancelled();


-- ─── Droits d'exécution ───────────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.register_push_token(text, text),
  public.push_when_fr(timestamptz), public.push_name(uuid),
  public.send_push(uuid[], text, text, jsonb), public.notify_plan_proposed(),
  public.notify_plan_vote(), public.notify_plan_cancelled()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.register_push_token(text, text) TO authenticated;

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

-- ─── Migration 0026_delete_account ───────────────────────────────────────────────────

-- ─── Supprimer mon compte (App Store 5.1.1 (v), Loi 25) ──────────────────────────────────
-- delete_my_account() efface tout de suite, pour de bon, le compte de la personne connectée et
-- toutes ses données. Appelée par le bouton « Supprimer mon compte » (site : /profil ; app
-- mobile : onglet Profil), avec la session de la personne : elle ne peut effacer que SON compte.
--
-- 1. Elle quitte chacun de ses groupes, comme avec « Quitter le groupe » : les triggers
--    existants retirent ses blocs, votes et invitations des plans du groupe, nomment un autre
--    admin s'il n'en reste plus (le membre le plus ancien) et effacent le groupe s'il est vide.
-- 2. Un groupe qu'elle a créé et qui a encore des membres n'est PAS effacé : il passe à un
--    admin restant (sinon groups.created_by, en ON DELETE CASCADE, l'effacerait pour tous).
-- 3. Puis on efface auth.users : tout le reste suit en cascade (profil, lieux, blocs, échéances,
--    préférences, disponibilités, connexions Outlook/Google et leurs jetons chiffrés,
--    abonnements, jetons de notification, plans qu'elle a proposés avec leurs votes et
--    invitations), ainsi que ses sessions et identités Supabase. Aucun fichier en Storage.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.group_members WHERE user_id = uid;

  UPDATE public.groups g
  SET created_by = (
    SELECT m.user_id FROM public.group_members m
    WHERE m.group_id = g.id
    ORDER BY (m.role = 'admin') DESC, m.joined_at, m.user_id
    LIMIT 1
  )
  WHERE g.created_by = uid
    AND EXISTS (SELECT 1 FROM public.group_members m WHERE m.group_id = g.id);

  DELETE FROM auth.users WHERE id = uid;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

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
