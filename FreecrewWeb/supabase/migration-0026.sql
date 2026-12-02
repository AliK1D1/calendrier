-- ════════════════════════════════════════════════════════════════════════════════════════
-- Freecrew : migration 0026_delete_account SEULE.
--
-- FICHIER GÉNÉRÉ par « npm run db:setup-sql » à partir de drizzle/0026_delete_account.sql : ne pas le
-- modifier à la main.
--
-- À exécuter UNE SEULE FOIS, sur une base où supabase/setup.sql (ou les migrations
-- précédentes) a déjà été appliqué : Supabase → SQL Editor → New query → coller tout le
-- fichier → Run. Ne pas le coller si le setup.sql appliqué contenait déjà cette migration.
-- Tout se fait dans une transaction : en cas d'erreur, rien n'est appliqué.
-- ════════════════════════════════════════════════════════════════════════════════════════

BEGIN;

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

COMMIT;
