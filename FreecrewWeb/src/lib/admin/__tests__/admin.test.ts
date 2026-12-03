import { describe, expect, it } from "vitest";

import { barHeights, parseAdminDashboard, percent, sourceLink } from "../dashboard";
import { normalizeSignupSource, SIGNUP_SOURCE_PATTERN, signupSourceFromParams } from "../source";

describe("source d'inscription", () => {
  it("garde une source propre, en minuscules", () => {
    expect(normalizeSignupSource(" Instagram ")).toBe("instagram");
    expect(normalizeSignupSource("affiche-cegep_2")).toBe("affiche-cegep_2");
  });

  it("refuse le vide, le trop long et les caractères spéciaux", () => {
    for (const bad of [null, undefined, "", "  ", "-x", "a b", "<script>", "é", "x".repeat(31)]) {
      expect(normalizeSignupSource(bad)).toBeNull();
    }
    expect(normalizeSignupSource("x".repeat(30))).toBe("x".repeat(30));
  });

  it("lit ?src=, sinon ?utm_source=", () => {
    expect(signupSourceFromParams(new URLSearchParams("src=instagram&utm_source=tiktok"))).toBe(
      "instagram",
    );
    expect(signupSourceFromParams(new URLSearchParams("utm_source=TikTok"))).toBe("tiktok");
    expect(signupSourceFromParams(new URLSearchParams("src=%3Cx%3E"))).toBeNull();
    expect(signupSourceFromParams(new URLSearchParams(""))).toBeNull();
  });

  it("même règle que la contrainte SQL de la migration 0028", () => {
    expect(SIGNUP_SOURCE_PATTERN.source).toBe("^[a-z0-9][a-z0-9_-]{0,29}$");
  });
});

describe("statistiques du panel admin", () => {
  it("lit une réponse complète", () => {
    const d = parseAdminDashboard({
      generatedAt: "2026-12-03T03:00:00Z",
      includeTests: false,
      users: {
        total: 5,
        real: 5,
        test: 2,
        onboarded: 4,
        new7: 1,
        new30: 3,
        active7: 2,
        active30: 4,
      },
      weekly: [{ week: "2026-11-30", count: 1 }],
      sources: [
        { source: "instagram", count: 3 },
        { source: null, count: 2 },
      ],
      groups: { total: 2, withFriends: 1, memberships: 4, usersInGroup: 3 },
      plans: { total: 6, last30: 2, upcoming: 1, cancelled: 1, yesVotes: 7 },
      features: {
        schedule: 4,
        places: 3,
        deadlines: 1,
        google: 1,
        outlook: 0,
        subscriptions: 0,
        push: 2,
      },
      recent: [
        {
          username: "dana",
          displayName: "Dana",
          createdAt: "2026-12-01T12:00:00Z",
          lastSeenAt: null,
          source: "instagram",
          isTest: false,
          onboarded: true,
          groups: 1,
        },
      ],
    });
    expect(d?.users.total).toBe(5);
    expect(d?.sources[1]).toEqual({ source: null, count: 2 });
    expect(d?.recent[0].username).toBe("dana");
  });

  it("tolère une réponse incomplète ou mal typée", () => {
    expect(parseAdminDashboard(null)).toBeNull();
    expect(parseAdminDashboard([])).toBeNull();
    const d = parseAdminDashboard({ users: { total: "7" }, weekly: [{ week: "x", count: 1 }, 3] });
    expect(d?.users).toMatchObject({ total: 7, real: 0 });
    expect(d?.weekly).toEqual([]);
    expect(d?.recent).toEqual([]);
    expect(d?.features.push).toBe(0);
  });

  it("pourcentages et hauteurs des barres", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(4, 0)).toBe(0);
    expect(
      barHeights([
        { week: "a", count: 2 },
        { week: "b", count: 4 },
        { week: "c", count: 0 },
      ]),
    ).toEqual([0.5, 1, 0]);
    expect(barHeights([{ week: "a", count: 0 }])).toEqual([0]);
  });

  it("construit le lien à suivre", () => {
    expect(sourceLink("https://freecrew.app/", "instagram")).toBe(
      "https://freecrew.app/?src=instagram",
    );
  });
});
