// Reads the game's word packs (public/packs/*.js) on the server, at build time.
// The packs stay the single source of truth: the game loads them in the browser, and these
// SEO pages read the very same files, so adding a word to a pack adds its page too.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const PACK_FILES = [
  "en-th.js", "en-th-real-1.js", "en-th-real-2.js", "en-th-real-3.js", "en-th-real-4.js",
  "extra-1.js", "extra-2.js", "extra-3.js",
  "extra-ja-1.js", "extra-ja-2.js", "extra-ja-3.js",
  "sentences.js",
];

type RawWord = { w: string; m: string; ex?: string; exm?: string };
type RawStage = { id: string; title: string; icon: string; words: RawWord[] };
type RawWorld = {
  id: string; title: string; icon: string; tutorial?: boolean;
  stages?: RawStage[]; lessons?: string[][];
};

export type Tile = { t: string; r: string };
export type Word = {
  slug: string;
  w: string; m: string; ex?: string; exm?: string;
  us?: string; uk?: string;
  zh?: string; py?: string;
  ja?: string; kana?: string; ro?: string;
  sent?: { zh: Tile[]; ja: Tile[] };
  audioName: string;
  audio: { zh: boolean; ja: boolean };
  world: { id: string; index: number; title: string; icon: string };
  stage: { id: string; title: string; icon: string };
};
export type World = {
  id: string; index: number; title: string; icon: string;
  stages: { id: string; title: string; icon: string; words: Word[] }[];
};

// Same file-name rule as the game (js/app.js) and tools/make-voice.ps1
export const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Same rule as the game: Chinese pinyin may contain spaces, so a bare word continues the reading
const tilesOf = (s: string | undefined, pinyin: boolean): Tile[] =>
  (s || "").trim().split(/\s+/).filter(Boolean).reduce<Tile[]>((out, x) => {
    const k = x.indexOf(":");
    if (k < 0 && pinyin && out.length) out[out.length - 1].r += " " + x;
    else out.push(k < 0 ? { t: x, r: "" } : { t: x.slice(0, k), r: x.slice(k + 1) });
    return out;
  }, []);

let cache: { worlds: World[]; words: Word[]; bySlug: Map<string, Word> } | null = null;

function load() {
  if (cache) return cache;
  const dir = path.join(process.cwd(), "public", "packs");
  const audioDir = path.join(process.cwd(), "public", "audio");
  // The packs are plain scripts that assign to window.*; run them in an empty sandbox
  const win: Record<string, any> = {};
  const ctx = vm.createContext({ window: win });
  for (const f of PACK_FILES) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx, { filename: f });

  const EXTRA: Record<string, string> = win.WORD_EXTRA || {};
  const JA: Record<string, string> = win.WORD_JA || {};
  const SENT: Record<string, string> = win.SENTENCES || {};
  const hasAudio = (lang: string, slug: string) => fs.existsSync(path.join(audioDir, lang, slug + ".m4a"));

  const seen = new Set<string>();
  const words: Word[] = [];
  const bySlug = new Map<string, Word>();
  const worlds: World[] = (win.PACKS["en-th"].worlds as RawWorld[]).map((wd, wi) => {
    const rawStages: RawStage[] = wd.stages || (wd.lessons || []).map((l, k) => ({
      id: `${wd.id}-${k + 1}`, title: l[0], icon: l[1],
      words: l.slice(2).map(s => { const [w, m, ex, exm] = s.split("|"); return { w, m, ex, exm }; }),
    }));
    const world = { id: wd.id, index: wi, title: wd.title, icon: wd.icon };
    return {
      ...world,
      stages: rawStages.map(st => ({
        id: st.id, title: st.title, icon: st.icon,
        words: st.words.flatMap(r => {
          const key = r.w.toLowerCase();
          if (seen.has(key)) return [];   // the game skips duplicates too
          seen.add(key);
          let slug = slugOf(r.w) || "word";
          if (bySlug.has(slug)) slug += "-" + wi;
          const word: Word = {
            slug, w: r.w, m: r.m, ex: r.ex, exm: r.exm, audioName: slugOf(r.w),
            audio: { zh: hasAudio("zh", slugOf(r.w)), ja: hasAudio("ja", slugOf(r.w)) },
            world, stage: { id: st.id, title: st.title, icon: st.icon },
          };
          if (EXTRA[r.w]) {
            const [zh, py, uk, us] = EXTRA[r.w].split("|");
            Object.assign(word, { zh, py }, uk ? { uk } : {}, us ? { us } : {});
          }
          if (JA[r.w]) {
            const [ja, kana, ro] = JA[r.w].split("|");
            Object.assign(word, { ja, kana, ro });
          }
          if (SENT[r.w]) {
            const [zh, ja] = SENT[r.w].split("|");
            word.sent = { zh: tilesOf(zh, true), ja: tilesOf(ja, false) };
          }
          words.push(word);
          bySlug.set(slug, word);
          return [word];
        }),
      })),
    };
  });
  cache = { worlds, words, bySlug };
  return cache;
}

export const getWorlds = () => load().worlds;
export const getAllWords = () => load().words;
export const getWord = (slug: string) => load().bySlug.get(slug);
