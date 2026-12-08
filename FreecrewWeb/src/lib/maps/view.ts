/**
 * Choix de la carte et du cadrage, sans dépendre de Leaflet ni de Google (fonctions pures,
 * partagées par les deux cartes de src/components/places/).
 */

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

/**
 * Clé publique Google Maps (navigateur) : `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, ou `null` si
 * absente ou vide. Sans clé, la carte reste Leaflet + OpenStreetMap, comme avant.
 */
export function googleMapsBrowserKey(value: string | undefined): string | null {
  const key = value?.trim();
  return key ? key : null;
}

/**
 * Map ID Google (requis pour les marqueurs « avancés »). `DEMO_MAP_ID` est l'identifiant de
 * démonstration de Google : il marche partout, mais garde le style par défaut.
 */
export function googleMapId(value: string | undefined): string {
  const id = value?.trim();
  return id ? id : "DEMO_MAP_ID";
}
