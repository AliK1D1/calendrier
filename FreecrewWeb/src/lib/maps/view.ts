/**
 * Choix de la carte et du cadrage, en fonctions pures partagées par les deux cartes de
 * src/components/places/ (MapLibre et Leaflet). Seul un type vient de maplibre-gl.
 */

import type { ExpressionSpecification } from "maplibre-gl";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface ViewPoint extends LatLng {
  highlighted?: boolean;
}

/** Comment cadrer la carte pour une liste de points. */
export type MapView =
  | { kind: "none" }
  /** Point mis en évidence : on y va, sans dézoomer si on est déjà plus près. */
  | { kind: "focus"; center: LatLng; minZoom: number }
  | { kind: "center"; center: LatLng; zoom: number }
  | { kind: "bounds"; south: number; west: number; north: number; east: number; maxZoom: number };

/** Centre par défaut : Montréal. */
export const DEFAULT_CENTER: LatLng = { lat: 45.5017, lng: -73.5673 };
export const DEFAULT_ZOOM = 11;
const FOCUS_ZOOM = 16;
const SINGLE_ZOOM = 15;
const BOUNDS_MAX_ZOOM = 15;

export function mapView(points: readonly ViewPoint[]): MapView {
  const focus = points.find((p) => p.highlighted);
  if (focus)
    return { kind: "focus", center: { lat: focus.lat, lng: focus.lng }, minZoom: FOCUS_ZOOM };
  if (points.length === 0) return { kind: "none" };
  if (points.length === 1) {
    return {
      kind: "center",
      center: { lat: points[0].lat, lng: points[0].lng },
      zoom: SINGLE_ZOOM,
    };
  }
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return {
    kind: "bounds",
    south: Math.min(...lats),
    west: Math.min(...lngs),
    north: Math.max(...lats),
    east: Math.max(...lngs),
    maxZoom: BOUNDS_MAX_ZOOM,
  };
}

/** Style vectoriel OpenFreeMap : gratuit, sans clé ni carte de crédit (données OpenStreetMap). */
export const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";


/**
 * Nom à afficher sur la carte : le nom dans la langue du site s'il existe dans OpenStreetMap
 * (« name:fr », « name:en »), sinon le nom local en alphabet latin, comme le style d'origine.
 */
export function localizedNameField(locale: string): ExpressionSpecification {
  const lang = locale === "en" ? "en" : "fr";
  return ["coalesce", ["get", `name:${lang}`], ["get", "name:latin"], ["get", "name"]];
}

/** Vrai si l'étiquette d'une couche affiche un nom (pas un numéro de route, par exemple). */
export function showsPlaceName(textField: unknown): boolean {
  return /"name|\{name/.test(JSON.stringify(textField ?? null));
}
