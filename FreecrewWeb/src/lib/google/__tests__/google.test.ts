import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

import { createKeyedLimiter } from "@/lib/geocoding/rateLimiter";
import { decryptSecret, encryptSecret, refreshTokenAad } from "@/lib/outlook/crypto";

import {
  CALENDAR_BASE,
  defaultCalendarIds,
  getGoogleEvents,
  listGoogleCalendars,
  toGoogleEvent,
} from "../calendar";
import { type GoogleConfig, readGoogleConfig } from "../config";
import {
  buildGoogleAuthorizeUrl,
  createGoogleOAuthState,
  emailFromIdToken,
  type FetchLike,
  GOOGLE_TOKEN_URL,
  GoogleError,
  refreshGoogleTokens,
  SCOPE_CALENDAR_LIST,
  SCOPE_EVENTS,
  verifyGoogleOAuthState,
} from "../oauth";
import { createOAuthState, verifyOAuthState } from "@/lib/outlook/oauth";
import {
  chooseGoogleCalendars,
  completeGoogleConnection,
  type GoogleBlockRow,
  type GoogleClaimResult,
  type GoogleDeps,
  type GoogleStore,
  googleRefreshTokenAad,
  listGoogleCalendarsFor,
  syncGoogle,
} from "../service";

const KEY = randomBytes(32);
const USER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const CONFIG: GoogleConfig = { clientId: "client", clientSecret: "secret", tokenKey: KEY };
const NOW = new Date("2026-11-04T14:00:00Z"); // mercredi 4 nov., 9 h à Toronto

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function fakeFetch(route: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return route(url, init);
  };
  return { fetch, calls };
}

const idToken = (claims: Record<string, unknown>) =>
  `xx.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;

describe("config", () => {
  it("demande les trois variables et une clé de 32 octets", () => {
    const key = randomBytes(32).toString("base64");
    expect(readGoogleConfig({})).toBeNull();
    expect(readGoogleConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b" })).toBeNull();
    expect(
      readGoogleConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b", GOOGLE_TOKEN_KEY: "x" }),
    ).toBeNull();
    expect(
      readGoogleConfig({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b", GOOGLE_TOKEN_KEY: key })
        ?.tokenKey.length,
    ).toBe(32);
  });
});

describe("OAuth Google", () => {
  it("adresse : PKCE S256, hors ligne, lecture seule des événements et de la liste des agendas", () => {
    const url = new URL(
      buildGoogleAuthorizeUrl(CONFIG, {
        redirectUri: "https://app.test/api/google/callback",
        state: "etat",
        codeChallenge: "defi",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.test/api/google/callback");
    const scopes = url.searchParams.get("scope")!.split(" ");
    expect(scopes.sort()).toEqual(["email", "openid", SCOPE_CALENDAR_LIST, SCOPE_EVENTS].sort());
    // Jamais d'accès en écriture ni à tout l'agenda.
    expect(scopes.some((s) => s.endsWith("/calendar") || s.endsWith("/calendar.events"))).toBe(
      false,
    );
  });

  it("l'état Google ne sert pas pour Outlook, et inversement", () => {
    const g = createGoogleOAuthState(USER, KEY, NOW);
    expect(verifyGoogleOAuthState(g.cookie, g.state, USER, KEY, NOW)).not.toBeNull();
    expect(verifyGoogleOAuthState(g.cookie, g.state, OTHER, KEY, NOW)).toBeNull();
    expect(verifyOAuthState(g.cookie, g.state, USER, KEY, NOW)).toBeNull();
    const o = createOAuthState(USER, KEY, NOW);
    expect(verifyGoogleOAuthState(o.cookie, o.state, USER, KEY, NOW)).toBeNull();
    const later = new Date(NOW.getTime() + 11 * 60_000);
    expect(verifyGoogleOAuthState(g.cookie, g.state, USER, KEY, later)).toBeNull();
  });

  it("rafraîchit le jeton ; invalid_grant → reconnexion", async () => {
    const ok = fakeFetch(() => json({ access_token: "a", scope: `${SCOPE_EVENTS} x` }));
    const t = await refreshGoogleTokens(CONFIG, ok.fetch, "r");
    expect(t).toMatchObject({ accessToken: "a", refreshToken: null });
    expect(t.scopes).toContain(SCOPE_EVENTS);
    expect(ok.calls[0].url).toBe(GOOGLE_TOKEN_URL);
    expect(String(ok.calls[0].init.body)).toContain("client_secret=secret");
    const bad = fakeFetch(() => json({ error: "invalid_grant" }, 400));
    await expect(refreshGoogleTokens(CONFIG, bad.fetch, "r")).rejects.toMatchObject({
      kind: "reauth",
    });
    const down = fakeFetch(() => json({}, 503));
    await expect(refreshGoogleTokens(CONFIG, down.fetch, "r")).rejects.toMatchObject({
      kind: "unavailable",
    });
  });

  it("lit l'adresse du jeton d'identité ; illisible → « »", () => {
    expect(emailFromIdToken(idToken({ email: "ali@gmail.com" }))).toBe("ali@gmail.com");
    expect(emailFromIdToken("pas.un-jeton")).toBe("");
    expect(emailFromIdToken(null)).toBe("");
  });
});

describe("API Calendar", () => {
  it("liste les agendas : principal, puis les siens, puis les partagés", async () => {
    const net = fakeFetch(() =>
      json({
        items: [
          { id: "f1", summary: "Formule 1", accessRole: "reader" },
          { id: "ecole", summary: "School", summaryOverride: "École", accessRole: "owner" },
          { id: "ali@gmail.com", summary: "ali@gmail.com", primary: true, accessRole: "owner" },
          { id: 42 },
        ],
      }),
    );
    const cals = await listGoogleCalendars(net.fetch, "acces");
    expect(cals.map((c) => c.id)).toEqual(["ali@gmail.com", "ecole", "f1"]);
    expect(cals[1].name).toBe("École");
    expect(defaultCalendarIds(cals)).toEqual(["ali@gmail.com", "ecole"]);
    expect(defaultCalendarIds([])).toEqual(["primary"]);
    const url = new URL(net.calls[0].url);
    expect(url.pathname).toBe("/calendar/v3/users/me/calendarList");
    // On ne demande que le nom et le rôle des agendas.
    expect(url.searchParams.get("fields")).not.toContain("description");
  });

  it("événement : heures et titre ; libre, annulé, refusé ou illisible : ignoré", () => {
    expect(
      toGoogleEvent({
        summary: "Chimie",
        start: { dateTime: "2026-11-04T10:00:00-05:00" },
        end: { dateTime: "2026-11-04T11:30:00-05:00" },
      }),
    ).toEqual({
      kind: "timed",
      start: new Date("2026-11-04T15:00:00Z"),
      end: new Date("2026-11-04T16:30:00Z"),
      title: "Chimie",
    });
    expect(
      toGoogleEvent({
        summary: "Congé",
        start: { date: "2026-11-10" },
        end: { date: "2026-11-12" },
      }),
    ).toEqual({ kind: "allDay", firstDay: "2026-11-10", lastDay: "2026-11-11", title: "Congé" });
    const base = {
      start: { dateTime: "2026-11-04T10:00:00Z" },
      end: { dateTime: "2026-11-04T11:00:00Z" },
    };
    expect(toGoogleEvent({ ...base, transparency: "transparent" })).toBeNull();
    expect(toGoogleEvent({ ...base, status: "cancelled" })).toBeNull();
    expect(
      toGoogleEvent({
        ...base,
        attendees: [{ responseStatus: "accepted" }, { self: true, responseStatus: "declined" }],
      }),
    ).toBeNull();
    expect(
      toGoogleEvent({ ...base, attendees: [{ self: true, responseStatus: "tentative" }] }),
    ).not.toBeNull();
    expect(
      toGoogleEvent({
        start: { dateTime: "2026-11-04T16:00:00Z" },
        end: { dateTime: "2026-11-04T15:00:00Z" },
      }),
    ).toBeNull();
    expect(toGoogleEvent(null)).toBeNull();
  });

  it("events.list : récurrences dépliées, jamais le lieu ni les invités, suit les pages", async () => {
    const net = fakeFetch((url) => {
      const u = new URL(url);
      if (u.searchParams.get("pageToken") === "p2") {
        return json({
          items: [
            {
              summary: "Job",
              start: { dateTime: "2026-11-05T14:00:00Z" },
              end: { dateTime: "2026-11-05T15:00:00Z" },
            },
          ],
        });
      }
      return json({
        items: [
          {
            summary: "Chimie",
            start: { dateTime: "2026-11-04T15:00:00Z" },
            end: { dateTime: "2026-11-04T16:30:00Z" },
          },
        ],
        nextPageToken: "p2",
      });
    });
    const r = await getGoogleEvents(net.fetch, "acces", ["ali@gmail.com"], {
      start: new Date("2026-11-02T05:00:00Z"),
      end: new Date("2026-12-28T05:00:00Z"),
    });
    expect(r.events.map((e) => e.title)).toEqual(["Chimie", "Job"]);
    expect(r.failed).toEqual([]);
    const u = new URL(net.calls[0].url);
    expect(u.pathname).toBe("/calendar/v3/calendars/ali%40gmail.com/events");
    expect(u.searchParams.get("singleEvents")).toBe("true");
    const fields = u.searchParams.get("fields")!;
    expect(fields).toContain("summary");
    expect(fields).not.toMatch(/location|description|email/);
  });

  it("un agenda illisible est noté ; aucun lisible → erreur ; 401 → reconnexion", async () => {
    const range = { start: NOW, end: new Date(NOW.getTime() + 1e6) };
    const mixed = fakeFetch((url) =>
      url.includes("/calendars/a/") ? json({ items: [] }) : json({}, 404),
    );
    expect((await getGoogleEvents(mixed.fetch, "t", ["a", "b"], range)).failed).toEqual(["b"]);
    const none = fakeFetch(() => json({}, 404));
    await expect(getGoogleEvents(none.fetch, "t", ["a"], range)).rejects.toBeInstanceOf(
      GoogleError,
    );
    // Ancienne connexion (sans la permission des événements) : Google refuse → reconnecter.
    const refused = fakeFetch(() => json({}, 403));
    await expect(getGoogleEvents(refused.fetch, "t", ["a"], range)).rejects.toMatchObject({
      kind: "reauth",
    });
    const denied = fakeFetch(() => json({}, 401));
    await expect(listGoogleCalendars(denied.fetch, "t")).rejects.toMatchObject({ kind: "reauth" });
  });
});

// ─── Service ──────────────────────────────────────────────────────────────────────────────

class FakeStore implements GoogleStore {
  connection: { refreshTokenEnc: string; calendarIds: string[] | null; email: string } | null =
    null;
  blocks: GoogleBlockRow[] = [];
  finished: ({ ok: true; at: string } | { ok: false; error: string })[] = [];
  claim: GoogleClaimResult["status"] | null = null;

  async claimSync(): Promise<GoogleClaimResult> {
    if (!this.connection) return { status: "none" };
    if (this.claim && this.claim !== "ok") return { status: this.claim };
    return {
      status: "ok",
      refreshTokenEnc: this.connection.refreshTokenEnc,
      calendarIds: this.connection.calendarIds,
    };
  }
  async readConnection() {
    return this.connection
      ? {
          refreshTokenEnc: this.connection.refreshTokenEnc,
          calendarIds: this.connection.calendarIds,
        }
      : null;
  }
  async saveConnection(input: { accountEmail: string; refreshTokenEnc: string }) {
    this.connection = {
      refreshTokenEnc: input.refreshTokenEnc,
      calendarIds: null,
      email: input.accountEmail,
    };
  }
  async saveRefreshToken(enc: string) {
    this.connection!.refreshTokenEnc = enc;
  }
  async setCalendars(ids: string[] | null) {
    this.connection!.calendarIds = ids;
  }
  async replaceBlocks(rows: GoogleBlockRow[]) {
    this.blocks = rows;
    return rows.length;
  }
  async finishSync(r: { ok: true; at: string } | { ok: false; error: string }) {
    this.finished.push(r);
  }
  async disconnect() {
    this.connection = null;
    this.blocks = [];
  }
}

const FULL_SCOPE = `openid ${SCOPE_CALENDAR_LIST} ${SCOPE_EVENTS} email`;

/** Google simulé : jetons, deux agendas (le mien, un partagé) et un moment occupé. */
function google(options: { tokenError?: string; scope?: string; noRefresh?: boolean } = {}) {
  return fakeFetch((url) => {
    if (url === GOOGLE_TOKEN_URL) {
      if (options.tokenError) return json({ error: options.tokenError }, 400);
      return json({
        access_token: "acces",
        refresh_token: options.noRefresh ? undefined : "rafraichir",
        scope: options.scope ?? FULL_SCOPE,
        id_token: idToken({ email: "ali@gmail.com" }),
      });
    }
    if (url.startsWith(`${CALENDAR_BASE}/users/me/calendarList?`)) {
      return json({
        items: [
          { id: "ali@gmail.com", summary: "Ali", primary: true, accessRole: "owner" },
          { id: "f1", summary: "Formule 1", accessRole: "reader" },
        ],
      });
    }
    if (url.startsWith(`${CALENDAR_BASE}/calendars/ali%40gmail.com/events?`)) {
      // Mer. 10 h–11 h 30 à Toronto, plus un événement « Disponible » (ignoré).
      return json({
        items: [
          {
            summary: "Chimie",
            start: { dateTime: "2026-11-04T15:00:00Z" },
            end: { dateTime: "2026-11-04T16:30:00Z" },
          },
          {
            summary: "Rappel",
            transparency: "transparent",
            start: { dateTime: "2026-11-05T15:00:00Z" },
            end: { dateTime: "2026-11-05T16:00:00Z" },
          },
        ],
      });
    }
    if (url.startsWith(`${CALENDAR_BASE}/calendars/f1/events?`)) return json({ items: [] });
    return json({}, 404);
  });
}

function deps(store: FakeStore, net: ReturnType<typeof fakeFetch>): GoogleDeps {
  return { store, config: CONFIG, fetch: net.fetch, userId: USER, now: () => NOW };
}

function connected(store: FakeStore, token = "jeton-initial") {
  store.connection = {
    refreshTokenEnc: encryptSecret(token, KEY, googleRefreshTokenAad(USER)),
    calendarIds: null,
    email: "ali@gmail.com",
  };
}

describe("syncGoogle", () => {
  it("remplace les blocs par mes événements, avec leur titre (mes agendas par défaut)", async () => {
    const store = new FakeStore();
    connected(store);
    const net = google();
    const r = await syncGoogle(deps(store, net), { manual: false });
    expect(r).toEqual({ status: "synced", blocks: 1, truncated: false, failedCalendars: 0 });
    expect(store.blocks).toEqual([
      { day: "2026-11-04", start: "10:00", end: "11:30", title: "Chimie" },
    ]);
    expect(store.finished).toEqual([{ ok: true, at: NOW.toISOString() }]);
    // Par défaut : seulement mes agendas (pas l'agenda partagé « Formule 1 »).
    expect(net.calls.some((c) => c.url.includes("/calendars/f1/"))).toBe(false);
  });

  it("agendas choisis : lus tels quels, sans relire la liste", async () => {
    const store = new FakeStore();
    connected(store);
    store.connection!.calendarIds = ["f1"];
    const net = google();
    await syncGoogle(deps(store, net), { manual: true });
    expect(net.calls.some((c) => c.url.includes("calendarList"))).toBe(false);
    expect(store.blocks).toEqual([]);
  });

  it("pas connecté, trop tôt ou déjà en cours : rien n'est appelé", async () => {
    const store = new FakeStore();
    const net = google();
    expect(await syncGoogle(deps(store, net), { manual: false })).toEqual({
      status: "skipped",
      reason: "none",
    });
    connected(store);
    store.claim = "recent";
    expect((await syncGoogle(deps(store, net), { manual: false })).status).toBe("skipped");
    expect(net.calls).toHaveLength(0);
  });

  it("accès retiré : erreur notée, blocs gardés, il faut reconnecter", async () => {
    const store = new FakeStore();
    connected(store);
    store.blocks = [{ day: "2026-11-04", start: "08:00", end: "09:00", title: "Google" }];
    const r = await syncGoogle(deps(store, google({ tokenError: "invalid_grant" })), {
      manual: true,
    });
    expect(r).toMatchObject({ status: "error", reauth: true });
    expect(store.blocks).toHaveLength(1);
    expect(store.finished[0]).toMatchObject({ ok: false });
  });

  it("jeton chiffré pour Outlook ou quelqu'un d'autre : refusé sans appeler Google", async () => {
    const store = new FakeStore();
    store.connection = {
      refreshTokenEnc: encryptSecret("x", KEY, refreshTokenAad(USER)),
      calendarIds: null,
      email: "",
    };
    const net = google();
    const r = await syncGoogle(deps(store, net), { manual: true });
    expect(r).toMatchObject({ status: "error", reauth: true });
    expect(net.calls).toHaveLength(0);
    store.connection.refreshTokenEnc = encryptSecret("x", KEY, googleRefreshTokenAad(OTHER));
    expect(await syncGoogle(deps(store, net), { manual: true })).toMatchObject({ reauth: true });
  });

  it("au plus 10 jetons par minute et par personne", async () => {
    const store = new FakeStore();
    connected(store);
    let t = 0;
    const limiter = createKeyedLimiter({ limit: 10, windowMs: 60_000, now: () => t });
    const net = google();
    const d = { ...deps(store, net), limiter };
    for (let i = 0; i < 10; i++) expect((await listGoogleCalendarsFor(d)).ok).toBe(true);
    const calls = net.calls.length;
    expect(await listGoogleCalendarsFor(d)).toMatchObject({ ok: false });
    expect(net.calls.length).toBe(calls);
    t += 60_000;
    expect((await listGoogleCalendarsFor(d)).ok).toBe(true);
  });
});

describe("connexion et choix des agendas", () => {
  it("connexion : jeton chiffré, adresse du compte, première synchro", async () => {
    const store = new FakeStore();
    const r = await completeGoogleConnection(deps(store, google()), {
      code: "c",
      redirectUri: "https://app.test/api/google/callback",
      codeVerifier: "v",
    });
    expect(r).toMatchObject({ ok: true, sync: { status: "synced" } });
    expect(store.connection?.email).toBe("ali@gmail.com");
    expect(decryptSecret(store.connection!.refreshTokenEnc, KEY, googleRefreshTokenAad(USER))).toBe(
      "rafraichir",
    );
  });

  it("case d'accès décochée chez Google : rien n'est enregistré", async () => {
    const store = new FakeStore();
    const r = await completeGoogleConnection(
      deps(store, google({ scope: `openid ${SCOPE_CALENDAR_LIST}` })),
      {
        code: "c",
        redirectUri: "r",
        codeVerifier: "v",
      },
    );
    expect(r).toMatchObject({ ok: false, missingScopes: true });
    expect(store.connection).toBeNull();
    const r2 = await completeGoogleConnection(deps(store, google({ noRefresh: true })), {
      code: "c",
      redirectUri: "r",
      codeVerifier: "v",
    });
    expect(r2).toMatchObject({ ok: false, missingScopes: false });
  });

  it("choisit seulement des agendas du compte, 1 à 20", async () => {
    const store = new FakeStore();
    connected(store);
    const d = deps(store, google());
    expect(await chooseGoogleCalendars(d, [])).toMatchObject({ ok: false });
    expect(await chooseGoogleCalendars(d, ["pirate"])).toMatchObject({ ok: false });
    expect(store.connection!.calendarIds).toBeNull();
    const r = await chooseGoogleCalendars(d, ["f1", "ali@gmail.com", "f1"]);
    expect(r).toMatchObject({ ok: true });
    expect(store.connection!.calendarIds).toEqual(["f1", "ali@gmail.com"]);
    const list = await listGoogleCalendarsFor(d);
    expect(list).toMatchObject({ ok: true, current: ["f1", "ali@gmail.com"] });
  });
});
