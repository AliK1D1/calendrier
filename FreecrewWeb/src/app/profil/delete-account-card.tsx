"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/client";

import { supprimerMonCompte } from "./account-actions";

/**
 * Carte « Supprimer mon compte » (App Store 5.1.1 (v), Loi 25). Hors de la barre « Enregistrer
 * les modifications » : c'est une action à part, qu'on ne peut pas défaire, avec confirmation.
 */
export function DeleteAccountCard() {
  const { t, tr } = useI18n();
  const td = t.profile.deleteAccount;
  const { confirm, confirmDialog } = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onClick = async () => {
    if (!(await confirm({ message: td.confirm, action: td.button }))) return;
    setError(null);
    startTransition(async () => {
      // En cas de réussite, l'action redirige vers /connexion.
      const r = await supprimerMonCompte();
      if (!r.ok) setError(tr(r.error));
    });
  };

  return (
    <Card id="compte" className="border-destructive/40 scroll-mt-32">
      <CardHeader>
        <CardTitle>{td.title}</CardTitle>
        <CardDescription>{td.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-muted-foreground">{td.details}</p>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <Button
          type="button"
          variant="destructive"
          className="sm:self-start"
          disabled={pending}
          onClick={onClick}
        >
          <Trash2 className="size-4" aria-hidden />
          {pending ? td.deleting : td.button}
        </Button>
      </CardContent>
      {confirmDialog}
    </Card>
  );
}
