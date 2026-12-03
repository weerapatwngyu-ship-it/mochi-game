import { renderCard, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "โมจิ ดวลคำศัพท์ — เกมเรียนคำศัพท์ อังกฤษ จีน ญี่ปุ่น";

// The card for every page that has no card of its own (home, topics, language pages)
export default async function Image() {
  return renderCard({
    kicker: "เล่นฟรี",
    title: "เรียนคำศัพท์",
    subtitle: "อังกฤษ จีน ญี่ปุ่น แบบเล่นเกม",
    rows: [
      { label: "ภาษาจีน", big: "你好", small: "nǐ hǎo", lang: "zh" },
      { label: "ภาษาญี่ปุ่น", big: "こんにちは", small: "konnichiwa", lang: "ja" },
    ],
    footer: "300 ด่าน · เสียงอ่านจริง · ดวลออนไลน์",
  });
}
