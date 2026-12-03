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

export type ScreenProps = { lesson: LessonProps };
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
