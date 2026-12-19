"use client";

import { useCallback, useState, useTransition } from "react";

import { useConfirm } from "@/components/confirm-dialog";
import { type Flash, FlashMessage } from "@/components/flash-message";
import type { PlanView } from "@/lib/plans/view";

import { PlanCard } from "./plan-card";
import { SharePanel, type ShareTarget } from "./share-panel";
import { useI18n } from "@/lib/i18n/client";

type Result = { ok: true } | { ok: false; error: string };

/** Actions des plans (actions serveur dans l'app ; remplaçables pour une page de démo). */
export interface PlanActions {
  repondre: (planId: unknown, accept: unknown, groupId?: unknown) => Promise<Result>;
  annuler: (planId: unknown, groupId?: unknown) => Promise<Result>;
  /** Segment 26 : lien public du plan (absent : pas de bouton « Partager »). */
  partager?: (
    planId: unknown,
    groupId?: unknown,
  ) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;
  arreterPartage?: (planId: unknown, groupId?: unknown) => Promise<Result>;
}

/** Liste de plans avec les boutons de réponse ; messages en bas de l'écran. */
export function PlanList({
  plans,
  actions,
  showGroup,
}: {
  plans: PlanView[];
  actions: PlanActions;
  showGroup?: boolean;
}) {
  const { t } = useI18n();
  const tp = t.plans;
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<Flash>(null);
  const clear = useCallback(() => setMessage(null), []);
  const { confirm, confirmDialog } = useConfirm();
  const [sharing, setSharing] = useState<(ShareTarget & { plan: PlanView }) | null>(null);

  function share(p: PlanView) {
    const partager = actions.partager;
    if (!partager) return;
    setMessage(null);
    setBusyId(p.id);
    startTransition(async () => {
      const r = await partager(p.id, p.groupId);
      setBusyId(null);
      if (!r.ok) {
        setMessage({ type: "erreur", text: r.error });
        return;
      }
      const day = p.dayLabel.charAt(0).toUpperCase() + p.dayLabel.slice(1);
      setSharing({
        plan: p,
        title: p.title,
        url: r.url,
        message: tp.share.message(p.title, `${day}, ${p.timeLabel}`, p.where, r.url),
        canStop: p.share?.canStop ?? true,
      });
    });
  }

  async function stopSharing() {
    const target = sharing;
    const stop = actions.arreterPartage;
    if (!target || !stop) return;
    setSharing(null);
    const yes = await confirm({
      message: tp.share.confirmStop(target.title),
      action: tp.share.stop,
    });
    if (yes) run(target.plan.id, () => stop(target.plan.id, target.plan.groupId), tp.share.stopped);
  }

  function run(id: string, action: () => Promise<Result>, ok: string) {
    setMessage(null);
    setBusyId(id);
    startTransition(async () => {
      const r = await action();
      setMessage(r.ok ? { type: "ok", text: ok } : { type: "erreur", text: r.error });
      setBusyId(null);
    });
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {plans.map((p) => (
          <PlanCard
            key={p.id}
            plan={p}
            showGroup={showGroup}
            pending={pending && busyId === p.id}
            onRespond={(accept) =>
              run(
                p.id,
                () => actions.repondre(p.id, accept, p.groupId),
                accept
                  ? p.repeatLabel
                    ? tp.addedSeries(p.title)
                    : tp.added(p.title)
                  : p.repeatLabel
                    ? tp.leftSeries(p.title)
                    : tp.declinedMsg(p.title),
              )
            }
            onShare={actions.partager ? () => share(p) : undefined}
            onCancel={async () => {
              const series = p.repeatLabel !== null;
              const yes = await confirm({
                message: series ? tp.confirmStopSeries(p.title) : tp.confirmCancel(p.title),
                action: series ? tp.stopSeries : tp.cancelPlan,
              });
              if (yes) {
                run(
                  p.id,
                  () => actions.annuler(p.id, p.groupId),
                  series ? tp.seriesStopped : tp.cancelledMsg,
                );
              }
            }}
          />
        ))}
      </ul>
      <SharePanel target={sharing} onClose={() => setSharing(null)} onStop={stopSharing} />
      <FlashMessage message={message} onClose={clear} />
      {confirmDialog}
    </>
  );
}
