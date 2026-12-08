import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { APP_OAUTH_COOKIE } from "@/lib/mobile/appHandoff";
import { backToApp, callbackCaller } from "@/lib/mobile/oauthCaller";
import { getOutlookConfig } from "@/lib/outlook/config";
import { verifyOAuthState } from "@/lib/outlook/oauth";
import { callbackUrl, OAUTH_COOKIE, OAUTH_COOKIE_PATH, outlookDeps } from "@/lib/outlook/server";
import { completeOutlookConnection } from "@/lib/outlook/service";

export const dynamic = "force-dynamic";
// Microsoft peut être lent (plusieurs pages d'événements). Si la fonction est coupée, le
// verrou de synchro expire seul après 2 min.
export const maxDuration = 60;

const COOKIES = [
  { name: OAUTH_COOKIE, path: OAUTH_COOKIE_PATH },
  { name: APP_OAUTH_COOKIE, path: OAUTH_COOKIE_PATH },
];

/** Retour de Microsoft après « Connecter Outlook » (depuis le site ou depuis l'app). */
export async function GET(request: NextRequest) {
  const origin = await getSiteOrigin();
  const toSite = (code: string) => {
    const res = NextResponse.redirect(new URL(`/profil?outlook=${code}#outlook`, origin), 303);
    for (const c of COOKIES) res.cookies.set(c.name, "", { path: c.path, maxAge: 0 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  const caller = await callbackCaller(request, "outlook", getOutlookConfig()?.tokenKey ?? null);
  if (!caller.ok) {
    if (caller.reason === "config") {
      return NextResponse.redirect(new URL("/connexion?erreur=config", origin), 303);
    }
    if (caller.reason === "login") {
      return NextResponse.redirect(new URL("/connexion?next=/profil", origin), 303);
    }
    return toSite("expire");
  }
  const app = caller.app;
  const back = (code: string) => (app ? backToApp(app, "outlook", code, COOKIES) : toSite(code));
  const deps = outlookDeps(caller.supabase, caller.userId);
  if (!deps) return back("non-configure");

  const params = request.nextUrl.searchParams;
  // Refus de la personne (ou erreur chez Microsoft) : rien n'est enregistré.
  if (params.get("error")) {
    return back(params.get("error") === "access_denied" ? "refuse" : "echec");
  }
  const verified = verifyOAuthState(
    request.cookies.get(OAUTH_COOKIE)?.value,
    params.get("state"),
    caller.userId,
    deps.config.tokenKey,
    new Date(),
  );
  const code = params.get("code");
  if (!verified || !code || code.length > 4096) return back("expire");

  const r = await completeOutlookConnection(deps, {
    code,
    redirectUri: callbackUrl(origin),
    codeVerifier: verified.codeVerifier,
  });
  if (!r.ok) return back("echec");
  return back(r.sync.status === "error" ? "connecte-erreur" : "connecte");
}
