import { formatInTimeZone } from "date-fns-tz";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { toBlockSpec } from "@/lib/db/convert";
import { getMyBusyBlocks, getMyPlaces, getMyProfile, getMyQuietHours } from "@/lib/profile";
import { toHHmm } from "@/lib/db/convert";
import { dayLabel } from "@/lib/meetups/search";
import { groupConnectorTitles } from "@/lib/scheduling/connectorPlaces";
import { availabilityLabel } from "@/lib/scheduling/oneOffAvailability";
import { quietHoursFromDb } from "@/lib/scheduling/quietHours";
import { TIME_ZONE, zonedTime } from "@/lib/scheduling/time";
import { parseClock, shiftDay } from "@/lib/scheduling/weeklyBlocks";
import { getTravelProvider } from "@/lib/travel/server";
import { type ConflictView, myStudyConflicts } from "@/lib/study/service";
import { supabaseStudyStore } from "@/lib/study/supabaseStore";
import { getMySubscriptionEvents, getMySubscriptions } from "@/lib/subscriptions/supabaseStore";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  accepterSeances,
  planifierEtude,
  replanifierConflits,
  verifierSeance,
} from "../etude/actions";

import {
  ajouterBlocs,
  annulerOccurrence,
  modifierBloc,
  retablirOccurrence,
  supprimerBloc,
} from "./actions";
import { ajouterDisponibilite, supprimerDisponibilite } from "./availability-actions";
import { choisirLieuAgenda } from "./connector-place-actions";
import { type ConnectorTitleItem, ConnectorPlacesPanel } from "./connector-places";
import { type AvailabilityItem, AvailabilityPanel } from "./availability-panel";
import { apercuIcs, confirmerIcs } from "./import-actions";
import { ScheduleEditor } from "./schedule-editor";
import type { ScheduleBlock } from "./types";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.schedule.metaTitle };
}
export const dynamic = "force-dynamic";

export default async function MonHoraire({
  searchParams,
}: {
  searchParams: Promise<{ etude?: string | string[] }>;
}) {
  const { etude } = await searchParams;
  const start = etude === "planifier" || etude === "replanifier" ? etude : null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/connexion?erreur=config&next=/horaire");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion?next=/horaire");
  const userId = data.user.id;
  const { locale, t } = await getI18n();
  const ts = t.schedule;

  const [profile, places, rows, quietRow, subs, subEvents] = await Promise.all([
    getMyProfile(supabase, userId),
    getMyPlaces(supabase, userId),
    getMyBusyBlocks(supabase, userId),
    getMyQuietHours(supabase, userId),
    getMySubscriptions(supabase, userId).catch((e: unknown) => {
      console.error("Calendriers abonnés :", e);
      return "absent" as const;
    }),
    getMySubscriptionEvents(supabase, userId),
  ]);
  // Calendriers abonnés (story 3) : on affiche leurs événements (source de vérité), qu'ils
  // comptent comme occupés ou non ; leur copie dans busy_blocks n'est pas affichée en double.
  const subById = new Map(subs === "absent" ? [] : subs.map((s) => [s.id, s]));
  const blocks: ScheduleBlock[] = [
    ...rows
      .filter((r) => r.source !== "subscription")
      .map((r) => ({
        ...toBlockSpec(r),
        id: r.id,
        source: r.source,
        movable: r.movable,
      })),
    ...subEvents.flatMap((e): ScheduleBlock[] => {
      const sub = subById.get(e.subscription_id);
      if (!sub) return [];
      return [
        {
          ...toBlockSpec({ ...e, owner_id: userId, place_id: null }),
          id: `abonnement-${e.id}`,
          source: "subscription",
          subscription: { name: sub.name, countsAsBusy: sub.countsAsBusy },
        },
      ];
    }),
  ];
  // Séances d'étude acceptées et déplaçables sur lesquelles tombe autre chose (segment 14).
  let conflicts: ConflictView[] = [];
  if (rows.some((r) => r.source === "study" && r.movable)) {
    const r = await myStudyConflicts(supabaseStudyStore(supabase, userId), {
      userId,
      now: new Date(),
      travel: getTravelProvider(),
      locale,
    }).catch((e: unknown) => {
      console.error("Conflits d'étude :", e);
      return null;
    });
    if (r?.ok) conflicts = r.value;
  }
  // Lieux des plans acceptés qui ne sont pas à moi (favori du groupe, lieu d'un ami).
  const mine = new Set(places.map((p) => p.id));
  const otherPlaceIds = [
    ...new Set(
      rows
        .filter((r) => r.source === "meetup" && r.place_id && !mine.has(r.place_id))
        .map((r) => r.place_id as string),
    ),
  ];
  const extraPlaceNames: Record<string, string> = {};
  if (otherPlaceIds.length > 0) {
    const { data: others } = await supabase
      .from("places")
      .select("id, name")
      .in("id", otherPlaceIds)
      .returns<{ id: string; name: string }[]>();
    for (const p of others ?? []) extraPlaceNames[p.id] = p.name;
  }
  const quiet = quietRow
    ? quietHoursFromDb(quietRow.unavailable_before, quietRow.unavailable_after)
    : null;

  // Disponibilités ponctuelles à venir (segment 18). Table absente : migration 0012 manquante.
  const today = formatInTimeZone(new Date(), TIME_ZONE, "yyyy-MM-dd");
  const { data: slotRows, error: slotError } = await supabase
    .from("availability_slots")
    .select("id, day, start_time, end_time, note")
    .eq("owner_id", userId)
    .gte("day", today)
    .order("day")
    .order("start_time")
    .returns<{ id: string; day: string; start_time: string; end_time: string; note: string }[]>();
  if (slotError) console.error("Disponibilités :", slotError.code, slotError.message);
  const availabilities: AvailabilityItem[] = (slotRows ?? []).map((r) => ({
    id: r.id,
    dayLabel: dayLabel(zonedTime(r.day, "12:00"), locale),
    timeLabel: availabilityLabel(
      parseClock(toHHmm(r.start_time)) ?? 0,
      parseClock(toHHmm(r.end_time)) ?? 0,
      locale,
    ),
    note: r.note,
  }));

  // Lieux des événements Google et Outlook (migration 0027) : un lieu par titre, à choisir.
  const connectorItems: ConnectorTitleItem[] = groupConnectorTitles(blocks, today).map((g) => ({
    ...g,
    nextLabel: dayLabel(zonedTime(g.nextDay, "12:00"), locale),
  }));
  let connectorUnavailable: string | null = null;
  if (connectorItems.length > 0) {
    const { error } = await supabase.from("connector_places").select("title").limit(1);
    if (error) {
      console.error("Lieux des agendas :", error.code, error.message);
      connectorUnavailable = ts.connectorPlaces.migration;
    }
  }
  const connectorPanel =
    connectorItems.length > 0 ? (
      <ConnectorPlacesPanel
        items={connectorItems}
        places={places.map((p) => ({ id: p.id, name: p.name }))}
        homeId={profile?.home_place_id ?? null}
        unavailable={connectorUnavailable}
        choisir={choisirLieuAgenda}
      />
    ) : null;
  // Des titres sans lieu : on le demande avant la grille. Sinon, la liste reste sous la grille.
  const askFirst = !connectorUnavailable && connectorItems.some((i) => i.placeId == null);

  return (
    <>
      <SiteHeader />
      <main className="grille-4 mx-auto max-w-5xl content-start gap-y-6 px-4 py-6">
        <header className="flex flex-col gap-1">
          <h1 className="titre-page">{ts.title}</h1>
          <p className="text-muted-foreground text-sm">
            {ts.introA}
            <Link href="/etude" className="underline underline-offset-2">
              {ts.introStudy}
            </Link>
            {ts.introB}
            <Link href="/profil" className="underline underline-offset-2">
              {ts.introQuiet}
            </Link>
            {ts.introC}
          </p>
          {places.length === 0 && (
            <p className="text-sm">
              {ts.tipA}
              <Link href="/lieux" className="underline underline-offset-2">
                {ts.tipLink}
              </Link>
              {ts.tipB}
            </p>
          )}
        </header>
        {askFirst && connectorPanel}
        <ScheduleEditor
          blocks={blocks}
          places={places.map((p) => ({ id: p.id, name: p.name }))}
          homeId={profile?.home_place_id ?? null}
          quiet={quiet}
          today={today}
          actions={{
            ajouterBlocs,
            modifierBloc,
            supprimerBloc,
            annulerOccurrence,
            retablirOccurrence,
          }}
          icsActions={{ apercuIcs, confirmerIcs }}
          extraPlaceNames={extraPlaceNames}
          study={{
            start,
            conflicts,
            actions: { planifierEtude, replanifierConflits, verifierSeance, accepterSeances },
          }}
        />
        {!askFirst && connectorPanel}
        <AvailabilityPanel
          items={availabilities}
          today={today}
          lastDay={shiftDay(today, 365)}
          unavailable={slotError ? ts.availabilityMigration : null}
          actions={{ ajouter: ajouterDisponibilite, supprimer: supprimerDisponibilite }}
        />
      </main>
    </>
  );
}
