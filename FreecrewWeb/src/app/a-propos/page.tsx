import type { Metadata } from "next";
import { ArrowLeft, Check, Mail, Server, ShieldCheck } from "lucide-react";
import { Caveat } from "next/font/google";
import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { contactEmail, mailtoHref, SUPPORT_PATH } from "@/lib/contact";
import { getI18n } from "@/lib/i18n/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Écriture manuscrite, seulement pour la signature de la lettre du créateur. */
const signature = Caveat({ subsets: ["latin"], weight: "600", display: "swap" });

// La langue vient d'un témoin et le bouton du bas dépend de la session.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.about.metaTitle,
    description: t.about.metaDescription,
    alternates: { canonical: "/a-propos" },
    openGraph: { url: "/a-propos", title: t.about.metaTitle, description: t.about.metaDescription },
  };
}

/** /a-propos : ce qu'est Freecrew et, surtout, ce qu'il fait de tes données. Page publique. */
export default async function APropos() {
  const { t } = await getI18n();
  const a = t.about;
  const supabase = await createSupabaseServerClient();
  const connecte = supabase ? Boolean((await supabase.auth.getUser()).data.user) : false;
  const contact = contactEmail(process.env);

  return (
    <main className="grille-4 mx-auto min-h-dvh max-w-3xl content-start gap-y-10 px-4 pt-6 pb-16 sm:gap-y-12">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground -ml-1 flex h-11 items-center gap-2 px-1 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" />
          <LogoMark className="size-7" />
          <span>{a.back}</span>
        </Link>
        <LanguageSwitcher />
      </div>

      <header className="flex flex-col gap-4">
        <h1 className="font-display text-[clamp(2.25rem,1.5rem+4vw,3.5rem)] leading-[1] font-extrabold tracking-[-0.03em]">
          {a.title}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-lg">{a.intro}</p>
      </header>

      <section aria-labelledby="comment" className="flex flex-col gap-4">
        <h2 id="comment" className="titre-section">
          {a.howTitle}
        </h2>
        <ol className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {a.how.map((etape, i) => (
            <li key={etape.title} className="flex gap-3 border-t pt-4">
              <span
                aria-hidden
                className="font-display text-primary text-3xl leading-none font-extrabold tabular-nums"
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold">{etape.title}</h3>
                <p className="text-muted-foreground text-sm">{etape.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground text-sm">{a.howMore}</p>
      </section>

      <section aria-labelledby="createur" className="flex flex-col gap-4">
        <h2 id="createur" className="titre-section">
          {a.creatorTitle}
        </h2>
        <article className="rangee flex max-w-2xl flex-col gap-4 p-5 sm:p-7">
          {a.creatorText.map((phrase) => (
            <p key={phrase} className="text-foreground/85 leading-relaxed sm:text-lg">
              {phrase}
            </p>
          ))}
          <footer className="mt-2 flex flex-col items-end gap-0.5 text-right">
            <p className="text-muted-foreground text-sm italic">{a.creatorSignoff}</p>
            <p className={`${signature.className} text-primary -rotate-2 text-5xl leading-none`}>
              {a.creatorName}
            </p>
            <p className="text-muted-foreground text-xs">{a.creatorRole}</p>
          </footer>
        </article>
      </section>

      <section aria-labelledby="donnees" className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h2
            id="donnees"
            className="font-display flex items-center gap-2 text-2xl font-bold tracking-tight"
          >
            <ShieldCheck aria-hidden className="text-primary size-6" />
            {a.dataTitle}
          </h2>
          <p className="text-muted-foreground">{a.dataIntro}</p>
        </div>

        <div className="rangee flex flex-col gap-3 p-4 sm:p-5">
          <h3 className="font-semibold">{a.promisesTitle}</h3>
          <ul className="flex flex-col gap-2">
            {a.promises.map((p) => (
              <li key={p} className="flex gap-2 text-sm">
                <Check aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <Bloc titre={a.storedTitle} id="garde">
          <Liste items={a.stored} />
          <p className="text-muted-foreground text-sm">{a.storedNote}</p>
        </Bloc>

        <Bloc titre={a.whoTitle} id="qui">
          <Liste items={a.who} />
          <p className="text-muted-foreground text-sm">{a.whoNote}</p>
        </Bloc>

        <Bloc titre={a.whereTitle} id="ou">
          <p className="text-muted-foreground text-sm">{a.whereIntro}</p>
          <ul className="flex flex-col gap-2">
            {a.where.map((s) => (
              <li key={s.name} className="rangee flex gap-3 p-3 sm:p-4">
                <Server aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-sm">
                    <strong className="font-semibold">{s.name}</strong>
                    <span className="text-muted-foreground"> · {s.role}</span>
                  </p>
                  <p className="text-muted-foreground text-sm">{s.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Bloc>

        <Bloc titre={a.controlTitle} id="controle">
          <ul className="flex flex-col gap-2">
            {a.control.map((c) => (
              <li key={c} className="flex gap-2 text-sm">
                <Check aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </Bloc>

        <Bloc titre={a.keepTitle} id="conservation">
          <ul className="flex flex-col gap-2">
            {a.keep.map((k) => (
              <li key={k} className="flex gap-2 text-sm">
                <Check aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </Bloc>

        <Bloc titre={a.deleteTitle} id="supprimer">
          <p className="text-sm">{a.deleteHow}</p>
          <ul className="text-muted-foreground flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {a.deleteWhat.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </Bloc>

        <Bloc titre={a.contactTitle} id="contact">
          <div className="rangee flex flex-col gap-2 p-4 sm:p-5">
            {contact ? (
              <p className="text-sm">
                {a.contactText}{" "}
                <a
                  className="text-primary inline-flex items-center gap-1 font-medium break-all underline"
                  href={mailtoHref(contact, "Freecrew")}
                >
                  <Mail aria-hidden className="size-4 shrink-0" />
                  {contact}
                </a>
              </p>
            ) : (
              <p className="text-sm">{a.contactNone}</p>
            )}
            <p className="text-muted-foreground text-sm">{a.contactOfficer}</p>
            <Link href={SUPPORT_PATH} className="text-primary text-sm underline">
              {a.contactHelp}
            </Link>
          </div>
        </Bloc>

        <Bloc titre={a.limitsTitle} id="limites">
          <ul className="text-muted-foreground flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {a.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Bloc>
      </section>

      <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
        <span>{a.updated}</span>
        {!connecte && (
          <Button asChild size="sm">
            <Link href="/inscription">{a.createAccount}</Link>
          </Button>
        )}
      </footer>
    </main>
  );
}

function Bloc({ titre, id, children }: { titre: string; id: string; children: React.ReactNode }) {
  return (
    <div aria-labelledby={id} role="group" className="flex flex-col gap-3">
      <h3 id={id} className="titre-section">
        {titre}
      </h3>
      {children}
    </div>
  );
}

function Liste({ items }: { items: readonly { label: string; text: string }[] }) {
  return (
    <dl className="divide-y border-y">
      {items.map((i) => (
        <div key={i.label} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
          <dt className="text-sm font-semibold">{i.label}</dt>
          <dd className="text-muted-foreground text-sm">{i.text}</dd>
        </div>
      ))}
    </dl>
  );
}
