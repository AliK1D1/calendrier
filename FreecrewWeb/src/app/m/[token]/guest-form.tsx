"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";
import { GUEST_NAME_MAX } from "@/lib/plans/share";

import { repondreMoment } from "./actions";

/** « Je suis là » sans compte : un prénom, un bouton. Puis changer de prénom ou se retirer. */
export function GuestForm({ token, myName }: { token: string; myName: string | null }) {
  const router = useRouter();
  const { t, tr } = useI18n();
  const ts = t.plans.share;
  const [name, setName] = useState(myName ?? "");
  const [editing, setEditing] = useState(myName === null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(going: boolean) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const r = await repondreMoment(token, name, going);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      if (going) {
        setEditing(false);
      } else {
        setName("");
        setEditing(true);
        setNotice(ts.removed);
      }
      router.refresh();
    });
  }

  if (myName !== null && !editing) {
    return (
      <div className="flex flex-col gap-3">
        <p
          role="status"
          className="border-success/40 bg-success/15 text-success flex items-center gap-2 rounded-lg border p-3 text-sm font-medium"
        >
          <Check className="size-4 shrink-0" aria-hidden /> {ts.youreIn(myName)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            {ts.rename}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            disabled={pending}
            onClick={() => send(false)}
          >
            <X /> {ts.cantGo}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {tr(error)}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        send(true);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prenom">{ts.yourName}</Label>
        <Input
          id="prenom"
          name="prenom"
          autoComplete="given-name"
          required
          maxLength={GUEST_NAME_MAX}
          placeholder={ts.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p className="text-muted-foreground text-xs">{ts.namePublic}</p>
      </div>
      <Button type="submit" size="lg" disabled={pending} className="self-start">
        <Check /> {pending ? ts.sending : myName !== null ? ts.save : ts.imIn}
      </Button>
      {notice && (
        <p role="status" className="text-muted-foreground text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {tr(error)}
        </p>
      )}
    </form>
  );
}
