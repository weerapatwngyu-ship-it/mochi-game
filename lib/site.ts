// Public address of the site, used for canonical links, the sitemap and social cards.
// On Vercel the production domain is filled in automatically; set NEXT_PUBLIC_SITE_URL once you have your own domain.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = "โมจิ ดวลคำศัพท์";
export const SITE_DESC =
  "เกมเรียนคำศัพท์ฟรี อังกฤษ (US/UK) จีน ญี่ปุ่น สำหรับคนไทย 300 ด่าน พร้อมเสียงอ่าน ตัวอย่างประโยค และโหมดดวลออนไลน์";
