"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n/client";
import { DEFAULT_CENTER, DEFAULT_ZOOM, mapView } from "@/lib/maps/view";
import { cn } from "@/lib/utils";

import type { MapPoint } from "./place-map";

export interface GooglePlaceMapProps {
  apiKey: string;
  mapId: string;
  points: MapPoint[];
  onPick?: (lat: number, lng: number) => void;
  /** Appelé si Google refuse la clé ou ne charge pas : on repasse à la carte OpenStreetMap. */
  onFail: () => void;
  className?: string;
}

/** Mêmes couleurs que la carte Leaflet : bleu = lieu, rouge = point choisi. */
const PIN = { normal: "#1d4ed8", highlighted: "#b91c1c" };

declare global {
  interface Window {
    /** Appelée par Google quand la clé est refusée (référent non autorisé, API non activée…). */
    gm_authFailure?: () => void;
  }
}

/** Google ne se configure qu'une fois par page : la langue est celle du premier affichage. */
let configured = false;
const failureListeners = new Set<() => void>();
let authFailed = false;

function configure(apiKey: string, language: string) {
  if (configured) return;
  configured = true;
  setOptions({ key: apiKey, v: "weekly", language, region: "CA" });
  window.gm_authFailure = () => {
    authFailed = true;
    for (const listener of failureListeners) listener();
  };
}

/**
 * Carte Google Maps (Maps JavaScript API), mêmes props que la carte Leaflet. Les noms de lieux
 * passent par `title` (texte brut, jamais interprété comme du HTML).
 */
export default function GooglePlaceMap({
  apiKey,
  mapId,
  points,
  onPick,
  onFail,
  className,
}: GooglePlaceMapProps) {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const onPickRef = useRef(onPick);
  const onFailRef = useRef(onFail);

  useEffect(() => {
    onPickRef.current = onPick;
    onFailRef.current = onFail;
  }, [onPick, onFail]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    const fail = () => {
      if (!cancelled) onFailRef.current();
    };
    if (authFailed) {
      fail();
      return;
    }
    failureListeners.add(fail);
    configure(apiKey, locale);

    let listener: google.maps.MapsEventListener | null = null;
    Promise.all([importLibrary("maps"), importLibrary("marker")])
      .then(([{ Map }]) => {
        if (cancelled) return;
        const created = new Map(container, {
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          mapId,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          gestureHandling: "cooperative",
        });
        listener = created.addListener(
          "click",
          (e: google.maps.MapMouseEvent | google.maps.IconMouseEvent) => {
            // Toucher un commerce de Google ouvre sa bulle : on la bloque si on choisit un point.
            if (onPickRef.current && "placeId" in e && e.placeId) e.stop();
            if (e.latLng) onPickRef.current?.(e.latLng.lat(), e.latLng.lng());
          },
        );
        setMap(created);
      })
      .catch(fail);

    return () => {
      cancelled = true;
      failureListeners.delete(fail);
      listener?.remove();
      for (const marker of markersRef.current) marker.map = null;
      markersRef.current = [];
      setMap(null);
    };
  }, [apiKey, mapId, locale]);

  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    Promise.all([importLibrary("marker"), importLibrary("core")])
      .then(([{ AdvancedMarkerElement, PinElement }, { event }]) => {
        if (cancelled) return;
        for (const marker of markersRef.current) marker.map = null;
        markersRef.current = points.map((p) => {
          const pin = new PinElement({
            background: p.highlighted ? PIN.highlighted : PIN.normal,
            borderColor: "#ffffff",
            glyphColor: "#ffffff",
            scale: p.highlighted ? 1.15 : 0.9,
          });
          return new AdvancedMarkerElement({
            map,
            position: { lat: p.lat, lng: p.lng },
            title: p.label,
            content: pin,
            zIndex: p.highlighted ? 2 : 1,
          });
        });

        const view = mapView(points);
        if (view.kind === "focus") {
          map.setCenter(view.center);
          map.setZoom(Math.max(map.getZoom() ?? DEFAULT_ZOOM, view.minZoom));
        } else if (view.kind === "center") {
          map.setCenter(view.center);
          map.setZoom(view.zoom);
        } else if (view.kind === "bounds") {
          map.fitBounds(
            { south: view.south, west: view.west, north: view.north, east: view.east },
            24,
          );
          event.addListenerOnce(map, "idle", () => {
            const zoom = map.getZoom();
            if (zoom !== undefined && zoom > view.maxZoom) map.setZoom(view.maxZoom);
          });
        }
      })
      .catch(() => {
        if (!cancelled) onFailRef.current();
      });
    return () => {
      cancelled = true;
    };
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
