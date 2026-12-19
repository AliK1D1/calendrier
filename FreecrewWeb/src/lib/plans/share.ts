/**
 * Segment 26 : carte « moment trouvé » (fonctions pures, sans BD ni React).
 *
 * Un plan partagé a un lien public `/m/<token>`. Quiconque l'ouvre voit le moment et peut
 * répondre « Je suis là » avec un prénom, sans compte (fonctions SQL `shared_meetup` et
 * `respond_shared_meetup`, migration 0030). Même règles ici et en SQL.
 */
import type { Locale } from "@/lib/i18n/config";
import { formatInstantClock, formatInstantDay } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/messages";

import type { PlanView } from "./view";

/** Jeton d'un lien public : 16 caractères hexadécimaux (contrainte plan_shares_token_format). */
export const SHARE_TOKEN_PATTERN = /^[0-9a-f]{16}$/;

/** Prénom d'une personne sans compte : 40 caractères au plus. */
export const GUEST_NAME_MAX = 40;

/** Réponses sans compte au plus par plan (même limite qu'en SQL). */
export const MAX_GUESTS = 30;

export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && SHARE_TOKEN_PATTERN.test(value);
}

/** Chemin de la page publique d'un moment. */
export function sharePath(token: string): string {
  return `/m/${token}`;
}

/** Adresse complète du lien à coller dans la conversation (`origin` sans « / » final). */
export function shareUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}${sharePath(token)}`;
}

/** Nom du témoin qui garde la clé « Je suis là » de ce navigateur pour ce lien. */
export function guestCookieName(token: string): string {
  return `fc_moment_${token}`;
}

export type GuestNameResult = { ok: true; value: string } | { ok: false; error: string };

/** Prénom nettoyé (espaces réduits), ou l'erreur en français (mêmes messages qu'en SQL). */
export function validateGuestName(raw: unknown): GuestNameResult {
  if (typeof raw !== "string") return { ok: false, error: "Écris ton prénom." };
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean === "") return { ok: false, error: "Écris ton prénom." };
  if (clean.length > GUEST_NAME_MAX) {
    return { ok: false, error: "Ton prénom est trop long (40 caractères au maximum)." };
  }
  if (/[\u0000-\u001f\u007f]/.test(clean)) {
    return { ok: false, error: "Ton prénom contient des caractères invalides." };
  }
  return { ok: true, value: clean };
}

/** Moment tel que renvoyé par `shared_meetup` (vérifié). */
export interface SharedMoment {
  title: string;
  location: string;
  startsAt: string;
  endsAt: string;
  status: "proposed" | "confirmed" | "cancelled";
  groupName: string;
  sharedByName: string;
  membersGoing: number;
  guests: string[];
  myGuestName: string | null;
  isMember: boolean;
  planId: string | null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** Lit la réponse JSON de `shared_meetup` ; `null` si le lien n'existe pas ou est illisible. */
export function parseSharedMoment(raw: unknown): SharedMoment | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const startsAt = str(r.starts_at);
  const endsAt = str(r.ends_at);
  if (Number.isNaN(Date.parse(startsAt)) || Number.isNaN(Date.parse(endsAt))) return null;
  const status =
    r.status === "cancelled" || r.status === "confirmed" || r.status === "proposed"
      ? r.status
      : "proposed";
  return {
    title: str(r.title).trim(),
    location: str(r.location).trim(),
    startsAt,
    endsAt,
    status,
    groupName: str(r.group_name),
    sharedByName: str(r.shared_by_name).trim(),
    membersGoing: typeof r.members_going === "number" ? Math.max(0, r.members_going) : 0,
    guests: Array.isArray(r.guests)
      ? r.guests.filter((g): g is string => typeof g === "string")
      : [],
    myGuestName: typeof r.my_guest_name === "string" ? r.my_guest_name : null,
    isMember: r.is_member === true,
    planId: typeof r.plan_id === "string" ? r.plan_id : null,
  };
}

export type MomentState = "live" | "past" | "cancelled";

export function momentState(m: Pick<SharedMoment, "status" | "endsAt">, now: Date): MomentState {
  if (m.status === "cancelled") return "cancelled";
  return Date.parse(m.endsAt) <= now.getTime() ? "past" : "live";
}

/** Le moment en mots : titre, jour (« Mardi 16 mars »), heures, lieu. */
export interface MomentText {
  title: string;
  day: string;
  time: string;
  where: string;
}

export function describeMoment(
  m: Pick<SharedMoment, "title" | "location" | "startsAt" | "endsAt">,
  locale: Locale = "fr",
): MomentText {
  const t = getMessages(locale).plans;
  const start = new Date(m.startsAt);
  const end = new Date(m.endsAt);
  const day = formatInstantDay(start, "weekdayDayMonth", locale);
  return {
    title: m.title || t.defaultTitle,
    day: day.charAt(0).toUpperCase() + day.slice(1),
    time: `${formatInstantClock(start, locale)} – ${formatInstantClock(end, locale)}`,
    where: m.location || t.placeTbd,
  };
}

/** Nombre total de personnes qui y vont (membres qui ont accepté + réponses sans compte). */
export function goingCount(m: Pick<SharedMoment, "membersGoing" | "guests">): number {
  return m.membersGoing + m.guests.length;
}

/** Texte à coller dans la conversation de groupe, avec le lien à la fin. */
export function shareMessage(
  m: Pick<SharedMoment, "title" | "location" | "startsAt" | "endsAt">,
  url: string,
  locale: Locale = "fr",
): string {
  const d = describeMoment(m, locale);
  return getMessages(locale).plans.share.message(d.title, `${d.day}, ${d.time}`, d.where, url);
}

/** Ligne de `plan_shares` lue par un membre du groupe. */
export interface ShareRow {
  plan_id: string;
  token: string;
  shared_by: string;
}

/** Ligne de `plan_guests` lue par un membre du groupe (jamais la clé). */
export interface GuestRow {
  plan_id: string;
  name: string;
}

/**
 * Ajoute à chaque plan son lien public (`share`) et les prénoms des réponses sans compte
 * (`guests`, dans l'ordre d'arrivée). `share.canStop` : je peux arrêter le partage (j'ai
 * proposé le plan ou je l'ai partagé), comme `stop_sharing_meetup`.
 */
export function withShareInfo(
  views: PlanView[],
  shares: readonly ShareRow[],
  guests: readonly GuestRow[],
  myId: string,
): PlanView[] {
  const byPlan = new Map(shares.map((s) => [s.plan_id, s]));
  const names = new Map<string, string[]>();
  for (const g of guests) names.set(g.plan_id, [...(names.get(g.plan_id) ?? []), g.name]);
  return views.map((v) => {
    const s = byPlan.get(v.id);
    return {
      ...v,
      share: s ? { token: s.token, canStop: v.isMine || s.shared_by === myId } : null,
      guests: names.get(v.id) ?? [],
    };
  });
}

/** Je peux partager ce plan : invité·e, à venir, d'une seule fois (comme `share_meetup`). */
export function canSharePlan(v: Pick<PlanView, "state" | "invited" | "repeatLabel">): boolean {
  return v.state === "upcoming" && v.invited && v.repeatLabel === null;
}
