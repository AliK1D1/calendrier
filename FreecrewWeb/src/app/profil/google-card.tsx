"use client";

import { CalendarSync, RefreshCw, Unplug } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/client";

import {
  actualiserGoogle,
  choisirAgendasGoogle,
  deconnecterGoogle,
  type GoogleCalendarsResult,
  listerAgendasGoogle,
} from "./google-actions";

export interface GoogleCardProps {
  /** Le site a les clés Google (sinon : bouton désactivé, explication). */
  configured: boolean;
  /** Migration 0024 appliquée. */
  dbReady: boolean;
  status: {
    accountEmail: string;
    /** Agendas choisis ; 0 : par défaut (ses propres agendas). */
    calendarCount: number;
    /** Déjà mis en forme (« il y a 5 min »), ou null : jamais. */
    lastSynced: string | null;
    lastSyncError: string;
  } | null;
  /** Message au retour de Google (paramètre `?google=`). */
  returnMessage: { ok: boolean; text: string } | null;
}

/** Carte « Google Agenda » de la page Profil (même principe que la carte Outlook). */
export function GoogleCard({ configured, dbReady, status, returnMessage }: GoogleCardProps) {
  const router = useRouter();
  const { t, tr } = useI18n();
  const tg = t.profile.google;
  const [message, setMessage] = useState(returnMessage);
  const [pending, startTransition] = useTransition();
  const [calendars, setCalendars] = useState<Extract<GoogleCalendarsResult, { ok: true }> | null>(
    null,
  );
  const [checked, setChecked] = useState<string[]>([]);
  const { confirm, confirmDialog } = useConfirm();

  const run = (
    fn: () => Promise<{ ok: true; text?: string } | { ok: false; error: string }>,
    okText: string,
  ) => {
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      setMessage(
        r.ok ? { ok: true, text: r.text ? tr(r.text) : okText } : { ok: false, text: tr(r.error) },
      );
      router.refresh();
    });
  };

  return (
    <Card id="google" className="scroll-mt-32">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarSync className="size-5" aria-hidden /> {tg.title}
        </CardTitle>
        <CardDescription>{tg.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {!dbReady ? (
          <p role="alert" className="text-destructive">
            {t.profile.dbOutdated("0024")}
          </p>
        ) : !status ? (
          <>
            <p className="text-muted-foreground">{tg.intro}</p>
            {configured ? (
              <Button asChild className="sm:self-start">
                {/* Lien simple : la route redirige vers la page d'autorisation Google. */}
                <a href="/api/google/connect">{tg.connect}</a>
              </Button>
            ) : (
              <p className="text-muted-foreground">{tg.notConfigured}</p>
            )}
          </>
        ) : (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-muted-foreground">{tg.account}</dt>
              <dd className="break-all">{status.accountEmail || tg.googleAccount}</dd>
              <dt className="text-muted-foreground">{tg.calendars}</dt>
              <dd>
                {status.calendarCount > 0
                  ? tg.calendarCount(status.calendarCount)
                  : tg.defaultCalendars}
              </dd>
              <dt className="text-muted-foreground">{tg.lastSync}</dt>
              <dd>{status.lastSynced ?? tg.notYet}</dd>
            </dl>
            {status.lastSyncError && (
              <p role="alert" className="text-destructive">
                {tr(status.lastSyncError)}
              </p>
            )}
            {calendars && (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (checked.length === 0) {
                    setMessage({ ok: false, text: tg.pickOne });
                    return;
                  }
                  const ids = checked;
                  run(() => choisirAgendasGoogle(ids), tg.chosen);
                  setCalendars(null);
                }}
              >
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 font-medium">{tg.calendarsToRead}</legend>
                  {calendars.calendars.map((c) => (
                    <label key={c.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={checked.includes(c.id)}
                        onChange={(e) =>
                          setChecked((prev) =>
                            e.target.checked
                              ? [...prev, c.id].slice(0, 20)
                              : prev.filter((id) => id !== c.id),
                          )
                        }
                      />
                      <span className="break-words">
                        {c.name}
                        {c.primary ? tg.primarySuffix : c.owned ? "" : tg.sharedSuffix}
                      </span>
                    </label>
                  ))}
                </fieldset>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={pending}>
                    {tg.choose}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setCalendars(null)}>
                    {t.common.cancel}
                  </Button>
                </div>
              </form>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={pending || !configured}
                onClick={() => run(actualiserGoogle, tg.synced)}
              >
                <RefreshCw className={pending ? "animate-spin" : undefined} aria-hidden />
                {pending ? tg.oneMoment : tg.refreshNow}
              </Button>
              {!calendars && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || !configured}
                  onClick={() => {
                    setMessage(null);
                    startTransition(async () => {
                      const r = await listerAgendasGoogle();
                      if (!r.ok) {
                        setMessage({ ok: false, text: tr(r.error) });
                        return;
                      }
                      setCalendars(r);
                      setChecked(r.current.filter((id) => r.calendars.some((c) => c.id === id)));
                    });
                  }}
                >
                  {tg.chooseCalendars}
                </Button>
              )}
              {configured && status.lastSyncError && (
                <Button asChild variant="outline">
                  <a href="/api/google/connect">{tg.reconnect}</a>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={async () => {
                  const yes = await confirm({
                    message: tg.confirmDisconnect,
                    action: tg.disconnect,
                  });
                  if (!yes) return;
                  run(deconnecterGoogle, tg.disconnected);
                }}
              >
                <Unplug aria-hidden /> {tg.disconnect}
              </Button>
            </div>
          </>
        )}
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={message.ok ? "text-success" : "text-destructive"}
          >
            {message.text}
          </p>
        )}
        {confirmDialog}
      </CardContent>
    </Card>
  );
}
