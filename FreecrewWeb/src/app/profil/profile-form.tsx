"use client";

import { useState } from "react";

import { TravelModePicker } from "@/components/travel-mode-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";
import { DISPLAY_NAME_MAX } from "@/lib/places/validation";
import type { TravelMode } from "@/lib/scheduling/types";

import { enregistrerProfil } from "./actions";
import { useSaveSection } from "./save-all";

export function ProfileForm({
  displayName,
  travelMode,
}: {
  displayName: string;
  travelMode: TravelMode;
}) {
  const { t, tr } = useI18n();
  const [saved, setSaved] = useState({ name: displayName, mode: travelMode });
  const [name, setName] = useState(displayName);
  const [mode, setMode] = useState<TravelMode>(travelMode);
  const [error, setError] = useState<string | null>(null);
  const { submit } = useSaveSection(
    "toi",
    name !== saved.name || mode !== saved.mode,
    async () => {
      setError(null);
      const r = await enregistrerProfil({ displayName: name, travelMode: mode });
      if (!r.ok) {
        setError(tr(r.error));
        return false;
      }
      setSaved({ name, mode });
      return true;
    },
    () => {
      setName(saved.name);
      setMode(saved.mode);
      setError(null);
    },
  );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="display-name">{t.profile.you.name}</Label>
        <Input
          id="display-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="nickname"
          required
        />
      </div>
      <TravelModePicker value={mode} onChange={setMode} />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
