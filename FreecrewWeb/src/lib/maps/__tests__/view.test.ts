import { describe, expect, it } from "vitest";

import { googleMapId, googleMapsBrowserKey, mapView } from "../view";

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

describe("googleMapsBrowserKey", () => {
  it("rend null sans clé ou avec une clé vide", () => {
    expect(googleMapsBrowserKey(undefined)).toBeNull();
    expect(googleMapsBrowserKey("   ")).toBeNull();
  });

  it("enlève les espaces autour", () => {
    expect(googleMapsBrowserKey(" AIzaTest ")).toBe("AIzaTest");
  });
});

describe("googleMapId", () => {
  it("prend la démo de Google par défaut", () => {
    expect(googleMapId(undefined)).toBe("DEMO_MAP_ID");
    expect(googleMapId("")).toBe("DEMO_MAP_ID");
  });

  it("garde un Map ID fourni", () => {
    expect(googleMapId(" abc123 ")).toBe("abc123");
  });
});
