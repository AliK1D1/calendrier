import type { SupabaseClient } from "@supabase/supabase-js";

import type { GoogleClaimResult, GoogleStore } from "./service";

/** Erreur de BD → exception (le service la transforme en message en français). */
function check(context: string, error: { code?: string; message: string } | null): void {
  if (error) throw new Error(`${context} : ${error.code ?? ""} ${error.message}`);
}

const stringList = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((x) => typeof x === "string") && v.length > 0
    ? (v as string[])
    : null;

/**
 * `GoogleStore` sur Supabase, avec le client de la requête : tout passe par la RLS et les
 * fonctions de la migration 0024, au nom de la personne connectée (jamais `service_role`).
 */
export function supabaseGoogleStore(supabase: SupabaseClient, userId: string): GoogleStore {
  const table = () => supabase.from("google_connections");
  return {
    async claimSync(minMinutes) {
      const { data, error } = await supabase.rpc("claim_google_sync", {
        p_min_minutes: minMinutes,
      });
      check("Google (réservation)", error);
      const r = (data ?? {}) as Record<string, unknown>;
      if (r.status === "ok" && typeof r.refresh_token_enc === "string") {
        return {
          status: "ok",
          refreshTokenEnc: r.refresh_token_enc,
          calendarIds: stringList(r.calendar_ids),
        };
      }
      const status = r.status === "recent" || r.status === "busy" ? r.status : "none";
      return { status } satisfies GoogleClaimResult;
    },

    async readConnection() {
      const { data, error } = await table()
        .select("refresh_token_enc, calendar_ids")
        .eq("owner_id", userId)
        .maybeSingle<{ refresh_token_enc: string; calendar_ids: string[] | null }>();
      check("Google (lecture)", error);
      return data
        ? { refreshTokenEnc: data.refresh_token_enc, calendarIds: stringList(data.calendar_ids) }
        : null;
    },

    async saveConnection({ accountEmail, refreshTokenEnc }) {
      // Reconnexion : on remplace le compte et on repart de zéro (pas d'« upsert » : owner_id
      // n'est pas modifiable).
      const { data, error } = await table()
        .update({
          account_email: accountEmail,
          refresh_token_enc: refreshTokenEnc,
          calendar_ids: null,
          last_attempt_at: null,
          sync_started_at: null,
          last_sync_error: "",
        })
        .eq("owner_id", userId)
        .select("owner_id");
      check("Google (connexion)", error);
      if (data && data.length > 0) return;
      const { error: e2 } = await table().insert({
        owner_id: userId,
        account_email: accountEmail,
        refresh_token_enc: refreshTokenEnc,
      });
      check("Google (connexion)", e2);
    },

    async saveRefreshToken(refreshTokenEnc) {
      const { error } = await table()
        .update({ refresh_token_enc: refreshTokenEnc })
        .eq("owner_id", userId);
      check("Google (jeton)", error);
    },

    async setCalendars(calendarIds) {
      const { error } = await table()
        .update({ calendar_ids: calendarIds, last_attempt_at: null })
        .eq("owner_id", userId);
      check("Google (agendas)", error);
    },

    async replaceBlocks(blocks) {
      const { data, error } = await supabase.rpc("replace_google_blocks", { p_blocks: blocks });
      check("Google (blocs)", error);
      return typeof data === "number" ? data : blocks.length;
    },

    async finishSync(result) {
      const { error } = await table()
        .update(
          result.ok
            ? { sync_started_at: null, last_synced_at: result.at, last_sync_error: "" }
            : { sync_started_at: null, last_sync_error: result.error },
        )
        .eq("owner_id", userId);
      check("Google (fin)", error);
    },

    async disconnect() {
      const { error } = await supabase.rpc("disconnect_google");
      check("Google (déconnexion)", error);
    },
  };
}

/** Ce que la page Profil affiche de la connexion (jamais le jeton). */
export interface GoogleStatus {
  accountEmail: string;
  /** Nombre d'agendas choisis ; 0 : par défaut (ses propres agendas). */
  calendarCount: number;
  lastSyncedAt: string | null;
  lastSyncError: string;
}

/**
 * État de la connexion Google : `null` si pas connectée, `"absent"` si la table n'existe pas
 * encore (migration 0024 non appliquée).
 */
export async function getGoogleStatus(
  supabase: SupabaseClient,
  userId: string,
): Promise<GoogleStatus | null | "absent"> {
  const { data, error } = await supabase
    .from("google_connections")
    .select("account_email, calendar_ids, last_synced_at, last_sync_error")
    .eq("owner_id", userId)
    .maybeSingle<{
      account_email: string;
      calendar_ids: string[] | null;
      last_synced_at: string | null;
      last_sync_error: string;
    }>();
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return "absent";
    throw new Error(`Lecture de la connexion Google : ${error.message}`);
  }
  if (!data) return null;
  return {
    accountEmail: data.account_email,
    calendarCount: data.calendar_ids?.length ?? 0,
    lastSyncedAt: data.last_synced_at,
    lastSyncError: data.last_sync_error,
  };
}
