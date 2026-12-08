"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/client";
import { DEFAULT_CENTER, DEFAULT_ZOOM, mapView } from "@/lib/maps/view";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  /** Point mis en évidence (ex. le résultat choisi). */
  highlighted?: boolean;
}

export interface PlaceMapProps {
  points: MapPoint[];
  /** Appelé quand on touche la carte (pour ajuster le point). */
  onPick?: (lat: number, lng: number) => void;
  className?: string;
}

/**
 * Contenu de bulle en texte brut. Leaflet insère une chaîne avec `innerHTML` : un nom de lieu
 * comme « <img src=x onerror=…> » (tapé par quelqu'un ou venant d'OpenStreetMap, que tout le
 * monde peut modifier) exécutait du JavaScript dans l'app. Un nœud avec `textContent` s'affiche
 * pareil pour un nom normal, mais n'est jamais interprété comme du HTML.
 */
function textContent(label: string): HTMLElement {
  const span = document.createElement("span");
  span.textContent = label;
  return span;
}

/**
 * Petite carte Leaflet + tuiles OpenStreetMap. Chargée seulement dans le navigateur (voir
 * place-map-lazy.tsx) : Leaflet touche `window` dès l'import. Sert quand Google Maps n'est
 * pas disponible (pas de WebGL, voir maplibre-place-map.tsx).
 */
export default function PlaceMap({ points, onPick, className }: PlaceMapProps) {
  const { locale, t } = useI18n();
  const osmCredit =
    locale === "en" ? "OpenStreetMap contributors" : "les contributeurs d’OpenStreetMap";
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      zoom: DEFAULT_ZOOM,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: `&copy; <a href="https://www.openstreetmap.org/copyright">${osmCredit}</a>`,
    }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => onPickRef.current?.(e.latlng.lat, e.latlng.lng));
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [osmCredit]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    for (const p of points) {
      L.circleMarker([p.lat, p.lng], {
        radius: p.highlighted ? 10 : 7,
        color: p.highlighted ? "#b91c1c" : "#1d4ed8",
        weight: 3,
        fillOpacity: 0.6,
      })
        .bindTooltip(textContent(p.label))
        .addTo(layer);
    }
    const view = mapView(points);
    if (view.kind === "focus") {
      map.setView([view.center.lat, view.center.lng], Math.max(map.getZoom(), view.minZoom));
    } else if (view.kind === "center") {
      map.setView([view.center.lat, view.center.lng], view.zoom);
    } else if (view.kind === "bounds") {
      map.fitBounds(
        [
          [view.south, view.west],
          [view.north, view.east],
        ],
        { padding: [24, 24], maxZoom: view.maxZoom },
      );
    }
  }, [points]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={t.places.map}
      className={cn("z-0 h-64 w-full overflow-hidden rounded-lg border", className)}
    />
  );
}
