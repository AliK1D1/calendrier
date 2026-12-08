import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { APP_OAUTH_COOKIE } from "@/lib/mobile/appHandoff";
import { backToApp, connectCaller, setAppCookie } from "@/lib/mobile/oauthCaller";
import { getOutlookConfig } from "@/lib/outlook/config";
import { buildAuthorizeUrl, createOAuthState, OAUTH_STATE_TTL_MS } from "@/lib/outlook/oauth";
import { callbackUrl, OAUTH_COOKIE, OAUTH_COOKIE_PATH } from "@/lib/outlook/server";

export const dynamic = "force-dynamic";

/**
 * « Connecter Outlook » : envoie la personne à la page de connexion Microsoft. Depuis l'app
 * mobile : `?app=<billet>` (voir lib/mobile/appHandoff.ts), et le retour se fait dans l'app.
 */
export async function GET(request: NextRequest) {
  const origin = await getSiteOrigin();
  const back = (code: string) =>
    NextResponse.redirect(new URL(`/profil?outlook=${code}#outlook`, origin), 303);

  const config = getOutlookConfig();
  const caller = await connectCaller(request, "outlook", config?.tokenKey ?? null);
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
      ? backToApp(caller.app, "outlook", "non-configure", [])
      : back("non-configure");
  }

  const { cookie, state, codeChallenge } = createOAuthState(
    caller.userId,
    config.tokenKey,
    new Date(),
  );
  const res = NextResponse.redirect(
    buildAuthorizeUrl(config, { redirectUri: callbackUrl(origin), state, codeChallenge }),
    303,
  );
  res.cookies.set(OAUTH_COOKIE, cookie, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    // « lax » : le cookie revient avec la redirection de Microsoft (navigation GET).
    sameSite: "lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_STATE_TTL_MS / 1000,
  });
  if (caller.app) {
    setAppCookie(res, caller.app, "outlook", config.tokenKey, origin, OAUTH_COOKIE_PATH);
  } else {
    res.cookies.set(APP_OAUTH_COOKIE, "", { path: OAUTH_COOKIE_PATH, maxAge: 0 });
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}
