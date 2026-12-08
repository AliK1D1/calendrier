"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { useI18n } from "@/lib/i18n/client";
import { googleMapId, googleMapsBrowserKey } from "@/lib/maps/view";

import type { PlaceMapProps } from "./place-map";

function MapLoading() {
  const { t } = useI18n();
  return (
    <div className="bg-muted text-muted-foreground flex h-64 w-full items-center justify-center rounded-lg border text-sm">
      {t.places.mapLoading}
    </div>
  );
}

/** Carte Leaflet + OpenStreetMap, chargée seulement côté navigateur (Leaflet touche `window`). */
const LeafletMap = dynamic(() => import("./place-map"), {
  ssr: false,
  loading: () => <MapLoading />,
});

const GoogleMap = dynamic(() => import("./google-place-map"), {
  ssr: false,
  loading: () => <MapLoading />,
});

/**
 * Clé publique, lue au build (Next.js remplace `process.env.NEXT_PUBLIC_…` par sa valeur) :
 * après l'avoir ajoutée dans Vercel, il faut redéployer.
 */
const GOOGLE_KEY = googleMapsBrowserKey(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
const GOOGLE_MAP_ID = googleMapId(process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID);

/**
 * Carte des lieux : Google Maps si `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` est configurée, sinon
 * (ou si Google refuse la clé) Leaflet + OpenStreetMap, comme avant.
 */
export function PlaceMapLazy(props: PlaceMapProps) {
  const [googleFailed, setGoogleFailed] = useState(false);
  if (GOOGLE_KEY && !googleFailed) {
    return (
      <GoogleMap
        {...props}
        apiKey={GOOGLE_KEY}
        mapId={GOOGLE_MAP_ID}
        onFail={() => setGoogleFailed(true)}
      />
    );
  }
  return <LeafletMap {...props} />;
}

export type { MapPoint } from "./place-map";
