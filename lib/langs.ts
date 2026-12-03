import type { Word } from "./words";

// The three languages the word library is taught in, as used by the /english, /chinese, /japanese pages
export const LANG_PAGES = {
  english: {
    path: "/english", flag: "US", name: "ภาษาอังกฤษ", tts: "en-US",
    title: "คำศัพท์ภาษาอังกฤษพื้นฐาน พร้อมคำแปลไทยและตัวอย่างประโยค",
    intro: "คำศัพท์ภาษาอังกฤษที่ใช้จริงในชีวิตประจำวัน ทั้งแบบอเมริกันและบริติช แบ่งตามหมวด พร้อมคำแปลไทยและตัวอย่างประโยค",
    has: (w: Word) => true,
    form: (w: Word) => w.us || w.w,
    reading: (w: Word) => (w.uk ? `UK: ${w.uk}` : ""),
  },
  chinese: {
    path: "/chinese", flag: "CN", name: "ภาษาจีน", tts: "zh-CN",
    title: "คำศัพท์ภาษาจีนพื้นฐาน พร้อมพินอิน คำแปลไทย และเสียงอ่าน",
    intro: "คำศัพท์ภาษาจีนกลาง (จีนตัวย่อ) พร้อมพินอินและเสียงอ่านจริง แบ่งตามหมวดในชีวิตประจำวัน เหมาะสำหรับคนไทยที่เริ่มเรียนภาษาจีน",
    has: (w: Word) => !!w.zh,
    form: (w: Word) => w.zh || "",
    reading: (w: Word) => w.py || "",
  },
  japanese: {
    path: "/japanese", flag: "JP", name: "ภาษาญี่ปุ่น", tts: "ja-JP",
    title: "คำศัพท์ภาษาญี่ปุ่นพื้นฐาน พร้อมคานะ โรมาจิ และคำแปลไทย",
    intro: "คำศัพท์ภาษาญี่ปุ่นพร้อมคำอ่านฮิรางานะ/คาตาคานะ โรมาจิ และเสียงอ่านจริง แบ่งตามหมวดในชีวิตประจำวัน เหมาะสำหรับคนไทยที่เริ่มเรียนภาษาญี่ปุ่น",
    has: (w: Word) => !!w.ja,
    form: (w: Word) => w.ja || "",
    reading: (w: Word) => [w.kana !== w.ja ? w.kana : "", w.ro].filter(Boolean).join(" · "),
  },
} as const;

export type LangKey = keyof typeof LANG_PAGES;
