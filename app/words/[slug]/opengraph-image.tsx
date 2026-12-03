import { getWord } from "@/lib/words";
import { renderCard, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "การ์ดคำศัพท์จากเกมโมจิ ดวลคำศัพท์";
// drawn on first request and then kept by the CDN, so 1,000+ words don't slow the build down
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const w = getWord((await params).slug);
  if (!w) return renderCard({ kicker: "คลังคำศัพท์", title: "โมจิ", subtitle: "ดวลคำศัพท์" });
  return renderCard({
    kicker: `${w.world.title}`,
    title: w.w,
    subtitle: `แปลว่า ${w.m}`,
    rows: [
      ...(w.zh ? [{ label: "ภาษาจีน", big: w.zh, small: w.py, lang: "zh" as const }] : []),
      ...(w.ja ? [{ label: "ภาษาญี่ปุ่น", big: w.ja, small: w.kana !== w.ja ? `${w.kana} · ${w.ro}` : w.ro, lang: "ja" as const }] : []),
    ],
  });
}
