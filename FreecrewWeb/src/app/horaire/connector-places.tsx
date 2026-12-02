"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";

import type { ActionResult } from "@/lib/actions";
import { useI18n } from "@/lib/i18n/client";
import type { ConnectorSource } from "@/lib/scheduling/connectorPlaces";

import type { SchedulePlace } from "./types";

/** Id de la section : un clic sur un bloc Google ou Outlook de la grille y mène. */
export const CONNECTOR_PLACES_ID = "lieux-agendas";

const SELECT =
  "border-input focus-visible:ring-ring/50 h-11 sm:h-10 w-full rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-[3px] md:text-sm";

/** Un titre d'événement Google ou Outlook (calculé par le serveur). */
export interface ConnectorTitleItem {
  source: ConnectorSource;
  title: string;
  count: number;
  /** Prochain jour, déjà mis en mots (« jeudi 3 décembre »). */
  nextLabel: string;
  placeId: string | null;
}

interface Props {
  items: ConnectorTitleItem[];
  places: SchedulePlace[];
  homeId: string | null;
  /** Message à la place de la liste (migration 0027 absente). */
  unavailable: string | null;
  choisir: (input: unknown) => Promise<ActionResult>;
}

const SOURCE_NAME: Record<ConnectorSource, string> = { google: "Google", outlook: "Outlook" };

/**
 * « Où ont lieu tes événements Google et Outlook ? » : un lieu par titre (« Chimie » → Cégep),
 * retenu par la BD et remis à chaque synchro. Les titres sans lieu sont en haut ; les autres
 * se changent dans « Lieux déjà choisis ».
 */
export function ConnectorPlacesPanel({ items, places, homeId, unavailable, choisir }: Props) {
  const id = useId();
  const { t, tr } = useI18n();
  const tc = t.schedule.connectorPlaces;
  // Choix faits sur cette page (affichés tout de suite, avant le rechargement des données).
  const [local, setLocal] = useState<Record<string, string | null>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const keyOf = (i: ConnectorTitleItem) => `${i.source}:${i.title}`;
  const placeOf = (i: ConnectorTitleItem) => {
    const k = keyOf(i);
    return k in local ? local[k] : i.placeId;
  };
  const nameOf = (placeId: string) => places.find((p) => p.id === placeId)?.name ?? "";
  const home = homeId ? places.find((p) => p.id === homeId) : undefined;
  const ordered = [...(home ? [home] : []), ...places.filter((p) => p.id !== homeId)];

  // L'ordre (à choisir / déjà choisis) suit les données du serveur : une ligne ne saute pas
  // d'une liste à l'autre pendant qu'on choisit.
  const toChoose = items.filter((i) => i.placeId == null);
  const chosen = items.filter((i) => i.placeId != null);

  function choose(item: ConnectorTitleItem, placeId: string | null) {
    const k = keyOf(item);
    const before = placeOf(item);
    setLocal((m) => ({ ...m, [k]: placeId }));
    setMessage(null);
    startTransition(async () => {
      const r = await choisir({ source: item.source, title: item.title, placeId });
      if (r.ok) {
        setMessage({
          ok: true,
          text: placeId ? tc.saved(item.title, nameOf(placeId)) : tc.forgotten(item.title),
        });
      } else {
        setLocal((m) => ({ ...m, [k]: before }));
        setMessage({ ok: false, text: tr(r.error) });
      }
    });
  }

  const row = (item: ConnectorTitleItem) => {
    const current = placeOf(item);
    const selectId = `${id}-${item.source}-${item.title}`;
    return (
      <li
        key={keyOf(item)}
        className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_minmax(12rem,16rem)] sm:items-center"
      >
        <span className="flex min-w-0 flex-col">
          <label htmlFor={selectId} className="font-medium break-words">
            {item.title}{" "}
            <span className="text-muted-foreground text-xs font-normal">
              · {SOURCE_NAME[item.source]}
            </span>
          </label>
          <span className="text-muted-foreground text-xs">
            {tc.times(item.count, item.nextLabel)}
          </span>
        </span>
        <select
          id={selectId}
          className={SELECT}
          aria-label={tc.placeLabel(item.title)}
          disabled={pending}
          value={current ?? ""}
          onChange={(e) => choose(item, e.target.value || null)}
        >
          <option value="">{current ? tc.forget : tc.pick}</option>
          {ordered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id === homeId ? t.schedule.block.homeNamed(p.name) : p.name}
            </option>
          ))}
        </select>
      </li>
    );
  };

  return (
    <section
      id={CONNECTOR_PLACES_ID}
      aria-labelledby={`${id}-titre`}
      className="rangee flex scroll-mt-20 flex-col gap-4 p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-titre`} className="titre-section flex items-center gap-2">
          <MapPin className="size-5" aria-hidden /> {tc.title}
        </h2>
        <p className="text-muted-foreground text-sm">{tc.intro}</p>
      </div>

      {unavailable ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-3 text-sm">
          {unavailable}
        </p>
      ) : places.length === 0 ? (
        <p className="text-sm">
          {tc.noPlacesA}
          <Link href="/lieux" className="underline underline-offset-2">
            {tc.noPlacesLink}
          </Link>
          {tc.noPlacesB}
        </p>
      ) : (
        <>
          {message && (
            <p
              role={message.ok ? "status" : "alert"}
              className={
                message.ok
                  ? "text-sm"
                  : "border-destructive/40 bg-destructive/8 text-destructive rounded-lg border p-3 text-sm"
              }
            >
              {message.text}
            </p>
          )}
          {toChoose.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">{tc.toChoose(toChoose.length)}</p>
              <ul className="flex flex-col gap-2">{toChoose.map(row)}</ul>
            </div>
          )}
          {chosen.length > 0 && (
            <details className="flex flex-col gap-2">
              <summary className="cursor-pointer text-sm font-medium">
                {tc.chosen(chosen.length)}
              </summary>
              <ul className="mt-2 flex flex-col gap-2">{chosen.map(row)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
