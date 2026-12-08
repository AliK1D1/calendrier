"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n/client";
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  OPENFREEMAP_STYLE,
  localizedNameField,
  mapView,
  showsPlaceName,
} from "@/lib/maps/view";
import { cn } from "@/lib/utils";

import type { MapPoint } from "./place-map";

export interface MapLibrePlaceMapProps {
  points: MapPoint[];
  onPick?: (lat: number, lng: number) => void;
  /** Appelé si le navigateur n'a pas WebGL ou si le style ne charge pas : repli Leaflet. */
  onFail: () => void;
  className?: string;
}

/** Mêmes couleurs que la carte Leaflet : bleu = lieu, rouge = point choisi. */
const PIN = { normal: "#1d4ed8", highlighted: "#b91c1c" };

/**
 * Carte vectorielle MapLibre GL + tuiles OpenFreeMap (gratuites, sans clé). Les noms de lieux
 * passent par `title` / `aria-label` (texte brut, jamais interprété comme du HTML).
 */
export default function MapLibrePlaceMap({
  points,
  onPick,
  onFail,
  className,
}: MapLibrePlaceMapProps) {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const onPickRef = useRef(onPick);
  const onFailRef = useRef(onFail);

  useEffect(() => {
    onPickRef.current = onPick;
    onFailRef.current = onFail;
  }, [onPick, onFail]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let created: maplibregl.Map;
    try {
      created = new maplibregl.Map({
        container,
        style: OPENFREEMAP_STYLE,
        center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
        zoom: DEFAULT_ZOOM,
        cooperativeGestures: true,
        attributionControl: { compact: true },
      });
    } catch {
      // Pas de WebGL (vieux navigateur, accélération désactivée…).
      onFailRef.current();
      return;
    }
    created.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");

    let loaded = false;
    const nameField = localizedNameField(locale);
    created.on("load", () => {
      loaded = true;
      for (const layer of created.getStyle().layers) {
        if (layer.type !== "symbol") continue;
        if (!showsPlaceName(created.getLayoutProperty(layer.id, "text-field"))) continue;
        created.setLayoutProperty(layer.id, "text-field", nameField);
      }
    });
    // Le style ne charge pas (réseau, OpenFreeMap en panne) : on repasse à Leaflet. Après le
    // chargement, une tuile manquante n'est pas grave et ne change rien.
    created.on("error", () => {
      if (!loaded) onFailRef.current();
    });
    // Quelques icônes du style manquent dans les sprites d'OpenFreeMap : une image vide évite
    // un avertissement par icône dans la console, sans rien changer à l'affichage.
    created.on("styleimagemissing", (e) => {
      if (!created.hasImage(e.id)) {
        created.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
      }
    });
    created.on("click", (e) => onPickRef.current?.(e.lngLat.lat, e.lngLat.lng));
    setMap(created);

    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      created.remove();
      setMap(null);
    };
  }, [locale]);

  useEffect(() => {
    if (!map) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = points.map((p) => {
      const marker = new maplibregl.Marker({
        color: p.highlighted ? PIN.highlighted : PIN.normal,
        scale: p.highlighted ? 1 : 0.8,
      })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      const element = marker.getElement();
      element.title = p.label;
      element.setAttribute("aria-label", p.label);
      if (p.highlighted) element.style.zIndex = "2";
      return marker;
    });

    const view = mapView(points);
    if (view.kind === "focus") {
      map.jumpTo({
        center: [view.center.lng, view.center.lat],
        zoom: Math.max(map.getZoom(), view.minZoom),
      });
    } else if (view.kind === "center") {
      map.jumpTo({ center: [view.center.lng, view.center.lat], zoom: view.zoom });
    } else if (view.kind === "bounds") {
      map.fitBounds(
        [
          [view.west, view.south],
          [view.east, view.north],
        ],
        { padding: 24, maxZoom: view.maxZoom, animate: false },
      );
    }
  }, [map, points]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={t.places.map}
      className={cn("z-0 h-64 w-full overflow-hidden rounded-lg border", className)}
    />
  );
}
