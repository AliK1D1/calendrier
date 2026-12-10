/**
 * Segment 26 : carte « moment trouvé » (lien public d'un plan, « Je suis là » sans compte).
 * A, B et C sont dans le groupe G ; D n'en fait pas partie ; `null` = visiteur sans compte.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asUser, FAKE_SUPABASE } from "./pgliteHarness";

const ROOT = join(__dirname, "../../../..");
const SETUP_SQL = readFileSync(join(ROOT, "supabase/setup.sql"), "utf8");

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
const D = "00000000-0000-4000-8000-00000000000d";

let db: PGlite;
let G: string;

const as = <T>(uid: string | null, fn: () => Promise<T>) => asUser(db, uid, fn);

async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows;
}

async function propose(uid: string, invitees: string[] | null = null): Promise<string> {
  const [r] = await as(uid, () =>
    rows<{ id: string }>(
      "SELECT public.propose_meetup($1, '2027-03-16 18:00-04', '2027-03-16 20:00-04', 'Souper', NULL, 'Chez Léa', $2) AS id",
      [G, invitees],
    ),
  );
  return r.id;
}

const share = async (uid: string, plan: string) =>
  (await as(uid, () => rows<{ t: string }>("SELECT public.share_meetup($1) AS t", [plan])))[0].t;

interface Shared {
  title: string;
  location: string;
  status: string;
  group_name: string;
  shared_by_name: string;
  members_going: number;
  guests: string[];
  my_guest_name: string | null;
  is_member: boolean;
  plan_id: string | null;
}

const shared = async (uid: string | null, token: string, key: string | null = null) =>
  (
    await as(uid, () =>
      rows<{ s: Shared | null }>("SELECT public.shared_meetup($1, $2) AS s", [token, key]),
    )
  )[0].s;

const respond = async (token: string, name: string, going: boolean, key: string | null = null) =>
  (
    await as(null, () =>
      rows<{ k: string | null }>("SELECT public.respond_shared_meetup($1, $2, $3, $4) AS k", [
        token,
        name,
        going,
        key,
      ]),
    )
  )[0].k;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(FAKE_SUPABASE);
  await db.exec(SETUP_SQL);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

beforeEach(async () => {
  await db.exec("RESET ROLE; DELETE FROM auth.users; DELETE FROM public.groups;");
  await db.query(
    `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
       ($1, 'ali@example.com', '{"full_name": "Ali"}'),
       ($2, 'sam@example.com', '{"full_name": "Sam"}'),
       ($3, 'zoe@example.com', '{"full_name": "Zoé"}'),
       ($4, 'dan@example.com', '{"full_name": "Dan"}')`,
    [A, B, C, D],
  );
  const [g] = await as(A, () => rows<{ id: string }>("SELECT public.create_group('Gang') AS id"));
  G = g.id;
  const [{ invite_code }] = await rows<{ invite_code: string }>(
    "SELECT invite_code FROM groups WHERE id = $1",
    [G],
  );
  for (const u of [B, C]) {
    await as(u, () => rows("SELECT public.join_group_by_code($1)", [invite_code]));
  }
});

describe("Segment 26 : partager un moment", () => {
  it("une personne invitée crée le lien ; le même lien est redonné ensuite", async () => {
    const plan = await propose(A);
    const t = await share(B, plan);
    expect(t).toMatch(/^[0-9a-f]{16}$/);
    expect(await share(A, plan)).toBe(t);
    // Les membres du groupe voient le partage, pas D.
    expect(await as(C, () => rows("SELECT plan_id, token FROM plan_shares"))).toEqual([
      { plan_id: plan, token: t },
    ]);
    expect(await as(D, () => rows("SELECT * FROM plan_shares"))).toEqual([]);
  });

  it("refuse hors groupe, non invité, annulé, passé ou récurrent", async () => {
    const plan = await propose(A, [B]);
    await expect(share(D, plan)).rejects.toThrow(/introuvable/);
    await expect(share(C, plan)).rejects.toThrow(/invitées/);
    await expect(as(null, () => rows("SELECT public.share_meetup($1)", [plan]))).rejects.toThrow(
      /permission denied/,
    );
    const cancelled = await propose(A);
    await as(A, () => rows("SELECT public.cancel_meetup($1)", [cancelled]));
    await expect(share(A, cancelled)).rejects.toThrow(/annulé/);
    const past = await propose(A);
    await rows(
      "UPDATE meetup_plans SET starts_at = now() - interval '3 hours', ends_at = now() - interval '1 hour' WHERE id = $1",
      [past],
    );
    await expect(share(A, past)).rejects.toThrow(/passé/);
    const series = await propose(A);
    await rows("UPDATE meetup_plans SET repeat_unit = 'week' WHERE id = $1", [series]);
    await expect(share(A, series)).rejects.toThrow(/répète/);
  });

  it("un visiteur sans compte voit le moment, sans nom de membre sauf celui qui partage", async () => {
    const plan = await propose(A);
    await as(B, () => rows("SELECT public.respond_to_meetup($1, true)", [plan]));
    await rows("UPDATE profiles SET display_name = 'Sam' WHERE id = $1", [B]);
    const t = await share(B, plan);
    const s = await shared(null, t);
    expect(s).toMatchObject({
      title: "Souper",
      location: "Chez Léa",
      status: "proposed",
      group_name: "Gang",
      shared_by_name: "Sam",
      members_going: 2,
      guests: [],
      my_guest_name: null,
      is_member: false,
      plan_id: null,
    });
    expect(JSON.stringify(s)).not.toContain("example.com");
    expect((await shared(C, t))?.plan_id).toBe(plan);
    expect(await shared(null, "0123456789abcdef")).toBeNull();
    expect(await shared(null, "pas-un-jeton")).toBeNull();
  });

  it("« Je suis là » sans compte, changer de prénom, puis retirer sa réponse", async () => {
    const plan = await propose(A);
    const t = await share(A, plan);
    const k = await respond(t, "  Léa   B. ", true);
    expect(k).toMatch(/^[0-9a-f-]{36}$/);
    const s = await shared(null, t, k);
    expect(s?.guests).toEqual(["Léa B."]);
    expect(s?.my_guest_name).toBe("Léa B.");
    // Même clé : on met à jour, pas de doublon.
    expect(await respond(t, "Léa", true, k)).toBe(k);
    expect((await shared(null, t))?.guests).toEqual(["Léa"]);
    // Les membres voient les prénoms, jamais la clé.
    expect(await as(B, () => rows("SELECT plan_id, name FROM plan_guests"))).toEqual([
      { plan_id: plan, name: "Léa" },
    ]);
    await expect(as(B, () => rows("SELECT guest_key FROM plan_guests"))).rejects.toThrow(
      /permission denied/,
    );
    await expect(as(null, () => rows("SELECT * FROM plan_guests"))).rejects.toThrow(
      /permission denied/,
    );
    // Retirer sa réponse.
    expect(await respond(t, "", false, k)).toBeNull();
    expect((await shared(null, t))?.guests).toEqual([]);
  });

  it("valide le prénom, refuse un plan annulé et limite à 30 réponses", async () => {
    const plan = await propose(A);
    const t = await share(A, plan);
    await expect(respond(t, "   ", true)).rejects.toThrow(/prénom/);
    await expect(respond(t, "x".repeat(41), true)).rejects.toThrow(/trop long/);
    await expect(respond("0123456789abcdef", "Léa", true)).rejects.toThrow(/ne marche plus/);
    for (let i = 0; i < 30; i++) await respond(t, `Ami ${i}`, true);
    await expect(respond(t, "Un de trop", true)).rejects.toThrow(/30/);
    await as(A, () => rows("SELECT public.cancel_meetup($1)", [plan]));
    expect((await shared(null, t))?.status).toBe("cancelled");
    await expect(respond(t, "Léa", true)).rejects.toThrow(/annulé/);
  });

  it("arrêter le partage : créateur ou personne qui a partagé seulement ; réponses effacées", async () => {
    const plan = await propose(A);
    const t = await share(B, plan);
    await respond(t, "Léa", true);
    await expect(
      as(C, () => rows("SELECT public.stop_sharing_meetup($1)", [plan])),
    ).rejects.toThrow(/arrêter le partage/);
    await as(A, () => rows("SELECT public.stop_sharing_meetup($1)", [plan]));
    expect(await shared(null, t)).toBeNull();
    expect(await rows("SELECT * FROM plan_guests")).toEqual([]);
    // Un nouveau partage donne un nouveau lien : l'ancien ne revient pas.
    const t2 = await share(B, plan);
    expect(t2).not.toBe(t);
    await as(B, () => rows("SELECT public.stop_sharing_meetup($1)", [plan]));
    expect(await rows("SELECT * FROM plan_shares")).toEqual([]);
  });

  it("aucun droit d'écriture direct sur les tables", async () => {
    const plan = await propose(A);
    await expect(
      as(A, () =>
        rows(
          "INSERT INTO plan_shares (plan_id, token, shared_by) VALUES ($1, '0123456789abcdef', $2)",
          [plan, A],
        ),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(A, () => rows("INSERT INTO plan_guests (plan_id, name) VALUES ($1, 'X')", [plan])),
    ).rejects.toThrow(/permission denied/);
  });
});
