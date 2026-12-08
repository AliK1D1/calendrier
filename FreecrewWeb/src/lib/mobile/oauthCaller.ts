import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { bearerContext } from "@/lib/supabase/bearer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  APP_COOKIE_TTL_MS,
  APP_OAUTH_COOKIE,
  type AppProvider,
  type AppTicket,
  appReturnUrl,
  openAppTicket,
  sealAppTicket,
} from "./appHandoff";

/**
 * Qui lance ou termine la connexion d'un agenda : la personne connectée sur le site (cookie)
 * ou l'app mobile (billet `?app=` à l'aller, cookie chiffré au retour). Voir appHandoff.ts.
 */
export type OAuthCaller =
  | { ok: true; supabase: SupabaseClient; userId: string; app: AppTicket | null }
  | { ok: false; reason: "config" | "login" | "expire" };

async function fromApp(ticket: AppTicket | null): Promise<OAuthCaller> {
  if (!ticket) return { ok: false, reason: "expire" };
  const ctx = await bearerContext(ticket.accessToken);
  if (!ctx || ctx.user.id !== ticket.userId) return { ok: false, reason: "expire" };
  return { ok: true, supabase: ctx.supabase, userId: ctx.user.id, app: ticket };
}

async function fromCookie(): Promise<OAuthCaller> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, reason: "config" };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, reason: "login" };
  return { ok: true, supabase, userId: data.user.id, app: null };
}

/** Aller (« Connecter ») : billet de l'app s'il y en a un, sinon la session du site. */
export function connectCaller(
  request: NextRequest,
  provider: AppProvider,
  key: Buffer | null,
): Promise<OAuthCaller> {
  const ticket = request.nextUrl.searchParams.get("app");
  if (ticket === null) return fromCookie();
  if (!key) return Promise.resolve({ ok: false, reason: "expire" });
  return fromApp(openAppTicket(ticket, provider, key, new Date()));
}

/** Retour de Google ou de Microsoft : cookie de l'app s'il y en a un, sinon la session. */
export function callbackCaller(
  request: NextRequest,
  provider: AppProvider,
  key: Buffer | null,
): Promise<OAuthCaller> {
  const sealed = request.cookies.get(APP_OAUTH_COOKIE)?.value;
  if (!sealed) return fromCookie();
  if (!key) return Promise.resolve({ ok: false, reason: "expire" });
  return fromApp(openAppTicket(sealed, provider, key, new Date(), "cookie"));
}

/** Garde le billet de l'app pendant l'aller-retour (cookie chiffré, routes du connecteur). */
export function setAppCookie(
  res: NextResponse,
  app: AppTicket,
  provider: AppProvider,
  key: Buffer,
  origin: string,
  path: string,
) {
  res.cookies.set(APP_OAUTH_COOKIE, sealAppTicket(app, provider, key, new Date(), "cookie"), {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path,
    maxAge: APP_COOKIE_TTL_MS / 1000,
  });
}

/** Retour vers l'app avec le résultat ; efface les cookies de l'aller-retour. */
export function backToApp(
  app: AppTicket,
  provider: AppProvider,
  code: string,
  cookies: { name: string; path: string }[],
): NextResponse {
  const res = NextResponse.redirect(appReturnUrl(app.returnUrl, provider, code), 303);
  for (const c of cookies) res.cookies.set(c.name, "", { path: c.path, maxAge: 0 });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
