import { formatDistanceStrict } from "date-fns";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type AdminDashboard, barHeights, percent, sourceLink } from "@/lib/admin/dashboard";
import type { AdminReport } from "@/lib/admin/reports";
import type { Locale } from "@/lib/i18n/config";
import { dateFnsLocale, formatDay, formatInstantClock } from "@/lib/i18n/format";
import type { Messages } from "@/lib/i18n/messages";

/** Exemples de liens à suivre dans « D'où viennent les gens ». */
const LINK_EXAMPLES = ["instagram", "tiktok", "affiche"] as const;

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rangee flex flex-col gap-0.5 p-4">
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      <span className="font-display text-3xl font-bold tabular-nums">{value}</span>
      {hint ? <span className="text-muted-foreground text-xs">{hint}</span> : null}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {hint ? <CardDescription>{hint}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Contenu du panel admin (sans accès BD : la page lui passe les chiffres). */
export function AdminView({
  stats,
  reports,
  reasons,
  includeTests,
  origin,
  locale,
  t: ta,
  now,
}: {
  stats: AdminDashboard | null;
  reports: AdminReport[] | null;
  reasons: Messages["groups"]["reportReasons"];
  includeTests: boolean;
  origin: string;
  locale: Locale;
  t: Messages["admin"];
  now: Date;
}) {
  const ago = (at: string | null) =>
    at
      ? formatDistanceStrict(new Date(at), now, { addSuffix: true, locale: dateFnsLocale(locale) })
      : ta.recent.never;

  return (
    <main className="grille-4 mx-auto max-w-3xl content-start gap-y-6 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="titre-page">{ta.title}</h1>
        <p className="text-muted-foreground text-sm">{ta.intro}</p>
      </header>

      <Section title={ta.reportsTitle} hint={ta.reportsHint}>
        {!reports ? (
          <p className="text-muted-foreground text-sm">{ta.reportsError}</p>
        ) : reports.length === 0 ? (
          <p className="text-muted-foreground text-sm">{ta.reportsEmpty}</p>
        ) : (
          <ul className="divide-y">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{r.reportedName || "—"}</span>
                  {r.reportedUsername ? (
                    <span className="text-muted-foreground">@{r.reportedUsername}</span>
                  ) : null}
                  <Badge variant="secondary">{reasons[r.reason]}</Badge>
                  {r.reportedTotal > 1 ? (
                    <Badge variant="outline">{ta.reportsTotal(r.reportedTotal)}</Badge>
                  ) : null}
                </div>
                {r.details ? <p className="break-words">{r.details}</p> : null}
                <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                  <span>{ago(r.createdAt)}</span>
                  <span>
                    {ta.reportsBy(
                      r.reporterUsername ? `@${r.reporterUsername}` : r.reporterName || "—",
                    )}
                  </span>
                  {r.groupName ? <span>{ta.reportsIn(r.groupName)}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {!stats ? (
        <p role="alert" className="text-destructive text-sm">
          {ta.error}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">
              {includeTests ? ta.testsIncluded : ta.testsNote(stats.users.test)}
            </p>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={includeTests ? "/admin" : "/admin?tests=1"}>
                  {includeTests ? ta.hideTests : ta.showTests}
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={includeTests ? "/admin?tests=1" : "/admin"} prefetch={false}>
                  {ta.refresh}
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label={ta.kpi.users} value={stats.users.total} />
            <Stat label={ta.kpi.new7} value={stats.users.new7} />
            <Stat label={ta.kpi.new30} value={stats.users.new30} />
            <Stat
              label={ta.kpi.active7}
              value={stats.users.active7}
              hint={ta.kpi.ofUsers(percent(stats.users.active7, stats.users.total))}
            />
            <Stat
              label={ta.kpi.active30}
              value={stats.users.active30}
              hint={ta.kpi.ofUsers(percent(stats.users.active30, stats.users.total))}
            />
            <Stat
              label={ta.kpi.onboarded}
              value={stats.users.onboarded}
              hint={ta.kpi.ofUsers(percent(stats.users.onboarded, stats.users.total))}
            />
          </div>

          <Section title={ta.weeklyTitle} hint={ta.weeklyHint}>
            <WeeklyBars
              weeks={stats.weekly.map((w) => ({
                ...w,
                label: ta.weekOf(formatDay(w.week, "dayMonth", locale), w.count),
                short: formatDay(w.week, "shortDayMonth", locale),
              }))}
            />
          </Section>

          <Section title={ta.sourcesTitle} hint={ta.sourcesHint}>
            {stats.sources.length === 0 ? (
              <p className="text-muted-foreground text-sm">{ta.sourcesEmpty}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {stats.sources.map((s) => {
                  const pct = percent(s.count, stats.users.total);
                  return (
                    <li key={s.source ?? ""} className="flex flex-col gap-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className={s.source ? "font-medium" : "text-muted-foreground"}>
                          {s.source ?? ta.sourceUnknown}
                        </span>
                        <span className="tabular-nums">
                          {s.count} · {pct} %
                        </span>
                      </div>
                      <div className="bg-muted h-2 overflow-hidden rounded-full">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex flex-col gap-1">
              <p className="text-muted-foreground text-xs font-medium">{ta.linkExamples}</p>
              {LINK_EXAMPLES.map((src) => (
                <code key={src} className="bg-muted rounded px-2 py-1 text-xs break-all select-all">
                  {sourceLink(origin, src)}
                </code>
              ))}
            </div>
          </Section>

          <Section title={ta.groupsTitle}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label={ta.groups.total} value={stats.groups.total} />
              <Stat label={ta.groups.withFriends} value={stats.groups.withFriends} />
              <Stat
                label={ta.groups.usersInGroup}
                value={stats.groups.usersInGroup}
                hint={ta.kpi.ofUsers(percent(stats.groups.usersInGroup, stats.users.total))}
              />
            </div>
          </Section>

          <Section title={ta.plansTitle}>
            <div className="grid grid-cols-2 gap-3">
              <Stat label={ta.plans.total} value={stats.plans.total} />
              <Stat label={ta.plans.last30} value={stats.plans.last30} />
              <Stat label={ta.plans.upcoming} value={stats.plans.upcoming} />
              <Stat label={ta.plans.yesVotes} value={stats.plans.yesVotes} />
            </div>
          </Section>

          <Section title={ta.featuresTitle} hint={ta.featuresHint}>
            <ul className="divide-y">
              {(Object.keys(ta.features) as (keyof typeof ta.features)[]).map((k) => (
                <li key={k} className="flex justify-between gap-2 py-2 text-sm">
                  <span>{ta.features[k]}</span>
                  <span className="tabular-nums">
                    {stats.features[k]}
                    <span className="text-muted-foreground">
                      {" "}
                      · {percent(stats.features[k], stats.users.total)} %
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={ta.recentTitle}>
            {stats.recent.length === 0 ? (
              <p className="text-muted-foreground text-sm">{ta.recentEmpty}</p>
            ) : (
              <ul className="divide-y">
                {stats.recent.map((u, i) => (
                  <li key={`${u.createdAt}-${i}`} className="flex flex-col gap-1 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{u.displayName || "—"}</span>
                      {u.username ? (
                        <span className="text-muted-foreground">@{u.username}</span>
                      ) : null}
                      {u.isTest ? <Badge variant="outline">{ta.recent.test}</Badge> : null}
                      {!u.onboarded ? (
                        <Badge variant="secondary">{ta.recent.notOnboarded}</Badge>
                      ) : null}
                    </div>
                    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                      <span>
                        {ta.recent.created} {ago(u.createdAt)}
                      </span>
                      <span>
                        {ta.recent.lastSeen} {ago(u.lastSeenAt)}
                      </span>
                      <span>
                        {ta.recent.source} : {u.source ?? ta.sourceUnknown}
                      </span>
                      <span>
                        {ta.recent.groups} : {u.groups}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <p className="text-muted-foreground text-xs">
            {ta.generated(formatInstantClock(new Date(stats.generatedAt), locale))}
          </p>
        </>
      )}
    </main>
  );
}

function WeeklyBars({
  weeks,
}: {
  weeks: { week: string; count: number; label: string; short: string }[];
}) {
  const heights = barHeights(weeks);
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex h-36 items-end gap-1" role="list">
        {weeks.map((w, i) => (
          <div
            key={w.week}
            role="listitem"
            aria-label={w.label}
            title={w.label}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-muted-foreground text-[10px] tabular-nums">
              {w.count > 0 ? w.count : ""}
            </span>
            <div
              className={
                i === weeks.length - 1
                  ? "bg-primary w-full rounded-t"
                  : "bg-primary/60 w-full rounded-t"
              }
              style={{ height: `${Math.max(heights[i] * 100, w.count > 0 ? 4 : 1)}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="text-muted-foreground flex justify-between text-[10px]">
        <span>{weeks[0]?.short}</span>
        <span>{weeks.at(-1)?.short}</span>
      </div>
    </figure>
  );
}
