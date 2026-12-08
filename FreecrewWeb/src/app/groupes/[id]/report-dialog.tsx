"use client";

import { Flag } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { REPORT_DETAILS_MAX, REPORT_REASONS, type ReportReason } from "@/lib/groups/report";
import { useI18n } from "@/lib/i18n/client";

import { signalerMembre } from "../actions";

/**
 * « Signaler » un membre (règle 1.2 de l'App Store) : raison + précisions, envoyé à l'équipe
 * Freecrew. `member` nul : fenêtre fermée.
 */
export function ReportDialog({
  groupId,
  member,
  onClose,
  onSent,
}: {
  groupId: string;
  member: { userId: string; displayName: string } | null;
  onClose: () => void;
  onSent: (text: string) => void;
}) {
  const { t, tr } = useI18n();
  const tg = t.groups;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (member && !el.open) {
      setReason(null);
      setDetails("");
      setError(null);
      el.showModal();
    }
    if (!member && el.open) el.close();
  }, [member]);

  function send() {
    if (!member) return;
    setError(null);
    startTransition(async () => {
      const r = await signalerMembre({ groupId, reportedId: member.userId, reason, details });
      if (r.ok) onSent(tg.reportSent);
      else setError(tr(r.error));
    });
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="bg-popover text-popover-foreground shadow-flottant m-0 mt-auto w-full max-w-none rounded-t-2xl border p-0 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      {member && (
        <form
          className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <h2 id={titleId} className="titre-section flex items-center gap-2 break-words">
            <Flag className="size-5" aria-hidden /> {tg.reportTitle(member.displayName)}
          </h2>
          <p className="text-muted-foreground text-sm">{tg.reportIntro}</p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{tg.reportReason}</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="raison"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-primary size-4"
                />
                {tg.reportReasons[r]}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${titleId}-details`}>
              {reason === "other" ? tg.reportDetailsOther : tg.reportDetails}
            </Label>
            <textarea
              id={`${titleId}-details`}
              value={details}
              maxLength={REPORT_DETAILS_MAX}
              rows={3}
              placeholder={tg.reportDetailsPlaceholder}
              onChange={(e) => setDetails(e.target.value)}
              className="border-input bg-background rounded-md border px-3 py-2 text-sm"
            />
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending || !reason}>
              {tg.reportSend}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
