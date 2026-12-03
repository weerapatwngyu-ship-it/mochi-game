"use client";

// Plays a recorded voice (Chinese / Japanese) or the device's text-to-speech (English).
export default function SpeakButton({ text, lang, src, label }: { text: string; lang: string; src?: string; label?: string }) {
  const play = () => {
    if (src) {
      new Audio(src).play().catch(() => say());
      return;
    }
    say();
  };
  const say = () => {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.9;
    speechSynthesis.speak(u);
  };
  return (
    <button type="button" className="speak" onClick={play} aria-label={label || `ฟังเสียง ${text}`} title="ฟังเสียง">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="currentColor" d="M3 10v4a1 1 0 0 0 1 1h3l4.3 3.6A1 1 0 0 0 13 18V6a1 1 0 0 0-1.7-.7L7 9H4a1 1 0 0 0-1 1Zm13.5 2a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4ZM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z" />
      </svg>
    </button>
  );
}
