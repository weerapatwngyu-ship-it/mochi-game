"use client";
import { useEffect, useRef, useState } from "react";
import type { TestFeedback, TestProps, TestEls } from "../bridge";
import { Ic, IcText } from "../ui/Ic";
import { FormsRow } from "../ui/FormsRow";

// Stage test (and boss fight): one question per screen.
// React draws the frame — header chips, progress, mascot or boss HP, the answer feedback and the Next button.
// The question box itself is still drawn by app.js (questionHTML/bindQuestion are shared with duels, review
// and placement), so it lives in an "island" div React never touches; it moves to React in a later step.
export default function TestScreen(p: TestProps) {
  const qRef = useRef<HTMLDivElement>(null);
  const mascotRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const bossRef = useRef<HTMLSpanElement>(null);
  const [fb, setFb] = useState<TestFeedback | null>(null);

  const els = (): TestEls => ({ q: qRef.current!, mascot: mascotRef.current!, bubble: bubbleRef.current, bossIco: bossRef.current });

  useEffect(() => {
    let answered = false;
    p.mountQuestion(qRef.current!, (ok, info) => {
      if (answered) return;
      answered = true;
      setFb(p.answer(ok, info, els()));
    });
    p.start(els());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = fb ? fb.total : p.total;
  const hp = fb && fb.hp != null ? fb.hp : p.hp;
  const done = p.index + (fb ? 1 : 0);

  return (
    <>
      <div className="row wraprow">
        <b>{p.boss && <><Ic e="👑" /> </>}{p.title}</b>
        {p.diff && <span className="chip"><Ic e={p.diff.icon} /> {p.diff.name}</span>}
        <span className="chip pipchip" title="ความยากของด่านนี้">{p.pips}</span>
        {p.breather && <span className="chip breath-chip"><Ic e="🍃" /> พักหายใจ</span>}
        {p.tag === "retry" && <span className="chip retry-chip"><Ic e="✍️" /> แก้ตัว</span>}
        {p.tag === "review" && <span className="chip review-chip"><Ic e="🔁" /> ทบทวน</span>}
        <span className="spacer" />
        <span className="muted">ผ่านที่ {p.need}/{p.base}</span>
      </div>
      <div className="row">
        <div className="progress"><i style={{ width: `${(done / total) * 100}%` }} /></div>
        <span className="muted">{p.index + 1}/{total}</span>
      </div>
      <div className="test-hero">
        {/* js/mascot.js animates this SVG (poses), so its HTML is set once and left alone */}
        <div id="m" className="mini-m" ref={mascotRef} dangerouslySetInnerHTML={{ __html: p.mascotSvg }} />
        {p.boss ? (
          <div className="bossbox">
            <div className="hpbar"><i style={{ width: `${(hp / p.need) * 100}%` }} /></div>
            <span className="boss-ico" ref={bossRef}><Ic e={p.icon} /></span>
            <span className="muted">HP {hp}</span>
          </div>
        ) : (
          <div className="bubble" ref={bubbleRef} />
        )}
      </div>
      {/* island: filled and wired by app.js */}
      <div id="q" className="ic-ok" ref={qRef} />
      <div id="fb">{fb && <Feedback fb={fb} correctionNote={fb.correctionNote} p={p} />}</div>
    </>
  );
}

function Feedback({ fb, p }: { fb: TestFeedback; correctionNote: boolean; p: TestProps }) {
  const label = fb.isLast ? "ดูผล" : "ถัดไป";
  const [left, setLeft] = useState(p.autoNextSeconds);
  const [stopped, setStopped] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const w = fb.word;

  useEffect(() => { const t = setTimeout(() => btn.current?.focus(), 50); return () => clearTimeout(t); }, []);
  // moves on by itself after a few seconds; tapping the feedback stops the countdown to read it
  useEffect(() => {
    if (stopped) return;
    if (left <= 0) { p.next(); return; }
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, stopped, p]);

  return (
    <>
      <div className={`feedback ${fb.ok ? "good" : "bad"}`} onClick={() => setStopped(true)}>
        {fb.sentence ? (
          <>
            <IcText text={fb.verdict} />
            <div className="fb-sent">
              <button type="button" className="speak" aria-label="ฟังประโยค" onClick={() => p.speak(fb.sentence!.text)}><Ic e="🔊" /></button>
              <b>{fb.sentence.text}</b>
            </div>
            <span style={{ fontWeight: 400 }}>{fb.sentence.exm}</span>
            <br />
            <span className="muted" style={{ fontWeight: 400 }}>
              คำสำคัญ: {w.text}{w.reading && ` (${w.reading})`} = {w.meaning}
            </span>
          </>
        ) : (
          <>
            <IcText text={fb.verdict} /> · <b>{w.text}{w.reading && <span className="py">{w.reading}</span>}</b> = {w.meaning}
            <FormsRow f={w.forms} speak={p.speak} />
            <br />
            <span style={{ fontWeight: 400 }}>{w.ex} — {w.exm}</span>
          </>
        )}
        {fb.correctionNote && <><br /><span className="fb-note"><Ic e="✍️" /> คำนี้จะกลับมาให้แก้ตัวท้ายด่าน</span></>}
      </div>
      <div style={{ height: 12 }} />
      <button
        type="button"
        ref={btn}
        id="nx"
        className={`btn ${stopped ? "auto-stopped" : "auto-next"}`}
        style={{ ["--nx-time" as string]: `${p.autoNextSeconds}s` }}
        onClick={p.next}
      >
        {label} {!stopped && <span className="nx-count">{left}</span>} <kbd>Enter</kbd>
      </button>
    </>
  );
}
