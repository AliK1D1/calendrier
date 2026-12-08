"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { useI18n } from "@/lib/i18n/client";

import type { PlaceMapProps } from "./place-map";

function MapLoading() {
  const { t } = useI18n();
  return (
    <div className="bg-muted text-muted-foreground flex h-64 w-full items-center justify-center rounded-lg border text-sm">
      {t.places.mapLoading}
    </div>
  );
}

/** Carte Leaflet + tuiles OpenStreetMap (repli). Navigateur seulement : Leaflet touche `window`. */
const LeafletMap = dynamic(() => import("./place-map"), {
  ssr: false,
  loading: () => <MapLoading />,
});

/** Carte vectorielle MapLibre + OpenFreeMap. Navigateur seulement (WebGL). */
const VectorMap = dynamic(() => import("./maplibre-place-map"), {
  ssr: false,
  loading: () => <MapLoading />,
});

/**
 * Carte des lieux : MapLibre + OpenFreeMap (gratuit, sans clé). Si le navigateur n'a pas WebGL
 * ou si le style ne charge pas, la carte Leaflet + OpenStreetMap d'avant prend le relais.
 */
export function PlaceMapLazy(props: PlaceMapProps) {
  const [vectorFailed, setVectorFailed] = useState(false);
  if (!vectorFailed) return <VectorMap {...props} onFail={() => setVectorFailed(true)} />;
  return <LeafletMap {...props} />;
}

export type { MapPoint } from "./place-map";
