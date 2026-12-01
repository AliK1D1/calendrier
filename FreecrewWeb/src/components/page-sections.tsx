"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Item = { id: string; label: string };

/**
 * Sommaire « Sur cette page » : des liens vers les sections d'une longue page (Groupe, Profil).
 * La section qu'on est en train de lire est mise en évidence : on sait où l'on est et on
 * change de section sans remonter.
 *
 * - Au téléphone et sur écran moyen, c'est une rangée collée sous l'en-tête, qui défile de
 *   côté au lieu de passer à la ligne.
 * - Sur grand écran (xl), la rangée reste en haut de la page ; dès qu'on descend et qu'elle
 *   sort de l'écran, le sommaire glisse sur le côté gauche, à la verticale, et y reste. Une
 *   barre suit la section courante en glissant d'un lien à l'autre.
 */
export function PageSections({ items }: { items: Item[] }) {
  const { t } = useI18n();
  const [current, setCurrent] = useState<string | null>(null);
  const [onSide, setOnSide] = useState(false);
  const row = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const ids = items.map((i) => i.id).join(" ");

  useEffect(() => {
    const targets = ids
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        // La première section visible, dans l'ordre de la page.
        const first = targets.find((el) => visible.has(el.id));
        if (first) setCurrent(first.id);
      },
      // Bande de lecture : sous l'en-tête et le sommaire, jusqu'au milieu de l'écran.
      { rootMargin: "-120px 0px -50% 0px" },
    );
    for (const el of targets) observer.observe(el);
    return () => observer.disconnect();
  }, [ids]);

  // Grand écran : la rangée n'est plus collée, donc elle finit par passer sous l'en-tête.
  // À ce moment-là, le sommaire passe sur le côté.
  useEffect(() => {
    const el = row.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        setOnSide(!e.isIntersecting && e.boundingClientRect.top < 64);
      },
      { rootMargin: "-64px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Au téléphone, la pastille de la section courante reste visible dans la rangée.
  useEffect(() => {
    if (!current) return;
    const scroller = list.current?.parentElement;
    const chip = list.current?.querySelector<HTMLElement>(`[data-section="${current}"]`);
    if (!scroller || !chip) return;
    const left = chip.offsetLeft - 16;
    const right = chip.offsetLeft + chip.offsetWidth + 16;
    if (left < scroller.scrollLeft) scroller.scrollTo({ left, behavior: "smooth" });
    else if (right > scroller.scrollLeft + scroller.clientWidth)
      scroller.scrollTo({ left: right - scroller.clientWidth, behavior: "smooth" });
  }, [current]);

  return (
    <>
      <nav
        ref={row}
        aria-label={t.common.nav.onThisPage}
        className={cn(
          "bg-background/90 sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-4 [scrollbar-width:none] overflow-x-auto px-4 py-2 backdrop-blur-md xl:static",
          // Grand écran : la rangée s'efface pendant que le sommaire glisse sur le côté.
          "transition-opacity duration-300 motion-reduce:transition-none",
          onSide && "xl:opacity-0",
        )}
      >
        <ul ref={list} className="relative flex w-max gap-1.5 text-sm">
          {items.map((i) => {
            const active = i.id === current;
            return (
              <li key={i.id}>
                <Link
                  href={`#${i.id}`}
                  data-section={i.id}
                  aria-current={active ? "location" : undefined}
                  tabIndex={onSide ? -1 : undefined}
                  className={cn(
                    "focus-visible:ring-ring/50 flex h-9 items-center rounded-full px-3.5 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px]",
                    active
                      ? "bg-foreground text-background"
                      : "bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  {i.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <SideSections items={items} current={current} shown={onSide} />
    </>
  );
}

/**
 * Le sommaire vertical, dans la marge de gauche (grand écran seulement). Il entre en glissant
 * depuis la gauche, ses liens un peu en décalé, et une barre d'accent suit la section courante.
 */
function SideSections({
  items,
  current,
  shown,
}: {
  items: Item[];
  current: string | null;
  shown: boolean;
}) {
  const { t } = useI18n();
  const list = useRef<HTMLUListElement>(null);
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const link = current
      ? list.current?.querySelector<HTMLElement>(`[data-section="${current}"]`)
      : null;
    // Position mesurée sur le <li> : son parent positionné est la liste (le lien, lui, est
    // décalé par la translation de son <li>).
    const li = link?.closest("li");
    setMarker(li ? { top: li.offsetTop, height: li.offsetHeight } : null);
  }, [current, items]);

  return (
    <nav
      aria-label={t.common.nav.onThisPage}
      aria-hidden={!shown}
      inert={!shown}
      className={cn(
        "fixed top-[calc(3.5rem+env(safe-area-inset-top)+1.5rem)] left-[max(1rem,calc(50%-24rem-14rem))] z-[5] hidden w-52 xl:block",
        "transition-[opacity,translate,visibility] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
        shown ? "visible translate-x-0 opacity-100" : "invisible -translate-x-6 opacity-0",
      )}
    >
      <p className="text-muted-foreground mb-2 px-3 text-xs font-semibold tracking-wide uppercase">
        {t.common.nav.onThisPage}
      </p>
      <ul ref={list} className="relative space-y-0.5 border-l text-sm">
        {marker && (
          <span
            aria-hidden
            className="bg-primary absolute -left-px w-0.5 rounded-full transition-[top,height] duration-300 ease-out motion-reduce:transition-none"
            style={{ top: marker.top, height: marker.height }}
          />
        )}
        {items.map((i, index) => {
          const active = i.id === current;
          const delay: CSSProperties = { transitionDelay: shown ? `${80 + index * 35}ms` : "0ms" };
          return (
            <li
              key={i.id}
              style={delay}
              className={cn(
                "transition-[opacity,translate] duration-300 motion-reduce:transition-none",
                shown ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
              )}
            >
              <Link
                href={`#${i.id}`}
                data-section={i.id}
                aria-current={active ? "location" : undefined}
                className={cn(
                  "focus-visible:ring-ring/50 block rounded-r-lg py-1.5 pr-2 pl-3 leading-snug transition-colors outline-none focus-visible:ring-[3px]",
                  active
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
