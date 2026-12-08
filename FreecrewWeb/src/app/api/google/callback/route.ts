import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { getGoogleConfig } from "@/lib/google/config";
import { verifyGoogleOAuthState } from "@/lib/google/oauth";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_PATH,
  googleCallbackUrl,
  googleDeps,
} from "@/lib/google/server";
import { completeGoogleConnection } from "@/lib/google/service";
import { APP_OAUTH_COOKIE } from "@/lib/mobile/appHandoff";
import { backToApp, callbackCaller } from "@/lib/mobile/oauthCaller";

export const dynamic = "force-dynamic";
// Google peut être lent. Si la fonction est coupée, le verrou de synchro expire seul après 2 min.
export const maxDuration = 60;

const COOKIES = [
  { name: GOOGLE_OAUTH_COOKIE, path: GOOGLE_OAUTH_COOKIE_PATH },
  { name: APP_OAUTH_COOKIE, path: GOOGLE_OAUTH_COOKIE_PATH },
];

/** Retour de Google après « Connecter Google Agenda » (depuis le site ou depuis l'app). */
export async function GET(request: NextRequest) {
  const origin = await getSiteOrigin();
  const toSite = (code: string) => {
    const res = NextResponse.redirect(new URL(`/profil?google=${code}#google`, origin), 303);
    for (const c of COOKIES) res.cookies.set(c.name, "", { path: c.path, maxAge: 0 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  const caller = await callbackCaller(request, "google", getGoogleConfig()?.tokenKey ?? null);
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
  const back = (code: string) => (app ? backToApp(app, "google", code, COOKIES) : toSite(code));
  const deps = googleDeps(caller.supabase, caller.userId);
  if (!deps) return back("non-configure");

  const params = request.nextUrl.searchParams;
  // Refus de la personne (ou erreur chez Google) : rien n'est enregistré.
  if (params.get("error")) {
    return back(params.get("error") === "access_denied" ? "refuse" : "echec");
  }
  const verified = verifyGoogleOAuthState(
    request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value,
    params.get("state"),
    caller.userId,
    deps.config.tokenKey,
    new Date(),
  );
  const code = params.get("code");
  if (!verified || !code || code.length > 4096) return back("expire");

  const r = await completeGoogleConnection(deps, {
    code,
    redirectUri: googleCallbackUrl(origin),
    codeVerifier: verified.codeVerifier,
  });
  if (!r.ok) return back(r.missingScopes ? "permissions" : "echec");
  return back(r.sync.status === "error" ? "connecte-erreur" : "connecte");
}
