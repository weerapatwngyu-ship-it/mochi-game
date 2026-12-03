# โมจิ ดวลคำศัพท์ (Next.js)

เกมเรียนคำศัพท์ อังกฤษ (US/UK) จีน ญี่ปุ่น สำหรับคนไทย — Next.js + deploy บน Vercel

## โครงสร้าง

| ที่อยู่ | คืออะไร |
|---|---|
| `/` | หน้าแรก (SEO) — `app/page.tsx` |
| `/words` | คลังคำศัพท์ทั้งหมด — `app/words/page.tsx` |
| `/words/<คำ>` | หน้าคำศัพท์ 1 หน้าต่อ 1 คำ (สร้างเป็น HTML ตอน build) — `app/words/[slug]/page.tsx` |
| `/topics/<w1..w27>` | คำศัพท์แยกตามหมวด 27 หมวด — `app/topics/[id]/page.tsx` |
| `/english`, `/chinese`, `/japanese` | คำศัพท์แยกตามภาษา — `components/LangPage.tsx`, `lib/langs.ts` |
| `/privacy` | นโยบายความเป็นส่วนตัว — `app/privacy/page.tsx` |
| `/play` | ตัวเกม — `app/play/` โหลดเกมเดิมจาก `public/js/app.js` |
| `/sitemap.xml`, `/robots.txt` | สำหรับ Google — `app/sitemap.ts`, `app/robots.ts` |

ข้อมูลคำศัพท์อยู่ที่ `public/packs/*.js` ที่เดียว ทั้งเกมและหน้า SEO อ่านจากไฟล์เดียวกัน (`lib/words.ts`)
เพิ่มคำใน pack แล้ว build ใหม่ = ได้หน้าคำศัพท์ใหม่อัตโนมัติ

## รันบนเครื่อง

ต้องมี Node.js 20+

```bash
npm install
npm run dev
```

เปิด http://localhost:3000

## Deploy บน Vercel

1. ไปที่ vercel.com → Add New → Project → เลือก repo `mochi-game` (Vercel ตรวจเจอ Next.js เอง ไม่ต้องตั้งค่า)
2. ถ้ามีโดเมนของตัวเอง ตั้ง Environment Variable `NEXT_PUBLIC_SITE_URL=https://โดเมนของคุณ`
3. Supabase → Authentication → URL Configuration: เพิ่มโดเมน Vercel ใน Site URL / Redirect URLs
   (เช่น `https://xxx.vercel.app/play`) ไม่งั้นลิงก์ล็อกอินทางอีเมล/Google จะเด้งกลับผิดที่
4. หลัง deploy: ส่ง `https://โดเมน/sitemap.xml` ใน Google Search Console

## เพิ่มคำศัพท์ / โลกใหม่

1. คำ + คำแปล + ตัวอย่างประโยค: `public/packs/en-th-real-*.js` (โลกใหม่ให้ต่อท้ายเสมอ เพราะความคืบหน้าผู้เล่นผูกกับลำดับด่าน)
2. ภาษาจีน + พินอิน: `public/packs/extra-*.js` · ภาษาญี่ปุ่น: `public/packs/extra-ja-*.js`
3. ประโยคสำหรับด่านแต่งประโยค (ไม่บังคับ): `public/packs/sentences.js`
4. ไฟล์ใหม่ต้องเพิ่มชื่อใน `lib/packs.ts` และ `public/sw.js` (แล้วเพิ่ม VERSION ใน sw.js)
5. ไอคอนหมวดใช้อีโมจิที่มีใน `public/js/icons.js` เท่านั้น
6. เสียงจีน/ญี่ปุ่น: **อัตโนมัติ** — push คำใหม่ขึ้น `main` แล้ว GitHub Actions ("Make voice files",
   `.github/workflows/make-voice.yml`) จะอัดเสียงเฉพาะคำที่ยังไม่มีไฟล์ แล้ว commit กลับมาให้เอง
   (สั่งรันเองได้ที่ GitHub → Actions → Make voice files → Run workflow)
   ทางเลือก: รัน `tools/make-voice.ps1 -Lang zh` / `-Lang ja` บน Windows หรือ `python tools/make-voice-cloud.py --lang zh`
   ระหว่างที่ยังไม่มีไฟล์เสียง เกมใช้เสียงอ่านของเครื่องผู้เล่นแทนอัตโนมัติ

## รูปแชร์โซเชียล

`app/opengraph-image.tsx` (ทั้งเว็บ) และ `app/words/[slug]/opengraph-image.tsx` (การ์ดของแต่ละคำ) วาดด้วย `lib/og.tsx`

## ย้ายเกมไป React ทีละหน้าจอ

`public/js/app.js` ยังถือ state และลำดับหน้าจอ หน้าจอที่ย้ายแล้วอยู่ใน `game/screens/` และถูกเรียกผ่าน
`MochiUI.mount("ชื่อหน้าจอ", element, props)` (ดู `game/bridge.ts`, `game/mount.tsx`)

| หน้าจอ | สถานะ |
|---|---|
| บทเรียน (การ์ดคำศัพท์) — `game/screens/LessonScreen.tsx` | ✅ React |
| ทดสอบด่าน + สู้บอส — `game/screens/TestScreen.tsx` | ✅ React (กล่องคำถามข้างในยังเป็น app.js) |
| กล่องคำถาม (`questionHTML`/`bindQuestion` ใช้ร่วมกับดวล ทบทวน วัดระดับ) | ⏳ ถัดไป |
| หน้าแรก/แผนที่, ผลสอบ, มินิเกม, ดวล, วัดระดับ, ต้อนรับ | ⏳ ยังเป็น app.js |

ส่วนที่ app.js ยังวาดเองภายในหน้าจอ React ให้ใส่ class `ic-ok` (ให้ iconize.js ยังเปลี่ยนอีโมจิเป็นไอคอนได้)

วิธีย้ายหน้าจอถัดไป: เขียน component ใน `game/screens/` → เพิ่ม props ใน `ScreenProps` (`game/bridge.ts`) →
ลงทะเบียนใน `SCREENS` (`game/mount.tsx`) → ใน app.js เปลี่ยนฟังก์ชัน `renderXxx` ให้เรียก `MochiUI.mount(...)`
