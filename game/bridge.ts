// The bridge between the original game script (public/js/app.js) and the React screens.
//
// The game is being moved to React one screen at a time. app.js still owns the game state, the rules and
// the screen order; for a screen that has been ported it calls
//     const unmount = MochiUI.mount("lesson", element, props);
// and React draws that screen. Everything React needs comes in through props (data + callbacks into app.js),
// so a ported screen never reaches into app.js's variables directly.

/** One word as the lesson screen shows it (already in the language being learned). */
export type LessonCard = {
  key: string;
  word: string;         // the word in the language being learned
  reading: string;      // pinyin / kana under the word ("" when none)
  meaning: string;      // Thai meaning
  ex: string;           // English example sentence
  exm: string;          // its Thai meaning
  forms: Forms;
};

/** The word in every language, for the row of tap-to-hear chips. */
export type Forms = {
  us: string; uk: string;
  zh?: string; py?: string;
  ja?: string; kana?: string;
  th: string;
  cur: "en-US" | "en-GB" | "zh" | "ja";   // the language being learned (its chip is highlighted)
};

export type LessonProps = {
  stage: { icon: string; title: string };
  cards: LessonCard[];
  start: number;                 // card to open first
  lang: { cc: string; name: string };
  mascotSvg: string;             // Mascot.svg("idle") from js/mascot.js
  calm: boolean;                 // player turned animations down
  speak: (text: string, lang?: string) => void;
  exLang: "en-US" | "en-GB";     // accent for the example sentence
  mascotSay: (bubble: HTMLElement, text: string) => void;
  onFinish: () => void;          // last card -> the stage test
  onSkip: () => void;            // "ข้ามไปสอบ"
};

/** DOM nodes of the test screen that app.js's effects (burst, mascot poses, speech bubble) aim at. */
export type TestEls = { q: HTMLElement; mascot: HTMLElement; bubble: HTMLElement | null; bossIco: HTMLElement | null };

/** What the test screen shows after an answer; app.js works it out (scoring stays in app.js). */
export type TestFeedback = {
  ok: boolean;
  verdict: string;                      // "ถูกต้อง!" / "ยังไม่ถูก" / "⏰ หมดเวลา" ...
  total: number;                        // questions in the run (wrong answers may add corrections)
  hp: number | null;                    // boss HP left (boss stages)
  correctionNote: boolean;              // "this word comes back at the end"
  isLast: boolean;
  word: { text: string; reading: string; meaning: string; ex: string; exm: string; forms: Forms };
  sentence: { text: string; exm: string } | null;   // sentence-building questions show the whole sentence
};

export type TestProps = {
  title: string;
  icon: string;
  boss: boolean;
  diff: { icon: string; name: string } | null;     // difficulty chip (tutorial worlds)
  pips: string;                                    // "●●●○○" stage difficulty
  breather: boolean;
  tag: "retry" | "review" | null;
  need: number; base: number;                      // pass mark
  index: number; total: number;                    // question number (0-based) / questions in the run
  hp: number;                                      // boss HP at the start of this question
  mascotSvg: string;
  autoNextSeconds: number;
  /** Fill the question box (still drawn by app.js: questionHTML + bindQuestion, shared with the other modes). */
  mountQuestion: (el: HTMLElement, onAnswer: (ok: boolean, info: { timeout?: boolean }) => void) => void;
  /** First mascot line, "last question" banner. */
  start: (els: TestEls) => void;
  /** Score the answer, play the effects, and say what to show. */
  answer: (ok: boolean, info: { timeout?: boolean }, els: TestEls) => TestFeedback;
  speak: (text: string, lang?: string) => void;
  next: () => void;
};

export type ScreenProps = { lesson: LessonProps; test: TestProps };
export type ScreenName = keyof ScreenProps;

export type MochiUI = {
  mount<N extends ScreenName>(name: N, el: HTMLElement, props: ScreenProps[N]): () => void;
};

declare global {
  interface Window {
    MochiUI?: MochiUI;
    /** from js/iconize.js: emoji -> coloured icon */
    Icon?: { html: (emoji: string) => string; has: (emoji: string) => boolean };
  }
}
