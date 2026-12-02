import type { Metadata } from "next";
import { ArrowLeft, ChevronDown, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { SUPPORT_PATH, contactEmail, mailtoHref } from "@/lib/contact";
import { getI18n } from "@/lib/i18n/server";

// La langue vient d'un témoin, et l'adresse de contact d'une variable d'environnement.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.help.metaTitle,
    description: t.help.metaDescription,
    alternates: { canonical: SUPPORT_PATH },
    openGraph: { url: SUPPORT_PATH, title: t.help.metaTitle, description: t.help.metaDescription },
  };
}

/** /aide : questions fréquentes et courriel de contact. Page publique, URL d'assistance App Store. */
export default async function Aide() {
  const { t } = await getI18n();
  const h = t.help;
  const courriel = contactEmail(process.env);

  return (
    <main className="grille-4 mx-auto min-h-dvh max-w-3xl content-start gap-y-10 px-4 pt-6 pb-16 sm:gap-y-12">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground -ml-1 flex h-11 items-center gap-2 px-1 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" />
          <LogoMark className="size-7" />
          <span>{h.back}</span>
        </Link>
        <LanguageSwitcher />
      </div>

      <header className="flex flex-col gap-4">
        <h1 className="font-display text-[clamp(2.25rem,1.5rem+4vw,3.5rem)] leading-[1] font-extrabold tracking-[-0.03em]">
          {h.title}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-lg">{h.intro}</p>
      </header>

      <section aria-labelledby="contact" className="rangee flex flex-col gap-3 p-5 sm:p-7">
        <h2
          id="contact"
          className="font-display flex items-center gap-2 text-2xl font-bold tracking-tight"
        >
          <Mail aria-hidden className="text-primary size-6" />
          {h.contactTitle}
        </h2>
        {courriel ? (
          <>
            <p className="text-lg">
              <a
                href={mailtoHref(courriel, h.contactSubject)}
                className="text-primary font-semibold break-all underline-offset-4 hover:underline"
              >
                {courriel}
              </a>
            </p>
            <p className="text-muted-foreground text-sm">{h.contactText}</p>
            <p className="text-muted-foreground text-sm">{h.contactTips}</p>
            <div>
              <Button asChild>
                <a href={mailtoHref(courriel, h.contactSubject)}>
                  <Mail aria-hidden />
                  {h.contactButton}
                </a>
              </Button>
            </div>
          </>
        ) : (
          <p className="text-muted-foreground text-sm">{h.contactMissing}</p>
        )}
      </section>

      <section aria-labelledby="faq" className="flex flex-col gap-4">
        <h2 id="faq" className="titre-section">
          {h.faqTitle}
        </h2>
        <div className="divide-y border-y">
          {h.faq.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <ChevronDown
                  aria-hidden
                  className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="text-muted-foreground pb-3 text-sm">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="donnees" className="flex flex-col gap-2">
        <h2 id="donnees" className="flex items-center gap-2 font-semibold">
          <ShieldCheck aria-hidden className="text-primary size-5" />
          {h.privacyTitle}
        </h2>
        <p className="text-muted-foreground text-sm">{h.privacyText}</p>
        <Link
          href="/a-propos"
          className="text-primary text-sm font-semibold underline-offset-4 hover:underline"
        >
          {h.privacyLink}
        </Link>
      </section>
    </main>
  );
}
