import { CalendarCheck, Clock, MapPin, Users } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoMark } from "@/components/logo-mark";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getI18n } from "@/lib/i18n/server";
import {
  describeMoment,
  goingCount,
  guestCookieName,
  isShareToken,
  momentState,
  sharePath,
  type SharedMoment,
} from "@/lib/plans/share";
import type { Locale } from "@/lib/i18n/config";
import { loadSharedMoment } from "@/lib/plans/shareQueries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { GuestForm } from "./guest-form";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

async function load(token: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase || !isShareToken(token)) return { ok: true as const, moment: null };
  const key = (await cookies()).get(guestCookieName(token))?.value ?? null;
  return loadSharedMoment(supabase, token, key);
}

/** Aperçu du lien dans Messenger, iMessage, etc. : titre, quand, où, et l'image du moment. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const { locale, t } = await getI18n();
  const ts = t.plans.share;
  const res = await load(token);
  const m = res.ok ? res.moment : null;
  if (!m) return { title: ts.notFound, robots: { index: false, follow: false } };
  const d = describeMoment(m, locale);
  const title = ts.metaTitle(d.title);
  const description = ts.metaDescription(`${d.day}, ${d.time}`, d.where);
  const image = { url: `${sharePath(token)}/image`, width: 1200, height: 630, alt: d.title };
  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: sharePath(token) },
    openGraph: { type: "website", title, description, url: sharePath(token), images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/**
 * Page publique d'un moment partagé (segment 26) : ouverte sans compte. On y voit le moment et
 * on répond « Je suis là » avec un prénom. Puis une invitation à essayer Freecrew.
 */
export default async function MomentPartage({ params }: Params) {
  const { token } = await params;
  const { locale, t, tr } = await getI18n();
  const ts = t.plans.share;
  const res = await load(token);
  const m = res.ok ? res.moment : null;
  const supabase = await createSupabaseServerClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  return (
    <>
      {user ? (
        <SiteHeader />
      ) : (
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 pt-4">
          <Link
            href="/?src=moment"
            aria-label={t.common.nav.home}
            className="flex items-center gap-2"
          >
            <LogoMark className="size-9" />
            <span className="font-display text-base font-bold tracking-tight">
              {t.common.appName}
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <Button asChild variant="ghost" size="sm">
              <Link href={`/connexion?next=${encodeURIComponent(sharePath(token))}`}>
                {t.home.signIn}
              </Link>
            </Button>
          </div>
        </div>
      )}
      <main className="grille-4 mx-auto max-w-xl content-start gap-y-6 px-4 py-6">
        {!m ? (
          <Card>
            <CardHeader>
              <CardTitle>{ts.notFound}</CardTitle>
              <CardDescription>
                {res.ok ? ts.notFoundBody : tr("Impossible de lire les plans. Réessaie.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link href="/?src=moment">{ts.ctaLearn}</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <MomentCard token={token} locale={locale} moment={m} />
        )}

        <Card className="bg-accent/40">
          <CardHeader>
            <CardTitle>{ts.ctaTitle}</CardTitle>
            <CardDescription>{ts.ctaBody}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/inscription?src=moment">{ts.ctaSignup}</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/?src=moment">{ts.ctaLearn}</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </>
  );
}

async function MomentCard({
  token,
  locale,
  moment: m,
}: {
  token: string;
  locale: Locale;
  moment: SharedMoment;
}) {
  const { t } = await getI18n();
  const ts = t.plans.share;
  const d = describeMoment(m, locale);
  const state = momentState(m, new Date());
  const n = goingCount(m);
  return (
    <Card>
      <CardHeader className="gap-2">
        <p className="text-muted-foreground text-sm">
          {m.sharedByName
            ? ts.invitedBy(m.sharedByName, m.groupName)
            : ts.invitedByGroup(m.groupName)}
        </p>
        <CardTitle
          className={`font-display text-2xl break-words ${state === "cancelled" ? "line-through" : ""}`}
        >
          <h1>{d.title}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 text-sm">
          <p className="flex items-center gap-2">
            <Clock className="text-muted-foreground size-4 shrink-0" aria-hidden />
            <span>
              {d.day} · <span className="tabular-nums">{d.time}</span>
            </span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="text-muted-foreground size-4 shrink-0" aria-hidden />
            <span className="break-words">{d.where}</span>
          </p>
          <p className="flex items-start gap-2">
            <Users className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="font-medium">{ts.going(n)}</span>
              {m.guests.length > 0 && (
                <>
                  {" · "}
                  {ts.alsoThere} {m.guests.join(", ")}
                </>
              )}
            </span>
          </p>
        </div>

        {state === "cancelled" ? (
          <p role="status" className="bg-muted rounded-lg p-3 text-sm font-medium">
            {ts.cancelled}
          </p>
        ) : state === "past" ? (
          <p role="status" className="bg-muted rounded-lg p-3 text-sm font-medium">
            {ts.past}
          </p>
        ) : m.isMember ? (
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">{ts.memberHint}</p>
            <Button asChild className="self-start">
              <Link href="/plans">
                <CalendarCheck /> {ts.openPlans}
              </Link>
            </Button>
          </div>
        ) : (
          <GuestForm token={token} myName={m.myGuestName} />
        )}
      </CardContent>
    </Card>
  );
}
