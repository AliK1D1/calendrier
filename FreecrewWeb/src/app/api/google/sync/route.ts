import { type NextRequest, NextResponse } from "next/server";

import { googleDeps } from "@/lib/google/server";
import { syncGoogle } from "@/lib/google/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Synchronisation automatique de Google Agenda, appelée par l'app ouverte (comme Outlook) :
 * ne fait rien si Google n'est pas connecté ou si la dernière synchro date de moins de
 * 15 min (vérifié par la BD). Réponse : `{ changed }`.
 */
export async function POST(request: NextRequest) {
  // Seulement depuis l'app elle-même (le navigateur envoie toujours Origin pour un POST).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameSite = true;
  try {
    sameSite = !origin || new URL(origin).host === host;
  } catch {
    sameSite = false;
  }
  if (!sameSite) return NextResponse.json({ changed: false }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ changed: false });
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ changed: false }, { status: 401 });
  const deps = googleDeps(supabase, data.user.id);
  if (!deps) return NextResponse.json({ changed: false });

  const r = await syncGoogle(deps, { manual: false });
  return NextResponse.json(
    { changed: r.status === "synced" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
