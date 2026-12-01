/**
 * Export Google Agenda : Google ne donne pas un `.ics`, mais un `.zip` avec **un `.ics` par
 * agenda** (« School », « Work », « my calendar »…). Ce module ouvre le `.zip` dans le
 * navigateur, liste les agendas qu'il contient, puis assemble ceux qui sont cochés en un seul
 * texte `.ics` (plusieurs VCALENDAR à la suite, que `parseIcs` sait lire).
 *
 * Importer les agendas un par un ne marche pas : chaque import remplace le précédent. Les
 * assembler donne un seul aperçu et un seul import.
 *
 * Fonctions pures (aucun accès réseau, BD ni React). Chargé seulement à la demande, pour ne
 * pas alourdir la page.
 */
import { unzipSync } from "fflate";

import { ICS_MAX_BYTES, ICS_MAX_ZIP_ENTRIES } from "./limits";

/** Un agenda trouvé dans le `.zip`. */
export interface ArchiveCalendar {
  /** Nom de l'agenda (X-WR-CALNAME), sinon le nom du fichier sans l'identifiant Google. */
  name: string;
  /** Nom du fichier dans le `.zip`. */
  fileName: string;
  /** Contenu `.ics`. */
  text: string;
  /** Nombre d'événements (VEVENT). */
  eventCount: number;
}

/** Erreurs, traduites par l'interface. */
export type ArchiveError = "notZip" | "noCalendar" | "tooBig";

export type ArchiveResult =
  { ok: true; calendars: ArchiveCalendar[] } | { ok: false; error: ArchiveError };

/** Vrai si les octets commencent comme un `.zip` (« PK\x03\x04 », ou « PK\x05\x06 » s'il est vide). */
export function isZip(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/** Ouvre un `.zip` et en tire les agendas `.ics` (les vides à la fin). */
export function readCalendarArchive(bytes: Uint8Array): ArchiveResult {
  if (!isZip(bytes)) return { ok: false, error: "notZip" };

  let entries = 0;
  let tooBig = false;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      // Seulement les .ics, d'une taille raisonnable (taille annoncée avant décompression).
      filter: (f) => {
        if (!/\.ics$/i.test(f.name) || f.name.startsWith("__MACOSX/")) return false;
        entries += 1;
        if (entries > ICS_MAX_ZIP_ENTRIES || f.originalSize > ICS_MAX_BYTES) {
          tooBig = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    return { ok: false, error: "notZip" };
  }
  if (tooBig) return { ok: false, error: "tooBig" };

  const decoder = new TextDecoder("utf-8");
  const calendars: ArchiveCalendar[] = [];
  for (const [path, data] of Object.entries(files)) {
    // Taille réelle (la taille annoncée pourrait mentir).
    if (data.length > ICS_MAX_BYTES) return { ok: false, error: "tooBig" };
    const text = decoder.decode(data);
    if (!/BEGIN:VCALENDAR/i.test(text)) continue;
    const fileName = path.split("/").pop() ?? path;
    calendars.push({
      name: calendarName(text) ?? nameFromFile(fileName),
      fileName,
      text,
      eventCount: (text.match(/^BEGIN:VEVENT\s*$/gim) ?? []).length,
    });
  }
  if (calendars.length === 0) return { ok: false, error: "noCalendar" };

  calendars.sort(
    (a, b) =>
      Number(a.eventCount === 0) - Number(b.eventCount === 0) || a.name.localeCompare(b.name, "fr"),
  );
  return { ok: true, calendars };
}

/** Nom de l'agenda (X-WR-CALNAME), lignes repliées et échappements compris. */
export function calendarName(text: string): string | null {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const m = /^X-WR-CALNAME(?:;[^:\r\n]*)?:(.*)$/im.exec(unfolded);
  if (!m) return null;
  const name = m[1]
    .replace(/\\([\\;,])/g, "$1")
    .replace(/\\n/gi, " ")
    .trim();
  return name ? name.slice(0, 100) : null;
}

/** « School_7c39…@group.calendar.google.com.ics » → « School ». */
function nameFromFile(fileName: string): string {
  const base = fileName.replace(/\.ics$/i, "").replace(/@.*$/, "");
  return base.replace(/_[^_]*$/, "") || base || fileName;
}

/** Assemble des agendas `.ics` en un seul texte (VCALENDAR à la suite). */
export function combineCalendars(texts: string[]): string {
  return texts.map((t) => (/\r?\n$/.test(t) ? t : `${t}\r\n`)).join("");
}
