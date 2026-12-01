"use client";

import { useState } from "react";

import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";
import { formatClockLocale } from "@/lib/i18n/format";
import { formatClock } from "@/lib/scheduling/weeklyBlocks";

import { enregistrerHeuresCalmes } from "./actions";
import { useSaveSection } from "./save-all";

/** Choix proposés (toutes les 30 min) ; la valeur actuelle est ajoutée si elle n'y est pas. */
function options(from: number, to: number, current: number | null): number[] {
  const list: number[] = [];
  for (let m = from; m <= to; m += 30) list.push(m);
  if (current !== null && !list.includes(current)) list.push(current);
  return list.sort((a, b) => a - b);
}

const SELECT =
  "border-input focus-visible:ring-ring/50 h-11 sm:h-10 w-full rounded-md border bg-transparent px-3 text-base outline-none focus-visible:ring-[3px] md:text-sm";

/** « Heures où je ne sors pas » : avant telle heure, après telle heure. */
export function QuietHoursForm({ before, after }: { before: number | null; after: number | null }) {
  const { locale, t, tr } = useI18n();
  const tq = t.profile.quiet;
  const [saved, setSaved] = useState(() => ({
    avant: before === null ? "" : formatClock(before),
    apres: after === null ? "" : formatClock(after),
  }));
  const [avant, setAvant] = useState(saved.avant);
  const [apres, setApres] = useState(saved.apres);
  const [error, setError] = useState<string | null>(null);
  const { submit } = useSaveSection(
    "heures",
    avant !== saved.avant || apres !== saved.apres,
    async () => {
      setError(null);
      const r = await enregistrerHeuresCalmes({ before: avant, after: apres });
      if (!r.ok) {
        setError(tr(r.error));
        return false;
      }
      setSaved({ avant, apres });
      return true;
    },
    () => {
      setAvant(saved.avant);
      setApres(saved.apres);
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
          <Label htmlFor="calme-avant">{tq.before}</Label>
          <select
            id="calme-avant"
            className={SELECT}
            value={avant}
            onChange={(e) => setAvant(e.target.value)}
          >
            <option value="">{tq.noLimit}</option>
            {options(5 * 60, 12 * 60, before).map((m) => (
              <option key={m} value={formatClock(m)}>
                {formatClockLocale(m, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="calme-apres">{tq.after}</Label>
          <select
            id="calme-apres"
            className={SELECT}
            value={apres}
            onChange={(e) => setApres(e.target.value)}
          >
            <option value="">{tq.noLimit}</option>
            {options(17 * 60, 23 * 60 + 30, after).map((m) => (
              <option key={m} value={formatClock(m)}>
                {formatClockLocale(m, locale)}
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
