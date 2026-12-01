import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { calendarName, combineCalendars, isZip, readCalendarArchive } from "../archive";
import { parseIcs } from "../ics";

/** Agenda comme ceux d'un export Google (CRLF, X-WR-CALNAME, événements en UTC). */
function agenda(name: string, events: string[][]): string {
  return [
    "BEGIN:VCALENDAR",
    "PRODID:-//Google Inc//Google Calendar 70.9054//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${name}`,
    "X-WR-TIMEZONE:America/Toronto",
    ...events.flatMap((e, i) => [
      "BEGIN:VEVENT",
      `UID:${name}-${i}@google.com`,
      ...e,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

const SCHOOL = agenda("School", [
  [
    "SUMMARY:Philo",
    "DTSTART;TZID=America/Toronto:20270118T100000",
    "DTEND;TZID=America/Toronto:20270118T120000",
    "RRULE:FREQ=WEEKLY;WKST=SU;UNTIL=20270208T150000Z;BYDAY=MO",
  ],
]);
const WORK = agenda("Work", [
  ["SUMMARY:Quart", "DTSTART:20270120T220000Z", "DTEND:20270121T020000Z"],
]);
const GYM = agenda("Gym", []);

function googleZip(files: Record<string, string>): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

describe("readCalendarArchive : .zip d'export Google", () => {
  const zip = googleZip({
    "School_7c390a11b21f@group.calendar.google.com.ics": SCHOOL,
    "Gym_2716454f4f96@group.calendar.google.com.ics": GYM,
    "Work_2bdac89fbd72@group.calendar.google.com.ics": WORK,
    "lisezmoi.txt": "pas un agenda",
  });

  it("liste les agendas, les vides à la fin, sans les autres fichiers", () => {
    expect(isZip(zip)).toBe(true);
    const r = readCalendarArchive(zip);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.calendars.map((c) => [c.name, c.eventCount])).toEqual([
      ["School", 1],
      ["Work", 1],
      ["Gym", 0],
    ]);
  });

  it("assemble les agendas cochés en un seul aperçu (rien ne s'efface entre eux)", () => {
    const r = readCalendarArchive(zip);
    if (!r.ok) throw new Error(r.error);
    const text = combineCalendars(r.calendars.filter((c) => c.eventCount > 0).map((c) => c.text));
    const p = parseIcs(text, { today: "2026-12-01" });
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.value.eventCount).toBe(2);
    expect(p.value.blocks.map((b) => b.title).sort()).toEqual(["Philo", "Quart"]);
  });

  it("refuse un fichier qui n'est pas un .zip, ou un .zip sans agenda", () => {
    expect(readCalendarArchive(strToU8(SCHOOL))).toEqual({ ok: false, error: "notZip" });
    expect(readCalendarArchive(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toEqual({
      ok: false,
      error: "notZip",
    });
    expect(readCalendarArchive(googleZip({ "a.txt": "x" }))).toEqual({
      ok: false,
      error: "noCalendar",
    });
  });

  it("refuse un .zip avec un agenda trop gros", () => {
    const big = `${SCHOOL}X-PAD:${"a".repeat(5_000_001)}\r\n`;
    expect(readCalendarArchive(googleZip({ "big.ics": big }))).toEqual({
      ok: false,
      error: "tooBig",
    });
  });
});

describe("calendarName", () => {
  it("lit X-WR-CALNAME (replié, échappé) ; sinon le nom du fichier", () => {
    expect(calendarName("X-WR-CALNAME:EXAM \r\n FINAL\\, hiver\r\n")).toBe("EXAM FINAL, hiver");
    expect(calendarName("BEGIN:VCALENDAR\r\n")).toBeNull();
    const zip = googleZip({
      "my calendar_ali@gmail.com.ics": SCHOOL.replace("X-WR-CALNAME:School\r\n", ""),
    });
    const r = readCalendarArchive(zip);
    expect(r.ok && r.calendars[0].name).toBe("my calendar");
  });
});
