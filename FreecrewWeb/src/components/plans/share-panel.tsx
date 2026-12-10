"use client";

import { Copy, ImageIcon, Share2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/client";

export interface ShareTarget {
  title: string;
  url: string;
  /** Texte à coller dans la conversation (avec le lien à la fin). */
  message: string;
  canStop: boolean;
}

/**
 * Segment 26 : fenêtre « Partager ce moment ». Aperçu de l'image, lien à copier, partage du
 * téléphone (navigator.share) quand il existe, et « Arrêter le partage ».
 */
export function SharePanel({
  target,
  onClose,
  onStop,
}: {
  target: ShareTarget | null;
  onClose: () => void;
  onStop: () => void;
}) {
  const { t } = useI18n();
  const ts = t.plans.share;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [note, setNote] = useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (target && !el.open) {
      setNote(null);
      el.showModal();
    }
    if (!target && el.open) el.close();
  }, [target]);

  async function copy() {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.message);
      setNote(ts.copied);
    } catch {
      setNote(ts.copyFailed);
    }
  }

  async function nativeShare() {
    if (!target) return;
    try {
      await navigator.share({ title: target.title, text: target.message });
    } catch {
      // Partage annulé par la personne : rien à faire.
    }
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
      {target && (
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id={titleId} className="titre-section break-words">
                {ts.panelTitle}
              </h2>
              <p className="text-muted-foreground text-sm">{ts.panelHint}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={ts.close}
              onClick={onClose}
            >
              <X />
            </Button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- image générée, taille fixe */}
          <img
            src={`${target.url}/image`}
            alt={target.title}
            width={1200}
            height={630}
            className="bg-muted aspect-[1200/630] w-full rounded-xl border"
          />
          <Input
            readOnly
            value={target.url}
            aria-label={ts.copy}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex flex-wrap gap-2">
            {canNativeShare && (
              <Button type="button" onClick={nativeShare}>
                <Share2 /> {ts.shareNative}
              </Button>
            )}
            <Button type="button" variant={canNativeShare ? "outline" : "default"} onClick={copy}>
              <Copy /> {ts.copy}
            </Button>
            <Button asChild variant="ghost">
              <a href={`${target.url}/image`} target="_blank" rel="noopener">
                <ImageIcon /> {ts.viewImage}
              </a>
            </Button>
          </div>
          {note && (
            <p role="status" className="text-sm font-medium">
              {note}
            </p>
          )}
          {target.canStop && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive self-start"
              onClick={onStop}
            >
              {ts.stop}
            </Button>
          )}
        </div>
      )}
    </dialog>
  );
}
