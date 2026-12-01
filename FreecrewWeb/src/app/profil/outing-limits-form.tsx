"use client";

import { useState } from "react";

import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";
import { OUTING_LIMIT_RANGE } from "@/lib/scheduling/outingLimits";

import { enregistrerLimiteSorties } from "./actions";
import { useSaveSection } from "./save-all";

const SELECT =
  "border-input focus-visible:ring-ring/50 h-11 sm:h-10 w-full rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-[3px] md:text-sm";

/** Choix de 1 à `max` (toujours avec la valeur actuelle). */
function choices(max: number, current: number | null): number[] {
  const list = Array.from({ length: max }, (_, i) => i + 1);
  if (current !== null && !list.includes(current)) list.push(current);
  return list.sort((a, b) => a - b);
}

/** « Limite de sorties » : plans de groupe par jour et par semaine au plus. */
export function OutingLimitsForm({
  perDay,
  perWeek,
}: {
  perDay: number | null;
  perWeek: number | null;
}) {
  const { t, tr } = useI18n();
  const to = t.plans.outingLimit;
  const [saved, setSaved] = useState(() => ({
    day: perDay === null ? "" : String(perDay),
    week: perWeek === null ? "" : String(perWeek),
  }));
  const [day, setDay] = useState(saved.day);
  const [week, setWeek] = useState(saved.week);
  const [error, setError] = useState<string | null>(null);
  const { submit } = useSaveSection(
    "sorties",
    day !== saved.day || week !== saved.week,
    async () => {
      setError(null);
      const r = await enregistrerLimiteSorties({ perDay: day, perWeek: week });
      if (!r.ok) {
        setError(tr(r.error));
        return false;
      }
      setSaved({ day, week });
      return true;
    },
    () => {
      setDay(saved.day);
      setWeek(saved.week);
      setError(null);
    },
  );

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
          <Label htmlFor="sorties-jour">{to.perDay}</Label>
          <select
            id="sorties-jour"
            className={SELECT}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          >
            <option value="">{to.none}</option>
            {choices(OUTING_LIMIT_RANGE.perDay.max, perDay).map((n) => (
              <option key={n} value={n}>
                {to.count(n)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sorties-semaine">{to.perWeek}</Label>
          <select
            id="sorties-semaine"
            className={SELECT}
            value={week}
            onChange={(e) => setWeek(e.target.value)}
          >
            <option value="">{to.none}</option>
            {choices(10, perWeek).map((n) => (
              <option key={n} value={n}>
                {to.count(n)}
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
