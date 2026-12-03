# โมจิ ดวลคำศัพท์

เกมเรียนคำศัพท์ อังกฤษ (US/UK) จีน ญี่ปุ่น สำหรับคนไทย — https://weerapatwngyu-ship-it.github.io/mochi-game/

ตัวเกมเป็น JavaScript ธรรมดา (`public/index.html` + `public/js/app.js`) ส่วนคลังคำศัพท์สำหรับ Google สร้างด้วย Next.js
ทั้งหมดถูก build เป็นไฟล์ธรรมดา (static export) แล้วขึ้น GitHub Pages — ไม่มีเซิร์ฟเวอร์ ไม่มีค่าใช้จ่าย

## โครงสร้าง

| ที่อยู่ | คืออะไร |
|---|---|
| `/` | ตัวเกม — `public/index.html`, `public/js/app.js` (ไม่ผ่าน Next.js) |
| `/learn/` | หน้าแนะนำเกม (SEO) — `app/learn/page.tsx` |
| `/words/` | คลังคำศัพท์ทั้งหมด — `app/words/page.tsx` |
| `/words/<คำ>/` | หน้าคำศัพท์ 1 หน้าต่อ 1 คำ — `app/words/[slug]/page.tsx` |
| `/topics/<w1..>/` | คำศัพท์แยกตามหมวด — `app/topics/[id]/page.tsx` |
| `/english/`, `/chinese/`, `/japanese/` | คำศัพท์แยกตามภาษา — `components/LangPage.tsx`, `lib/langs.ts` |
| `/privacy/` | นโยบายความเป็นส่วนตัว — `app/privacy/page.tsx` |
| `/sitemap.xml` | สำหรับ Google — `app/sitemap.ts` (ส่งใน Google Search Console) |

ข้อมูลคำศัพท์อยู่ที่ `public/packs/*.js` ที่เดียว ทั้งเกมและหน้าคลังคำศัพท์อ่านจากไฟล์เดียวกัน (`lib/words.ts`)

## รันบนเครื่อง

ต้องมี Node.js 20+

```bash
npm ci
npm run dev      # หน้าคลังคำศัพท์ที่ http://localhost:3000/words  (ตัวเกมที่ http://localhost:3000/index.html)
npm run build    # สร้างไฟล์ทั้งเว็บใน out/
```

## ขึ้นเว็บ

push ขึ้น `main` แล้ว GitHub Actions ("Publish site", `.github/workflows/pages.yml`) build และขึ้น GitHub Pages ให้เอง
(ต้องตั้งครั้งเดียว: GitHub → Settings → Pages → Source: GitHub Actions)

## เพิ่มคำศัพท์ / โลกใหม่
1. คำ + คำแปล + ตัวอย่างประโยค: `public/packs/en-th-real-*.js` (โลกใหม่ให้ต่อท้ายเสมอ เพราะความคืบหน้าผู้เล่นผูกกับลำดับด่าน)
2. ภาษาจีน + พินอิน: `public/packs/extra-*.js` · ภาษาญี่ปุ่น: `public/packs/extra-ja-*.js`
3. ประโยคสำหรับด่านแต่งประโยค (ไม่บังคับ): `public/packs/sentences.js`
4. ไฟล์ใหม่ต้องเพิ่มชื่อใน `lib/packs.ts`, `public/index.html` และ `public/sw.js` (แล้วเพิ่ม VERSION ใน sw.js)
5. ไอคอนหมวดใช้อีโมจิที่มีใน `public/js/icons.js` เท่านั้น
6. เสียงจีน/ญี่ปุ่น: **อัตโนมัติ** — push คำใหม่ขึ้น `main` แล้ว GitHub Actions ("Make voice files",
   `.github/workflows/make-voice.yml`) จะอัดเสียงเฉพาะคำที่ยังไม่มีไฟล์ แล้ว commit กลับมาให้เอง
   (สั่งรันเองได้ที่ GitHub → Actions → Make voice files → Run workflow)
   ทางเลือก: รัน `tools/make-voice.ps1 -Lang zh` / `-Lang ja` บน Windows หรือ `python tools/make-voice-cloud.py --lang zh`
   ระหว่างที่ยังไม่มีไฟล์เสียง เกมใช้เสียงอ่านของเครื่องผู้เล่นแทนอัตโนมัติ

## รูปแชร์โซเชียล

`public/og.png` (ใช้ทั้งเว็บ)

## ความปลอดภัย

- ใน repo มีแค่ Supabase anon key (เปิดเผยได้) ห้ามใส่ service_role key
- ข้อมูลผู้เล่นป้องกันด้วย Row Level Security ใน `supabase/*.sql`
- ไลบรารี Supabase โหลดแบบระบุเวอร์ชัน + integrity hash ใน `public/index.html` (อัปเดตเวอร์ชันต้องเปลี่ยน hash ด้วย)
