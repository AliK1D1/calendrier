/**
 * Lecture de Google Agenda (API Calendar v3, lecture seule). Le `fetch` est injecté.
 *
 * On lit la liste des agendas (nom, pour les choisir) et, pour chaque événement : début, fin,
 * titre, « Occupé/Disponible », annulé, et si la personne l'a refusé. Jamais le lieu, la
 * description ni la liste des invités (champs non demandés à Google). Comme dans Google Agenda,
 * un événement « Disponible », annulé ou refusé ne compte pas comme occupé.
 */
import { allDayRange, type ExternalBusyEvent } from "@/lib/scheduling/outlookBusy";

import { type FetchLike, GOOGLE_TIMEOUT_MS, GoogleError } from "./oauth";

export const CALENDAR_BASE = "https://www.googleapis.com/calendar/v3";

/** Au plus 20 agendas lus (limite de la BD ; Google en accepte 50 par requête). */
export const GOOGLE_MAX_CALENDARS = 20;

/** Au plus 5 pages de la liste des agendas (250 par page). */
const LIST_MAX_PAGES = 5;

/** Au plus 10 pages de 250 événements par agenda et par synchronisation. */
export const EVENTS_MAX_PAGES = 10;

export interface GoogleCalendar {
  id: string;
  name: string;
  primary: boolean;
  /** La personne en est propriétaire (ses propres agendas, lus par défaut). */
  owned: boolean;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

async function calendarCall(
  fetch: FetchLike,
  accessToken: string,
  url: string,
  init: { method: "GET" } | { method: "POST"; body: unknown },
): Promise<Record<string, unknown>> {
  // Le jeton n'est envoyé qu'à l'API Calendar.
  if (!url.startsWith(`${CALENDAR_BASE}/`)) {
    throw new GoogleError("Réponse inattendue de Google Agenda.", "invalid");
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(init.method === "POST" ? { "Content-Type": "application/json" } : {}),
      },
      body: init.method === "POST" ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new GoogleError(
      "Google Agenda ne répond pas. Réessaie dans quelques minutes.",
      "unavailable",
    );
  }
  if (!res.ok) {
    console.error("Google : l'API Calendar a répondu", res.status);
    if (res.status === 401 || res.status === 403) {
      throw new GoogleError(
        "Google Agenda refuse l'accès. Reconnecte Google Agenda (et coche les deux cases d'accès).",
        "reauth",
      );
    }
    if (res.status === 404 || res.status === 410) {
      throw new GoogleError("Cet agenda Google n'existe plus. Choisis-en un autre.", "invalid");
    }
    throw new GoogleError(
      "Google Agenda ne répond pas. Réessaie dans quelques minutes.",
      "unavailable",
    );
  }
  try {
    const json: unknown = await res.json();
    if (isRecord(json)) return json;
  } catch {
    // traité plus bas
  }
  throw new GoogleError("Réponse inattendue de Google Agenda.", "invalid");
}

/** Agendas du compte (principal d'abord, puis les siens, puis les autres). */
export async function listGoogleCalendars(
  fetch: FetchLike,
  accessToken: string,
): Promise<GoogleCalendar[]> {
  const calendars: GoogleCalendar[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < LIST_MAX_PAGES; page++) {
    const params = new URLSearchParams({
      minAccessRole: "reader",
      maxResults: "250",
      fields: "items(id,summary,summaryOverride,primary,accessRole),nextPageToken",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const json = await calendarCall(
      fetch,
      accessToken,
      `${CALENDAR_BASE}/users/me/calendarList?${params.toString()}`,
      { method: "GET" },
    );
    for (const c of Array.isArray(json.items) ? json.items : []) {
      if (!isRecord(c) || typeof c.id !== "string" || c.id.length === 0 || c.id.length > 1000) {
        continue;
      }
      const label =
        typeof c.summaryOverride === "string" && c.summaryOverride.trim()
          ? c.summaryOverride
          : c.summary;
      calendars.push({
        id: c.id,
        name: (typeof label === "string" && label.trim() ? label.trim() : "Agenda").slice(0, 255),
        primary: c.primary === true,
        owned: c.accessRole === "owner",
      });
    }
    pageToken =
      typeof json.nextPageToken === "string" && json.nextPageToken ? json.nextPageToken : null;
    if (!pageToken) break;
  }
  return calendars.sort(
    (a, b) => Number(b.primary) - Number(a.primary) || Number(b.owned) - Number(a.owned),
  );
}

/**
 * Agendas lus par défaut (rien de choisi) : ceux dont la personne est propriétaire (le
 * principal en premier), au plus 20. Sans propriétaire : le principal seulement.
 */
export function defaultCalendarIds(calendars: readonly GoogleCalendar[]): string[] {
  const owned = calendars.filter((c) => c.owned || c.primary).map((c) => c.id);
  return (owned.length > 0 ? owned : ["primary"]).slice(0, GOOGLE_MAX_CALENDARS);
}

/** Un élément de `events.list` → événement occupé, ou `null` (libre, annulé, refusé, illisible). */
export function toGoogleEvent(raw: unknown): ExternalBusyEvent | null {
  if (!isRecord(raw)) return null;
  if (raw.status === "cancelled" || raw.transparency === "transparent") return null;
  if (Array.isArray(raw.attendees)) {
    const me = raw.attendees.find((a) => isRecord(a) && a.self === true);
    if (isRecord(me) && me.responseStatus === "declined") return null;
  }
  const title = typeof raw.summary === "string" ? raw.summary : undefined;
  const start = isRecord(raw.start) ? raw.start : null;
  const end = isRecord(raw.end) ? raw.end : null;
  if (!start || !end) return null;
  if (typeof start.date === "string" && typeof end.date === "string") {
    const r = allDayRange(start.date, end.date);
    return r ? { kind: "allDay", firstDay: r.from, lastDay: r.to, title } : null;
  }
  if (typeof start.dateTime !== "string" || typeof end.dateTime !== "string") return null;
  const s = new Date(start.dateTime);
  const e = new Date(end.dateTime);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return null;
  return { kind: "timed", start: s, end: e, title };
}

/** Événements occupés d'un agenda entre deux instants (récurrences dépliées par Google). */
async function calendarEvents(
  fetch: FetchLike,
  accessToken: string,
  calendarId: string,
  range: { start: Date; end: Date },
): Promise<{ events: ExternalBusyEvent[]; truncated: boolean }> {
  const events: ExternalBusyEvent[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < EVENTS_MAX_PAGES; page++) {
    const params = new URLSearchParams({
      timeMin: range.start.toISOString(),
      timeMax: range.end.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      // Seulement ce qui sert : jamais le lieu, la description ni les adresses des invités.
      fields:
        "items(summary,status,transparency,start,end,attendees(self,responseStatus)),nextPageToken",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const json = await calendarCall(
      fetch,
      accessToken,
      `${CALENDAR_BASE}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
      { method: "GET" },
    );
    for (const item of Array.isArray(json.items) ? json.items : []) {
      const ev = toGoogleEvent(item);
      if (ev) events.push(ev);
    }
    pageToken =
      typeof json.nextPageToken === "string" && json.nextPageToken ? json.nextPageToken : null;
    if (!pageToken) return { events, truncated: false };
  }
  return { events, truncated: true };
}

/**
 * Événements occupés (avec leur titre) des agendas `calendarIds` entre deux instants.
 * `failed` : agendas que Google n'a pas pu lire (supprimés, plus partagés…). Si AUCUN agenda
 * n'a pu être lu, erreur (« reconnecter » si Google a refusé l'accès).
 */
export async function getGoogleEvents(
  fetch: FetchLike,
  accessToken: string,
  calendarIds: readonly string[],
  range: { start: Date; end: Date },
): Promise<{ events: ExternalBusyEvent[]; failed: string[]; truncated: boolean }> {
  const ids = calendarIds.slice(0, GOOGLE_MAX_CALENDARS);
  const events: ExternalBusyEvent[] = [];
  const failed: string[] = [];
  let truncated = false;
  let refused: GoogleError | null = null;
  for (const id of ids) {
    try {
      const r = await calendarEvents(fetch, accessToken, id, range);
      events.push(...r.events);
      truncated ||= r.truncated;
    } catch (e) {
      if (!(e instanceof GoogleError)) throw e;
      // Google ne répond pas : inutile d'essayer les autres agendas.
      if (e.kind === "unavailable") throw e;
      if (e.kind === "reauth") refused = e;
      failed.push(id);
    }
  }
  if (ids.length > 0 && failed.length === ids.length) {
    throw (
      refused ??
      new GoogleError(
        "Google Agenda ne donne accès à aucun des agendas choisis. Choisis-en d'autres.",
        "invalid",
      )
    );
  }
  return { events, failed, truncated };
}
