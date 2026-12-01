"use client";

import { useState } from "react";

import { useI18n } from "@/lib/i18n/client";

import { enregistrerConfidentialite } from "./actions";
import { useSaveSection } from "./save-all";

/** Option « les autres voient Occupé au lieu du titre de mes blocs » (activée par défaut). */
export function PrivacyForm({ hideTitles }: { hideTitles: boolean }) {
  const { t, tr } = useI18n();
  const [saved, setSaved] = useState(hideTitles);
  const [hide, setHide] = useState(hideTitles);
  const [error, setError] = useState<string | null>(null);
  const { submit } = useSaveSection(
    "confidentialite",
    hide !== saved,
    async () => {
      setError(null);
      const r = await enregistrerConfidentialite(hide);
      if (!r.ok) {
        setError(tr(r.error));
        return false;
      }
      setSaved(hide);
      return true;
    },
    () => {
      setHide(saved);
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
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={hide}
          onChange={(e) => setHide(e.target.checked)}
          className="mt-0.5 size-4 shrink-0"
        />
        <span>{t.profile.privacy.hideTitles}</span>
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
