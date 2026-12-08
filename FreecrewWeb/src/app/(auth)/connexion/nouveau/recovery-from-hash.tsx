"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * Lien « Mot de passe oublié » demandé depuis l'app mobile : Supabase revient ici avec la
 * session de récupération dans le fragment (`#access_token=…&refresh_token=…&type=recovery`),
 * que le serveur ne voit pas. On l'enregistre dans ce navigateur, on efface le fragment de
 * l'adresse, puis la page se recharge avec le formulaire.
 */
export function RecoveryFromHash() {
  const router = useRouter();
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    if (!access || !refresh || hash.get("type") !== "recovery") return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    void supabase.auth
      .setSession({ access_token: access, refresh_token: refresh })
      .then(({ error }) => {
        if (!error) router.refresh();
      });
  }, [router]);
  return null;
}
