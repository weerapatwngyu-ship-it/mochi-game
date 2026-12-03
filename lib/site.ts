// Where the site lives. On GitHub Pages it is a "project site" under /mochi-game, so every path needs that prefix
// (BASE_PATH is set by the deploy workflow; empty when testing on localhost).
export const BASE = (process.env.BASE_PATH || "").replace(/\/+$/, "");
// Public address, used for canonical links, the sitemap and social cards.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || `http://localhost:3000${BASE}`).replace(/\/+$/, "");
// The game itself is the plain page at the root of the site (public/index.html), not a Next.js page.
export const GAME = `${BASE}/`;

export const SITE_NAME = "โมจิ ดวลคำศัพท์";
export const SITE_DESC =
  "เกมเรียนคำศัพท์ฟรี อังกฤษ (US/UK) จีน ญี่ปุ่น สำหรับคนไทย หลายร้อยด่าน พร้อมเสียงอ่าน ตัวอย่างประโยค และโหมดดวลออนไลน์";

// Card shown when a page is shared (Facebook, LINE, X...). A fixed image in public/, relative to metadataBase.
export const OG_IMAGE = { url: "og.png", width: 1200, height: 630, alt: "โมจิ ดวลคำศัพท์ — เกมเรียนคำศัพท์ อังกฤษ จีน ญี่ปุ่น" };
