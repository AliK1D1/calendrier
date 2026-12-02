import { describe, expect, it } from "vitest";

import { groupConnectorTitles, validateConnectorPlaceChoice } from "../connectorPlaces";

const CEGEP = "11111111-1111-4111-8111-111111111111";

describe("groupConnectorTitles", () => {
  it("regroupe les blocs Google et Outlook à venir par agenda et par titre", () => {
    const groups = groupConnectorTitles(
      [
        { source: "google", title: "Chimie", validFrom: "2026-12-08", placeId: null },
        { source: "google", title: "Chimie", validFrom: "2026-12-03", placeId: null },
        { source: "google", title: "Chimie", validFrom: "2026-12-01", placeId: null }, // passé
        { source: "outlook", title: "Chimie", validFrom: "2026-12-04", placeId: null },
        { source: "manual", title: "Job", validFrom: "2026-12-03", placeId: null },
        { source: "google", title: "Hebdo", validFrom: null, placeId: null },
      ],
      "2026-12-02",
    );
    expect(groups).toEqual([
      { source: "google", title: "Chimie", count: 2, nextDay: "2026-12-03", placeId: null },
      { source: "outlook", title: "Chimie", count: 1, nextDay: "2026-12-04", placeId: null },
    ]);
  });

  it("met les titres sans lieu d'abord ; un seul bloc sans lieu suffit à redemander", () => {
    const groups = groupConnectorTitles(
      [
        { source: "google", title: "Anglais", validFrom: "2026-12-02", placeId: CEGEP },
        { source: "google", title: "Dentiste", validFrom: "2026-12-10", placeId: null },
        { source: "outlook", title: "Réunion", validFrom: "2026-12-05", placeId: CEGEP },
        { source: "outlook", title: "Réunion", validFrom: "2026-12-06" },
      ],
      "2026-12-02",
    );
    expect(groups.map((g) => [g.title, g.placeId])).toEqual([
      ["Réunion", null],
      ["Dentiste", null],
      ["Anglais", CEGEP],
    ]);
  });

  it("limite le nombre de titres", () => {
    const blocks = Array.from({ length: 5 }, (_, i) => ({
      source: "google",
      title: `T${i}`,
      validFrom: `2026-12-1${i}`,
    }));
    expect(groupConnectorTitles(blocks, "2026-12-01", 3).map((g) => g.title)).toEqual([
      "T0",
      "T1",
      "T2",
    ]);
    expect(groupConnectorTitles([], "2026-12-01")).toEqual([]);
  });
});

describe("validateConnectorPlaceChoice", () => {
  it("accepte un lieu ou « aucun » (oublier le choix)", () => {
    expect(
      validateConnectorPlaceChoice({
        source: "google",
        title: "Chimie",
        placeId: CEGEP.toUpperCase(),
      }),
    ).toEqual({ ok: true, value: { source: "google", title: "Chimie", placeId: CEGEP } });
    expect(
      validateConnectorPlaceChoice({ source: "outlook", title: "Chimie", placeId: "" }),
    ).toEqual({ ok: true, value: { source: "outlook", title: "Chimie", placeId: null } });
  });

  it("refuse un agenda, un titre ou un lieu invalide", () => {
    expect(validateConnectorPlaceChoice(null).ok).toBe(false);
    expect(validateConnectorPlaceChoice({ source: "manual", title: "x" })).toEqual({
      ok: false,
      error: "Agenda invalide.",
    });
    expect(validateConnectorPlaceChoice({ source: "google", title: "" })).toEqual({
      ok: false,
      error: "Titre d'événement invalide.",
    });
    expect(validateConnectorPlaceChoice({ source: "google", title: "x".repeat(101) }).ok).toBe(
      false,
    );
    expect(validateConnectorPlaceChoice({ source: "google", title: "x", placeId: "abc" })).toEqual({
      ok: false,
      error: "Lieu introuvable.",
    });
  });
});
