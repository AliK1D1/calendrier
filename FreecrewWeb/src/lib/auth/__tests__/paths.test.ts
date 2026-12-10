import { describe, expect, it } from "vitest";

import { afterLoginPath, isApiPath, isPlausibleEmail, isPublicPath, safeNextPath } from "../paths";

describe("isPublicPath", () => {
  it("laisse passer l'accueil, /connexion, /inscription et /auth/*", () => {
    for (const p of [
      "/",
      "/a-propos",
      "/connexion",
      "/inscription",
      "/auth/callback",
      "/auth/deconnexion",
      "/m/0123456789abcdef",
      "/m/0123456789abcdef/image",
    ]) {
      expect(isPublicPath(p)).toBe(true);
    }
  });

  it("protège tout le reste", () => {
    for (const p of [
      "/horaire",
      "/lieux",
      "/groupes/123",
      "/etude",
      "/connexions",
      "/inscriptions",
      "/a-propos/x",
      "/a-proposx",
      "/authx",
      "/m",
      "/mes-plans",
    ]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });
});

describe("safeNextPath", () => {
  it("garde un chemin interne avec sa requête", () => {
    expect(safeNextPath("/horaire")).toBe("/horaire");
    expect(safeNextPath("/groupes/abc?onglet=plans#haut")).toBe("/groupes/abc?onglet=plans#haut");
  });

  it("refuse les redirections vers un autre site", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "https://mechant.com",
      "//mechant.com",
      "/\\mechant.com",
      "horaire",
      "/\nhttps://mechant.com",
      "javascript:alert(1)",
    ]) {
      expect(safeNextPath(bad)).toBe("/");
    }
  });

  it("refuse les chemins qui deviennent « //site » une fois normalisés (revue)", () => {
    for (const bad of ["/.//mechant.com", "/a/..//mechant.com", "/%2e%2e//mechant.com", "/.///x"]) {
      expect(safeNextPath(bad)).toBe("/");
    }
    // Les chemins internes avec « . » ou « .. » restent acceptés, normalisés.
    expect(safeNextPath("/groupes/../horaire")).toBe("/horaire");
    expect(safeNextPath("/./lieux?x=1")).toBe("/lieux?x=1");
  });
});

describe("isPlausibleEmail", () => {
  it("accepte une adresse normale et refuse le reste", () => {
    expect(isPlausibleEmail("ali@exemple.ca")).toBe(true);
    expect(isPlausibleEmail("ali")).toBe(false);
    expect(isPlausibleEmail("ali @exemple.ca")).toBe(false);
  });
});

describe("isApiPath", () => {
  it("reconnaît /api et /api/*", () => {
    expect(isApiPath("/api/geocode")).toBe(true);
    expect(isApiPath("/api")).toBe(true);
    expect(isApiPath("/apiculture")).toBe(false);
    expect(isApiPath("/lieux")).toBe(false);
  });
});

describe("afterLoginPath", () => {
  it("envoie vers l'accueil de première connexion en gardant la destination", () => {
    expect(afterLoginPath("/lieux", false)).toBe("/bienvenue?next=%2Flieux");
    expect(afterLoginPath(undefined, false)).toBe("/bienvenue?next=%2F");
  });

  it("va directement à la destination si l'accueil est fait ou inconnu", () => {
    expect(afterLoginPath("/lieux", true)).toBe("/lieux");
    expect(afterLoginPath("/lieux", null)).toBe("/lieux");
  });

  it("ne boucle pas et garde la protection contre les redirections ouvertes", () => {
    expect(afterLoginPath("/bienvenue", false)).toBe("/bienvenue");
    expect(afterLoginPath("https://mechant.com", false)).toBe("/bienvenue?next=%2F");
    expect(afterLoginPath("/.//mechant.com", true)).toBe("/");
  });
});

describe("mot de passe oublié", () => {
  it("le lien de réinitialisation passe avant l'accueil, et /connexion/* est public", async () => {
    const { afterLoginPath, isPublicPath, RESET_PASSWORD_PATH } = await import("../paths");
    expect(afterLoginPath(RESET_PASSWORD_PATH, false)).toBe(RESET_PASSWORD_PATH);
    expect(afterLoginPath(RESET_PASSWORD_PATH, true)).toBe(RESET_PASSWORD_PATH);
    expect(isPublicPath("/connexion/oubli")).toBe(true);
    expect(isPublicPath(RESET_PASSWORD_PATH)).toBe(true);
  });
});

describe("isSelfAuthApiPath", () => {
  it("laisse passer l'API de l'app et la connexion des agendas, pas le reste", async () => {
    const { isSelfAuthApiPath } = await import("../paths");
    expect(isSelfAuthApiPath("/api/mobile/calendriers")).toBe(true);
    expect(isSelfAuthApiPath("/api/google/connect")).toBe(true);
    expect(isSelfAuthApiPath("/api/outlook/callback")).toBe(true);
    expect(isSelfAuthApiPath("/api/google/sync")).toBe(false);
    expect(isSelfAuthApiPath("/api/abonnements/sync")).toBe(false);
    expect(isSelfAuthApiPath("/api/mobile")).toBe(false);
  });
});
