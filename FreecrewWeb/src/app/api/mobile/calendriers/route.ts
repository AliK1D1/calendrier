import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import {
  GOOGLE_NOT_CONFIGURED,
  googleSyncMessage,
  OUTLOOK_NOT_CONFIGURED,
  outlookSyncMessage,
} from "@/lib/connectors/syncMessages";
import { createKeyedLimiter } from "@/lib/geocoding/rateLimiter";
import { getGoogleConfig } from "@/lib/google/config";
import { googleDeps } from "@/lib/google/server";
import { chooseGoogleCalendars, listGoogleCalendarsFor, syncGoogle } from "@/lib/google/service";
import { getGoogleStatus, supabaseGoogleStore } from "@/lib/google/supabaseStore";
import { sealAppTicket } from "@/lib/mobile/appHandoff";
import { type CalendarsAction, parseCalendarsAction } from "@/lib/mobile/calendarsAction";
import { getOutlookConfig } from "@/lib/outlook/config";
import { outlookDeps } from "@/lib/outlook/server";
import { chooseOutlookCalendar, listOutlookCalendars, syncOutlook } from "@/lib/outlook/service";
import { getOutlookStatus, supabaseOutlookStore } from "@/lib/outlook/supabaseStore";
import { SUBSCRIPTION_MAX_PER_USER } from "@/lib/scheduling/subscriptions";
import { subscriptionDeps } from "@/lib/subscriptions/server";
import { addIcsSubscription, syncSubscriptions } from "@/lib/subscriptions/service";
import { getMySubscriptions, supabaseSubscriptionStore } from "@/lib/subscriptions/supabaseStore";
import { bearerContext, bearerTokenFrom } from "@/lib/supabase/bearer";

export const dynamic = "force-dynamic";
// Synchroniser Google, Outlook ou un calendrier abonné peut prendre du temps.
export const maxDuration = 60;

/**
 * API de l'app mobile pour ses agendas (Google, Outlook, calendriers abonnés). L'app envoie
 * son jeton d'accès Supabase (`Authorization: Bearer`) : tout passe par la RLS à son nom,
 * avec les mêmes services que les actions de /profil. Les jetons de Google et de Microsoft
 * restent sur le serveur.
 */

/** Demandes permises par personne et par minute (une synchro fait des appels externes). */
const limiter = createKeyedLimiter({ limit: 30, windowMs: 60_000 });

/** Un agenda du compte connecté, pour le choix des agendas lus. */
interface CalendarChoice {
  id: string;
  name: string;
  /** Agenda principal (Google) ou calendrier par défaut (Outlook). */
  main: boolean;
}

type Body =
  | {
      ok: true;
      text?: string;
      url?: string;
      calendars?: CalendarChoice[];
      /** Agendas lus en ce moment (vide : ceux par défaut). */
      current?: string[];
    }
  | { ok: false; error: string };

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function caller(request: NextRequest) {
  return bearerContext(bearerTokenFrom(request.headers.get("authorization")));
}

/** État des agendas de la personne. */
export async function GET(request: NextRequest) {
  const ctx = await caller(request);
  if (!ctx) return json({ error: "Connexion requise." }, 401);
  if (!limiter.tryAcquire(ctx.user.id))
    return json({ error: "Trop de demandes. Attends une minute." }, 429);
  try {
    const [google, outlook, subscriptions] = await Promise.all([
      getGoogleStatus(ctx.supabase, ctx.user.id),
      getOutlookStatus(ctx.supabase, ctx.user.id),
      getMySubscriptions(ctx.supabase, ctx.user.id),
    ]);
    return json({
      google: { configured: getGoogleConfig() !== null, status: google },
      outlook: { configured: getOutlookConfig() !== null, status: outlook },
      subscriptions,
      maxSubscriptions: SUBSCRIPTION_MAX_PER_USER,
    });
  } catch (e) {
    console.error("API mobile (agendas) :", e instanceof Error ? e.message : e);
    return json({ error: "Lecture impossible. Réessaie." }, 500);
  }
}

/** Une action : connecter, synchroniser, déconnecter, ajouter ou retirer un calendrier. */
export async function POST(request: NextRequest) {
  const token = bearerTokenFrom(request.headers.get("authorization"));
  const ctx = await bearerContext(token);
  if (!ctx || !token) return json({ ok: false, error: "Connexion requise." }, 401);
  if (!limiter.tryAcquire(ctx.user.id)) {
    return json({ ok: false, error: "Trop de demandes. Attends une minute." }, 429);
  }
  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > 10_000) return json({ ok: false, error: "Demande invalide." }, 400);
    raw = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Demande invalide." }, 400);
  }
  const parsed = parseCalendarsAction(raw);
  if (!parsed.ok) return json(parsed, 400);
  const body = await run(parsed.value, ctx.supabase, ctx.user.id, token);
  return json(body);
}

async function run(
  a: CalendarsAction,
  supabase: NonNullable<Awaited<ReturnType<typeof bearerContext>>>["supabase"],
  userId: string,
  token: string,
): Promise<Body> {
  switch (a.action) {
    case "connect": {
      const config = a.provider === "google" ? getGoogleConfig() : getOutlookConfig();
      if (!config) {
        return {
          ok: false,
          error: a.provider === "google" ? GOOGLE_NOT_CONFIGURED : OUTLOOK_NOT_CONFIGURED,
        };
      }
      const ticket = sealAppTicket(
        { userId, accessToken: token, returnUrl: a.returnUrl },
        a.provider,
        config.tokenKey,
        new Date(),
      );
      const origin = await getSiteOrigin();
      const url = new URL(`/api/${a.provider}/connect`, origin);
      url.searchParams.set("app", ticket);
      return { ok: true, url: url.toString() };
    }
    case "sync": {
      if (a.provider === "google") {
        const deps = googleDeps(supabase, userId);
        if (!deps) return { ok: false, error: GOOGLE_NOT_CONFIGURED };
        return googleSyncMessage(await syncGoogle(deps, { manual: true }));
      }
      const deps = outlookDeps(supabase, userId);
      if (!deps) return { ok: false, error: OUTLOOK_NOT_CONFIGURED };
      return outlookSyncMessage(await syncOutlook(deps, { manual: true }));
    }
    case "calendars.list": {
      if (a.provider === "google") {
        const deps = googleDeps(supabase, userId);
        if (!deps) return { ok: false, error: GOOGLE_NOT_CONFIGURED };
        const r = await listGoogleCalendarsFor(deps);
        if (!r.ok) return { ok: false, error: r.message };
        return {
          ok: true,
          calendars: r.calendars.map((c) => ({ id: c.id, name: c.name, main: c.primary })),
          current: r.current,
        };
      }
      const deps = outlookDeps(supabase, userId);
      if (!deps) return { ok: false, error: OUTLOOK_NOT_CONFIGURED };
      const r = await listOutlookCalendars(deps);
      if (!r.ok) return { ok: false, error: r.message };
      return {
        ok: true,
        calendars: r.calendars.map((c) => ({ id: c.id, name: c.name, main: c.isDefault })),
        current: r.current ? [r.current] : [],
      };
    }
    case "calendars.choose": {
      if (a.provider === "google") {
        const deps = googleDeps(supabase, userId);
        if (!deps) return { ok: false, error: GOOGLE_NOT_CONFIGURED };
        const r = await chooseGoogleCalendars(deps, a.ids);
        if (!r.ok) return { ok: false, error: r.message };
        return googleSyncMessage(r.sync);
      }
      const deps = outlookDeps(supabase, userId);
      if (!deps) return { ok: false, error: OUTLOOK_NOT_CONFIGURED };
      const r = await chooseOutlookCalendar(deps, a.ids[0] ?? null);
      if (!r.ok) return { ok: false, error: r.message };
      return outlookSyncMessage(r.sync);
    }
    case "disconnect":
      try {
        if (a.provider === "google") await supabaseGoogleStore(supabase, userId).disconnect();
        else await supabaseOutlookStore(supabase, userId).disconnect();
        return { ok: true };
      } catch (e) {
        console.error("API mobile (déconnexion) :", e instanceof Error ? e.message : e);
        return { ok: false, error: "La déconnexion n'a pas fonctionné. Réessaie." };
      }
    case "subscription.add": {
      const r = await addIcsSubscription(subscriptionDeps(supabase, userId), a);
      if (!r.ok) return { ok: false, error: r.error };
      return {
        ok: true,
        text:
          (r.events === 0
            ? "Calendrier ajouté (rien de prévu dans les 8 prochaines semaines pour l'instant)."
            : `Calendrier ajouté : ${r.events} ${r.events > 1 ? "événements" : "événement"} dans les 8 prochaines semaines.`) +
          (a.countsAsBusy
            ? " Ils comptent comme du temps occupé."
            : " Ils sont affichés sans bloquer ton temps libre."),
      };
    }
    case "subscription.sync": {
      const r = await syncSubscriptions(subscriptionDeps(supabase, userId), {
        manual: true,
        id: a.id,
      });
      if (r.error) return { ok: false, error: `${r.error} On garde la dernière version connue.` };
      if (r.synced === 0)
        return { ok: true, text: "Déjà à jour : réessaie dans quelques minutes." };
      return { ok: true, text: "Calendrier actualisé." };
    }
    case "subscription.busy":
      try {
        await supabaseSubscriptionStore(supabase, userId).setBusy(a.id, a.countsAsBusy);
        return { ok: true };
      } catch (e) {
        return {
          ok: false,
          error:
            e instanceof Error && e.name === "SubscriptionError"
              ? e.message
              : "Le changement n'a pas fonctionné. Réessaie.",
        };
      }
    case "subscription.remove":
      try {
        await supabaseSubscriptionStore(supabase, userId).remove(a.id);
        return { ok: true, text: "Calendrier retiré : ses événements ne sont plus utilisés." };
      } catch (e) {
        console.error("API mobile (retrait) :", e instanceof Error ? e.message : e);
        return { ok: false, error: "Le retrait n'a pas fonctionné. Réessaie." };
      }
  }
}
