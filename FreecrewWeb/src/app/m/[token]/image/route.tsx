import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { getI18n } from "@/lib/i18n/server";
import { describeMoment, goingCount, isShareToken, momentState } from "@/lib/plans/share";
import { loadSharedMoment } from "@/lib/plans/shareQueries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const BG = "#1F477E";
const TILE = "#2A5CA5";
const SOFT = "#DCE7F7";

/** Polices de la marque (OFL), dans assets/fonts (voir outputFileTracingIncludes). */
let fonts: Promise<[Buffer, Buffer]> | null = null;
function loadFonts(): Promise<[Buffer, Buffer]> {
  const dir = join(process.cwd(), "assets/fonts");
  fonts ??= Promise.all([
    readFile(join(dir, "BricolageGrotesque-Bold.ttf")),
    readFile(join(dir, "InstrumentSans-Medium.ttf")),
  ]);
  return fonts;
}

/**
 * Image de la carte « moment trouvé » (1200 × 630), montrée dans l'aperçu du lien
 * (Messenger, iMessage…) ou téléchargée pour une story. Lien inconnu : 404.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase || !isShareToken(token)) return new Response("Introuvable.", { status: 404 });
  const res = await loadSharedMoment(supabase, token);
  if (!res.ok) return new Response("Erreur.", { status: 500 });
  const m = res.moment;
  if (!m) return new Response("Introuvable.", { status: 404 });

  const { locale, t } = await getI18n();
  const ts = t.plans.share;
  const d = describeMoment(m, locale);
  const state = momentState(m, new Date());
  const n = goingCount(m);
  const footer = state === "cancelled" ? ts.cancelled : state === "past" ? ts.past : ts.imageCta;

  const [display, body] = await loadFonts();
  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: BG,
        color: "white",
        padding: "64px 72px",
        fontFamily: "Instrument Sans",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -140,
          top: -160,
          width: 420,
          height: 420,
          borderRadius: 420,
          background: TILE,
          opacity: 0.6,
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, color: SOFT }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 56,
            height: 56,
            borderRadius: 16,
            background: TILE,
            fontSize: 34,
            fontFamily: "Bricolage Grotesque",
          }}
        >
          F
        </div>
        <span>{m.groupName}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            display: "flex",
            fontSize: d.title.length > 28 ? 64 : 84,
            fontFamily: "Bricolage Grotesque",
            lineHeight: 1.05,
            textDecoration: state === "cancelled" ? "line-through" : "none",
          }}
        >
          {d.title.length > 60 ? `${d.title.slice(0, 57)}…` : d.title}
        </div>
        <div style={{ display: "flex", fontSize: 40, color: SOFT }}>
          {d.day} · {d.time}
        </div>
        <div style={{ display: "flex", fontSize: 36, color: SOFT }}>
          {d.where.length > 50 ? `${d.where.slice(0, 47)}…` : d.where}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 32,
        }}
      >
        <div
          style={{
            display: "flex",
            background: "white",
            color: BG,
            borderRadius: 999,
            padding: "14px 30px",
          }}
        >
          {n > 0 ? `${ts.going(n)} · ${footer}` : footer}
        </div>
        <div style={{ display: "flex", color: SOFT, fontSize: 28 }}>{ts.imageFoot}</div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Bricolage Grotesque", data: display, weight: 700, style: "normal" },
        { name: "Instrument Sans", data: body, weight: 500, style: "normal" },
      ],
    },
  );
  image.headers.set("Cache-Control", "public, max-age=120, s-maxage=120");
  return image;
}
