import { describe, expect, it } from "vitest";

import { localizedNameField, mapView, showsPlaceName } from "../view";

describe("mapView", () => {
  it("ne bouge pas sans point", () => {
    expect(mapView([])).toEqual({ kind: "none" });
  });

  it("centre sur un seul point", () => {
    expect(mapView([{ lat: 45.5, lng: -73.6 }])).toEqual({
      kind: "center",
      center: { lat: 45.5, lng: -73.6 },
      zoom: 15,
    });
  });

  it("va au point mis en évidence, même parmi plusieurs", () => {
    const view = mapView([
      { lat: 45.5, lng: -73.6 },
      { lat: 45.4, lng: -73.5, highlighted: true },
    ]);
    expect(view).toEqual({ kind: "focus", center: { lat: 45.4, lng: -73.5 }, minZoom: 16 });
  });

  it("englobe tous les points", () => {
    const view = mapView([
      { lat: 45.5, lng: -73.6 },
      { lat: 45.4, lng: -73.5 },
      { lat: 45.6, lng: -73.7 },
    ]);
    expect(view).toEqual({
      kind: "bounds",
      south: 45.4,
      west: -73.7,
      north: 45.6,
      east: -73.5,
      maxZoom: 15,
    });
  });
});

describe("localizedNameField", () => {
  it("prend le nom français, puis le nom local", () => {
    expect(localizedNameField("fr")).toEqual([
      "coalesce",
      ["get", "name:fr"],
      ["get", "name:latin"],
      ["get", "name"],
    ]);
  });

  it("prend le nom anglais en anglais", () => {
    expect(localizedNameField("en")[1]).toEqual(["get", "name:en"]);
  });
});

describe("showsPlaceName", () => {
  it("reconnaît une étiquette de nom", () => {
    expect(showsPlaceName(["get", "name:latin"])).toBe(true);
    expect(showsPlaceName("{name}")).toBe(true);
    expect(showsPlaceName(["coalesce", ["get", "name"]])).toBe(true);
  });

  it("laisse les numéros de route et les couches sans texte", () => {
    expect(showsPlaceName(["to-string", ["get", "ref"]])).toBe(false);
    expect(showsPlaceName(undefined)).toBe(false);
  });
});
