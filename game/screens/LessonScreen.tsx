"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LessonProps } from "../bridge";
import { Ic, CC } from "../ui/Ic";
import { FormsRow } from "../ui/FormsRow";

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// Lesson: flash cards that teach a stage's words before its test.
// Card changes are React state now (before, every card redrew the whole screen through app.js's go()).
export default function LessonScreen(p: LessonProps) {
  const { cards, speak } = p;
  const n = cards.length;
  const [idx, setIdx] = useState(() => Math.min(Math.max(0, p.start), n - 1));
  const card = cards[idx];
  const bubble = useRef<HTMLDivElement>(null);

  const prev = useCallback(() => setIdx(i => Math.max(0, i - 1)), []);
  const next = useCallback(() => {
    if (idx === n - 1) p.onFinish();
    else setIdx(idx + 1);
  }, [idx, n, p]);

  // each new card: say the word, then the mascot comments on it
  useEffect(() => {
    speak(card.word);
    const line = idx === 0 ? "มาเรียนคำใหม่กัน! ฟังโมจิพูดนะ 🎵"
      : idx === n - 1 ? `คำสุดท้ายแล้ว! จำ "${card.word}" ไว้นะ`
      : pick([`"${card.word}" แปลว่า "${card.meaning}"`, `พูดตามโมจินะ: ${card.word}`, "คำนี้ใช้บ่อยมาก!", "ลองแต่งประโยคในใจดูนะ"]);
    const t = setTimeout(() => { if (bubble.current) p.mascotSay(bubble.current, line); }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  // keyboard: ← → move, Space speaks
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " ") { e.preventDefault(); speak(card.word); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, prev, speak, card.word]);

  // phones: swipe the card left/right
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current; touch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
  };

  return (
    <>
      <div className="row">
        <b><Ic e={p.stage.icon} /> {p.stage.title}</b>
        <span className="spacer" />
        <button type="button" className="back" style={{ fontSize: 14 }} onClick={p.onSkip}>ข้ามไปสอบ →</button>
      </div>
      <div className="row">
        <div className="progress"><i style={{ width: `${((idx + 1) / n) * 100}%` }} /></div>
        <span className="muted">{idx + 1}/{n}</span>
      </div>
      <div className="test-hero lesson-hero">
        {/* the mascot's SVG comes from js/mascot.js, which animates it (talking mouth) by itself */}
        <div className="mini-m" data-talker dangerouslySetInnerHTML={{ __html: p.mascotSvg }} />
        {/* filled letter by letter by app.js's mascotSay(), so React leaves its content alone */}
        <div className="bubble" ref={bubble} />
      </div>
      <div
        key={card.key}
        className="card flash"
        style={p.calm ? undefined : { animation: "rise .42s cubic-bezier(.2,.9,.3,1.2) both" }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="muted"><CC code={p.lang.cc} /> กำลังเรียน{p.lang.name}</div>
        <button type="button" className="speak" aria-label="ฟังเสียง" onClick={() => speak(card.word)}><Ic e="🔊" /></button>
        <div className="word">
          {card.word}
          {card.reading && <span className="py">{card.reading}</span>}
        </div>
        <div className="meaning">{card.meaning}</div>
        <FormsRow f={card.forms} big speak={speak} />
        <div className="ex">
          <button type="button" className="speak" style={{ width: 36, height: 36, fontSize: 16 }} aria-label="ฟังประโยค" onClick={() => speak(card.ex, p.exLang)}>
            <Ic e="🔊" />
          </button>{" "}
          {card.ex}
          <br />
          <span className="muted">{card.exm}</span>
        </div>
      </div>
      <div className="row" style={{ gap: 12 }}>
        <button type="button" className="btn secondary" disabled={idx === 0} style={{ flex: 1 }} onClick={prev}>ก่อนหน้า</button>
        <button type="button" className="btn" style={{ flex: 2 }} onClick={next}>
          {idx === n - 1 ? <>เริ่มด่านทดสอบ <Ic e="🔥" /></> : "ถัดไป →"}
        </button>
      </div>
      <p className="muted center keyhint" style={{ marginTop: 10 }}>คีย์ลัด: ← → เลื่อนการ์ด · Space ฟังเสียง</p>
      <p className="muted center touchhint" style={{ marginTop: 10 }}><Ic e="👆" /> ปัดซ้าย-ขวาเพื่อเลื่อนการ์ด</p>
    </>
  );
}
