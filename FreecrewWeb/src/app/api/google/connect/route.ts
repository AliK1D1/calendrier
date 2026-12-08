import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { getGoogleConfig } from "@/lib/google/config";
import { buildGoogleAuthorizeUrl, createGoogleOAuthState } from "@/lib/google/oauth";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_PATH,
  googleCallbackUrl,
} from "@/lib/google/server";
import { APP_OAUTH_COOKIE } from "@/lib/mobile/appHandoff";
import { backToApp, connectCaller, setAppCookie } from "@/lib/mobile/oauthCaller";
import { OAUTH_STATE_TTL_MS } from "@/lib/outlook/oauth";

export const dynamic = "force-dynamic";

/**
 * « Connecter Google Agenda » : envoie la personne à la page d'autorisation Google. Depuis
 * l'app mobile : `?app=<billet>` (voir lib/mobile/appHandoff.ts), et le retour se fait dans
 * l'app.
 */
export async function GET(request: NextRequest) {
  const origin = await getSiteOrigin();
  const back = (code: string) =>
    NextResponse.redirect(new URL(`/profil?google=${code}#google`, origin), 303);

  const config = getGoogleConfig();
  const caller = await connectCaller(request, "google", config?.tokenKey ?? null);
  if (!caller.ok) {
    if (caller.reason === "config") {
      return NextResponse.redirect(new URL("/connexion?erreur=config", origin), 303);
    }
    if (caller.reason === "login") {
      return NextResponse.redirect(new URL("/connexion?next=/profil", origin), 303);
    }
    return back("expire");
  }
  if (!config) {
    return caller.app
      ? backToApp(caller.app, "google", "non-configure", [])
      : back("non-configure");
  }

  const { cookie, state, codeChallenge } = createGoogleOAuthState(
    caller.userId,
    config.tokenKey,
    new Date(),
  );
  const res = NextResponse.redirect(
    buildGoogleAuthorizeUrl(config, {
      redirectUri: googleCallbackUrl(origin),
      state,
      codeChallenge,
    }),
    303,
  );
  res.cookies.set(GOOGLE_OAUTH_COOKIE, cookie, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    // « lax » : le cookie revient avec la redirection de Google (navigation GET).
    sameSite: "lax",
    path: GOOGLE_OAUTH_COOKIE_PATH,
    maxAge: OAUTH_STATE_TTL_MS / 1000,
  });
  if (caller.app) {
    setAppCookie(res, caller.app, "google", config.tokenKey, origin, GOOGLE_OAUTH_COOKIE_PATH);
  } else {
    // Une connexion lancée depuis le site efface un ancien aller-retour de l'app.
    res.cookies.set(APP_OAUTH_COOKIE, "", { path: GOOGLE_OAUTH_COOKIE_PATH, maxAge: 0 });
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}
