import type { Metadata } from "next";
import Link from "next/link";

import { LogoMark } from "@/components/logo-mark";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ownText } from "@/lib/i18n/lookup";
import { getI18n } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/supabase/server";

import { changerMotDePasse } from "./actions";
import { RecoveryFromHash } from "./recovery-from-hash";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.reset.newMetaTitle };
}

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * /connexion/nouveau : choisir un nouveau mot de passe. On y arrive connecté par le lien du
 * courriel (/auth/callback). Sans session : le lien a expiré, on propose d'en redemander un.
 */
export default async function NouveauMotDePasse({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { t } = await getI18n();
  const tr = t.auth.reset;
  const signup = t.auth.signup;
  const user = await getCurrentUser();
  const ok = first(params.ok) === "1";
  const code = first(params.erreur);
  const erreur = code ? ownText(tr.errors, code) : undefined;

  return (
    <main className="grille-4 mx-auto min-h-dvh max-w-md content-center gap-y-6 px-4 py-12">
      <Link href="/" className="font-display flex items-center gap-2.5 font-bold tracking-tight">
        <LogoMark /> {t.common.appName}
      </Link>
      {!user && <RecoveryFromHash />}
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-2xl sm:text-[1.75rem]">
            {tr.newTitle}
          </CardTitle>
          {!ok && user ? <CardDescription>{tr.newDescription}</CardDescription> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {ok ? (
            <>
              <p
                role="status"
                className="border-success/50 bg-success/10 rounded-md border p-3 text-sm"
              >
                {tr.done}
              </p>
              <Link href="/" className="text-center text-sm font-medium underline">
                {tr.goHome}
              </Link>
            </>
          ) : !user ? (
            <>
              <p role="alert" className="text-sm">
                {tr.expired}
              </p>
              <Link href="/connexion/oubli" className="text-center text-sm font-medium underline">
                {tr.askAgain}
              </Link>
            </>
          ) : (
            <>
              {erreur && (
                <p
                  role="alert"
                  className="border-destructive/40 bg-destructive/8 text-destructive rounded-lg border p-3 text-sm"
                >
                  {erreur}
                </p>
              )}
              <form action={changerMotDePasse} className="flex flex-col gap-3 text-sm">
                <label htmlFor="new-password" className="font-medium">
                  {tr.newPassword}
                </label>
                <Input
                  id="new-password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  aria-describedby="new-password-hint"
                />
                <p id="new-password-hint" className="text-muted-foreground text-xs">
                  {signup.passwordHint}
                </p>
                <label htmlFor="new-confirm" className="font-medium">
                  {signup.confirm}
                </label>
                <Input
                  id="new-confirm"
                  name="confirm"
                  type="password"
                  required
                  maxLength={72}
                  autoComplete="new-password"
                />
                <SubmitButton>{tr.save}</SubmitButton>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
