import { NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { getGoogleConfig } from "@/lib/google/config";
import { buildGoogleAuthorizeUrl, createGoogleOAuthState } from "@/lib/google/oauth";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_PATH,
  googleCallbackUrl,
} from "@/lib/google/server";
import { OAUTH_STATE_TTL_MS } from "@/lib/outlook/oauth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** « Connecter Google Agenda » : envoie la personne à la page d'autorisation Google. */
export async function GET() {
  const origin = await getSiteOrigin();
  const back = (code: string) =>
    NextResponse.redirect(new URL(`/profil?google=${code}#google`, origin), 303);

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/connexion?erreur=config", origin), 303);
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.redirect(new URL("/connexion?next=/profil", origin), 303);
  }
  const config = getGoogleConfig();
  if (!config) return back("non-configure");

  const { cookie, state, codeChallenge } = createGoogleOAuthState(
    data.user.id,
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
  res.headers.set("Cache-Control", "no-store");
  return res;
}
