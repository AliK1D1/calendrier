import type { Metadata } from "next";
import Link from "next/link";

import { LogoMark } from "@/components/logo-mark";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ownText } from "@/lib/i18n/lookup";
import { getI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

import { demanderLien } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.reset.metaTitle };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** /connexion/oubli : demander un lien pour choisir un nouveau mot de passe. */
export default async function MotDePasseOublie({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { t } = await getI18n();
  const tr = t.auth.reset;
  const configured = isSupabaseConfigured();
  const code = first(params.erreur);
  const erreur = code ? ownText(tr.errors, code) : undefined;
  const envoye = first(params.envoye) === "1";

  return (
    <main className="grille-4 mx-auto min-h-dvh max-w-md content-center gap-y-6 px-4 py-12">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="font-display flex items-center gap-2.5 font-bold tracking-tight">
          <LogoMark /> {t.common.appName}
        </Link>
        <LanguageSwitcher />
      </div>
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-2xl sm:text-[1.75rem]">
            {tr.title}
          </CardTitle>
          <CardDescription>{tr.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {erreur && (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/8 text-destructive rounded-lg border p-3 text-sm"
            >
              {erreur}
            </p>
          )}
          {envoye ? (
            <p
              role="status"
              className="border-success/50 bg-success/10 rounded-md border p-3 text-sm"
            >
              {tr.sent}
            </p>
          ) : (
            <form action={demanderLien} className="flex flex-col gap-3 text-sm">
              <label htmlFor="reset-email" className="font-medium">
                {t.auth.email}
              </label>
              <Input
                id="reset-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                disabled={!configured}
              />
              <SubmitButton disabled={!configured}>{tr.send}</SubmitButton>
            </form>
          )}
          <p className="text-center text-sm">
            <Link href="/connexion" className="font-medium underline">
              {tr.back}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
