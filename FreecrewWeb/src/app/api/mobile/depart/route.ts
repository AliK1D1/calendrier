import { type NextRequest, NextResponse } from "next/server";

import { isLocale } from "@/lib/i18n/config";
import { createKeyedLimiter } from "@/lib/geocoding/rateLimiter";
import type { LeaveByView } from "@/lib/plans/leaveBy";
import { addLeaveBy } from "@/lib/plans/leaveByQueries";
import { loadPlans } from "@/lib/plans/queries";
import { bearerContext, bearerTokenFrom } from "@/lib/supabase/bearer";

export const dynamic = "force-dynamic";
// Les trajets (Google Routes, transport en commun) peuvent prendre quelques secondes.
export const maxDuration = 30;

/**
 * « Pars de … à HH:MM » pour l'app mobile (story 6). Le calcul des trajets demande les clés
 * de l'API de trajets, qui restent sur le serveur : l'app envoie son jeton Supabase et reçoit
 * l'heure de départ de ses prochains plans, par identifiant de plan. Même calcul que /plans.
 */

/** Chaque appel peut interroger l'API de trajets : limite par personne. */
const limiter = createKeyedLimiter({ limit: 10, windowMs: 60_000 });

export async function GET(request: NextRequest) {
  const ctx = await bearerContext(bearerTokenFrom(request.headers.get("authorization")));
  const headers = { "Cache-Control": "no-store" };
  if (!ctx) return NextResponse.json({ error: "Connexion requise." }, { status: 401, headers });
  if (!limiter.tryAcquire(ctx.user.id)) {
    return NextResponse.json({ leaveBy: {} }, { status: 429, headers });
  }
  const raw = request.nextUrl.searchParams.get("locale");
  const locale = raw && isLocale(raw) ? raw : "fr";
  const now = new Date();
  const plans = await loadPlans(ctx.supabase, ctx.user.id, now, { locale });
  if (!plans.ok) return NextResponse.json({ leaveBy: {} }, { headers });
  const views = await addLeaveBy(ctx.supabase, ctx.user.id, plans.views, now, locale);
  const leaveBy: Record<string, LeaveByView> = {};
  for (const v of views) if (v.leaveBy) leaveBy[v.id] = v.leaveBy;
  return NextResponse.json({ leaveBy }, { headers });
}
