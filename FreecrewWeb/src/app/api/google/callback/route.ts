import { type NextRequest, NextResponse } from "next/server";

import { getSiteOrigin } from "@/lib/auth/origin";
import { verifyGoogleOAuthState } from "@/lib/google/oauth";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_PATH,
  googleCallbackUrl,
  googleDeps,
} from "@/lib/google/server";
import { completeGoogleConnection } from "@/lib/google/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// Google peut être lent. Si la fonction est coupée, le verrou de synchro expire seul après 2 min.
export const maxDuration = 60;

/** Retour de Google après « Connecter Google Agenda ». */
export async function GET(request: NextRequest) {
  const origin = await getSiteOrigin();
  const back = (code: string) => {
    const res = NextResponse.redirect(new URL(`/profil?google=${code}#google`, origin), 303);
    res.cookies.set(GOOGLE_OAUTH_COOKIE, "", { path: GOOGLE_OAUTH_COOKIE_PATH, maxAge: 0 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/connexion?erreur=config", origin), 303);
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.redirect(new URL("/connexion?next=/profil", origin), 303);
  const deps = googleDeps(supabase, data.user.id);
  if (!deps) return back("non-configure");

  const params = request.nextUrl.searchParams;
  // Refus de la personne (ou erreur chez Google) : rien n'est enregistré.
  if (params.get("error")) {
    return back(params.get("error") === "access_denied" ? "refuse" : "echec");
  }
  const verified = verifyGoogleOAuthState(
    request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value,
    params.get("state"),
    data.user.id,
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
