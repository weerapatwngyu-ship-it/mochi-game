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

## แผนต่อไป

เกม (`public/js/app.js`) ยังเป็น JavaScript เดิม ค่อยๆ ย้ายทีละหน้าจอเป็น React component ได้โดยเว็บไม่พัง
