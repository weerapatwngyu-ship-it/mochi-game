// Social share images (Facebook, LINE, X...): a 1200x630 card drawn with next/og.
// Fonts come from Google Fonts, cut down to just the characters on the card, so each image stays small and fast.
import { ImageResponse } from "next/og";
import fs from "node:fs";
import path from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };

const FAMILIES = [
  { name: "Noto Sans Thai", q: "Noto+Sans+Thai" },
  { name: "Noto Sans SC", q: "Noto+Sans+SC" },
  { name: "Noto Sans JP", q: "Noto+Sans+JP" },
];

async function loadFont(q: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${q}:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;   // no font: the card still renders, with fallback glyphs
  }
}

let iconData: string | null = null;
const icon = () =>
  (iconData ??= "data:image/png;base64," + fs.readFileSync(path.join(process.cwd(), "public", "icons", "icon-192.png")).toString("base64"));

export type CardRow = { big: string; small?: string; label: string; lang?: "zh" | "ja" };

// A word card: the English word, its Thai meaning, then Chinese / Japanese rows
export async function renderCard(opts: { kicker: string; title: string; subtitle: string; rows?: CardRow[]; footer?: string }) {
  const { kicker, title, subtitle, rows = [], footer = "เรียนคำศัพท์ฟรี · อังกฤษ จีน ญี่ปุ่น" } = opts;
  const text = [kicker, title, subtitle, footer, "โมจิ ดวลคำศัพท์", ...rows.flatMap(r => [r.big, r.small || "", r.label])].join(" ");
  const loaded = await Promise.all(
    FAMILIES.flatMap(f => [700, 400].map(async weight => ({ f, weight, data: await loadFont(f.q, weight, text) }))),
  );
  const fonts = loaded.filter(x => x.data).map(x => ({ name: x.f.name, data: x.data!, weight: x.weight as 400 | 700, style: "normal" as const }));
  const family = (lang?: "zh" | "ja") =>
    lang === "zh" ? '"Noto Sans SC", "Noto Sans Thai"' : lang === "ja" ? '"Noto Sans JP", "Noto Sans Thai"' : '"Noto Sans Thai", "Noto Sans SC"';

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          background: "linear-gradient(135deg, #fff8ef 0%, #ffe9dc 100%)", padding: "56px 72px",
          fontFamily: family(), color: "#2b2340",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={icon()} width={64} height={64} style={{ borderRadius: 16 }} alt="" />
          <div style={{ fontSize: 30, fontWeight: 700 }}>โมจิ ดวลคำศัพท์</div>
          <div style={{ marginLeft: "auto", fontSize: 26, color: "#7a7190" }}>{kicker}</div>
        </div>

        <div style={{ display: "flex", flex: 1, gap: 48, alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ fontSize: title.length > 14 ? 76 : 108, fontWeight: 700, lineHeight: 1.1, color: "#e55a38" }}>{title}</div>
            <div style={{ fontSize: 46, marginTop: 14, fontWeight: 700 }}>{subtitle}</div>
          </div>
          {rows.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18, width: 440 }}>
              {rows.map(r => (
                <div
                  key={r.label}
                  style={{ display: "flex", flexDirection: "column", background: "#ffffff", borderRadius: 24, padding: "18px 26px", border: "3px solid #ece4f5" }}
                >
                  <div style={{ fontSize: 22, color: "#7a7190" }}>{r.label}</div>
                  <div style={{ fontSize: 50, fontWeight: 700, fontFamily: family(r.lang), lineHeight: 1.2 }}>{r.big}</div>
                  {r.small ? <div style={{ fontSize: 26, color: "#7c5cff" }}>{r.small}</div> : null}
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", fontSize: 26, color: "#7a7190" }}>{footer}</div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts,
      // let the CDN keep each card: they only change when the word itself changes
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400" },
    },
  );
}
