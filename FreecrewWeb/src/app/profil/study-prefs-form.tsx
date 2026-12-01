"use client";

import { useState } from "react";

import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";
import { formatClockLocale, formatDuration } from "@/lib/i18n/format";
import type { StudyPreferences } from "@/lib/scheduling/types";
import { formatClock, parseClock } from "@/lib/scheduling/weeklyBlocks";
import {
  adjustStudyPrefsChoice,
  BREAK_CHOICES,
  KEEP_FREE_CHOICES,
  SESSION_LENGTH_CHOICES,
  STUDY_HOUR_CHOICES,
  type StudyPrefsChoice,
  studyPrefsOptions,
} from "@/lib/study/validation";

import { enregistrerPreferencesEtude } from "../etude/actions";
import { useSaveSection } from "./save-all";

const SELECT =
  "border-input focus-visible:ring-ring/50 dark:bg-input/30 h-11 w-full sm:h-10 rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-[3px] md:text-sm";

/** Liste triée qui contient toujours la valeur actuelle. */
const withCurrent = (list: readonly number[], current: number) =>
  [...new Set([...list, current])].sort((a, b) => a - b);

const HOURS = STUDY_HOUR_CHOICES;

/** Préférences d'étude : durée des séances, maximum par jour, pause, heures, veille, soirées. */
export function StudyPrefsForm({ prefs }: { prefs: StudyPreferences }) {
  const { locale, t, tr } = useI18n();
  const ts = t.profile.study;
  // Durées et heures d'étude liées entre elles : chaque changement réajuste les autres pour
  // que le réglage reste valable (sinon l'enregistrement était refusé).
  const [saved, setSaved] = useState(() => ({
    choice: adjustStudyPrefsChoice({
      minSession: prefs.minSessionMinutes,
      maxSession: prefs.maxSessionMinutes,
      maxPerDay: prefs.maxStudyMinutesPerDay,
      start: parseClock(prefs.studyHours.start) ?? 8 * 60,
      end: parseClock(prefs.studyHours.end) ?? 22 * 60,
    }),
    breakMinutes: prefs.breakMinutes,
    eveCutoff: prefs.eveCutoff ?? "",
    keepFree: Math.round(prefs.keepFreeRatio * 100),
  }));
  const [choice, setChoice] = useState<StudyPrefsChoice>(saved.choice);
  const update = (patch: Partial<StudyPrefsChoice>) =>
    setChoice((c) => adjustStudyPrefsChoice({ ...c, ...patch }));
  const { minSession, maxSession, maxPerDay } = choice;
  const options = studyPrefsOptions(choice);
  const [breakMinutes, setBreak] = useState(saved.breakMinutes);
  const [eveCutoff, setEve] = useState(saved.eveCutoff);
  const [keepFree, setKeep] = useState(saved.keepFree);
  const [error, setError] = useState<string | null>(null);
  const dirty =
    (Object.keys(choice) as (keyof StudyPrefsChoice)[]).some(
      (k) => choice[k] !== saved.choice[k],
    ) ||
    breakMinutes !== saved.breakMinutes ||
    eveCutoff !== saved.eveCutoff ||
    keepFree !== saved.keepFree;
  const { submit } = useSaveSection(
    "etude",
    dirty,
    async () => {
      setError(null);
      const r = await enregistrerPreferencesEtude({
        minSession,
        maxSession,
        maxPerDay,
        breakMinutes,
        studyStart: formatClock(choice.start),
        studyEnd: formatClock(choice.end),
        eveCutoff,
        keepFreePercent: keepFree,
      });
      if (!r.ok) {
        setError(tr(r.error));
        return false;
      }
      setSaved({ choice, breakMinutes, eveCutoff, keepFree });
      return true;
    },
    () => {
      setChoice(saved.choice);
      setBreak(saved.breakMinutes);
      setEve(saved.eveCutoff);
      setKeep(saved.keepFree);
      setError(null);
    },
  );

  const hourOptions = (list: readonly number[]) =>
    list.map((m) => (
      <option key={m} value={m}>
        {formatClockLocale(m, locale)}
      </option>
    ));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="seance-min">{ts.minSession}</Label>
          <select
            id="seance-min"
            className={SELECT}
            value={minSession}
            onChange={(e) => update({ minSession: Number(e.target.value) })}
          >
            {withCurrent(
              SESSION_LENGTH_CHOICES.filter((m) => m <= 120),
              minSession,
            ).map((m) => (
              <option key={m} value={m}>
                {formatDuration(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="seance-max">{ts.maxSession}</Label>
          <select
            id="seance-max"
            className={SELECT}
            value={maxSession}
            onChange={(e) => update({ maxSession: Number(e.target.value) })}
          >
            {withCurrent(options.maxSession, maxSession).map((m) => (
              <option key={m} value={m}>
                {formatDuration(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="max-jour">{ts.maxPerDay}</Label>
          <select
            id="max-jour"
            className={SELECT}
            value={maxPerDay}
            onChange={(e) => update({ maxPerDay: Number(e.target.value) })}
          >
            {withCurrent(options.maxPerDay, maxPerDay).map((m) => (
              <option key={m} value={m}>
                {formatDuration(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pause">{ts.breakBetween}</Label>
          <select
            id="pause"
            className={SELECT}
            value={breakMinutes}
            onChange={(e) => setBreak(Number(e.target.value))}
          >
            {withCurrent(BREAK_CHOICES, breakMinutes).map((m) => (
              <option key={m} value={m}>
                {m === 0 ? ts.noBreak : formatDuration(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="etude-debut">{ts.from}</Label>
          <select
            id="etude-debut"
            className={SELECT}
            value={choice.start}
            onChange={(e) => update({ start: Number(e.target.value) })}
          >
            {hourOptions(withCurrent(options.start, choice.start))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="etude-fin">{ts.until}</Label>
          <select
            id="etude-fin"
            className={SELECT}
            value={choice.end}
            onChange={(e) => update({ end: Number(e.target.value) })}
          >
            {hourOptions(withCurrent(options.end, choice.end))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="veille">{ts.eve}</Label>
          <select
            id="veille"
            className={SELECT}
            value={eveCutoff}
            onChange={(e) => setEve(e.target.value)}
          >
            <option value="">{ts.noLimit}</option>
            {withCurrent(
              HOURS.filter((m) => m >= 17 * 60 && m < 24 * 60),
              parseClock(eveCutoff || "21:00") ?? 21 * 60,
            ).map((m) => (
              <option key={m} value={formatClock(m)}>
                {formatClockLocale(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="garder-libre">{ts.keepFree}</Label>
          <select
            id="garder-libre"
            className={SELECT}
            value={keepFree}
            onChange={(e) => setKeep(Number(e.target.value))}
          >
            {withCurrent(KEEP_FREE_CHOICES, keepFree).map((p) => (
              <option key={p} value={p}>
                {p === 0 ? ts.keepFreeNone : ts.keepFreeAtLeast(p)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
