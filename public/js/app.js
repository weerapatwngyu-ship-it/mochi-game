// Prototype game logic. Everything runs in the browser and saves to localStorage.
// In the real version, answer checking, scoring, matchmaking and rating move to the server (server-authoritative).
(() => {
  "use strict";

  // ---------- Rules (tune these after play-testing) ----------
  const RULES = {
    maxLives: 5,
    regenMs: 30 * 60 * 1000,   // 1 life every 30 minutes
    passRate: 0.8,             // pass a stage test at 80%
    bossQuestions: 12,         // boss = mixed test of the whole world
    sentenceQuestions: 6,      // sentence-building stage before each boss (world 3+)
    hintAfterFails: 2,         // offer hint mode after this many fails on a stage
    reviewQuestions: 5,        // review-for-life: questions asked
    reviewNeed: 4,             // ...and correct answers needed to earn 1 life
    duelQuestions: 10,
    duelSeconds: 10,
    ladder: [[2, 5], [4, 4], [6, 3], [8, 2], [10, 1]], // answered correctly within N seconds -> points
    eloK: 32,
    leagues: [
      { name: "บรอนซ์", icon: "🥉", min: 0, floor: 800 },
      { name: "เงิน", icon: "🥈", min: 1100, floor: 1100 },
      { name: "ทอง", icon: "🥇", min: 1300, floor: 1300 },
      { name: "แพลทินัม", icon: "💎", min: 1500, floor: 1500 }
    ],
    xpPerLevel: 40,
    searchSeconds: [2, 4.5],   // simulated matchmaking wait
    // Tutorial worlds (1-3): player picks a difficulty
    // The setting shifts the whole difficulty curve; every level still gets harder stage by stage.
    difficulties: [
      { name: "ง่าย", icon: "🌱", offset: -0.15, correction: true, costsLife: false, xp: 1, desc: "เริ่มเบาๆ แล้วยากขึ้นทีละด่าน · ตอบผิดต้องแก้ตัวให้ถูกก่อนจบด่าน · ไม่เสียชีวิต" },
      { name: "ปกติ", icon: "⚔️", offset: 0, correction: true, costsLife: true, xp: 1, desc: "ความยากไต่ระดับตามด่าน · ตอบผิดได้แก้ตัวท้ายด่าน · ตกด่านเสีย 1 ชีวิต" },
      { name: "ยาก", icon: "🔥", offset: 0.2, correction: false, costsLife: true, xp: 2, desc: "ยากกว่าปกติทุกด่าน · ไม่มีรอบแก้ตัว · ตกด่านเสีย 1 ชีวิต · XP x2" }
    ],
    // Real-life worlds (4+): each lesson = new words + review of earlier words
    realReview: 4,
    realPassRate: 0.75
  };

  // ---------- Content: worlds -> stages (+ boss per world) ----------
  // Worlds may list full stages, or compact lessons: ["title", "icon", "word|meaning|example|example meaning", ...]
  const PACK = window.PACKS["en-th"];
  const seenWords = new Set();
  const WORLDS = PACK.worlds.map((wd, wi) => {
    const stages = wd.stages || wd.lessons.map((l, k) => ({
      id: `${wd.id}-${k + 1}`, title: l[0], icon: l[1],
      words: l.slice(2).map(s => { const [w, m, ex, exm] = s.split("|"); return { w, m, ex, exm }; })
    }));
    stages.forEach(s => {
      s.words = s.words.filter(w => {
        const k = w.w.toLowerCase();
        if (seenWords.has(k)) { console.warn("duplicate word skipped:", w.w); return false; }
        seenWords.add(k); return true;
      });
    });
    return { ...wd, stages, tutorial: !!wd.tutorial, hue: wd.hue ?? (wi * 47) % 360 };
  });
  const STAGES = [], ALL = [];
  const SENT = window.SENTENCES || {}, SENTENCE_FROM_WORLD = 2;
  WORLDS.forEach((wd, wi) => {
    const worldWords = [];
    wd.stages.forEach((s, k) => {
      const si = STAGES.length;
      const words = s.words.map(w => { const o = { ...w, id: s.id + ":" + w.w, si, wi }; ALL.push(o); worldWords.push(o); return o; });
      STAGES.push({ id: s.id, title: s.title, icon: s.icon, wi, kind: "lesson", words });
      // a mini-game break after every 3rd lesson (optional: it never blocks the stages after it)
      if ((k + 1) % 3 === 0 && k < wd.stages.length - 1)
        STAGES.push({ id: `${wd.id}-mg${(k + 1) / 3}`, title: "ฝนคำศัพท์", icon: "🌧️", wi, kind: "minigame", words: worldWords.slice() });
    });
    // from world 3 on: a sentence-building stage just before the boss (packs/sentences.js)
    const sentWords = wi >= SENTENCE_FROM_WORLD ? worldWords.filter(w => SENT[w.w] && w.ex) : [];
    if (sentWords.length >= 3) STAGES.push({ id: wd.id + "-sent", title: "แต่งประโยค", icon: "✍️", wi, kind: "sentence", words: sentWords });
    STAGES.push({ id: wd.id + "-boss", title: wd.boss.title, icon: wd.boss.icon, wi, kind: "boss", words: worldWords });
  });
  // Position of every stage inside its world, used by the difficulty curve
  STAGES.forEach(st => {
    const inWorld = STAGES.filter(x => x.wi === st.wi);
    st.k = inWorld.indexOf(st); st.n = inWorld.length;
    // breathers: the first stage after a boss, and every 4th stage — the curve dips there on purpose
    st.breather = st.kind === "lesson" && ((st.k === 0 && st.wi > 0) || st.k % 4 === 3);
  });
  const byId = Object.fromEntries(ALL.map(w => [w.id, w]));

  // ---------- Languages: every word carries US English, UK English, Chinese and Thai ----------
  // Extra forms come from packs/extra-*.js: WORD_EXTRA["elevator"] = "电梯|diàntī|lift" (zh | pinyin | UK | US override)
  const EXTRA = window.WORD_EXTRA || {};
  let missingZh = 0;
  ALL.forEach(w => {
    const e = EXTRA[w.w];
    if (!e) { missingZh++; return; }
    const [zh, py, uk, us] = e.split("|");
    w.zh = zh; w.py = py;
    if (uk) w.uk = uk;
    if (us) w.us = us;
  });
  if (missingZh) console.warn("words without Chinese:", missingZh);
  // Japanese: packs/extra-ja-*.js — WORD_JA["thank you"] = "ありがとう|ありがとう|arigatou" (written | kana reading | romaji)
  const JA = window.WORD_JA || {};
  let missingJa = 0;
  ALL.forEach(w => {
    const e = JA[w.w];
    if (!e) { missingJa++; return; }
    const [ja, kana, ro] = e.split("|");
    w.ja = ja; w.kana = kana; w.ro = ro;
  });
  if (missingJa) console.warn("words without Japanese:", missingJa);
  // Sentence tiles: "text:reading text:reading | ..." -> [{ t, r }]
  // Chinese: every tile has pinyin, and pinyin may contain spaces ("十点:shí diǎn"), so a bare word continues the reading.
  const tilesOf = (s, pinyin) => (s || "").trim().split(/\s+/).filter(Boolean).reduce((out, x) => {
    const k = x.indexOf(":");
    if (k < 0 && pinyin && out.length) out[out.length - 1].r += " " + x;
    else out.push(k < 0 ? { t: x, r: "" } : { t: x.slice(0, k), r: x.slice(k + 1) });
    return out;
  }, []);
  ALL.forEach(w => {
    if (!SENT[w.w]) return;
    const [zh, ja] = SENT[w.w].split("|");
    w.sent = { zh: tilesOf(zh, true), ja: tilesOf(ja, false) };
  });
  // Recorded audio for Chinese / Japanese (audio/zh/<name>.m4a, audio/ja/<name>.m4a, made by tools/make-voice.ps1),
  // so players hear these words without installing voices on their phone. Same file-name rule as the tool.
  const audioName = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  // languages whose recordings are in audio/ (add "zh" once audio/zh is recorded)
  const AUDIO_LANGS = ["ja", "zh"];
  const AUDIO = { zh: {}, ja: {} };
  ALL.forEach(w => {
    if (w.zh && AUDIO_LANGS.includes("zh")) AUDIO.zh[w.zh] = audioName(w.w);
    if (w.ja && AUDIO_LANGS.includes("ja")) AUDIO.ja[w.ja] = audioName(w.w);
  });
  const LANGS = {
    "en-US": { name: "อังกฤษ (อเมริกัน)", short: "อังกฤษ", cc: "US", tts: "en-US", form: w => w.us || w.w },
    "en-GB": { name: "อังกฤษ (บริติช)", short: "อังกฤษ", cc: "UK", tts: "en-GB", form: w => w.uk || w.w },
    "zh": { name: "จีนกลาง", short: "จีน", cc: "CN", tts: "zh-CN", form: w => w.zh },
    "ja": { name: "ญี่ปุ่น", short: "ญี่ปุ่น", cc: "JP", tts: "ja-JP", form: w => w.ja }
  };
  const LANG = () => LANGS[state.lang] || LANGS["en-US"];
  const isZh = () => state.lang === "zh";
  const isJa = () => state.lang === "ja";
  const T = w => LANG().form(w) || w.w;              // the word in the language being learned
  const hasForm = w => !!LANG().form(w);
  const stripPy = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/v/g, "u").replace(/[\s'’-]/g, "");
  // Romaji: accept Hepburn or Kunrei spellings, long vowels written any way (ō / ou / oo), を as o or wo
  const normRo = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "")
    .replace(/sh([auo])/g, "sy$1").replace(/shi/g, "si").replace(/ch([auo])/g, "ty$1").replace(/chi/g, "ti")
    .replace(/tsu/g, "tu").replace(/fu/g, "hu").replace(/j([auo])/g, "zy$1").replace(/ji/g, "zi").replace(/wo/g, "o")
    .replace(/([aeiou])\1+/g, "$1").replace(/ou/g, "o").replace(/ei/g, "e");
  const noSpace = s => s.replace(/[\s　]/g, "");
  function typedOK(input, w) {
    const a = input.trim();
    if (isZh()) return a === w.zh || (!!w.py && stripPy(a) === stripPy(w.py));
    if (isJa()) return noSpace(a) === noSpace(w.ja) || noSpace(a) === noSpace(w.kana || "") || (!!w.ro && normRo(a) === normRo(w.ro));
    return norm(input) === norm(T(w));
  }
  // reading shown under the word: pinyin for Chinese, kana for Japanese words written with kanji
  const reading = w => isZh() ? (w.py || "") : isJa() && w.kana && w.kana !== w.ja ? w.kana : "";
  // word as shown on screen; the reading appears underneath when the stage is easy enough
  const disp = (w, showPy = true) => esc(T(w)) + (showPy && reading(w) ? `<span class="py">${esc(reading(w))}</span>` : "");
  // All four forms of a word in one row; each one can be tapped to hear it in its own accent
  const ccB = code => `<span class="cc cc-${code}">${code}</span>`;
  function formsLine(w, big = false) {
    const us = w.us || w.w, uk = w.uk || w.w, differs = uk !== us;
    return `<div class="forms${big ? " big" : ""}">
      <button class="form ${state.lang === "en-US" ? "cur" : ""}" data-say="${esc(us)}" data-lang="en-US">${ccB("US")} ${esc(us)}</button>
      <button class="form ${state.lang === "en-GB" ? "cur" : ""} ${differs ? "differs" : ""}" data-say="${esc(uk)}" data-lang="en-GB">${ccB("UK")} ${esc(uk)}${differs ? ` <i>ต่างจาก US</i>` : ""}</button>
      ${w.zh ? `<button class="form ${isZh() ? "cur" : ""}" data-say="${esc(w.zh)}" data-lang="zh-CN">${ccB("CN")} ${esc(w.zh)} <small>${esc(w.py || "")}</small></button>` : ""}
      ${w.ja ? `<button class="form ${isJa() ? "cur" : ""}" data-say="${esc(w.ja)}" data-lang="ja-JP">${ccB("JP")} ${esc(w.ja)}${w.kana && w.kana !== w.ja ? ` <small>${esc(w.kana)}</small>` : ""}</button>` : ""}
      <span class="form">${ccB("TH")} ${esc(w.m)}</span>
    </div>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest(".form[data-say]"); if (b) speak(b.dataset.say, b.dataset.lang); });
  // Progress is kept per language; these fields are swapped in and out when the player switches
  const PER_LANG = ["placed", "passed","fails", "stars", "best", "words", "missed", "rating", "duels", "endless"];
  const blankLang = () => ({ passed: {}, fails: {}, stars: {}, best: {}, words: {}, missed: [], rating: 1000, duels: { w: 0, l: 0, d: 0 }, endless: 0 });
  function switchLang(code) {
    if (code === state.lang || !LANGS[code]) return;
    state.prog = state.prog || {};
    state.prog[state.lang] = Object.fromEntries(PER_LANG.map(k => [k, state[k]]));
    Object.assign(state, blankLang(), state.prog[code] || {});
    state.lang = code;
    save();
  }
  const TUTORIAL_COUNT = WORLDS.filter(w => w.tutorial).length;
  // The arena opens once the whole tutorial (worlds 1-3) is cleared
  // Casual duels open after the world-1 boss; ranked duels (and the leaderboard climb) after the world-2 boss
  const CASUAL_BOSS = WORLDS[0].id + "-boss", RANKED_BOSS = WORLDS[1].id + "-boss";

  // ---------- State ----------
  const KEY = "mochi-proto-v1";
  const fresh = () => ({ lives: RULES.maxLives, lifeTs: null, xp: 0, difficulty: 1, lang: "en-US", prog: {}, rating: 1000, passed: {}, fails: {}, stars: {}, best: {}, words: {}, missed: [], duels: { w: 0, l: 0, d: 0 }, endless: 0 });
  let state;
  try { state = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { state = fresh(); }
  const save = () => {
    state._savedAt = Date.now();
    localStorage.setItem(KEY, JSON.stringify(state));
    if (window.Online && Online.user) Online.pushSave(state);   // cloud copy (debounced)
  };

  // ---------- Helpers ----------
  const app = document.getElementById("app");
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const norm = s => s.toLowerCase().trim().replace(/[.!?,]/g, "").replace(/\s+/g, " ");
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  let cleanups = [];
  let screen = "home";
  const onLeave = fn => cleanups.push(fn);
  const later = (fn, ms) => { const t = setTimeout(fn, ms); onLeave(() => clearTimeout(t)); return t; };
  function go(fn, ...args) {
    cleanups.forEach(f => f()); cleanups = []; window.scrollTo(0, 0);
    fn(...args);
    // replay the screen-entrance animation (live duels animate only their question card)
    app.classList.remove("enter"); void app.offsetWidth;
    if (screen !== "duel") app.classList.add("enter");
  }
  function onKeys(handler) { document.addEventListener("keydown", handler); onLeave(() => document.removeEventListener("keydown", handler)); }

  // How long a line takes to say (used for the mouth when the device gives no "speech ended" signal)
  const talkMs = text => clamp([...String(text)].reduce((t, ch) => t + (/[぀-鿿]/.test(ch) ? 230 : /\s/.test(ch) ? 40 : 75), 0), 600, 4500);
  // The mascot that speaks: one marked data-talker, else the player's mascot on screen
  const talker = () => app.querySelector("[data-talker] .mascot") || app.querySelector(".mascot-wrap.variant-player .mascot");

  // Voices load a moment after the page opens (Chinese/Japanese are often online-only voices),
  // so keep the list fresh and wait for it before the first word is spoken.
  const hasTTS = "speechSynthesis" in window;
  let VOICES = [];
  const loadVoices = () => { if (hasTTS) VOICES = speechSynthesis.getVoices(); return VOICES.length > 0; };
  const voicesReady = new Promise(res => {
    if (!hasTTS || loadVoices()) return res();
    speechSynthesis.addEventListener("voiceschanged", () => { if (loadVoices()) res(); });
    setTimeout(() => { loadVoices(); res(); }, 2500);
  });
  if (hasTTS) speechSynthesis.addEventListener("voiceschanged", loadVoices);
  const LANG_NAMES = { zh: "จีนกลาง", ja: "ญี่ปุ่น", en: "อังกฤษ", th: "ไทย" };
  // Apple's joke voices (they report en-US too, and iPhones often list them first)
  const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i;
  // closest stand-in accent when the exact one is missing (American <-> British before the rest)
  const NEAR = { "en-us": ["en-ca"], "en-gb": ["en-ie", "en-au", "en-nz"] };
  const vl = v => (v.lang || "").replace(/_/g, "-").toLowerCase();
  function voiceScore(v, want) {
    const l = vl(v), base = want.split("-")[0];
    if (l.split("-")[0] !== base) return -1;
    let s = l === want ? 100 : (NEAR[want] || []).includes(l) ? 60 : /^en-(us|gb)$/.test(l) ? 50 : 40;
    // never Cantonese voices for Mandarin if another Chinese voice exists; Indian/South African English last
    if (/hk|yue/.test(l)) s -= 30;
    if (/^en-(in|za|ng)/.test(l)) s -= 15;
    if (NOVELTY.test(v.name)) s -= 80;
    if (/natural|neural|premium|enhanced|online/i.test(v.name)) s += 12;
    else if (/google|siri|samantha|daniel|aaron|nicky|serena|kate|arthur|martha|ava|allison|susan|zira|hazel|libby|aria|jenny|guy|sonia|ryan/i.test(v.name)) s += 8;
    if (v.default) s += 2;
    return s;
  }
  // best voice for the language; `localOnly` skips voices that need the internet
  function voiceFor(lang, localOnly = false) {
    const want = lang.toLowerCase();
    let best = null, top = -1;
    VOICES.forEach(v => {
      if (localOnly && v.localService === false) return;
      const s = voiceScore(v, want);
      if (s > top) { top = s; best = v; }
    });
    return best;
  }
  const warnedNoVoice = new Set();
  // the voice did play after all: take the warning away
  const clearVoiceNote = lang => document.querySelectorAll(`.voice-help[data-lang="${lang.split("-")[0]}"]`).forEach(t => t.remove());
  const IS_ANDROID = /Android/i.test(navigator.userAgent), IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  function noVoiceNote(lang) {
    const base = lang.split("-")[0];
    if (warnedNoVoice.has(base)) return;
    warnedNoVoice.add(base);
    const name = LANG_NAMES[base] || lang;
    const how = IS_ANDROID
      ? `<ol><li>เปิด <b>การตั้งค่า</b> ของมือถือ ค้นหาคำว่า <b>"อ่านออกเสียง"</b> หรือ <b>"Text-to-speech"</b></li>
           <li>เลือกเครื่องมือที่ต้องการเป็น <b>Google (บริการเสียงพูดของ Google)</b></li>
           <li>กด ⚙️ ข้างเครื่องมือ → <b>ติดตั้งข้อมูลเสียง</b> → ดาวน์โหลด <b>${name}</b></li>
           <li>ปิดเกมแล้วเปิดใหม่</li></ol>`
      : IS_IOS
      ? `<small>การตั้งค่า → การช่วยการเข้าถึง → เนื้อหาที่พูด → เสียง → เพิ่มเสียงภาษา${name} แล้วเปิดเกมใหม่</small>`
      : `<small>เปิดเกมใน Chrome ตอนต่อเน็ต หรือเพิ่มเสียงภาษา${name}ใน Windows: Settings → Time & Language → Speech</small>`;
    const t = document.createElement("div");
    t.className = "toast voice-help";
    t.innerHTML = `<b>🔇 เครื่องนี้ยังไม่มีเสียงอ่านภาษา${name}</b>${how}<button class="btn secondary" type="button">เข้าใจแล้ว</button>`;
    t.dataset.lang = base;
    t.querySelector("button").onclick = () => t.remove();
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 20000);
  }

  let lastUtter = null, player = null;
  function speak(text, lang) {
    if (!text) return;
    const who = talker();
    lang = lang || LANG().tts;
    // Chinese / Japanese words: play the recorded file first; device voice only if the file is missing
    const base = lang.slice(0, 2), file = AUDIO[base] && AUDIO[base][text];
    if (file) {
      if (player) player.pause();
      if (hasTTS) speechSynthesis.cancel();
      const a = player = new Audio(`audio/${base}/${file}.m4a`);
      Mascot.talk(who, talkMs(text) + 400);
      a.onplaying = () => Mascot.talk(who, (a.duration || 1.5) * 1000 + 200);
      a.onended = () => Mascot.talk(who, 0);
      a.onerror = () => { if (player === a) speakVoice(text, lang, who); };
      a.play().catch(e => { if (e.name !== "NotAllowedError" && player === a) speakVoice(text, lang, who); });
      return;
    }
    speakVoice(text, lang, who);
  }
  function speakVoice(text, lang, who, localOnly = false) {
    if (player && !player.paused) player.pause();
    if (!hasTTS) { Mascot.talk(who, talkMs(text) + 400); return; }
    voicesReady.then(() => {
      const v = voiceFor(lang, localOnly);
      // with no voice for this language the device would read it in English, so stay quiet instead
      if (!v && VOICES.length) { Mascot.talk(who, talkMs(text) + 400); return noVoiceNote(lang); }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = v ? v.lang : lang; u.rate = /^(zh|ja)/i.test(lang) ? 0.85 : 0.9;
      if (v) u.voice = v;
      // Phones may list a voice whose data was never downloaded: then nothing plays and often no error.
      // No sound within 2.5 s (or a voice error) -> explain how to install the voice.
      // Only phones get this check: on computers a listed voice plays, it can just start late (online voices).
      let started = false, failed = false;
      const t0 = Date.now(), watch = (IS_ANDROID || IS_IOS) && !/^en/i.test(lang);
      u.onstart = () => { started = true; Mascot.talk(who, talkMs(text) + 1500); clearVoiceNote(lang); };
      u.onend = () => {
        Mascot.talk(who, 0);
        if (watch && !started && Date.now() - t0 < 120) noVoiceNote(lang);   // "finished" instantly without starting = silent
      };
      u.onerror = e => {
        failed = true;
        Mascot.talk(who, 0);
        // an online voice (e.g. Google US English) failed, often because there is no internet: try a built-in voice once
        if (v && v.localService === false && !localOnly && !["interrupted", "canceled", "not-allowed"].includes(e.error)
            && voiceFor(lang, true)) return speakVoice(text, lang, who, true);
        if (watch && ["language-unavailable", "voice-unavailable", "synthesis-unavailable", "synthesis-failed"].includes(e.error)) noVoiceNote(lang);
      };
      // (blocked autoplay before the first tap reports "not-allowed" and is not a missing voice)
      if (watch) setTimeout(() => { if (!started && !failed && u === lastUtter) noVoiceNote(lang); }, 4000);
      lastUtter = u;
      Mascot.talk(who, talkMs(text) + 400);
      speechSynthesis.speak(u);
    });
  }

  // Speech bubble that types itself out while the mascot's mouth moves
  const graphemes = s => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(s)].map(x => x.segment) : Array.from(s);
  function mascotSay(bubble, text, mascotRoot) {
    if (!bubble) return;
    clearInterval(bubble._typing);
    bump(bubble);
    if (calm()) { bubble.textContent = text; return; }
    const parts = graphemes(text);
    let i = 0;
    bubble.textContent = "";
    bubble.classList.add("typing");
    Mascot.talk(mascotRoot || talker(), parts.length * 38 + 200);
    bubble._typing = setInterval(() => {
      if (!bubble.isConnected || i >= parts.length) { clearInterval(bubble._typing); bubble.classList.remove("typing"); return; }
      bubble.appendChild(document.createTextNode(parts[i++]));
    }, 38);
  }

  // ---------- Effects ----------
  function confetti(n = 70) {
    if (calm()) return;
    const box = document.createElement("div");
    box.className = "confetti";
    const colors = ["#ff7a59", "#ffb72b", "#2bb673", "#7c5cff", "#6cc4ff", "#ff9f9f"];
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i");
      c.style.left = rand(0, 100) + "vw";
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = rand(1.6, 3.2) + "s";
      c.style.animationDelay = rand(0, 0.5) + "s";
      c.style.setProperty("--dx", rand(-120, 120) + "px");
      c.style.setProperty("--rot", rand(-720, 720) + "deg");
      if (i % 3 === 0) c.style.borderRadius = "50%";
      box.appendChild(c);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 4200);
  }
  function flashHeart(kind) {
    const spans = document.querySelectorAll("[data-hearts] span");
    const idx = kind === "lost" ? state.lives : state.lives - 1;
    if (spans[idx]) spans[idx].classList.add(kind === "lost" ? "just-lost" : "just-got");
  }
  const levelUpHTML = before => level() > before ? `<div class="levelup">LEVEL UP! Lv ${level()} ⭐</div>` : "";
  function bump(el, cls = "bump") { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  // Animations are part of the game, so they are on by default even when the device asks for less
  // motion; players can turn them off in the language card ("ภาพเคลื่อนไหว").
  const calm = () => state.motion === "low";
  function applyMotion() { document.documentElement.classList.toggle("calm", calm()); }
  applyMotion();
  function replayEnter() { app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); }
  // Yes/no question drawn inside the game (the browser's own confirm() is blocked or auto-cancelled
  // in some in-app browsers, e.g. LINE or app panes). Resolves true for the main button.
  function ask(text, ok = "ตกลง", cancel = "ยกเลิก") {
    return new Promise(done => {
      const before = document.activeElement;
      const d = document.createElement("div");
      d.className = "ask-back";
      d.innerHTML = `<div class="card ask-box" role="alertdialog" aria-modal="true" aria-labelledby="ask-t">
        <p id="ask-t">${esc(text).replace(/\n/g, "<br>")}</p>
        <div class="ask-btns"><button class="btn secondary" data-v="0">${esc(cancel)}</button><button class="btn" data-v="1">${esc(ok)}</button></div></div>`;
      const end = v => { d.remove(); document.removeEventListener("keydown", key); if (before && before.focus) before.focus(); done(v); };
      const key = e => { if (e.key === "Escape") end(false); };
      d.onclick = e => { const b = e.target.closest("[data-v]"); if (b) end(b.dataset.v === "1"); else if (e.target === d) end(false); };
      document.addEventListener("keydown", key);
      document.body.appendChild(d);
      d.querySelector('[data-v="1"]').focus();
    });
  }
  // a big floating message over the screen (streaks, last question, K.O.); never blocks taps
  function banner(html, cls = "", ms = 1300) {
    const b = document.createElement("div");
    b.className = "fx-banner " + cls; b.innerHTML = html;
    document.body.appendChild(b);
    const t = setTimeout(() => b.remove(), ms);
    onLeave(() => { clearTimeout(t); b.remove(); });
  }
  // sparks flying out of an element
  function burst(el, n = 10, chars = ["✨", "⭐", "💫"]) {
    if (!el || calm()) return;
    const r = el.getBoundingClientRect(), box = document.createElement("div");
    box.className = "fx-burst";
    box.style.left = r.left + r.width / 2 + "px"; box.style.top = r.top + r.height / 2 + "px";
    for (let i = 0; i < n; i++) {
      const s = document.createElement("i"), a = i / n * 2 * Math.PI + rand(-0.3, 0.3), d = rand(50, 110);
      s.textContent = chars[i % chars.length];
      s.style.setProperty("--x", Math.cos(a) * d + "px"); s.style.setProperty("--y", Math.sin(a) * d + "px");
      s.style.animationDelay = rand(0, 0.08) + "s";
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1000);
  }
  // ---------- Sound effects (made with Web Audio, no files) ----------
  const SFX = (() => {
    let ctx = null, endsAt = 0;
    const on = () => state.sound !== "off";
    // iPhone: let effects play like the word recordings do (also with the silent switch on), instead of
    // being muted or cut off whenever a word is spoken
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    const ac = () => {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      // "suspended" after the app was in the background, "interrupted" on iPhone after speech or a call
      if (ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {});
      return ctx;
    };
    // a small head start so a busy phone doesn't swallow the start of each sound
    const LEAD = 0.03;
    const at = (c, start, dur) => { const t = c.currentTime + LEAD + start; endsAt = Math.max(endsAt, t + dur); return t; };
    // phones only allow sound after a tap: wake the audio on every tap until it is running
    ["pointerdown", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, () => { if (on() && (!ctx || ctx.state !== "running")) ac(); }, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && on()) ac(); });
    function tone(freq, start, dur, { type = "triangle", vol = 0.25, to = null, attack = 0.005 } = {}) {
      const c = ac(); if (!c) return;
      const t = at(c, start, dur), o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    // filtered noise: whoosh (rising) / crackle
    function noise(start, dur, { from = 400, to = 3000, vol = 0.3, q = 1.2 } = {}) {
      const c = ac(); if (!c) return;
      const t = at(c, start, dur), len = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; f.type = "bandpass"; f.Q.value = q;
      f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + dur);
    }
    const crackle = (start, dur, n, vol) => { for (let i = 0; i < n; i++) noise(start + rand(0, dur), 0.04, { from: 2500, to: 5000, vol, q: 4 }); };
    return {
      on,
      // seconds until the last effect finishes (speech waits for it, so it doesn't cut the effect off)
      endsIn: () => ctx ? Math.max(0, endsAt - ctx.currentTime) : 0,
      correct() { if (!on()) return; tone(880, 0, 0.12, { vol: 0.22 }); tone(1318.5, 0.09, 0.28, { vol: 0.22 }); tone(2637, 0.09, 0.18, { type: "sine", vol: 0.06 }); },
      wrong() { if (!on()) return; tone(220, 0, 0.18, { type: "square", vol: 0.08, to: 180 }); tone(160, 0.15, 0.32, { type: "square", vol: 0.08, to: 110 }); },
      timeout() { if (!on()) return; [0, 0.14, 0.28].forEach(s => tone(660, s, 0.08, { type: "square", vol: 0.06 })); tone(330, 0.42, 0.35, { type: "square", vol: 0.07, to: 200 }); },
      tick() { if (!on()) return; tone(1200, 0, 0.04, { type: "square", vol: 0.04 }); },
      // d = delay, so the "correct" chime that plays at the same moment is heard in full first
      fire(tier, d = 0) {
        if (!on()) return;
        noise(d, 0.5 + tier * 0.15, { from: 300, to: 2500 + tier * 800, vol: 0.22 + tier * 0.06 });        // whoosh
        crackle(d + 0.15, 0.8 + tier * 0.3, 6 * tier, 0.1 + tier * 0.025);                                   // fire crackle
        const notes = tier === 1 ? [523, 659, 784] : tier === 2 ? [523, 659, 784, 1047] : [392, 523, 659, 784, 1047, 1319];
        const step = tier === 3 ? 0.07 : 0.09;
        notes.forEach((f, i) => {                                                                          // fanfare, clear above the whoosh
          tone(f, d + 0.12 + i * step, 0.35, { type: "sawtooth", vol: 0.09 });
          tone(f * 2, d + 0.12 + i * step, 0.25, { type: "triangle", vol: 0.08 });
        });
        if (tier >= 2) tone(1568, d + 0.12 + notes.length * step, 0.6, { type: "triangle", vol: 0.16 });
        if (tier === 3) { tone(55, d, 1.2, { type: "sine", vol: 0.45, to: 40, attack: 0.05 }); noise(d + 0.4, 1.0, { from: 150, to: 400, vol: 0.3, q: 0.7 }); }  // rumble
      }
    };
  })();

  // Streak fire: big flames across the whole screen. x3 = fire, x5 = bigger, x10+ = inferno with a screen shake.
  const FIRE_TIERS = [3, 5, 10];
  const isFireStep = n => FIRE_TIERS.includes(n) || (n > 10 && n % 5 === 0);
  function fireStreak(n) {
    const tier = n >= 10 ? 3 : n >= 5 ? 2 : 1;
    const label = ["", "ไฟลุก!", "ร้อนแรง!!", "ลุกเป็นไฟ!!!"][tier];
    const box = document.createElement("div");
    box.className = `fx-fire t${tier}`;
    let flames = "";
    if (!calm()) for (let i = 0; i < 14 * tier; i++) {
      const size = rand(34, 70) * (0.8 + tier * 0.3);
      flames += `<i style="left:${rand(-5, 100)}%;font-size:${size}px;animation-delay:${rand(0, 0.5 + tier * 0.15)}s;animation-duration:${rand(0.9, 1.5)}s;--sway:${rand(-40, 40)}px">🔥</i>`;
    }
    box.innerHTML = `<div class="fire-glow"></div>${flames}
      <div class="fire-core"><span class="fire-big">🔥</span><b>x${n}</b><small>${label}</small></div>`;
    document.body.appendChild(box);
    SFX.fire(tier, 0.25);
    if (tier === 3 && !calm()) bump(document.body, "quake");
    if (navigator.vibrate) navigator.vibrate(tier === 3 ? [40, 30, 40, 30, 80] : tier === 2 ? [40, 30, 60] : 40);
    const t = setTimeout(() => box.remove(), 1500 + tier * 300);
    onLeave(() => { clearTimeout(t); box.remove(); });
  }

  if (location.hostname === "localhost") window.mochiDebug = { fireStreak, SFX }; // local testing only

  // After an answer: the Next button counts down and moves on by itself.
  // Tapping the answer card (to listen or read longer) stops the countdown.
  const AUTO_NEXT_SECONDS = 3;
  function autoNext(btn, label) {
    let left = AUTO_NEXT_SECONDS, stopped = false;
    const paint = () => { btn.innerHTML = stopped ? `${label} <kbd>Enter</kbd>` : `${label} <span class="nx-count">${left}</span> <kbd>Enter</kbd>`; };
    btn.classList.add("auto-next"); btn.style.setProperty("--nx-time", AUTO_NEXT_SECONDS + "s");
    paint();
    const iv = setInterval(() => {
      if (stopped || !btn.isConnected) return clearInterval(iv);
      left--;
      if (left <= 0) { clearInterval(iv); btn.click(); return; }
      paint(); bump(btn.querySelector(".nx-count"), "tick");
    }, 1000);
    onLeave(() => clearInterval(iv));
    const stop = () => {
      if (stopped) return;
      stopped = true; clearInterval(iv);
      btn.classList.remove("auto-next"); btn.classList.add("auto-stopped"); paint();
    };
    const fb = btn.parentElement && btn.parentElement.querySelector(".feedback");
    if (fb) fb.addEventListener("click", stop);
    return stop;
  }

  // coloured flash at the screen edges: "good" or "bad"
  function edgeFlash(kind) {
    if (calm()) return;
    const f = document.createElement("div");
    f.className = "fx-edge " + kind;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 650);
  }
  // numbers roll up from 0 (results); elements carry data-count="N"
  function countUp(el, to, ms = 900, delay = 0) {
    if (!el) return;
    if (calm() || to <= 0) { el.textContent = to; return; }
    el.textContent = 0;
    const t0 = performance.now() + delay;
    const step = now => {
      if (!el.isConnected) return;
      const p = clamp((now - t0) / ms, 0, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step); else bump(el, "landed");
    };
    requestAnimationFrame(step);
  }
  function animateResult() {
    app.querySelectorAll("[data-count]").forEach(el => countUp(el, +el.dataset.count, 900, 350));
    app.querySelectorAll(".bigstars b.on").forEach((s, i) => setTimeout(() => burst(s, 6, ["✨", "⭐"]), 450 + i * 200));
  }

  // Stage intro: title card, mascot and "ready… go!" before the first question (tap / Enter skips).
  // The question timer only starts after it.
  function stageIntro(s, run, then) {
    screen = "intro";
    const boss = s.kind === "boss";
    app.innerHTML = `
      <div class="intro ${boss ? "boss" : ""}" id="intro">
        <div class="intro-rays"></div>
        <div class="intro-kicker">${boss ? "⚠️ บอสมาแล้ว!" : s.endless ? "♾️ เส้นทางไม่รู้จบ" : s.kind === "sentence" ? "ฝึกแต่งประโยคก่อนเจอบอส!" : "เริ่มด่าน"}</div>
        <div class="intro-ico">${s.icon}</div>
        <h1 class="intro-title">${esc(s.title)}</h1>
        <div class="intro-sub">${run.base} ข้อ · ต้องถูก ${run.need} ข้อ${run.hint ? " · 💡 โหมดใบ้" : ""}</div>
        <div class="intro-m">${Mascot.svg(boss ? "attack" : "happy")}</div>
        <div class="intro-go" id="igo">พร้อมนะ…</div>
        <div class="intro-skip">แตะเพื่อเริ่มทันที</div>
      </div>`;
    let gone = false;
    const begin = () => { if (gone || !$("intro")) return; gone = true; then(); replayEnter(); };
    $("intro").onclick = begin;
    onKeys(e => { if (!gone && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); begin(); } });
    if (calm()) return later(begin, 900);
    const goAt = boss ? 1000 : 600;
    later(() => { const g = $("igo"); if (g) { g.textContent = boss ? "สู้!" : "เริ่ม!"; g.classList.add("now"); } }, goAt);
    later(begin, goAt + 400);
  }

  // Countdown splash for same-device duels: both players slide in, 3-2-1, go
  function fightIntro(names, then) {
    screen = "found";
    app.innerHTML = `
      <div class="narrow wide">
      <div class="vs-splash">
        <div class="vs-card me">${Mascot.svg("idle", "player")}<b>${esc(names[0])}</b><span class="muted">ฝั่งซ้าย</span></div>
        <div class="vs-big">VS</div>
        <div class="vs-card opp">${Mascot.svg("idle", "bot")}<b>${esc(names[1])}</b><span class="muted">ฝั่งขวา</span></div>
      </div>
      <div class="count" id="count">3</div></div>`;
    bindBack(renderArena);
    let c = 3;
    const step = () => {
      c--;
      const el = $("count"); if (!el) return;
      if (c > 0) { el.textContent = c; bump(el, "tick"); later(step, 750); }
      else { el.textContent = "เริ่ม!"; el.classList.add("go"); bump(el, "tick"); later(() => { then(); replayEnter(); }, 550); }
    };
    later(step, calm() ? 300 : 900);
  }

  // ---------- Lives ----------
  function tickLives() {
    if (state.lives >= RULES.maxLives) { state.lifeTs = null; return; }
    if (!state.lifeTs) state.lifeTs = Date.now();
    const n = Math.floor((Date.now() - state.lifeTs) / RULES.regenMs);
    if (n > 0) {
      state.lives = Math.min(RULES.maxLives, state.lives + n);
      state.lifeTs = state.lives >= RULES.maxLives ? null : state.lifeTs + n * RULES.regenMs;
    }
  }
  function loseLife() { state.lives = Math.max(0, state.lives - 1); if (!state.lifeTs) state.lifeTs = Date.now(); save(); }
  function gainLife() { state.lives = Math.min(RULES.maxLives, state.lives + 1); if (state.lives >= RULES.maxLives) state.lifeTs = null; save(); }
  const heartsHTML = () => Array.from({ length: RULES.maxLives }, (_, i) => `<span class="${i < state.lives ? "" : "off"}">❤️</span>`).join("");
  const regenText = () => state.lives >= RULES.maxLives ? "เต็ม" : "+1 ใน " + mmss(RULES.regenMs - (Date.now() - state.lifeTs));

  setInterval(() => {
    const before = state.lives;
    tickLives();
    if (state.lives !== before) {
      save();
      if (screen === "home") go(renderHome);
      document.querySelectorAll("[data-hearts]").forEach(e => e.innerHTML = heartsHTML());
      document.querySelectorAll("[data-hcount]").forEach(e => e.textContent = state.lives);
      flashHeart("got");
    }
    document.querySelectorAll("[data-regen]").forEach(e => e.textContent = regenText());
  }, 1000);

  // ---------- Progress ----------
  function record(wordId, correct) {
    const r = state.words[wordId] || (state.words[wordId] = { c: 0, x: 0, days: [] });
    r.last = Date.now();
    if (correct) {
      r.c++;
      if (!r.days.includes(today())) r.days.push(today());
      state.missed = state.missed.filter(id => id !== wordId);
    } else {
      r.x++;
      if (!state.missed.includes(wordId)) state.missed.push(wordId);
    }
  }
  // "Really remembered" = correct on at least 2 different days
  const mastered = () => ALL.filter(w => (state.words[w.id]?.days.length || 0) >= 2).length;
  const learnedWords = () => ALL.filter(w => state.words[w.id]);
  const passedWords = () => ALL.filter(w => state.passed[STAGES[w.si].id]);
  const level = () => 1 + Math.floor(state.xp / RULES.xpPerLevel);
  const league = r => RULES.leagues.slice().reverse().find(l => r >= l.min);
  const nextLeague = r => RULES.leagues.find(l => l.min > r);
  // Owner account: every stage, the arena and the endless path open, without touching the save.
  // Only a SHA-256 of the account email is kept here (the repo is public).
  const OWNER_HASHES = ["3b56a348c6281d46ae8835b6baa0178e79d68ac19b519321848a66a40f95be42"];
  let unlockAll = false;
  async function checkOwner(user) {
    let yes = false;
    try {
      const email = user && !user.is_anonymous && user.email ? user.email.trim().toLowerCase() : "";
      if (email && crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
        yes = OWNER_HASHES.includes([...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join(""));
      }
    } catch (e) { console.warn("owner check failed", e); }
    if (yes !== unlockAll) { unlockAll = yes; if (screen === "home") go(renderHome); }
  }
  // a stage opens when the stage before it is passed; mini-games are optional, so the gate looks past them
  const unlocked = i => {
    if (unlockAll || i === 0) return true;
    let j = i - 1;
    while (j > 0 && STAGES[j].kind === "minigame") j--;
    return STAGES[j].kind === "minigame" || !!state.passed[STAGES[j].id];
  };
  // optional stages the player has already gone past
  const skippedOptional = (s, i) => (s.kind === "sentence" && state.passed[WORLDS[s.wi].id + "-boss"])
    || (s.kind === "minigame" && STAGES[i + 1] && state.passed[STAGES[i + 1].id]);
  const arenaOpen = () => unlockAll || !!state.passed[CASUAL_BOSS];
  const rankedOpen = () => unlockAll || !!state.passed[RANKED_BOSS];
  const worldProgress = wi => { const st = STAGES.filter(s => s.wi === wi); return [st.filter(s => state.passed[s.id]).length, st.length]; };
  const isTutorial = st => !st.endless && WORLDS[st.wi].tutorial;
  const diffOf = st => isTutorial(st) ? RULES.difficulties[state.difficulty] : RULES.difficulties[1];

  // ---------- Difficulty curve ----------
  // t in [0,1]: rises across worlds and within each world, peaks at bosses, dips at breather stages.
  function curveRaw(st) {
    // endless: stays near the top, rising over each block of 10 with its own breathers
    if (st.endless) return 0.72 + 0.25 * ((st.k % 10) / 9) + (st.kind === "boss" ? 0.05 : 0) - (st.breather ? 0.15 : 0);
    const world = st.wi / Math.max(1, WORLDS.length - 1);
    const pos = st.k / Math.max(1, st.n - 1);
    let t = 0.15 + 0.55 * world + 0.3 * pos;
    if (st.kind === "boss") t += 0.12;
    if (st.breather) t -= 0.12;
    return t;
  }
  const intensity = st => clamp(curveRaw(st) + diffOf(st).offset, 0, 1);
  // Everything a test needs, derived from t. Low t = recognise; high t = recall + tricky distractors.
  function paramsOf(st) {
    const t = intensity(st);
    return {
      t,
      typing: t < 0.15 ? 0 : t < 0.35 ? 0.15 : t < 0.55 ? 0.25 : t < 0.75 ? 0.35 : 0.5,
      listen: t < 0.1 ? 0.3 : 0.25,
      reverse: t < 0.3 ? 0 : t < 0.6 ? 0.2 : 0.3,
      removeWrong: t < 0.12 ? 1 : 0,       // only the gentlest stages drop a wrong option
      typeHint: t < 0.45,                  // early typing shows first letter + length
      near: t >= 0.4,                      // harder stages pick look-alike distractors from the same lesson
      passRate: clamp(Math.round((0.7 + 0.2 * t) * 20) / 20, 0.7, 0.9),
      xpMul: 1 + Math.round(t * 2)
    };
  }
  const passRateOf = st => paramsOf(st).passRate;
  const pips = t => { const n = 1 + Math.round(t * 4); return "●".repeat(n) + "○".repeat(5 - n); };
  const worldStyle = wd => wd.theme ? "" : `--wb1:hsl(${wd.hue} 68% 52%);--wb2:hsl(${(wd.hue + 40) % 360} 78% 62%);--w1:hsl(${wd.hue} 80% 96%);--w2:hsl(${(wd.hue + 40) % 360} 85% 95%)`;
  const starsFor = (c, n) => c === n ? 3 : c / n >= 0.9 ? 2 : 1;
  const starsHTML = n => [1, 2, 3].map(i => `<b class="${i <= n ? "on" : ""}">★</b>`).join("");

  // ---------- Questions ----------
  // types: meaning (word -> Thai), reverse (Thai -> word), listen (audio -> word), type (Thai -> type word)
  // Two words "overlap" if they share a meaning part (e.g. "ใบเสร็จ" and "ใบเสร็จ / เช็กบิล"); never offer both as choices.
  const parts = m => m.split("/").map(s => s.trim());
  const overlaps = (a, b) => parts(a.m).some(p => parts(b.m).includes(p));
  // Returns 3 wrong WORDS (not strings), so the screen can show pinyin with each Chinese choice.
  function pickDistractors(word, val, closeOnes = true) {
    const ok = w => w.id !== word.id && hasForm(w);
    const near = shuffle(ALL.filter(w => ok(w) && w.si === word.si));
    const world = shuffle(ALL.filter(w => ok(w) && w.wi === word.wi && w.si !== word.si));
    const other = shuffle(ALL.filter(w => ok(w) && w.wi !== word.wi)).slice(0, 40);
    const order = closeOnes ? [...near, ...world, ...other] : [...other, ...world, ...near];
    const out = [];
    for (const w of order) {
      if (val(w) !== val(word) && !overlaps(w, word) && !out.some(o => val(o) === val(w))) out.push(w);
      if (out.length === 3) break;
    }
    return out;
  }
  function buildQ(word, type, hint = false, removeWrong = 0, p = null) {
    const val = type === "meaning" ? (w => w.m) : T;
    const q = { word, type, hint, answer: val(word), typeHint: hint || !!(p && p.typeHint),
      showPy: !p || p.t < 0.5 };  // Chinese: pinyin is shown on easier stages only
    if (type !== "type") {
      const wrong = pickDistractors(word, val, p ? p.near : true);
      const opts = shuffle([word, ...wrong]);
      q.choices = opts.map(val);
      q.choiceWords = opts;
      q.removed = shuffle(wrong).slice(0, hint ? 2 : removeWrong).map(val);
    }
    return q;
  }
  // ---------- Extra question types, mixed in so tests don't feel the same every time ----------
  // cloze: pick the missing word in the example sentence · scramble: spell the word from shuffled letters
  // tf: is this meaning right? · match: pair 4 words with their meanings
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function buildClozeQ(w, hint, p) {
    const form = T(w);
    let sent;
    if (isZh() || isJa()) { if (!hasSent(w)) return null; sent = sentText(w); if (!sent.includes(form)) return null; sent = sent.replace(form, "＿＿＿"); }
    else { const re = new RegExp(`\\b${reEsc(form)}\\b`, "i"); if (!w.ex || !re.test(w.ex)) return null; sent = w.ex.replace(re, "_____"); }
    return Object.assign(buildQ(w, "reverse", hint, 0, p), { type: "cloze", cloze: sent });
  }
  function buildScrambleQ(w, hint, p) {
    let chars;
    if (isZh()) chars = [...w.zh || ""];
    else if (isJa()) chars = [...(w.kana || w.ja || "")];
    else chars = /^[a-z]{3,10}$/i.test(T(w)) ? [...T(w).toLowerCase()] : [];
    if (chars.length < (isZh() ? 2 : 3) || chars.length > 10) return null;
    const tiles = chars.map(t => ({ t, r: "" }));
    let pool = shuffle(tiles);
    for (let k = 0; k < 6 && pool.map(x => x.t).join("") === chars.join(""); k++) pool = shuffle(tiles);
    if (pool.map(x => x.t).join("") === chars.join("")) return null;   // e.g. "aaa": nothing to unscramble
    return { word: w, type: "build", scramble: true, hint, tiles, pool, answer: chars.join(" "), given: hint ? 1 : 0, showPy: false };
  }
  function buildTfQ(w, p) {
    const truth = Math.random() < 0.5;
    const other = pickDistractors(w, x => x.m, true)[0];
    const yes = "ถูก ✔", no = "ผิด ✘";
    return { word: w, type: "tf", shown: truth || !other ? w.m : other.m, choices: [yes, no], answer: truth || !other ? yes : no, removed: [], showPy: !p || p.t < 0.5 };
  }
  function buildMatchQ(w, p) {
    const others = pickDistractors(w, x => x.m, true);
    if (others.length < 3) return null;
    const pairs = shuffle([w, ...others]);
    return { word: w, type: "match", pairs, right: shuffle(pairs.map((_, i) => i)), showPy: !p || p.t < 0.5 };
  }
  function makeQ(w, type, hint, removeWrong, p) {
    const q = type === "cloze" ? buildClozeQ(w, hint, p) : type === "scramble" ? buildScrambleQ(w, hint, p)
      : type === "tf" ? buildTfQ(w, p) : type === "match" ? buildMatchQ(w, p) : null;
    return q || buildQ(w, type === "match" || type === "tf" ? "meaning" : ["cloze", "scramble"].includes(type) ? "reverse" : type, hint, removeWrong, p);
  }
  // swap some of the plain choice questions for the new kinds; one "match" per test of 5+ questions
  function mixTypes(types, hint) {
    if (hint) return types;
    const out = types.map(t => (t === "meaning" || t === "reverse") && Math.random() < 0.45 ? pick(["cloze", "cloze", "scramble", "tf"]) : t);
    const plain = out.map((t, i) => t !== "type" ? i : -1).filter(i => i >= 0);
    if (out.length >= 5 && plain.length) out[pick(plain)] = "match";
    return out;
  }

  // difficulty ramps: recognise -> listen -> recall (typing last)
  // Question mix from the curve; typing (real recall) always comes last so each test ramps up inside too.
  function typesFor(n, p) {
    const nT = Math.round(n * p.typing), nL = Math.round(n * p.listen), nR = Math.round(n * p.reverse);
    const nM = Math.max(0, n - nT - nL - nR);
    return [...shuffle([...Array(nM).fill("meaning"), ...Array(nL).fill("listen"), ...Array(nR).fill("reverse")]), ...Array(nT).fill("type")].slice(0, n);
  }

  // ---------- Sentence building: tap the word tiles into the right order ----------
  // English tiles come from the word's own example sentence; Chinese / Japanese from packs/sentences.js.
  function sentTiles(w) {
    if (isZh()) return (w.sent && w.sent.zh) || [];
    if (isJa()) return (w.sent && w.sent.ja) || [];
    return w.ex.split(/\s+/).map(x => ({ t: x.replace(/[.,!?]+$/g, ""), r: "" })).filter(x => x.t);
  }
  const hasSent = w => sentTiles(w).length >= 2;
  const sentText = w => isZh() ? sentTiles(w).map(x => x.t).join("") + (/吗$|呢$/.test(sentTiles(w).map(x => x.t).join("")) ? "？" : "。")
    : isJa() ? sentTiles(w).map(x => x.t).join("") + (/か$/.test(sentTiles(w).map(x => x.t).join("")) ? "？" : "。") : w.ex;
  // t = stage difficulty: harder stages add look-alike extra tiles that don't belong; hint mode places the first tile for you
  function buildSentQ(w, t, hint = false) {
    const tiles = sentTiles(w);
    const answerSet = new Set(tiles.map(x => x.t));
    const nExtra = hint ? 0 : t >= 0.6 ? 2 : t >= 0.4 ? 1 : 0;
    const others = shuffle(ALL.filter(o => o !== w && o.wi === w.wi && hasSent(o)).flatMap(sentTiles)).filter(x => !answerSet.has(x.t));
    const extras = [];
    for (const x of others) { if (extras.length >= nExtra) break; if (!extras.some(e => e.t === x.t)) extras.push(x); }
    let pool = shuffle([...tiles, ...extras]);
    for (let k = 0; k < 5 && pool.map(x => x.t).join(" ") === tiles.map(x => x.t).join(" "); k++) pool = shuffle(pool);
    return { word: w, type: "build", hint, tiles, pool, answer: tiles.map(x => x.t).join(" "), given: hint ? 1 : 0, showPy: hint || t < 0.5 };
  }

  // Countdown length per question: typing gets longer than choosing; easier stages get more time.
  function secondsFor(q, t = 0.5) {
    if (q.type === "build") return Math.round((14 + 4 * q.tiles.length) * (1.3 - 0.5 * clamp(t, 0, 1)));
    const base = q.type === "type" ? 25 : q.type === "listen" || q.type === "cloze" ? 18 : q.type === "match" ? 30 : q.type === "tf" ? 8 : 15;
    return Math.round(base * (1.3 - 0.5 * clamp(t, 0, 1)));
  }

  function questionHTML(q, { trap = false, seconds = 0 } = {}) {
    const w = q.word, L = LANG();
    let head = "";
    const langTag = `<span class="cc cc-${L.cc}">${L.cc}</span>`;
    if (q.type === "meaning") head = `<div class="prompt">${langTag} คำนี้แปลว่าอะไร?</div><div class="row"><div class="qword">${disp(w, q.showPy)}</div><button class="speak" data-say="${esc(T(w))}" aria-label="ฟังเสียง">🔊</button></div>`;
    if (q.type === "reverse") head = `<div class="prompt">${langTag} เลือกคำภาษา${L.short}ของ</div><div class="qword">${esc(w.m)}</div>`;
    if (q.type === "listen") head = `<div class="prompt">${langTag} ฟังแล้วเลือกคำที่ได้ยิน</div><div class="row" style="margin:8px 0 16px"><button class="speak" style="width:72px;height:72px;font-size:32px" data-say="${esc(T(w))}" aria-label="ฟังอีกครั้ง">🔊</button><span class="muted">กดเพื่อฟังอีกครั้ง</span></div>`;
    if (q.type === "type") head = `<div class="prompt">${langTag} พิมพ์คำภาษา${L.short}ของ</div><div class="qword">${esc(w.m)}</div>`;
    if (q.type === "build") head = q.scramble
      ? `<div class="prompt">${langTag} 🔤 เรียงตัวอักษรเป็นคำภาษา${L.short}ของ</div><div class="qword">${esc(w.m)}</div>`
      : `<div class="prompt">${langTag} ✍️ เรียงคำเป็นประโยคภาษา${L.short}</div><div class="qword qsent">${esc(w.exm)}</div>`;
    if (q.type === "cloze") head = `<div class="prompt">${langTag} 🧩 เติมคำที่หายไป</div><div class="qword qsent">${esc(q.cloze)}</div><p class="muted cloze-th">${esc(w.exm)}</p>`;
    if (q.type === "tf") head = `<div class="prompt">${langTag} ⚡ ถูกหรือผิด?</div><div class="row tf-row"><div class="qword">${disp(w, q.showPy)}</div><button class="speak" data-say="${esc(T(w))}" aria-label="ฟังเสียง">🔊</button></div><div class="tf-eq">= ${esc(q.shown)}</div>`;
    if (q.type === "match") head = `<div class="prompt">${langTag} 🔗 จับคู่คำกับความหมาย</div>`;
    const tags = (trap ? `<div class="trap">⚠️ กับดัก: คำที่เคยพลาด</div> ` : "") + (q.hint ? `<div class="hint">💡 โหมดใบ้</div>` : "");
    let body;
    if (q.type === "match") {
      body = `<div class="match-grid">
        <div class="mcol">${q.pairs.map((x, i) => `<button class="mbtn ml" data-l="${i}"><span>${esc(T(x))}</span>${q.showPy && reading(x) ? `<small class="py">${esc(reading(x))}</small>` : ""}</button>`).join("")}</div>
        <div class="mcol">${q.right.map(i => `<button class="mbtn mr" data-r="${i}">${esc(q.pairs[i].m)}</button>`).join("")}</div>
      </div><p class="muted center" id="mnote">แตะคำทางซ้าย แล้วแตะความหมายทางขวา</p>`;
    } else if (q.type === "build") {
      const tileHTML = (x, i) => `<button class="tile" data-i="${i}"><span>${esc(x.t)}</span>${q.showPy && x.r ? `<small class="py">${esc(x.r)}</small>` : ""}</button>`;
      body = `<div class="build-line ${q.scramble ? "spell" : ""}" id="bline" aria-label="คำตอบของคุณ"><span class="bl-ph">แตะ${q.scramble ? "ตัวอักษร" : "คำ"}ด้านล่างตามลำดับ</span></div>
        <div class="tiles" id="bpool">${q.pool.map(tileHTML).join("")}</div>
        <button class="btn confirm" id="confirm" disabled>เรียงคำให้ครบก่อน</button>`;
    } else if (q.type === "type") {
      const key = isZh() ? stripPy(w.py || "") : isJa() ? (w.ro || "") : T(w);
      const hintText = q.typeHint ? `<p class="muted">💡 ขึ้นต้นด้วย “${esc(key[0] || "")}” · ${key.length} ตัวอักษร${isZh() ? " (พินอิน)" : isJa() ? ` (โรมาจิ) · อ่านว่า ${esc(w.kana || "")}` : ""}</p>` : "";
      const ph = isZh() ? "พิมพ์พินอิน (ไม่ต้องใส่วรรณยุกต์) หรือตัวจีน แล้วกด Enter"
        : isJa() ? "พิมพ์โรมาจิ (เช่น arigatou) หรือคานะ แล้วกด Enter" : "พิมพ์คำตอบ แล้วกด Enter";
      body = `${hintText}<input class="typebox" id="typein" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}"><button class="btn" id="typego">ส่งคำตอบ</button>`;
    } else {
      // true/false questions have no choiceWords (their choices are just "ถูก"/"ผิด")
      const pyOf = i => q.type !== "meaning" && q.showPy && q.choiceWords && q.choiceWords[i] && reading(q.choiceWords[i]) ? `<small class="py">${esc(reading(q.choiceWords[i]))}</small>` : "";
      body = `<div class="choices">${q.choices.map((c, i) => `<button class="choice ${q.removed.includes(c) ? "removed" : ""}" data-i="${i}"><kbd>${i + 1}</kbd><span class="ctext">${esc(c)}${pyOf(i)}</span></button>`).join("")}</div>
        <button class="btn confirm" id="confirm" disabled>เลือกคำตอบก่อน</button>`;
    }
    const timer = seconds ? `<div class="qtimer" id="qtimer"><div class="qbar"><i></i></div><span class="qsec">⏱ <b>${seconds}</b> วิ</span></div>` : "";
    return `<div class="card qcard">${timer}${tags}${head}${body}</div>`;
  }

  // Wire up a rendered question. onAnswer(correct, {timeout}) fires exactly once.
  // Choices: tap (or key 1-4) to SELECT — you can change your mind — then confirm (button or Enter).
  // opts.seconds: show a countdown; when it ends a selected/typed answer is submitted, otherwise it counts as wrong.
  function bindQuestion(root, q, onAnswer, opts = {}) {
    let done = false, selected = -1;
    root.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    if (q.type === "listen" || q.type === "meaning") setTimeout(() => speak(T(q.word)), 250);
    const finish = (correct, info = {}) => {
      if (done) return; done = true;
      clearInterval(iv);
      const tm = root.querySelector("#qtimer"); if (tm) tm.classList.add("stopped");
      if (navigator.vibrate) navigator.vibrate(correct ? 25 : [60, 40, 60]); // phones: short buzz = right, double buzz = wrong
      correct ? SFX.correct() : info.timeout ? SFX.timeout() : SFX.wrong();
      // hear the whole sentence, once the effects (chime, streak fire) are over: on phones speech cuts them off
      if (q.type === "build" && (q.scramble || (!isZh() && !isJa())) || q.type === "match" || q.type === "cloze") setTimeout(function sayEx() {
        if (!root.isConnected) return;
        const wait = SFX.endsIn();
        if (wait > 0.05) return setTimeout(sayEx, wait * 1000 + 50);
        speak(q.type === "build" && !q.scramble ? q.word.ex : T(q.word));
      }, 350);
      onAnswer(correct, info);
    };
    let submitNow; // (fromTimeout) => true if an answer was produced
    const revealText = q.scramble ? T(q.word) : q.type === "build" ? sentText(q.word) : "";
    if (q.type === "match") {
      // tap a word, then its meaning; a wrong pair shakes. Right overall = at most one wrong pair.
      let sel = -1, mistakes = 0, matched = 0;
      const note = root.querySelector("#mnote");
      const lefts = [...root.querySelectorAll(".ml")], rights = [...root.querySelectorAll(".mr")];
      lefts.forEach(b => b.onclick = () => {
        if (done || b.classList.contains("done")) return;
        sel = +b.dataset.l; lefts.forEach(x => x.classList.toggle("sel", x === b));
        speak(T(q.pairs[sel]));
      });
      rights.forEach(b => b.onclick = () => {
        if (done || b.classList.contains("done")) return;
        if (sel < 0) return bump(note, "nope");
        const l = lefts[sel];
        if (+b.dataset.r === sel) {
          [l, b].forEach(x => { x.classList.remove("sel"); x.classList.add("done"); });
          matched++; sel = -1; SFX.tick && SFX.tick();
          if (matched === q.pairs.length) { note.textContent = mistakes ? `จับคู่ผิด ${mistakes} ครั้ง` : "เยี่ยม! ไม่ผิดเลย"; finish(mistakes <= 1); }
        } else {
          mistakes++; [l, b].forEach(x => bump(x, "shake"));
          note.textContent = `ผิด ${mistakes} ครั้ง${mistakes === 1 ? " (ผิดได้อีก 1 ครั้ง)" : ""}`;
        }
      });
      submitNow = fromTimeout => {
        if (done || !fromTimeout) return false;
        q.pairs.forEach((_, i) => { lefts[i].classList.add("done"); rights.find(r => +r.dataset.r === i).classList.add("done"); });
        finish(false, { timeout: true }); return true;
      };
    } else if (q.type === "build") {
      const line = root.querySelector("#bline"), poolEl = root.querySelector("#bpool"), confirmBtn = root.querySelector("#confirm");
      const placed = [];  // indexes into q.pool, in the order tapped
      const need = q.tiles.length;
      const draw = () => {
        line.innerHTML = placed.length ? placed.map((i, k) => `<button class="tile in ${k < q.given ? "fixed" : ""}" data-k="${k}"><span>${esc(q.pool[i].t)}</span>${q.showPy && q.pool[i].r ? `<small class="py">${esc(q.pool[i].r)}</small>` : ""}</button>`).join("")
          : `<span class="bl-ph">แตะ${q.scramble ? "ตัวอักษร" : "คำ"}ด้านล่างตามลำดับ</span>`;
        poolEl.querySelectorAll(".tile").forEach(b => b.classList.toggle("used", placed.includes(+b.dataset.i)));
        const full = placed.length >= need;
        confirmBtn.disabled = !placed.length || done;
        if (!done) confirmBtn.innerHTML = full ? `ตรวจคำตอบ ✓ <kbd>Enter</kbd>` : `เรียงแล้ว ${placed.length}/${need} ${q.scramble ? "ตัว" : "คำ"}`;
        line.querySelectorAll(".tile.in").forEach(b => b.onclick = () => { const k = +b.dataset.k; if (done || k < q.given) return; placed.splice(k, 1); draw(); });
      };
      const add = i => { if (done || placed.includes(i)) return; placed.push(i); SFX.tick && SFX.tick(); draw(); };
      poolEl.querySelectorAll(".tile").forEach(b => b.onclick = () => add(+b.dataset.i));
      // hint mode: the first word is already in place
      for (let k = 0; k < q.given; k++) placed.push(q.pool.findIndex((x, i) => x.t === q.tiles[k].t && !placed.includes(i)));
      draw();
      submitNow = fromTimeout => {
        if (done) return false;
        if (!placed.length) {
          if (!fromTimeout) return false;
          line.classList.add("wrong"); confirmBtn.disabled = true; confirmBtn.textContent = "⏰ หมดเวลา";
          root.querySelector("#bpool").insertAdjacentHTML("afterend", `<div class="build-answer">เฉลย: <b>${esc(revealText)}</b></div>`);
          finish(false, { timeout: true }); return true;
        }
        const ok = placed.map(i => q.pool[i].t).join(" ") === q.answer;
        line.classList.add(ok ? "right" : "wrong");
        poolEl.querySelectorAll(".tile").forEach(b => b.disabled = true);
        confirmBtn.disabled = true; confirmBtn.textContent = ok ? "ถูกต้อง ✓" : "ยังไม่ถูก";
        if (!ok) poolEl.insertAdjacentHTML("afterend", `<div class="build-answer">เฉลย: <b>${esc(revealText)}</b></div>`);
        finish(ok, { timeout: !!fromTimeout }); return true;
      };
      confirmBtn.onclick = () => submitNow(false);
      onKeys(e => {
        if (done) return;
        if (e.key === "Backspace" && placed.length > q.given) { e.preventDefault(); placed.pop(); draw(); }
        else if (e.key === "Enter" && placed.length) { e.preventDefault(); submitNow(false); }
        else if (/^[1-9]$/.test(e.key)) { const free = [...poolEl.querySelectorAll(".tile:not(.used)")][+e.key - 1]; if (free) add(+free.dataset.i); }
      });
    } else if (q.type === "type") {
      const inp = root.querySelector("#typein"), btn = root.querySelector("#typego");
      inp.focus();
      submitNow = fromTimeout => {
        if (done) return false;
        if (!inp.value.trim()) {
          if (!fromTimeout) return false;
          inp.disabled = true; btn.disabled = true; inp.classList.add("wrong");
          finish(false, { timeout: true }); return true;
        }
        const ok = typedOK(inp.value, q.word);
        inp.disabled = true; btn.disabled = true;
        inp.classList.add(ok ? "right" : "wrong");
        finish(ok, { timeout: !!fromTimeout }); return true;
      };
      btn.onclick = () => submitNow(false);
      inp.onkeydown = e => { if (e.key === "Enter") submitNow(false); };
    } else {
      const confirmBtn = root.querySelector("#confirm");
      const select = i => {
        if (done) return;
        const b = root.querySelector(`.choice[data-i="${i}"]`);
        if (!b || b.classList.contains("removed")) return;
        selected = i;
        root.querySelectorAll(".choice").forEach(x => x.classList.toggle("selected", x === b));
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = `ยืนยันคำตอบ ✓ <kbd>Enter</kbd>`;
        bump(confirmBtn, "ready");
      };
      submitNow = fromTimeout => {
        if (done) return false;
        if (selected < 0) {
          if (!fromTimeout) return false;
          revealChoices(root, q); confirmBtn.disabled = true; confirmBtn.textContent = "⏰ หมดเวลา";
          finish(false, { timeout: true }); return true;
        }
        const b = root.querySelector(`.choice[data-i="${selected}"]`);
        const ok = q.choices[selected] === q.answer;
        revealChoices(root, q, b);
        confirmBtn.disabled = true; confirmBtn.textContent = ok ? "ถูกต้อง ✓" : "ยังไม่ถูก";
        finish(ok, { timeout: !!fromTimeout }); return true;
      };
      root.querySelectorAll(".choice").forEach(b => b.onclick = () => select(+b.dataset.i));
      confirmBtn.onclick = () => submitNow(false);
      onKeys(e => {
        if (done) return;
        if (/^[1-4]$/.test(e.key)) select(+e.key - 1);
        else if (e.key === "Enter" && selected >= 0) { e.preventDefault(); submitNow(false); }
      });
    }
    // countdown on wall-clock time: it keeps running if the player switches apps (no pausing to look words up)
    let iv = null;
    if (opts.seconds) {
      const box = root.querySelector("#qtimer"), bar = box.querySelector(".qbar i"), num = box.querySelector(".qsec b");
      const t0 = Date.now(), total = opts.seconds * 1000;
      const tick = () => {
        if (done) { clearInterval(iv); return; }
        const left = Math.max(0, total - (Date.now() - t0));
        bar.style.transform = `scaleX(${left / total})`;
        num.textContent = Math.ceil(left / 1000);
        box.classList.toggle("danger", left <= 5000);
        if (left <= 0) { clearInterval(iv); submitNow(true); }
      };
      iv = setInterval(tick, 100);
      tick();
      onLeave(() => clearInterval(iv));
    }
    return {
      lock: () => { done = true; clearInterval(iv); revealChoices(root, q); const i = root.querySelector("#typein"); if (i) i.disabled = true; const c = root.querySelector("#confirm"); if (c) c.disabled = true; },
      timeout: () => submitNow(true)   // used by duels, which keep their own clock
    };
  }
  function revealChoices(root, q, picked) {
    root.querySelectorAll(".choice").forEach(b => {
      b.disabled = true;
      if (q.choices[+b.dataset.i] === q.answer) b.classList.add("correct");
      else if (b === picked) b.classList.add("wrong");
    });
  }

  // ---------- Header ----------
  function hud(back = true) {
    const into = state.xp % RULES.xpPerLevel;
    return `
    <header class="hud">
      ${back ? `<button class="back" id="back" aria-label="กลับ">←</button>` : `<div class="logo">🥟 โมจิ<span>ดวลคำศัพท์</span></div>`}
      <span class="spacer"></span>
      <span class="chip langchip" title="ภาษาที่เรียน">${ccB(LANG().cc)} <span class="ln">${LANG().name}</span></span>
      <span class="chip lifechip"><span class="hearts" data-hearts>${heartsHTML()}</span><span class="hcount">❤️ <b data-hcount>${state.lives}</b></span><span class="muted hregen" data-regen>${regenText()}</span></span>
      <span class="chip lvchip">⭐ Lv ${level()}<span class="xpbar"><i style="width:${into / RULES.xpPerLevel * 100}%"></i></span></span>
      <span class="chip rankchip">${rankedOpen() ?`${league(state.rating).icon} ${state.rating}` : `🔒<span class="rt"> อันดับ</span>`}</span>
    </header>`;
  }
  const bindBack = (fn = renderHome) => { const b = $("back"); if (b) b.onclick = () => go(fn); };

  // ---------- Home: world map + side panel ----------
  // ---------- Map: every world joined into one long path, then the endless path ----------
  const XS = [50, 76, 50, 24], GAP = 116, TOP = 56;
  function pathHTML(nodes, doneCount, extraCls = "") {
    const n = nodes.length;
    const pos = nodes.map((_, k) => ({ x: XS[k % 4], y: TOP + k * GAP }));
    const H = TOP + (n - 1) * GAP + 84;
    const seg = upto => pos.slice(0, upto + 1).map((p, k) => k === 0 ? `M${p.x} ${p.y}` : `C${pos[k - 1].x} ${pos[k - 1].y + GAP / 2} ${p.x} ${p.y - GAP / 2} ${p.x} ${p.y}`).join(" ");
    return `<div class="path ${extraCls}" style="height:${H}px">
      <svg class="path-svg" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">
        <path class="trail" d="${seg(n - 1)}"/>${doneCount > 0 ? `<path class="trail-done" d="${seg(Math.min(doneCount, n - 1))}"/>` : ""}
      </svg>
      ${nodes.map((html, k) => html.replace("__POS__", `left:${pos[k].x}%;top:${pos[k].y}px`)).join("")}
    </div>`;
  }
  function nodeHTML(s, { cls, data, isCurrent, open, wd }) {
    const best = state.best[s.id];
    return `<button class="node ${cls}" ${data} style="__POS__" aria-label="${s.kind === "boss" ? "บอส" : "ด่าน"} ${esc(s.title)}">
        ${open ? s.icon : "🔒"}
        ${s.breather && open ? `<span class="breath" title="ด่านพักหายใจ">🍃</span>` : ""}
        <span class="lbl">${esc(s.title)}${open ? `<span class="pips" title="ความยาก">${pips(intensity(s))}</span>` : ""}${state.passed[s.id] ? `<span class="stars">${starsHTML(state.stars[s.id] || 1)}${wd && wd.tutorial && best != null ? ` <i class="dbadge d${best}">${RULES.difficulties[best].icon}</i>` : ""}</span>` : ""}</span>
        ${isCurrent ? `<span class="go-tag">เริ่ม!</span>` : ""}
      </button>`;
  }
  function worldHTML(wd, wi, current) {
    const items = STAGES.map((s, i) => ({ s, i })).filter(x => x.s.wi === wi);
    const n = items.length, done = items.filter(x => state.passed[x.s.id]).length;
    const locked = !unlocked(items[0].i);
    const nodes = items.map(({ s, i }) => nodeHTML(s, {
      cls: [s.kind === "boss" ? "boss" : "", state.passed[s.id] ? "passed" : "", unlocked(i) ? "" : "locked", i === current ? "current" : ""].join(" "),
      data: `data-si="${i}"`, isCurrent: i === current, open: unlocked(i), wd
    }));
    const sub = wd.tutorial ? `ฝึกสอน · ระดับ${RULES.difficulties[state.difficulty].name} · ` : `คำที่ใช้จริง · `;
    return `
      <div class="world ${wd.theme ? "theme-" + wd.theme : ""} ${locked ? "locked" : ""}" id="world-${wi}" style="${worldStyle(wd)}">
        <div class="world-banner">
          <span class="wicon">${wd.icon}</span>
          <div><div class="wtitle">โลก ${wi + 1} · ${esc(wd.title)}</div>
          <div class="wsub">${sub}${done}/${n} ด่าน</div></div>
          <span class="spacer"></span>${locked ? `<span class="wlock">🔒</span>` : done === n ? `<span class="wdone">✔ สำเร็จ</span>` : ""}
        </div>
        ${pathHTML(nodes, done)}
      </div>`;
  }

  // ---------- Endless path (after all authored stages) ----------
  const ENDLESS_ICONS = ["♾️", "🎲", "🧭", "🎯", "🪐", "🌋", "🏝️", "🚀", "🎪"];
  const ENDLESS_BOSSES = ["🌀", "🦑", "🌪️", "🧞", "🐲", "🦖"];
  function endlessStage(k) {
    const boss = (k + 1) % 10 === 0, breather = !boss && k % 5 === 2;
    return { id: "e" + k, k, endless: true, wi: WORLDS.length, kind: boss ? "boss" : "lesson", breather,
      title: boss ? `บอสไม่รู้จบ #${(k + 1) / 10}` : `ไม่รู้จบ ${k + 1}`,
      icon: boss ? ENDLESS_BOSSES[((k + 1) / 10 - 1) % ENDLESS_BOSSES.length] : ENDLESS_ICONS[k % ENDLESS_ICONS.length] };
  }
  const endlessOpen = () => unlockAll || STAGES.every(s => state.passed[s.id]);
  function endlessHTML() {
    const open = endlessOpen(), done = state.endless || 0;
    const from = Math.max(0, done - 3);
    const nodes = Array.from({ length: 12 }, (_, j) => {
      const s = endlessStage(from + j), k = s.k;
      const isCur = open && k === done, can = open && (unlockAll || k <= done);
      return nodeHTML(s, { cls: [s.kind === "boss" ? "boss" : "", k < done ? "passed" : "", can ? "" : "locked", isCur ? "current" : ""].join(" "), data: `data-ek="${k}"`, isCurrent: isCur, open: can });
    });
    return `
      <div class="world endless ${open ? "" : "locked"}" id="world-endless" style="--wb1:#3b2a7a;--wb2:#c13bff;--w1:#f1ecff;--w2:#ffeefb">
        <div class="world-banner">
          <span class="wicon">♾️</span>
          <div><div class="wtitle">เส้นทางไม่รู้จบ</div>
          <div class="wsub">${open ? `ผ่านแล้ว ${done} ด่าน · ทบทวนคำทั้งหมดแบบไม่มีวันหมด เน้นคำที่เคยพลาดและคำที่ไม่ได้เจอนาน` : `ผ่านครบ ${STAGES.length} ด่านเพื่อเปิด · เล่นต่อได้ไม่มีที่สิ้นสุด`}</div></div>
          <span class="spacer"></span>${open ? "" : `<span class="wlock">🔒</span>`}
        </div>
        ${pathHTML(nodes, Math.max(0, done - from))}
      </div>`;
  }

  function arenaCardHTML() {
    if (arenaOpen()) {
      const lg = league(state.rating);
      return `<div class="card arena-card open">
        <div class="row"><h3>⚔️ สนามดวล</h3><span class="spacer"></span><span class="chip">${lg.icon} ${lg.name} ${state.rating}</span></div>
        <p class="muted">ตอบไวและถูกได้มากกว่า · จับคู่ตามแต้มอันดับ · แยกอันดับตามภาษา</p>
        <button class="btn violet" id="arena">เข้าสนามดวล</button></div>`;
    }
    const [d, n] = worldProgress(0);
    return `<div class="card arena-card lockedcard">
      <div class="row"><h3>🔒 สนามดวล</h3></div>
      <p>ผ่าน <b>โลก 1</b> ให้ครบ รวมบอส เพื่อปลดล็อกดวลแบบธรรมดา · ผ่านโลก 2 เพื่อปลดล็อกดวลแรงค์</p>
      <div class="row"><div class="progress"><i style="width:${d / n * 100}%"></i></div><b>${d}/${n}</b></div>
      <ul class="unlock-list"><li>⚔️ ดวลธรรมดา (หลังโลก 1)</li><li>👥 ดวลกับเพื่อนข้าง ๆ</li><li>🎯 ดวลแรงค์ + 🏆 อันดับโลก (หลังโลก 2)</li></ul></div>`;
  }
  function langCardHTML() {
    return `<div class="card langcard">
      <div class="row"><h3>🌐 ภาษาที่เรียน</h3></div>
      <div class="langs">${Object.entries(LANGS).map(([code, L]) => `<button class="lang ${code === state.lang ? "on" : ""}" data-lang="${code}">${ccB(L.cc)} ${L.name}</button>`).join("")}</div>
      <p class="muted">ทุกคำมีครบ ${ccB("US")} ${ccB("UK")} ${ccB("CN")} ${ccB("JP")} ${ccB("TH")} · ความคืบหน้าแยกตามภาษา</p>
      <div class="row motion-row"><span>✨ ภาพเคลื่อนไหว</span><span class="spacer"></span>
        <button class="toggle ${calm() ? "" : "on"}" id="motion" role="switch" aria-checked="${!calm()}"><i></i><span>${calm() ? "ปิด" : "เปิด"}</span></button></div>
      <div class="row motion-row"><span>🔔 เสียงเอฟเฟกต์</span><span class="spacer"></span>
        <button class="toggle ${SFX.on() ? "on" : ""}" id="sfx" role="switch" aria-checked="${SFX.on()}"><i></i><span>${SFX.on() ? "เปิด" : "ปิด"}</span></button></div>
    </div>`;
  }

  // ---------- Account / cloud save card ----------
  function accountCardHTML() {
    if (!window.Online || !Online.enabled) return `<div class="card account"><div class="row"><h3>☁️ ออนไลน์</h3></div>
      <p class="muted">ยังไม่ได้เชื่อมเซิร์ฟเวอร์ · เล่นแบบออฟไลน์ ความคืบหน้าเก็บในเครื่องนี้เท่านั้น</p></div>`;
    if (!Online.user) return `<div class="card account"><div class="row"><h3>☁️ ออนไลน์</h3></div><p class="muted">กำลังเชื่อมต่อ…</p></div>`;
    const guest = Online.isGuest;
    return `<div class="card account">
      <div class="row"><h3>☁️ บัญชี</h3><span class="spacer"></span><span class="chip">${guest ? "ผู้เล่นชั่วคราว" : "✔ " + esc(Online.user.email || "บัญชีอีเมล")}</span></div>
      <p class="muted">บันทึกความคืบหน้าขึ้นคลาวด์อัตโนมัติ</p>
      <label class="acc-label">ชื่อในตารางอันดับ</label>
      <div class="row acc-row"><input id="accname" class="typebox small" maxlength="20" placeholder="ชื่อของคุณ">
        <select id="acccc" class="typebox small cc-select">${FLAGS.map(f => `<option value="${f}">${f}</option>`).join("")}</select></div>
      <button class="btn secondary" id="accsave">บันทึกชื่อ</button>
      ${guest ? `<div class="social" id="social"></div>` : ""}
      ${guest && state.pendingEmail ? `<div class="pending-email">
          <p>📧 ส่งอีเมลยืนยันไปที่ <b>${esc(state.pendingEmail)}</b> แล้ว</p>
          <p class="muted">เปิดอีเมลจาก <b>Supabase Auth</b> หัวข้อ “Confirm your new email address” แล้วแตะลิงก์สีฟ้า <b>Confirm new email address</b> จากนั้นกลับมาที่เกม (หรือกดปุ่มนี้)</p>
          <button class="btn" id="accdone">✅ ยืนยันในอีเมลแล้ว</button>
          <p class="center"><button class="back" id="acccancel" style="font-size:13px">ใช้อีเมลอื่น / ส่งใหม่</button></p></div>`
      : guest ? `<p class="muted" style="margin-top:12px">ผูกอีเมลไว้ ความคืบหน้าจะไม่หาย และเล่นต่อในเครื่องอื่นได้</p>
        <input id="accemail" class="typebox small" type="email" autocomplete="email" placeholder="อีเมลของคุณ">
        <button class="btn" id="acclink">ผูกอีเมลกับบัญชีนี้</button>
        <p class="center"><button class="back" id="acclogin" style="font-size:13px">มีบัญชีในเครื่องอื่นแล้ว? ล็อกอินด้วยอีเมล</button></p>`
        : `<button class="btn secondary logout-btn" id="accout">🚪 ออกจากระบบ</button>`}
      <p class="muted" id="accmsg"></p>
    </div>`;
  }
  // Waiting for the player to press "Confirm" in the email: check on return to the app and every few seconds
  async function checkLinked(byButton = false) {
    if (!window.Online || !Online.user || !state.pendingEmail) return;
    const u = await Online.refreshUser().catch(() => null);
    if (u && !u.is_anonymous && u.email) {
      delete state.pendingEmail; save();
      if (screen === "home") go(renderHome);
      banner("✅ ผูกอีเมลสำเร็จ!", "", 1600);
    } else if (byButton) {
      const b = $("accdone"); if (b) { b.disabled = false; b.textContent = "✅ ยืนยันในอีเมลแล้ว"; }
      const m = $("accmsg"); if (m) m.textContent = "ยังไม่พบการยืนยัน · แตะลิงก์สีฟ้า Confirm new email address ในอีเมลก่อน (ดูในโฟลเดอร์สแปมด้วย)";
    }
  }
  setInterval(() => { if (state.pendingEmail && screen === "home" && document.visibilityState === "visible") checkLinked(); }, 5000);
  const PROVIDERS = { google: { name: "Google", icon: "G" }, twitter: { name: "X", icon: "𝕏" }, x: { name: "X", icon: "𝕏" }, facebook: { name: "Facebook", icon: "f" }, discord: { name: "Discord", icon: "💬" } };
  function bindAccountCard() {
    if (!window.Online || !Online.enabled || !Online.user) return;
    const msg = t => { const m = $("accmsg"); if (m) m.textContent = t; };
    // one-tap sign-in buttons, only for providers switched on in Supabase
    if ($("social")) Online.providers().then(list => {
      const box = $("social"); if (!box) return;
      const known = list.filter(k => PROVIDERS[k]);
      if (!known.length) return;
      box.innerHTML = `<p class="muted" style="margin:12px 0 6px">เข้าสู่ระบบด้วยบัญชีที่มีอยู่ ความคืบหน้าในเครื่องนี้จะติดไปด้วย</p>` +
        known.map(k => `<button class="btn social-btn sb-${k}" data-p="${k}"><span class="sb-ico">${PROVIDERS[k].icon}</span>เข้าสู่ระบบด้วย ${PROVIDERS[k].name}</button>`).join("") +
        `<p class="muted center" style="margin:10px 0 0">หรือใช้อีเมล</p>`;
      box.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        const cv = mochiCurtain(false);   // mochi flows over the screen, then we head off to the provider
        try { await new Promise(r => setTimeout(r, 1100)); await Online.signInWith(b.dataset.p); } catch (e) { b.disabled = false; cv.open(); msg("ไม่สำเร็จ: " + e.message); }
      });
    });
    Online.profile().then(p => { if (p && $("accname")) { $("accname").value = p.display_name; $("acccc").value = p.country; } }).catch(() => {});
    $("accsave").onclick = async () => {
      const name = $("accname").value.trim();
      if (!name) return msg("ใส่ชื่อก่อนนะ");
      try { await Online.setProfile(name, $("acccc").value); msg("บันทึกชื่อแล้ว ✔"); } catch (e) { msg("บันทึกไม่สำเร็จ: " + e.message); }
    };
    const email = () => ($("accemail") ? $("accemail").value.trim() : "");
    if ($("acclink")) $("acclink").onclick = async () => {
      if (!/^\S+@\S+\.\S+$/.test(email())) return msg("อีเมลไม่ถูกต้อง");
      try { await Online.linkEmail(email()); state.pendingEmail = email(); save(); go(renderHome); }
      catch (e) { msg(/already|registered|exists/i.test(e.message) ? "อีเมลนี้มีบัญชีอยู่แล้ว · กด \"ล็อกอินด้วยอีเมล\" ด้านล่างแทน" : "ไม่สำเร็จ: " + e.message); }
    };
    // "I've confirmed": ask the server for a fresh token, which carries the confirmed email
    if ($("accdone")) $("accdone").onclick = async () => {
      $("accdone").disabled = true; $("accdone").textContent = "กำลังตรวจสอบ…";
      await checkLinked(true);
    };
    if ($("acccancel")) $("acccancel").onclick = () => { delete state.pendingEmail; save(); go(renderHome); };
    if ($("acclogin")) $("acclogin").onclick = async () => {
      if (!/^\S+@\S+\.\S+$/.test(email())) return msg("ใส่อีเมลที่เคยผูกไว้ในช่องด้านบนก่อน");
      try { await Online.loginEmail(email()); msg("ส่งอีเมลแล้ว · เปิดอีเมลจาก Supabase Auth ในเครื่องนี้ แล้วแตะลิงก์สีฟ้า Log In"); } catch (e) { msg("ไม่สำเร็จ: " + e.message); }
    };
    // Sign out: upload the latest progress first, then clear this device so the next person starts clean
    // (the progress stays in the account and comes back on the next sign-in).
    if ($("accout")) $("accout").onclick = async () => {
      if (!await ask("ออกจากระบบ?\nความคืบหน้าบันทึกไว้ในบัญชีแล้ว ล็อกอินกลับมาเมื่อไหร่ก็เล่นต่อได้", "ออกจากระบบ")) return;
      const b = $("accout"); b.disabled = true; b.textContent = "กำลังออกจากระบบ…";
      try { await Online.pushSave(state, true); } catch (e) { console.warn("final save failed", e); }
      await Online.signOut();
      state = fresh(); localStorage.setItem(KEY, JSON.stringify(state)); unlockAll = false; applyMotion();
      await Online.init();
      go(renderWelcome);
    };
  }

  // Jump bar: tap a world to scroll to it on the long map
  function worldNavHTML() {
    const chip = (wd, wi) => {
      const items = STAGES.filter(s => s.wi === wi);
      const done = items.filter(s => state.passed[s.id]).length;
      const locked = !unlocked(STAGES.indexOf(items[0]));
      return `<button class="wchip ${locked ? "locked" : ""} ${done === items.length ? "done" : ""}" data-wi="${wi}" style="${worldStyle(wd)}" title="${esc(wd.title)}">
        <span class="wc-ico">${locked ? "🔒" : wd.icon}</span><span class="wc-n">${wi + 1}</span>
        <span class="wc-bar"><i style="width:${done / items.length * 100}%"></i></span></button>`;
    };
    const tut = WORLDS.map((wd, wi) => wd.tutorial ? chip(wd, wi) : "").join("");
    const real = WORLDS.map((wd, wi) => wd.tutorial ? "" : chip(wd, wi)).join("");
    const passedAll = STAGES.filter(s => state.passed[s.id]).length;
    return `<div class="card wnav">
      <div class="wnav-group"><div class="wnav-h">🎓 ฝึกสอนพื้นฐาน</div><div class="wchips">${tut}</div></div>
      <div class="wnav-group"><div class="wnav-h">🌍 คำศัพท์ใช้จริง <span class="muted">ผ่านแล้ว ${passedAll}/${STAGES.length} ด่าน + ♾️ ${state.endless || 0}</span></div>
        <div class="wchips">${real}<button class="wchip endless-chip ${endlessOpen() ? "" : "locked"}" data-wi="endless" title="เส้นทางไม่รู้จบ"><span class="wc-ico">♾️</span><span class="wc-n">∞</span></button></div></div>
      <button class="btn secondary jump-cur" id="jumpcur">📍 ไปด่านปัจจุบัน</button>
    </div>`;
  }
  function difficultyHTML() {
    return `<div class="card diffcard">
      <div class="row"><b>🎚️ ระดับความยากของโลกฝึกสอน</b></div>
      <p class="muted" style="margin:4px 0 0">ทุกระดับยากขึ้นตามด่าน (●○○○○ → ●●●●●) และมีด่าน 🍃 พักหายใจคั่นเป็นระยะ ระดับที่เลือกจะเลื่อนความยากทั้งเส้นขึ้นหรือลง</p>
      <div class="diffs">${RULES.difficulties.map((d, i) => `<button class="diff d${i} ${i === state.difficulty ? "on" : ""}" data-d="${i}"><span class="di">${d.icon}</span><b>${d.name}</b><span>${d.desc}</span></button>`).join("")}</div>
    </div>`;
  }

  // Phones show one tab of the home screen at a time (map / duel / review / me); desktops show map + side panel together.
  let homeTab = "map";
  function renderHome(tab = homeTab) {
    if (needsPlacement()) return renderPlacementIntro();
    screen = "home";
    homeTab = tab;
    tickLives();
    // (a sentence stage added to a world whose boss is already beaten stays optional)
    const current = STAGES.findIndex((s, i) => unlocked(i) && !state.passed[s.id] && !skippedOptional(s, i));
    const canReview = state.lives < RULES.maxLives && learnedWords().length >= 4;
    const [bd, bn] = worldProgress(0);
    const msg = state.lives === 0 ? "ชีวิตหมดแล้ว! ทบทวนคำเพื่อแลกชีวิต หรือรอสักพักนะ"
      : current === -1 ? `ผ่านครบ ${STAGES.length} ด่านแล้ว! เส้นทางไม่รู้จบเปิดแล้ว ♾️ ผ่านไป ${state.endless || 0} ด่าน`
      : !state.words[ALL[0].id] && current === 0 ? `สวัสดี! ฉันชื่อโมจิ มาเรียน${LANG().name}ด้วยกันนะ แตะด่านแรกได้เลย`
      : !arenaOpen() ? `อีก ${bn - bd} ด่านจะปลดล็อกสนามดวล! ด่านต่อไป: ${STAGES[current].title} ${STAGES[current].icon}`
      : `ด่านต่อไป: ${STAGES[current].title} ${STAGES[current].icon}`;
    const worlds = WORLDS.map((wd, wi) => worldHTML(wd, wi, current)).join(`<div class="w-link"></div>`);
    app.innerHTML = `
      ${hud(false)}
      <div class="home-grid tab-${tab}">
        <section class="worlds">
          ${worldNavHTML()}
          ${difficultyHTML()}
          <div class="longmap">${worlds}<div class="w-link"></div>${endlessHTML()}</div>
        </section>
        <aside class="side" id="side">
          <h2 class="tab-title t-duel">⚔️ ดวล</h2><h2 class="tab-title t-review">💗 ทบทวน</h2><h2 class="tab-title t-me">🙂 ฉัน</h2>
          <div class="t-me"><div class="card hero">${Mascot.svg(state.lives === 0 ? "lose" : "idle")}<div class="bubble">${esc(msg)}</div></div></div>
          <div class="t-me">${langCardHTML()}</div>
          <div class="t-me">${accountCardHTML()}</div>
          <div class="t-duel">${arenaCardHTML()}</div>
          <div class="card t-review">
            <div class="row"><h3>💗 ชีวิต</h3><span class="spacer"></span><span class="hearts" data-hearts>${heartsHTML()}</span></div>
            <p class="muted">สอบด่านไม่ผ่านเสีย 1 ดวง · ฟื้นเอง <span data-regen>${regenText()}</span></p>
            <button class="btn secondary" id="review" ${canReview ? "" : "disabled"}>ทบทวนคำแลกชีวิต</button>
            ${!canReview ? `<p class="muted center" style="margin:8px 0 0">${state.lives >= RULES.maxLives ? "ชีวิตเต็มอยู่แล้ว · ใช้ได้เมื่อเสียชีวิต" : "เรียนให้ได้อย่างน้อย 4 คำก่อน"}</p>` : ""}
          </div>
          ${state.missed.length ? `<div class="card t-review t-only"><h3>🎯 คำที่เคยพลาด</h3><ul class="missed">
            ${state.missed.slice(0, 30).map(id => byId[id]).filter(Boolean).map(w => `<li><button class="speak" style="width:40px;height:40px;font-size:18px" data-say="${esc(T(w))}" aria-label="ฟังเสียง">🔊</button><div><b>${disp(w)}</b> = ${esc(w.m)}<br><span class="muted">${esc(w.ex)}</span></div></li>`).join("")}
          </ul></div>` : ""}
          <div class="card t-review t-me">
            <div class="row"><b>จำได้จริง</b><span class="spacer"></span><b>${mastered()} / ${ALL.length} คำ</b></div>
            <div class="progress"><i style="width:${mastered() / ALL.length * 100}%"></i></div>
            <p class="muted">นับเมื่อตอบถูกใน 2 วันที่ต่างกัน · คำที่เคยพลาด ${state.missed.length} คำจะกลับมาเป็นกับดัก</p>
            <p class="muted">⭐ ${Object.values(state.stars).reduce((a, b) => a + b, 0)}/${STAGES.length * 3} ดาว · XP ${state.xp} · ดวล ชนะ ${state.duels.w} แพ้ ${state.duels.l}</p>
          </div>
          <p class="center t-me"><button class="back" id="reset" style="font-size:13px">ล้างข้อมูลทดลอง</button></p>
        </aside>
      </div>
      <nav class="bottom-nav" aria-label="เมนูหลัก">
        <button id="bn-map" class="${tab === "map" ? "on" : ""}"><span>🗺️</span>แผนที่</button>
        <button id="bn-duel" class="${tab === "duel" ? "on" : ""}"><span>${arenaOpen() ? "⚔️" : "🔒"}</span>ดวล</button>
        <button id="bn-review" class="${tab === "review" ? "on" : ""}"><span>💗</span>ทบทวน</button>
        <button id="bn-me" class="${tab === "me" ? "on" : ""}"><span>${ccB(LANG().cc)}</span>ฉัน</button>
      </nav>`;
    // Phones: each bottom-bar button is its own page that scrolls normally
    const toTab = t => t === homeTab ? (t === "map" ? jumpCur() : window.scrollTo({ top: 0, behavior: "smooth" })) : go(renderHome, t);
    $("bn-map").onclick = () => toTab("map");
    $("bn-duel").onclick = () => toTab("duel");
    $("bn-review").onclick = () => toTab("review");
    $("bn-me").onclick = () => toTab("me");
    app.querySelectorAll(".side .missed [data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    app.querySelectorAll(".node[data-si]").forEach(nd => nd.onclick = () => {
      const i = +nd.dataset.si;
      if (!unlocked(i)) return bump(nd, "nope");
      openStage(i);
    });
    app.querySelectorAll(".node[data-ek]").forEach(nd => nd.onclick = () => {
      const k = +nd.dataset.ek;
      if (!endlessOpen() || (!unlockAll && k > (state.endless || 0))) return bump(nd, "nope");
      go(startEndless, k, false);
    });
    const ar = $("arena"); if (ar) ar.onclick = () => go(renderArena);
    $("review").onclick = () => go(startReview);
    $("reset").onclick = async () => { if (await ask("ล้างความคืบหน้าทั้งหมดในเครื่องนี้? (ทุกภาษา)", "ล้างข้อมูล")) { state = fresh(); save(); go(renderHome); } };
    app.querySelectorAll(".wchip").forEach(c => c.onclick = () => { const el = $("world-" + c.dataset.wi); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); });
    app.querySelectorAll(".diff").forEach(b => b.onclick = () => { state.difficulty = +b.dataset.d; save(); go(renderHome); });
    app.querySelectorAll(".lang").forEach(b => b.onclick = () => { switchLang(b.dataset.lang); syncRating(); go(renderHome); });
    // the home mascot greets you, and chats when tapped
    const hero = app.querySelector(".hero");
    if (hero) {
      const hb = hero.querySelector(".bubble");
      later(() => mascotSay(hb, msg, hero), 350);
      const chat = ["วันนี้เรียนกี่คำดี? 📚", "โมจิพร้อมแล้ว! ไปด่านต่อไปกัน", "ทบทวนทุกวัน จำได้นานขึ้นนะ", `ตอนนี้เรียนภาษา${LANG().name}อยู่`, "จิ้มโมจิทำไม~ 😆"];
      hero.querySelector(".mascot-wrap").onclick = () => { Mascot.setPose(hero, "happy", 1400); mascotSay(hb, pick(chat), hero); };
    }
    app.querySelectorAll("#motion").forEach(b => b.onclick = () => { state.motion = calm() ? "full" : "low"; save(); applyMotion(); go(renderHome); });
    app.querySelectorAll("#sfx").forEach(b => b.onclick = () => { state.sound = SFX.on() ? "off" : "on"; save(); SFX.correct(); go(renderHome); });
    bindAccountCard();
    const jumpCur = () => { const c = app.querySelector(".node.current"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); };
    $("jumpcur").onclick = jumpCur;
    // the long map opens where the player is
    if (tab === "map" && (current !== 0 || state.words[ALL[0].id])) setTimeout(jumpCur, 450);
  }

  // A stage on the map: boss -> boss card, sentence building -> straight into the test, lesson -> word cards first
  function openStage(i) {
    const k = STAGES[i].kind;
    k === "boss" ? go(renderBossIntro, i) : k === "sentence" ? go(startTest, i, false) : k === "minigame" ? go(startRain, i) : go(renderLesson, i, 0);
  }

  // ---------- Lesson (teach) ----------
  function renderLesson(si, idx) {
    screen = "lesson";
    const s = STAGES[si], w = s.words[idx], n = s.words.length;
    app.innerHTML = `
      ${hud()}
      <div class="narrow">
      <div class="row"><b>${s.icon} ${esc(s.title)}</b><span class="spacer"></span><button class="back" id="skip" style="font-size:14px">ข้ามไปสอบ →</button></div>
      <div class="row"><div class="progress"><i style="width:${(idx + 1) / n * 100}%"></i></div><span class="muted">${idx + 1}/${n}</span></div>
      <div class="test-hero lesson-hero"><div class="mini-m" data-talker>${Mascot.svg("idle")}</div><div class="bubble" id="lsay"></div></div>
      <div class="card flash">
        <div class="muted">${ccB(LANG().cc)} กำลังเรียน${LANG().name}</div>
        <button class="speak" id="say" aria-label="ฟังเสียง">🔊</button>
        <div class="word">${disp(w)}</div>
        <div class="meaning">${esc(w.m)}</div>
        ${formsLine(w, true)}
        <div class="ex"><button class="speak" id="sayex" style="width:36px;height:36px;font-size:16px" aria-label="ฟังประโยค">🔊</button> ${esc(w.ex)}<br><span class="muted">${esc(w.exm)}</span></div>
      </div>
      <div class="row" style="gap:12px">
        <button class="btn secondary" id="prev" ${idx === 0 ? "disabled" : ""} style="flex:1">ก่อนหน้า</button>
        <button class="btn" id="next" style="flex:2">${idx === n - 1 ? "เริ่มด่านทดสอบ 🔥" : "ถัดไป →"}</button>
      </div>
      <p class="muted center keyhint" style="margin-top:10px">คีย์ลัด: ← → เลื่อนการ์ด · Space ฟังเสียง</p>
      <p class="muted center touchhint" style="margin-top:10px">👆 ปัดซ้าย-ขวาเพื่อเลื่อนการ์ด</p>
      </div>`;
    bindBack();
    const lines = idx === 0 ? [`มาเรียนคำใหม่กัน! ฟังโมจิพูดนะ 🎵`]
      : idx === n - 1 ? [`คำสุดท้ายแล้ว! จำ "${T(w)}" ไว้นะ`]
      : [`"${T(w)}" แปลว่า "${w.m}"`, `พูดตามโมจินะ: ${T(w)}`, `คำนี้ใช้บ่อยมาก!`, `ลองแต่งประโยคในใจดูนะ`];
    later(() => mascotSay($("lsay"), pick(lines)), 250);
    speak(T(w));
    $("say").onclick = () => speak(T(w));
    $("sayex").onclick = () => speak(w.ex, state.lang === "en-GB" ? "en-GB" : "en-US");
    const prev = () => idx > 0 && go(renderLesson, si, idx - 1);
    const next = () => idx === n - 1 ? go(startTest, si, false) : go(renderLesson, si, idx + 1);
    $("prev").onclick = prev; $("next").onclick = next;
    // phones: swipe the card left/right
    const card = app.querySelector(".flash");
    let sx = null, sy = 0;
    card.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    card.addEventListener("touchend", e => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? next() : prev();
    });
    $("skip").onclick = () => go(startTest, si, false);
    onKeys(e => { if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") prev(); else if (e.key === " ") { e.preventDefault(); speak(T(w)); } });
  }

  // ---------- Boss ----------
  function renderBossIntro(si) {
    screen = "bossintro";
    const s = STAGES[si], wd = WORLDS[s.wi], n = Math.min(RULES.bossQuestions, s.words.length);
    app.innerHTML = `${hud()}
      <div class="narrow">
      <div class="card center boss-intro theme-${wd.theme}">
        <div class="boss-big">${s.icon}</div>
        <h2>${esc(s.title)}</h2>
        <p>ทดสอบรวมคำศัพท์ทั้ง <b>${esc(wd.title)}</b> · ${n} ข้อ · ต้องถูก ${Math.ceil(n * passRateOf(s))} ข้อ</p>
        <p class="pips big-pips" title="ความยาก">${pips(intensity(s))}</p>
        <p class="muted">ตอบถูกแต่ละข้อ = โจมตีบอส · ${diffOf(s).costsLife ? "ไม่ผ่านเสีย 1 ชีวิต" : "ระดับง่ายไม่เสียชีวิต"}${wd.tutorial ? ` · ระดับ ${diffOf(s).icon} ${diffOf(s).name}` : ""}</p>
        ${s.id === CASUAL_BOSS && !arenaOpen() ? `<p class="unlock-note">⚔️ ชนะบอสนี้เพื่อปลดล็อกสนามดวล (แบบธรรมดา)</p>` : ""}
        ${s.id === RANKED_BOSS && !rankedOpen() ? `<p class="unlock-note">🎯 ชนะบอสนี้เพื่อปลดล็อกดวลแรงค์และอันดับโลก</p>` : ""}
      </div>
      <button class="btn" id="fight">สู้เลย! ⚔️</button>
      <button class="btn secondary" id="home">ยังก่อน</button></div>`;
    bindBack();
    $("fight").onclick = () => go(startTest, si, false);
    $("home").onclick = () => go(renderHome);
  }

  // ---------- Stage test ----------
  function startTest(si, hint) {
    tickLives();
    const s = STAGES[si], boss = s.kind === "boss", diff = diffOf(s);
    if (state.lives <= 0 && diff.costsLife) return go(renderNoLives);
    const p = paramsOf(s);
    let qs;
    if (s.kind === "sentence") {
      qs = shuffle(s.words.filter(hasSent)).slice(0, RULES.sentenceQuestions).map(w => buildSentQ(w, p.t, hint));
    } else if (isTutorial(s) || boss) {
      const words = shuffle(s.words.filter(hasForm)).slice(0, boss ? RULES.bossQuestions : s.words.length);
      const types = mixTypes(typesFor(words.length, p), hint);
      qs = words.map((w, i) => makeQ(w, types[i], hint, p.removeWrong, p));
    } else {
      // real-life lesson: the new words (recognise -> recall) + review of earlier words, missed ones first
      const fresh_ = shuffle(s.words.filter(hasForm));
      const newTypes = mixTypes(typesFor(fresh_.length, p), hint);
      const newQs = fresh_.map((w, i) => makeQ(w, newTypes[i], hint, p.removeWrong, p));
      const missed = shuffle(state.missed.map(id => byId[id]).filter(w => w && w.si !== si));
      const learned = shuffle(learnedWords().filter(w => w.si !== si && !state.missed.includes(w.id)));
      const reviewWords = [...missed, ...learned].slice(0, RULES.realReview);
      // review asks for a bit more recall than new words
      const revP = { ...p, typing: Math.min(0.5, p.typing + 0.15), reverse: Math.max(p.reverse, 0.2) };
      const revTypes = typesFor(reviewWords.length, revP);
      const review = reviewWords.map((w, i) => Object.assign(buildQ(w, revTypes[i], hint, 0, revP), { review: true }));
      qs = [...newQs, ...review];
    }
    const need = Math.ceil(qs.length * p.passRate);
    const run = { si, stage: s, qs, i: 0, correct: 0, missed: [], hint, need, base: qs.length, t: p.t, xpMul: p.xpMul,
      correction: diff.correction, attempts: {}, diffIdx: isTutorial(s) ? state.difficulty : null, streak: 0 };
    stageIntro(s, run, () => renderTestQ(run));
  }

  // Endless stage: questions drawn from every word learned so far, using spaced repetition —
  // missed words first, then words not yet "really remembered", then the ones not seen for longest.
  function startEndless(k, hint) {
    tickLives();
    if (state.lives <= 0) return go(renderNoLives);
    const s = endlessStage(k), p = paramsOf(s);
    const n = s.kind === "boss" ? RULES.bossQuestions : 8;
    // words from passed stages; when there are too few (e.g. the owner account opens everything), top up from all words
    let pool = passedWords().filter(hasForm);
    if (pool.length < n * 2) pool = [...new Set([...pool, ...learnedWords().filter(hasForm), ...ALL.filter(hasForm)])];
    const rank = w => {
      const r = state.words[w.id];
      if (state.missed.includes(w.id)) return 0;
      if (!r || r.days.length < 2) return 1 + Math.random();
      return 3 + (r.last ? (Date.now() - r.last) / -864e5 : 0) + Math.random(); // older = earlier
    };
    const words = pool.map(w => [rank(w), w]).sort((a, b) => a[0] - b[0]).slice(0, n * 2).map(x => x[1]);
    const chosen = shuffle(words).slice(0, n);
    const types = mixTypes(typesFor(chosen.length, p), hint);
    const qs = chosen.map((w, i) => makeQ(w, types[i], hint, p.removeWrong, p));
    const run = { si: null, stage: s, qs, i: 0, correct: 0, missed: [], hint, need: Math.ceil(qs.length * p.passRate), base: qs.length,
      t: p.t, xpMul: p.xpMul, correction: true, attempts: {}, diffIdx: null, streak: 0 };
    stageIntro(s, run, () => renderTestQ(run));
  }

  // ---------- Mini-game: word rain ----------
  // Words fall in lanes; tap the one that means the Thai prompt before it lands. 3 hearts, no real lives lost.
  function startRain(si) {
    const s = STAGES[si];
    let pool = s.words.filter(hasForm);
    if (pool.length < 6) pool = [...new Set([...pool, ...learnedWords().filter(hasForm), ...ALL.filter(w => w.wi <= s.wi && hasForm(w))])];
    renderRain({ si, stage: s, pool, wave: 0, score: 0, hearts: 3, need: 10, missed: [] });
  }
  function renderRain(run) {
    screen = "rain";
    app.innerHTML = `${hud()}
      <div class="narrow rain-wrap">
        <div class="row wraprow"><b>🌧️ ฝนคำศัพท์</b><span class="chip" id="rhearts"></span><span class="spacer"></span><span class="chip">✅ <b id="rscore">0</b>/${run.need}</span></div>
        <div class="card rain-prompt"><span class="muted">แตะคำที่แปลว่า</span><div class="qword" id="rq"></div></div>
        <div class="rain-field" id="field"></div>
        <p class="muted center">แตะคำที่ถูกก่อนตกถึงพื้น · แตะผิดหรือปล่อยตก เสีย 1 หัวใจ · ไม่เสียชีวิตจริง</p>
      </div>`;
    bindBack();
    const field = $("field");
    const drawHud = () => { $("rhearts").textContent = "❤️".repeat(run.hearts) + "🤍".repeat(3 - run.hearts); $("rscore").textContent = run.score; };
    drawHud();
    let raf = 0;
    onLeave(() => cancelAnimationFrame(raf));
    const nextWave = () => {
      if (run.score >= run.need || run.hearts <= 0) return later(() => go(renderRainResult, run), 500);
      run.wave++;
      const target = pick(run.pool);
      const lanes = run.wave <= 3 ? 3 : 4;
      const words = shuffle([target, ...pickDistractors(target, w => w.m, run.wave > 5).slice(0, lanes - 1)]);
      $("rq").textContent = target.m;
      field.innerHTML = words.map((w, i) => `<button class="drop" data-i="${i}" style="left:${(i + 0.5) / words.length * 100}%"><kbd>${i + 1}</kbd>${disp(w)}</button>`).join("");
      const drops = [...field.querySelectorAll(".drop")];
      const dur = Math.max(3000, 7500 - run.wave * 380);       // each wave falls faster
      const t0 = performance.now(), H = field.clientHeight - 60;
      let over = false;
      const end = (ok, btn) => {
        if (over) return; over = true; cancelAnimationFrame(raf);
        drops.forEach((d, i) => { d.disabled = true; if (words[i] === target) d.classList.add("correct"); });
        record(target.id, ok);
        if (ok) { run.score++; SFX.correct(); burst(btn, 8); }
        else { run.hearts--; run.missed.push(target); SFX.wrong(); edgeFlash("bad"); if (btn) btn.classList.add("wrong"); }
        drawHud();
        later(nextWave, ok ? 450 : 1200);
      };
      drops.forEach((d, i) => d.onclick = () => end(words[i] === target, d));
      const step = now => {
        const p = (now - t0) / dur;
        drops.forEach(d => d.style.transform = `translate(-50%, ${Math.min(1, p) * H}px)`);
        if (p >= 1) end(false, null); else raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    onKeys(e => { if (/^[1-4]$/.test(e.key)) { const d = field.querySelectorAll(".drop")[+e.key - 1]; if (d && !d.disabled) d.click(); } });
    later(nextWave, 600);
  }
  function renderRainResult(run) {
    screen = "result";
    const s = run.stage, pass = run.score >= run.need, first = pass && !state.passed[s.id];
    if (pass) {
      state.passed[s.id] = true;
      state.stars[s.id] = Math.max(state.stars[s.id] || 0, run.hearts);
      state.xp += run.score * 2;
    }
    save();
    const next = run.si + 1 < STAGES.length && unlocked(run.si + 1) ? run.si + 1 : -1;
    app.innerHTML = `${hud()}
      <div class="narrow"><div class="card center result-card ${pass ? "win" : ""}">
        ${Mascot.svg(pass ? "win" : "lose")}
        <div class="ribbon">${pass ? "ผ่านมินิเกม! 🎉" : "ฝนหยุดก่อน 🌂"}</div>
        ${pass ? `<div class="bigstars">${starsHTML(run.hearts)}</div>` : ""}
        <p>ตอบถูก ${run.score} คำ · หัวใจเหลือ ${run.hearts}${pass ? ` · +${run.score * 2} XP` : ""}</p>
        ${run.missed.length ? `<p class="muted">คำที่พลาด: ${[...new Set(run.missed)].map(w => `${esc(T(w))} = ${esc(w.m)}`).join(" · ")}</p>` : ""}
      </div>
      ${pass && next >= 0 ? `<button class="btn" id="rnext">ด่านต่อไป ▶</button>` : ""}
      <button class="btn ${pass ? "secondary" : ""}" id="ragain">${pass ? "เล่นอีกรอบ" : "ลองอีกครั้ง 🌧️"}</button>
      <button class="btn secondary" id="rhome">กลับแผนที่</button></div>`;
    bindBack();
    if (pass) setTimeout(() => confetti(first ? 90 : 50), 200);
    if ($("rnext")) $("rnext").onclick = () => openStage(next);
    $("ragain").onclick = () => go(startRain, run.si);
    $("rhome").onclick = () => go(renderHome, "map");
  }

  // Correction round: a wrong answer comes back at the end of the test as a new question
  // (choice-based, so it can always be fixed). It must be answered right before the test ends;
  // it teaches but never adds to the score.
  function queueCorrection(run, q) {
    const id = q.word.id;
    run.attempts[id] = (run.attempts[id] || 0) + 1;
    if (run.attempts[id] > 3) return;
    if (q.type === "build" && !q.scramble) return run.qs.push(Object.assign(buildSentQ(q.word, 0, run.attempts[id] > 1), { retry: true }));
    const type = q.type === "reverse" ? "meaning" : "reverse";
    run.qs.push(Object.assign(buildQ(q.word, type, false, run.attempts[id] > 1 ? 2 : 1), { retry: true }));
  }

  function renderTestQ(run) {
    screen = "test";
    const s = run.stage, boss = s.kind === "boss";
    const q = run.qs[run.i], n = run.qs.length, need = run.need;
    const bossHP = Math.max(0, need - run.correct);
    const diffTag = run.diffIdx != null ? `<span class="chip">${RULES.difficulties[run.diffIdx].icon} ${RULES.difficulties[run.diffIdx].name}</span>` : "";
    const tag = q.retry ? `<span class="chip retry-chip">✍️ แก้ตัว</span>` : q.review ? `<span class="chip review-chip">🔁 ทบทวน</span>` : "";
    app.innerHTML = `
      ${hud()}
      <div class="narrow">
      <div class="row wraprow"><b>${boss ? "👑 " : ""}${esc(s.title)}</b>${diffTag}<span class="chip pipchip" title="ความยากของด่านนี้">${pips(run.t)}</span>${s.breather ? `<span class="chip breath-chip">🍃 พักหายใจ</span>` : ""}${tag}<span class="spacer"></span><span class="muted">ผ่านที่ ${need}/${run.base}</span></div>
      <div class="row"><div class="progress"><i style="width:${run.i / n * 100}%"></i></div><span class="muted">${run.i + 1}/${n}</span></div>
      <div class="test-hero">
        <div id="m" class="mini-m">${Mascot.svg("idle")}</div>
        ${boss
          ? `<div class="bossbox"><div class="hpbar"><i id="hp" style="width:${bossHP / need * 100}%"></i></div><span class="boss-ico" id="bossico">${s.icon}</span><span class="muted" id="hptext">HP ${bossHP}</span></div>`
          : `<div class="bubble" id="say"></div>`}
      </div>
      <div id="q">${questionHTML(q, { seconds: secondsFor(q, run.t) })}</div>
      <div id="fb"></div></div>`;
    bindBack();
    const m = $("m");
    if ($("say")) mascotSay($("say"), q.retry ? "มาแก้ตัวกัน! ✍️" : run.i === 0 ? "ลุยเลย! โมจิเชียร์อยู่นะ 📣" : `ตอบถูก ${run.correct} ข้อแล้ว`, m);
    const timed = { seconds: secondsFor(q, run.t) };
    bindQuestion($("q"), q, (ok, info) => {
      if (q.retry) {
        if (!ok) { record(q.word.id, false); queueCorrection(run, q); }
      } else {
        record(q.word.id, ok);
        if (ok) run.correct++; else run.missed.push(q.word);
        if (!ok && run.correction) queueCorrection(run, q);
      }
      save();
      const n = run.qs.length; // the queue may have grown
      Mascot.setPose(m, ok ? (boss && !q.retry ? "attack" : "happy") : "hurt", 1500);
      // in-game effects: sparks on a right answer, red edges on a wrong one, streak banners
      const pb = app.querySelector(".progress i"); if (pb) pb.style.width = (run.i + 1) / n * 100 + "%";
      if (ok) {
        burst($("q").querySelector(".choice.correct, #typein") || m, 10);
        if (!q.retry) {
          run.streak = (run.streak || 0) + 1;
          if (isFireStep(run.streak)) fireStreak(run.streak);
          else if (run.streak > 3) banner(`🔥 ถูก ${run.streak} ข้อติด!`, run.streak >= 5 ? "hot" : "", 1100);
        }
      } else {
        edgeFlash("bad");
        if (!q.retry) run.streak = 0;
        if (info.timeout) banner("⏰ หมดเวลา!", "bad", 1000);
      }
      if (q.retry) {
        const sayEl = $("say");
        mascotSay(sayEl, ok ? "แก้ตัวสำเร็จ! จำได้แล้วนะ 💪" : "ยังไม่ถูก เดี๋ยวกลับมาถามอีกรอบ", m);
      } else if (boss) {
        const hp = Math.max(0, need - run.correct);
        $("hp").style.width = hp / need * 100 + "%";
        $("hptext").textContent = "HP " + hp;
        bump($("bossico"), ok ? "hit" : "taunt");
        if (ok && hp === 0 && !run.ko) { run.ko = true; later(() => { banner("💥 K.O.!", "ko", 1500); burst($("bossico"), 14, ["💥", "⭐", "✨"]); }, 300); }
      } else {
        const sayEl = $("say");
        const cheer = ["เก่งมาก! ✨", "ถูกต้อง! 🎉", "สุดยอด!", "แม่นมาก! 🎯", "เยี่ยมไปเลย!"];
        const comfort = ["ไม่เป็นไร จำไว้นะ", "เกือบแล้ว! สู้ต่อ 💪", "คำนี้จำไว้นะ โมจิเชื่อในตัวคุณ"];
        mascotSay(sayEl, ok ? `${pick(cheer)} (${run.correct} ถูก)` : pick(comfort), m);
      }
      const w = q.word;
      const verdict = ok ? (q.retry ? "แก้ตัวสำเร็จ!" : "ถูกต้อง!") : info.timeout ? "⏰ หมดเวลา" : "ยังไม่ถูก";
      $("fb").innerHTML = `
        <div class="feedback ${ok ? "good" : "bad"}">${q.type === "build" && !q.scramble
          ? `${verdict}<div class="fb-sent"><button class="speak" data-say="${esc(sentText(w))}" aria-label="ฟังประโยค">🔊</button><b>${esc(sentText(w))}</b></div><span style="font-weight:400">${esc(w.exm)}</span><br><span class="muted" style="font-weight:400">คำสำคัญ: ${esc(T(w))}${reading(w) ? ` (${esc(reading(w))})` : ""} = ${esc(w.m)}</span>`
          : `${verdict} · <b>${disp(w)}</b> = ${esc(w.m)}${formsLine(w)}<br><span style="font-weight:400">${esc(w.ex)} — ${esc(w.exm)}</span>`}${!ok && run.correction && (run.attempts[w.id] || 0) <= 3 ? `<br><span class="fb-note">✍️ คำนี้จะกลับมาให้แก้ตัวท้ายด่าน</span>` : ""}</div>
        <div style="height:12px"></div><button class="btn" id="nx">${run.i === n - 1 ? "ดูผล" : "ถัดไป"} <kbd>Enter</kbd></button>`;
      $("fb").querySelectorAll(".fb-sent [data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
      const nx = $("nx");
      setTimeout(() => nx.focus(), 50);
      nx.onclick = () => { run.i++; run.i < n ? go(renderTestQ, run) : go(renderTestResult, run); };
      autoNext(nx, run.i === n - 1 ? "ดูผล" : "ถัดไป");
    }, timed);
    if (run.i === n - 1 && n > 1 && !q.retry) banner("ข้อสุดท้าย! 💪", "last", 1100);
  }

  function renderTestResult(run) {
    screen = "result";
    const n = run.base, pass = run.correct >= run.need, s = run.stage;
    const fixedCount = run.qs.filter(q => q.retry).length;
    const diff = run.diffIdx != null ? RULES.difficulties[run.diffIdx] : RULES.difficulties[1];
    let body;
    if (pass) {
      const first = !state.passed[s.id];
      const stars = starsFor(run.correct, n);
      state.passed[s.id] = true; state.fails[s.id] = 0;
      if (!s.endless) state.stars[s.id] = Math.max(state.stars[s.id] || 0, stars);
      if (s.endless) state.endless = Math.max(state.endless || 0, s.k + 1);
      if (run.diffIdx != null) state.best[s.id] = Math.max(state.best[s.id] ?? -1, run.diffIdx);
      const lvBefore = level();
      const gained = (run.correct + (s.kind === "boss" ? 10 : 0)) * diff.xp * run.xpMul;
      state.xp += gained;
      save();
      const nextSi = s.endless ? -1 : run.si + 1 < STAGES.length ? run.si + 1 : -1;
      const arenaJustOpened = first && s.id === CASUAL_BOSS, rankedJustOpened = first && s.id === RANKED_BOSS;
      const worldJustOpened = first && !s.endless && s.kind === "boss" && nextSi >= 0;
      const endlessJustOpened = first && !s.endless && nextSi === -1;
      const nextEndless = s.endless ? s.k + 1 : endlessJustOpened ? 0 : -1;
      setTimeout(() => confetti(arenaJustOpened ? 140 : 70), 250);
      body = `
        <div class="narrow">
        <div class="card center result-card win"><div class="hero-rays"><div class="rays"></div>${Mascot.svg("win")}</div><div class="bubble result-bubble" id="rsay"></div>
          <div class="ribbon">${s.kind === "boss" ? "ชนะบอส! 👑" : "ผ่านด่าน! 🎉"}</div>
          <div class="bigstars">${starsHTML(stars)}</div>
          <div class="big"><span data-count="${run.correct}">${run.correct}</span>/${n}</div>${levelUpHTML(lvBefore)}
          <p class="muted">+<b data-count="${gained}">${gained}</b> XP${run.xpMul > 1 ? ` (ด่านยาก x${run.xpMul})` : ""}${diff.xp > 1 ? ` (โบนัสระดับ${diff.name} x${diff.xp})` : ""}${run.diffIdx != null ? ` · ผ่านระดับ ${diff.icon} ${diff.name}` : ""}</p>
          ${fixedCount ? `<p class="muted">✍️ แก้ตัวคำที่พลาด ${new Set(run.qs.filter(q => q.retry).map(q => q.word.id)).size} คำจนถูกแล้ว</p>` : ""}</div>
        ${arenaJustOpened ? `<div class="card unlock-card"><div class="unlock-ico">⚔️</div><h2>ปลดล็อกสนามดวล!</h2><p>ดวลแบบธรรมดากับผู้เล่นทุกคน และดวลกับเพื่อนได้แล้ว · ผ่านโลก 2 เพื่อปลดล็อกแรงค์</p></div>`
          : rankedJustOpened ? `<div class="card unlock-card"><div class="unlock-ico">🎯</div><h2>ปลดล็อกดวลแรงค์!</h2><p>จับคู่กับคนแต้มใกล้กัน ไต่ลีกและอันดับโลกได้แล้ว</p></div>` : ""}
        ${worldJustOpened ? `<div class="card unlock-card"><div class="unlock-ico">${WORLDS[s.wi + 1].icon}</div><h3>ปลดล็อกโลกใหม่: ${esc(WORLDS[s.wi + 1].title)}</h3></div>` : ""}
        ${arenaJustOpened || rankedJustOpened ? `<button class="btn violet" id="toarena">ไปสนามดวล ⚔️</button>` : ""}
        ${endlessJustOpened ? `<div class="card unlock-card"><div class="unlock-ico">♾️</div><h2>จบครบ ${STAGES.length} ด่าน!</h2><p>เปิดเส้นทางไม่รู้จบแล้ว ทบทวนคำทั้งหมดต่อได้ไม่มีที่สิ้นสุด</p></div>` : ""}
        ${nextSi >= 0 ? `<button class="btn" id="nextst">ด่านต่อไป: ${esc(STAGES[nextSi].title)} ${STAGES[nextSi].icon}</button>` : ""}
        ${nextEndless >= 0 ? `<button class="btn violet" id="nexte">ต่อเลย: ${esc(endlessStage(nextEndless).title)} ${endlessStage(nextEndless).icon}</button>` : ""}
        <button class="btn secondary" id="home">กลับแผนที่</button></div>`;
      app.innerHTML = hud() + body;
      if (nextSi >= 0) $("nextst").onclick = () => openStage(nextSi);
      if (nextEndless >= 0) $("nexte").onclick = () => go(startEndless, nextEndless, false);
      if ($("toarena")) $("toarena").onclick = () => go(renderArena);
      animateResult();
      later(() => mascotSay($("rsay"), stars === 3 ? "เพอร์เฟกต์! โมจิภูมิใจมาก 🥹" : s.kind === "boss" ? "ล้มบอสได้แล้ว! เก่งที่สุด 👑" : pick(["เยี่ยมเลย! ไปต่อกัน 🚀", "ผ่านแล้ว! คำพวกนี้เป็นของคุณแล้ว", "เก่งขึ้นทุกด่านเลยนะ ✨"])), 700);
    } else {
      const costs = diff.costsLife;
      if (costs) loseLife();
      state.fails[s.id] = (state.fails[s.id] || 0) + 1; save();
      const offerHint = state.fails[s.id] >= RULES.hintAfterFails;
      body = `
        <div class="narrow">
        <div class="card center result-card lose"><div class="raincloud" aria-hidden="true">🌧️</div>${Mascot.svg("lose")}<div class="bubble result-bubble" id="rsay"></div>${costs ? `<div class="bigheart break">💔</div>` : ""}<div class="big"><span data-count="${run.correct}">${run.correct}</span>/${n}</div><h2 class="sag">ยังไม่ผ่าน${costs ? " · เสีย 1 ชีวิต" : ""}</h2>
          <p class="muted">ต้องถูก ${run.need} ข้อ · ${costs ? "" : "ระดับง่ายไม่เสียชีวิต · "}ทวนคำที่พลาดก่อนแล้วลองใหม่ (โจทย์จะสุ่มใหม่)</p></div>
        <div class="card"><h3>ทวนคำที่พลาด</h3><ul class="missed">
          ${run.missed.map(w => `<li><button class="speak" style="width:40px;height:40px;font-size:18px" data-say="${esc(T(w))}">🔊</button><div><b>${disp(w)}</b> = ${esc(w.m)}${formsLine(w)}<br><span class="muted">${esc(w.ex)}</span></div></li>`).join("")}
        </ul></div>
        ${state.lives > 0 || !costs
          ? (offerHint ? `<p class="muted center">พลาดด่านนี้ ${state.fails[s.id]} ครั้งแล้ว ลองโหมดใบ้ไหม? (ตัดตัวเลือกผิด 2 ข้อ / บอกตัวอักษรแรก)</p><button class="btn" id="retryhint">ทวนแล้ว ลองใหม่ (โหมดใบ้ 💡)</button><button class="btn secondary" id="retry">ลองใหม่แบบปกติ</button>`
                       : `<button class="btn" id="retry">ทวนแล้ว ลองใหม่</button>`)
          : `<p class="center"><b>ชีวิตหมดแล้ว</b> · ทบทวนคำเพื่อแลกชีวิต หรือรอ <span data-regen>${regenText()}</span></p><button class="btn" id="review">💗 ทบทวนคำแลกชีวิต</button>`}
        <button class="btn secondary" id="home">กลับแผนที่</button></div>`;
      app.innerHTML = hud() + body;
      if (costs) flashHeart("lost");
      app.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
      const again = h => s.endless ? go(startEndless, s.k, h) : go(startTest, run.si, h);
      if ($("retry")) $("retry").onclick = () => again(false);
      if ($("retryhint")) $("retryhint").onclick = () => again(true);
      if ($("review")) $("review").onclick = () => go(startReview);
      animateResult();
      later(() => mascotSay($("rsay"), pick(["ฮือ… ไม่เป็นไรนะ ทวนคำข้างล่างแล้วลองใหม่ 💧", "เกือบแล้ว! อีกนิดเดียวเอง", "ล้มได้ก็ลุกได้ โมจิอยู่ข้าง ๆ นะ"])), 900);
    }
    bindBack();
    $("home").onclick = () => go(renderHome);
  }

  function renderNoLives() {
    screen = "nolives";
    app.innerHTML = `${hud()}<div class="narrow">
      <div class="card center">${Mascot.svg("lose")}<h2>ชีวิตหมดแล้ว</h2><p>ชีวิตจะฟื้นเอง <span data-regen>${regenText()}</span></p><p class="muted">หรือทบทวนคำที่เรียนไปแล้ว ถูก ${RULES.reviewNeed}/${RULES.reviewQuestions} ข้อได้ชีวิตคืน 1 ดวง</p></div>
      <button class="btn" id="review" ${learnedWords().length >= 4 ? "" : "disabled"}>💗 ทบทวนคำแลกชีวิต</button>
      <button class="btn secondary" id="home">กลับแผนที่</button></div>`;
    bindBack();
    $("review").onclick = () => go(startReview);
    $("home").onclick = () => go(renderHome);
  }

  // ---------- Review for a life ----------
  function startReview() {
    const missed = shuffle(state.missed.map(id => byId[id]).filter(Boolean));
    const rest = shuffle(learnedWords().filter(w => !state.missed.includes(w.id)));
    const words = [...missed, ...rest].slice(0, RULES.reviewQuestions);
    const types = ["meaning", "reverse", "listen", "type"];
    renderReviewQ({ qs: words.map(w => buildQ(w, pick(types))), i: 0, correct: 0 });
  }
  function renderReviewQ(run) {
    screen = "review";
    const q = run.qs[run.i], n = run.qs.length;
    app.innerHTML = `${hud()}<div class="narrow">
      <div class="row"><b>💗 ทบทวนแลกชีวิต</b><span class="spacer"></span><span class="muted">ถูก ${RULES.reviewNeed}/${n} ได้ +1 ชีวิต</span></div>
      <div class="row"><div class="progress"><i style="width:${run.i / n * 100}%"></i></div><span class="muted">${run.i + 1}/${n}</span></div>
      <div id="q">${questionHTML(q, { trap: state.missed.includes(q.word.id), seconds: secondsFor(q, 0.5) })}</div><div id="fb"></div></div>`;
    bindBack();
    bindQuestion($("q"), q, (ok, info) => {
      record(q.word.id, ok); if (ok) run.correct++; save();
      $("fb").innerHTML = `<div class="feedback ${ok ? "good" : "bad"}">${ok ? "ถูกต้อง!" : info.timeout ? "⏰ หมดเวลา" : "ยังไม่ถูก"} · <b>${disp(q.word)}</b> = ${esc(q.word.m)}</div><div style="height:12px"></div><button class="btn" id="nx">ถัดไป <kbd>Enter</kbd></button>`;
      const nx = $("nx"); setTimeout(() => nx.focus(), 50);
      nx.onclick = () => { run.i++; run.i < n ? go(renderReviewQ, run) : go(renderReviewResult, run); };
      autoNext(nx, "ถัดไป");
    }, { seconds: secondsFor(q, 0.5) });
  }
  function renderReviewResult(run) {
    screen = "result";
    const ok = run.correct >= RULES.reviewNeed;
    if (ok) gainLife();
    app.innerHTML = `${hud()}<div class="narrow">
      <div class="card center">${Mascot.svg(ok ? "win" : "hurt")}${ok ? `<div class="bigheart gain">❤️</div>` : ""}<div class="big">${run.correct}/${run.qs.length}</div>
      <h2>${ok ? "ได้ชีวิตคืน 1 ดวง!" : "ยังไม่พอ ลองอีกรอบนะ"}</h2></div>
      <button class="btn" id="again">ทบทวนอีกรอบ</button><button class="btn secondary" id="home">กลับแผนที่</button></div>`;
    if (ok) flashHeart("got");
    bindBack();
    $("again").onclick = () => go(startReview);
    $("home").onclick = () => go(renderHome);
  }

  // =====================================================================
  // Arena (unlocked after the basics world)
  // =====================================================================
  // Simulated players. They are bots and are always labelled as such in the UI.
  const BOT_NAMES = ["KaiLearns", "MeiMei88", "TomoRun", "Ploy.bkk", "LinhVN", "Arif_ID", "JinSoo", "Rafa.br", "Nami_JP", "Bao_HN", "Sora77", "Mali_CNX", "Dewi.sb", "Hyun_K", "Lucas.fr", "Aiko.o", "Pim_KKC", "Chen.L", "Rizal.ph", "Noor.my"];
  // Country codes (Windows doesn't draw flag emoji, so these render as small badges)
  const FLAGS = ["TH", "CN", "JP", "VN", "KR", "ID", "PH", "MY", "BR", "FR"];
  const cc = code => /^[A-Z]{2}$/.test(code) ? `<span class="cc cc-${code}">${code}</span>` : "";   // country codes come from other players' profiles
  function seeded(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const LADDER_BOTS = (() => {
    const r = seeded(2026);
    return Array.from({ length: 40 }, (_, i) => ({
      name: BOT_NAMES[i % BOT_NAMES.length] + (i >= BOT_NAMES.length ? "_" + (i - BOT_NAMES.length + 2) : ""),
      flag: FLAGS[Math.floor(r() * FLAGS.length)],
      rating: Math.round(840 + Math.pow(r(), 1.6) * 820),
      bot: true
    }));
  })();
  function makeOpponent() {
    const rating = Math.round(state.rating + rand(-70, 70));
    return { name: pick(BOT_NAMES), flag: pick(FLAGS), rating, bot: true };
  }
  const guardArena = () => { if (!arenaOpen()) { go(renderHome); return false; } return true; };

  // Online duel formats. Casual: any rating, middle-difficulty words, no rating change.
  // Ranked: matched by rating (window widens while waiting), words get harder with rank, rating moves.
  const FORMATS = {
    "1v1": { size: 2, name: "1 ต่อ 1", icon: "🧍⚔️🧍", desc: "ดวลตัวต่อตัว" },
    "2v2": { size: 4, name: "2 ต่อ 2", icon: "👥⚔️👥", desc: "ทีมละ 2 คน รวมคะแนนทีม" },
    "4v4": { size: 8, name: "4 ต่อ 4", icon: "👨‍👩‍👧‍👦⚔️", desc: "ทีมละ 4 คน รวมคะแนนทีม" },
    "ffa4": { size: 4, name: "4 คน แย่งที่ 1", icon: "👑", desc: "ตัวใครตัวมัน ชนะได้คนเดียว" }
  };
  const MODES = {
    casual: { name: "ธรรมดา", en: "Casual", icon: "⚔️", desc: "จับคู่กับทุกคน · โจทย์ระดับกลาง · ไม่คิดแต้มแรงค์" },
    ranked: { name: "แรงค์", en: "Ranked", icon: "🎯", desc: "จับคู่คนแต้มใกล้กัน · ยิ่งแรงค์สูงโจทย์ยิ่งยาก · ได้/เสียแต้ม" }
  };
  // same formula as room_difficulty() on the server (supabase/migration-002-duel-modes.sql)
  const roomDiff = (mode, r) => mode === "casual" ? 0.3 : clamp(0.4 + (r - 1000) / 900, 0.4, 1);
  const duelPick = () => {
    const p = state.duelPick || {};
    return { mode: MODES[p.mode] && (p.mode !== "ranked" || rankedOpen()) ? p.mode : "casual", format: FORMATS[p.format] ? p.format : "1v1" };
  };

  function renderArena() {
    if (!guardArena()) return;
    screen = "arena";
    syncRating();
    const lg = league(state.rating), nx = nextLeague(state.rating);
    const pct = nx ? (state.rating - lg.min) / (nx.min - lg.min) * 100 : 100;
    const pick = duelPick();
    app.innerHTML = `${hud()}
      <div class="narrow wide">
      <div class="card league-card">
        <div class="league-ico">${lg.icon}</div>
        <div style="flex:1"><div class="muted">ซีซั่น ${new Date().toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</div>
          <h2>ลีก${lg.name} · ${state.rating}</h2>
          <div class="progress"><i style="width:${clamp(pct, 0, 100)}%"></i></div>
          <div class="muted">${nx ? `อีก ${nx.min - state.rating} แต้มขึ้นลีก${nx.name} ${nx.icon}` : "ลีกสูงสุดแล้ว!"} · แต้มไม่ตกต่ำกว่า ${lg.floor}</div></div>
      </div>
      <div class="card duel-pick">
        <h3>🌐 ดวลออนไลน์กับผู้เล่นจริง</h3>
        <div class="dmodes">${Object.entries(MODES).map(([k, m]) => {
          const locked = k === "ranked" && !rankedOpen();
          return `<button class="dmode dm-${k} ${pick.mode === k ? "on" : ""} ${locked ? "locked" : ""}" data-mode="${k}"><span class="dm-ico">${locked ? "🔒" : m.icon}</span><b>${m.name} <small>${m.en}</small></b><span>${locked ? `ผ่านโลก 2 (รวมบอส) เพื่อปลดล็อก · ตอนนี้ ${worldProgress(1).join("/")} ด่าน` : m.desc}</span></button>`;
        }).join("")}</div>
        <div class="dformats">${Object.entries(FORMATS).map(([k, f]) => `<button class="dformat ${pick.format === k ? "on" : ""}" data-format="${k}"><span>${f.icon}</span><b>${f.name}</b><small>${f.desc}</small></button>`).join("")}</div>
        <p class="muted" id="pickinfo"></p>
        <button class="btn violet" id="findroom">ค้นหาคู่แข่ง 🔎</button>
      </div>
      <div class="modes two">
        <button class="mode m-local" id="local"><span class="mode-ico">👥</span><b>ดวลกับเพื่อนข้าง ๆ</b><span>2 คน เครื่องเดียว · แข่งกดให้ไวกว่า</span></button>
        <button class="mode m-board" id="board"><span class="mode-ico">🏆</span><b>ตารางอันดับ</b><span>ดูอันดับโลกและประเทศ</span></button>
      </div>
      <div class="card"><b>กติกาดวล</b>
        <p class="muted">ทุกคนเห็นโจทย์เดียวกัน ตอบถูกยิ่งไวยิ่งได้มาก (≤2 วิ = 5 ... ≤10 วิ = 1) ตอบผิดได้ 0 แต่คะแนนไม่ลด กดยืนยันแล้วเปลี่ยนไม่ได้
        · แบบทีม: รวมคะแนนทุกคนในทีม · แบบ 4 คน: คะแนนสูงสุดชนะคนเดียว · คะแนนเท่ากันดูเวลารวมในข้อที่ถูก
        · ถ้าผู้เล่นจริงไม่ครบในเวลารอ ระบบจะเติมบอท (มีป้าย BOT) ให้เล่นได้เลย — แรงค์จะคิดแต้มเฉพาะเมื่อมีผู้เล่นจริงอยู่คนละฝ่าย</p></div>
      </div>`;
    bindBack();
    const info = () => {
      const p = duelPick(), d = roomDiff(p.mode, state.rating);
      $("pickinfo").innerHTML = `${MODES[p.mode].icon} ${MODES[p.mode].name} · ${FORMATS[p.format].name} · ความยากโจทย์ <span class="pips">${pips(d)}</span>`
        + (online() ? "" : `<br>⚠️ ยังไม่ได้เชื่อมต่อเซิร์ฟเวอร์ ตอนนี้จะได้ดวล 1 ต่อ 1 กับบอทฝึกซ้อมแทน`);
    };
    const setPick = (k, v) => { state.duelPick = { ...duelPick(), [k]: v }; save(); app.querySelectorAll(`[data-${k}]`).forEach(b => b.classList.toggle("on", b.dataset[k] === v)); info(); };
    app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => {
      if (b.dataset.mode === "ranked" && !rankedOpen()) { bump(b, "nope"); return banner("🔒 ผ่านโลก 2 ก่อนนะ แล้วดวลแรงค์ได้เลย", "", 1600); }
      setPick("mode", b.dataset.mode);
    });
    app.querySelectorAll("[data-format]").forEach(b => b.onclick = () => setPick("format", b.dataset.format));
    info();
    $("findroom").onclick = () => { const p = duelPick(); go(findDuel, p.mode, p.format); };
    $("local").onclick = () => go(renderLocalSetup);
    $("board").onclick = () => go(renderLeaderboard, "world");
  }

  // ---------- Matchmaking ----------
  // Online: real players through Supabase rooms (bots fill the empty seats after a wait, always labelled).
  // Offline / not configured: a 1v1 practice bot straight away.
  const online = () => !!(window.Online && Online.enabled && Online.user);
  function findDuel(mode, format) {
    if (!guardArena()) return;
    if (mode === "ranked" && !rankedOpen()) mode = "casual";
    if (online()) return renderRoomSearch(mode || duelPick().mode, format || duelPick().format);
    renderMatchmaking();
  }
  function renderMatchmaking() {
    if (!guardArena()) return;
    screen = "matchmaking";
    const r = state.rating;
    app.innerHTML = `${hud()}
      <div class="narrow"><div class="card center mm">
        <div class="radar"><span class="ring"></span><span class="ring r2"></span><span class="ring r3"></span><span class="sweep"></span><div class="radar-m">${Mascot.svg("idle")}</div></div>
        <h2>กำลังค้นหาคู่แข่ง…</h2>
        <p class="muted">ช่วงแต้ม ${r - 100}–${r + 100} · <span id="mmtime">0:00</span></p>
        <button class="btn secondary" id="cancel">ยกเลิก</button>
      </div></div>`;
    bindBack(renderArena);
    $("cancel").onclick = () => go(renderArena);
    const t0 = Date.now();
    const iv = setInterval(() => { const e = $("mmtime"); if (e) e.textContent = mmss(Date.now() - t0); }, 250);
    onLeave(() => clearInterval(iv));
    later(() => go(renderMatchFound, makeOpponent()), rand(...RULES.searchSeconds) * 1000);
  }

  const seatName = (p, me) => p.user_id === me ? "คุณ" : esc(p.name) + (p.user_id ? "" : ` <span class="botbadge">BOT</span>`);
  function seatHTML(p, me) {
    if (!p) return `<div class="seat empty"><span class="seat-ico">⏳</span><span>รอผู้เล่น…</span></div>`;
    return `<div class="seat ${p.user_id === me ? "me" : ""} ${p.user_id ? "" : "bot"}">${Mascot.svg("idle", p.user_id === me ? "player" : "bot")}
      <b>${cc(p.flag)} ${seatName(p, me)}</b><span class="mini-rating">${league(p.rating).icon} ${p.rating}</span></div>`;
  }

  function renderRoomSearch(mode, format) {
    screen = "matchmaking";
    const F = FORMATS[format], M = MODES[mode], me = Online.user.id;
    app.innerHTML = `${hud()}
      <div class="narrow wide"><div class="card center mm lobby">
        <h2>🌐 กำลังหาผู้เล่นจริง…</h2>
        <p class="muted">${M.icon} ${M.name} · ${F.name} · ${ccB(LANG().cc)} ${LANG().name} · <span id="mmtime">0:00</span></p>
        <div class="slots s${F.size}" id="slots">${Array.from({ length: F.size }, (_, i) => seatHTML(i === 0 ? { user_id: me, name: "คุณ", flag: "TH", rating: state.rating } : null, me)).join("")}</div>
        <p class="muted" id="mmwin"></p>
        <p class="muted" id="mmnote">กำลังเชื่อมต่อ…</p>
        <button class="btn secondary" id="cancel">ยกเลิก</button>
      </div></div>`;
    bindBack(renderArena);
    $("cancel").onclick = () => go(renderArena);
    const t0 = Date.now();
    let roomId = null, watch = null, done = false, last = null;
    const show = s => {
      last = s;
      const el = $("slots"); if (!el) return;
      const bySlot = {}; s.players.forEach(p => bySlot[p.slot] = p);
      // you first, then everyone else in seat order
      const seats = [...s.players.filter(p => p.user_id === me), ...Array.from({ length: s.room.size }, (_, i) => bySlot[i]).filter(p => !p || p.user_id !== me)];
      // redraw only when a seat changes: a redraw restarts the seats' fade-in, and the countdown calls this twice a second
      const html = seats.map(p => seatHTML(p, me)).join("");
      if (html !== el.dataset.html) { el.dataset.html = html; el.innerHTML = html; }
      const real = s.players.filter(p => p.user_id).length;
      const wait = Math.max(0, new Date(s.room.fill_at).getTime() - Online.now());
      $("mmnote").textContent = s.room.status === "waiting"
        ? `มีผู้เล่นจริง ${real}/${s.room.size} คน · ถ้าไม่ครบ จะเติมบอทใน ${mmss(wait)}`
        : "ครบแล้ว! กำลังเริ่ม…";
    };
    const tickUI = () => {
      const e = $("mmtime"); if (e) e.textContent = mmss(Date.now() - t0);
      const w = $("mmwin");
      if (w && last) w.textContent = mode === "ranked"
        ? `จับคู่ช่วงแต้ม ±${Math.min(400, 100 + 10 * Math.floor((Online.now() - new Date(last.room.created_at).getTime()) / 1000))} (กว้างขึ้นเรื่อย ๆ ระหว่างรอ)`
        : "โหมดธรรมดา: จับคู่ได้ทุกระดับแต้ม";
      if (last && last.room.status === "waiting") show(last);
    };
    const attach = id => {
      if (watch) watch.stop();
      roomId = id;
      watch = Online.watchRoom(id, s => {
        if (done) return;
        if (s.room.status === "active") { done = true; return go(startRoomMatch, s); }
        show(s);
      });
    };
    const iv = setInterval(tickUI, 500);
    // ticks drive the server: merging lobbies, filling bots after the wait
    const tk = setInterval(() => {
      if (!roomId || done) return;
      Online.tickRoom(roomId).then(r => { if (done || !r) return; if (r.id !== roomId) attach(r.id); else if (r.status === "active") watch.pull(); }).catch(e => console.warn(e));
    }, 1000);
    onLeave(() => { clearInterval(iv); clearInterval(tk); if (watch) watch.stop(); if (!done && roomId) Online.leaveRoom(roomId); });
    Online.findRoom(state.lang, mode, format).then(r => {
      if (screen !== "matchmaking") { Online.leaveRoom(r.id); return; }
      attach(r.id);
    }).catch(e => {
      console.warn(e);
      const n = $("mmnote"); if (n) n.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ จับคู่ 1 ต่อ 1 กับบอทฝึกซ้อมแทน";
      later(() => { done = true; go(renderMatchFound, makeOpponent(), "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ จึงจับคู่กับบอทฝึกซ้อมแทน"); }, 1500);
    });
  }

  // ---------- Live online match (server keeps the score and the clock) ----------
  const teamScore = (run, team) => run.players.filter(p => p.team === team).reduce((t, p) => t + p.score, 0);
  function startRoomMatch(s) {
    screen = "duel";
    const me = Online.user.id, mine = s.players.find(p => p.user_id === me);
    const run = { room: s.room, players: s.players, me: mine, ffa: s.room.format === "ffa4", solo: s.room.format === "1v1",
      shown: -1, finished: false, combo: 0, hasBots: s.players.some(p => !p.user_id) };
    const r = s.room, opps = s.players.filter(p => p.team !== mine.team), mates = s.players.filter(p => p.team === mine.team);
    const rowHTML = p => `<li class="rp ${p.user_id === me ? "me" : ""}" data-slot="${p.slot}"><span class="nm">${cc(p.flag)} ${seatName(p, me)}</span><b class="rs">${p.score}</b><span class="st">เชื่อมต่อแล้ว</span></li>`;
    let board;
    if (run.ffa) {
      board = `<div class="ffa">${s.players.map(p => `<div class="ffa-p ${p.user_id === me ? "me" : ""}" data-slot="${p.slot}">${Mascot.svg("idle", p.user_id === me ? "player" : "bot")}
        <div class="who">${cc(p.flag)} ${seatName(p, me)}</div><div class="score">${p.score}</div><div class="muted st">พร้อม</div></div>`).join("")}</div>`;
    } else {
      const o = opps[0];
      board = `<div class="arena">
        <div class="fighter" id="fme"><div class="who">${run.solo ? "คุณ" : "ทีมคุณ"}</div>${Mascot.svg("idle", "player")}<div class="score" id="sme">0</div><div class="muted" id="mestat"></div></div>
        <div class="vs">VS</div>
        <div class="fighter" id="fbot"><div class="who">${run.solo ? `${cc(o.flag)} ${seatName(o, me)} <span class="mini-rating">${league(o.rating).icon} ${o.rating}</span>` : "ทีมคู่แข่ง"}</div>${Mascot.svg("idle", "bot")}<div class="score" id="sopp">0</div><div class="muted" id="botstat">${run.solo ? "เชื่อมต่อแล้ว" : ""}</div></div>
      </div>
      ${run.solo ? "" : `<div class="roster"><ul class="mine">${mates.map(rowHTML).join("")}</ul><ul class="opp">${opps.map(rowHTML).join("")}</ul></div>`}`;
    }
    app.innerHTML = `
      <div class="narrow ${run.ffa || !run.solo ? "wide" : ""}">
      <header class="hud"><button class="back" id="back" aria-label="ออกจากแมตช์">✕</button><b id="qnum">เตรียมตัว…</b><span class="spacer"></span>
        <span class="chip">${MODES[r.mode].icon} ${MODES[r.mode].name} · ${FORMATS[r.format].name}</span><span class="chip pipchip" title="ความยากโจทย์">${pips(r.difficulty || 0.3)}</span></header>
      ${board}
      <div class="timer"><i id="bar"></i></div>
      <div class="ladder" id="ladder">${RULES.ladder.map(([s, p]) => `<span data-p="${p}">+${p} ≤${s}วิ</span>`).join("")}</div>
      <div id="q"><div class="card center"><p class="muted">ครบ ${r.size} คนแล้ว!${run.hasBots ? " (บางที่นั่งเป็นบอท)" : ""}</p><div class="count" id="count">…</div></div></div></div>`;
    const backBtn = $("back");
    backBtn.onclick = async () => {
      if (!await ask(r.mode === "ranked" && r.rated ? "ออกจากแมตช์? จะนับเป็นแพ้และเสียแต้มแรงค์" : "ออกจากแมตช์?", "ออก") || !backBtn.isConnected || run.finished) return;
      run.finished = true;
      Online.leaveRoom(r.id).finally(() => go(renderArena));
    };
    const watch = Online.watchRoom(r.id, ns => roomUpdate(run, ns));
    // bots only answer when someone nudges the server, so tick while they're seated
    run.botIv = run.hasBots ? setInterval(() => { if (!run.finished && run.room.status === "active") Online.tickRoom(r.id).catch(() => {}); }, 900) : null;
    onLeave(() => { watch.stop(); cancelAnimationFrame(run.raf); clearInterval(run.tickIv); clearInterval(run.countIv); clearInterval(run.botIv); });
    roomUpdate(run, s);
  }

  // where a player's live status goes on screen
  function statusEl(run, p) {
    if (run.ffa) return app.querySelector(`.ffa-p[data-slot="${p.slot}"] .st`);
    if (run.solo) return $(p.slot === run.me.slot ? "mestat" : "botstat");
    return app.querySelector(`.rp[data-slot="${p.slot}"] .st`);
  }
  function setScore(el, v) { if (el && el.textContent !== String(v)) { el.textContent = v; bump(el); } }

  function roomUpdate(run, s) {
    if (run.finished) return;
    run.room = s.room; run.players = s.players;
    run.me = s.players.find(p => p.slot === run.me.slot) || run.me;
    if (s.room.status === "cancelled") return go(renderArena);
    if (run.ffa) s.players.forEach(p => setScore(app.querySelector(`.ffa-p[data-slot="${p.slot}"] .score`), p.score));
    else {
      setScore($("sme"), teamScore(run, run.me.team));
      setScore($("sopp"), s.players.filter(p => p.team !== run.me.team).reduce((t, p) => t + p.score, 0));
      if (!run.solo) s.players.forEach(p => setScore(app.querySelector(`.rp[data-slot="${p.slot}"] .rs`), p.score));
    }
    if (run.shown >= 0) s.players.forEach(p => {
      if (p.slot === run.me.slot) return;
      const el = statusEl(run, p);
      if (el && p.ans >= run.shown && el.dataset.q !== String(run.shown)) { el.dataset.q = run.shown; el.textContent = p.left_at ? "ออกไปแล้ว" : "ตอบแล้ว!"; }
    });
    const nm = s.room;
    if (nm.status === "done") {
      run.finished = true;
      cancelAnimationFrame(run.raf); clearInterval(run.tickIv); clearInterval(run.botIv);
      revealRoom(run, run.shown).finally(() => later(() => finishRoom(run), 1800));
      return;
    }
    if (nm.status === "active" && nm.current_q !== run.shown) {
      const prev = run.shown;
      run.shown = nm.current_q;
      cancelAnimationFrame(run.raf); clearInterval(run.tickIv);
      if (prev >= 0) revealRoom(run, prev);
      const at = new Date(nm.q_started_at).getTime();
      if (prev < 0) {   // countdown before the first question
        clearInterval(run.countIv);
        run.countIv = setInterval(() => { const c = $("count"); if (c) c.textContent = Math.max(1, Math.ceil((at - Online.now()) / 1000)); }, 200);
      }
      const qi = nm.current_q;
      later(() => { clearInterval(run.countIv); if (run.shown === qi && !run.finished) showRoomQ(run, qi); }, Math.max(0, at - Online.now()));
    }
  }

  function showRoomQ(run, qi) {
    const Q = run.room.questions[qi];
    const word = byId[Q.t], opts = Q.c.map(id => byId[id]);
    if (!word || opts.some(o => !o)) { console.warn("unknown word id in match", Q); return; }
    const val = Q.type === "meaning" ? (w => w.m) : T;
    // harder rooms hide the pinyin / kana reading (server sets py)
    const q = { word, type: Q.type, answer: val(word), choices: opts.map(val), choiceWords: opts, removed: [], showPy: Q.py !== false, typeHint: false };
    $("qnum").textContent = `ข้อ ${qi + 1}/${run.room.questions.length}`;
    if (qi === run.room.questions.length - 1) banner("ข้อสุดท้าย! ⚡", "last", 1000);
    run.players.forEach(p => { const el = statusEl(run, p); if (el && p.slot !== run.me.slot) { el.textContent = p.left_at ? "ออกไปแล้ว" : "กำลังคิด…"; delete el.dataset.q; } });
    const mst = statusEl(run, run.me); if (mst) mst.textContent = "";
    const box = $("q");
    box.className = ""; void box.offsetWidth; box.className = "q-in";
    box.innerHTML = questionHTML(q); box.dataset.q = qi;
    box.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    if (q.type === "listen" || q.type === "meaning") setTimeout(() => speak(T(word)), 200);
    // select first (can change), then confirm; the server times the moment you confirm
    let answered = false, selected = -1;
    const confirmBtn = box.querySelector("#confirm");
    const myStat = t => { const el = statusEl(run, run.me); if (el) el.textContent = t; };
    const select = i => {
      if (answered || run.shown !== qi || run.finished) return;
      const b = box.querySelector(`.choice[data-i="${i}"]`); if (!b) return;
      selected = i;
      box.querySelectorAll(".choice").forEach(x => x.classList.toggle("selected", x === b));
      confirmBtn.disabled = false; confirmBtn.innerHTML = `ยืนยันคำตอบ ✓ <kbd>Enter</kbd>`;
      bump(confirmBtn, "ready");
    };
    const send = async () => {
      if (answered || selected < 0 || run.shown !== qi || run.finished) return;
      answered = true;
      const b = box.querySelector(`.choice[data-i="${selected}"]`);
      b.classList.add("picked");
      box.querySelectorAll(".choice").forEach(x => x.disabled = true);
      confirmBtn.disabled = true; confirmBtn.textContent = "ส่งคำตอบแล้ว…";
      try {
        const a = await Online.submitRoom(run.room.id, qi, opts[selected].id);
        b.classList.add(a.correct ? "correct" : "wrong");
        if (a.correct) { burst(b, 8); SFX.correct(); } else { edgeFlash("bad"); SFX.wrong(); }
        confirmBtn.textContent = a.correct ? "ถูกต้อง ✓" : "ยังไม่ถูก";
        if (navigator.vibrate) navigator.vibrate(a.correct ? 25 : [60, 40, 60]);
        myStat(a.correct ? `ถูก ${a.elapsed.toFixed(1)} วิ` : "ผิด");
      } catch (e) { myStat("ส่งไม่ทัน"); confirmBtn.textContent = "ส่งไม่ทัน"; }
    };
    box.querySelectorAll(".choice").forEach(b => b.onclick = () => select(+b.dataset.i));
    confirmBtn.onclick = send;
    onKeys(e => {
      if (run.shown !== qi) return;
      if (/^[1-4]$/.test(e.key)) select(+e.key - 1);
      else if (e.key === "Enter" && selected >= 0) { e.preventDefault(); send(); }
    });
    // timer on the server's clock; after the deadline, nudge the server so a silent player can't stall the game
    const start = new Date(run.room.q_started_at).getTime();
    const bar = $("bar"), ladderEls = [...document.querySelectorAll("#ladder span")];
    const tick = () => {
      if (run.shown !== qi || run.finished) return;
      const el = (Online.now() - start) / 1000;
      bar.style.transform = `scaleX(${clamp(1 - el / RULES.duelSeconds, 0, 1)})`;
      ladderEls.forEach(s => s.classList.toggle("on", +s.dataset.p === pointsFor(el) && !answered));
      bar.parentElement.classList.toggle("danger", el >= RULES.duelSeconds - 3 && !answered);
      // a selected-but-unconfirmed answer is sent just before the server closes the question
      if (!answered && selected >= 0 && el >= RULES.duelSeconds - 0.3) send();
      if (el >= RULES.duelSeconds + 0.6) {
        bar.parentElement.classList.remove("danger");
        if (!answered) { answered = true; box.querySelectorAll(".choice").forEach(x => x.disabled = true); confirmBtn.disabled = true; confirmBtn.textContent = "⏰ หมดเวลา"; myStat("หมดเวลา"); }
        clearInterval(run.tickIv);
        run.tickIv = setInterval(() => { if (run.room.current_q === qi && run.room.status === "active") Online.tickRoom(run.room.id).catch(() => {}); else clearInterval(run.tickIv); }, 1500);
        Online.tickRoom(run.room.id).catch(() => {});
        return;
      }
      run.raf = requestAnimationFrame(tick);
    };
    run.raf = requestAnimationFrame(tick);
  }

  // After a question closes every answer becomes visible: show hits, combos and the right answer.
  async function revealRoom(run, qi) {
    if (qi < 0) return;
    let rows = [];
    try { rows = await Online.roomAnswers(run.room.id, qi); } catch (e) { return; }
    const Q = run.room.questions[qi], bySlot = {};
    rows.forEach(a => bySlot[a.slot] = a);
    const mine = bySlot[run.me.slot], mp = mine ? mine.points : 0;
    const label = a => a ? (a.correct ? `ถูก ${a.elapsed.toFixed(1)} วิ (+${a.points})` : a.elapsed >= RULES.duelSeconds ? "หมดเวลา" : "ผิด") : "ไม่ได้ตอบ";
    run.players.forEach(p => { if (p.slot === run.me.slot) return; const el = statusEl(run, p); if (el) el.textContent = p.left_at ? "ออกไปแล้ว" : label(bySlot[p.slot]); });
    let meEl;
    if (run.ffa) {
      run.players.forEach(p => { const card = app.querySelector(`.ffa-p[data-slot="${p.slot}"]`); const a = bySlot[p.slot]; if (card) showHit(card, a ? a.points : 0, { t: a ? a.elapsed : RULES.duelSeconds }); });
      meEl = app.querySelector(`.ffa-p[data-slot="${run.me.slot}"]`);
    } else {
      meEl = $("fme"); const opEl = $("fbot");
      if (!meEl) return;
      const side = mineSide => run.players.filter(p => (p.team === run.me.team) === mineSide).reduce((t, p) => t + (bySlot[p.slot] ? bySlot[p.slot].points : 0), 0);
      const mySide = run.solo ? mp : side(true), opSide = side(false);
      showHit(meEl, mySide, { t: mine ? mine.elapsed : RULES.duelSeconds });
      showHit(opEl, opSide, { t: RULES.duelSeconds });
      if (run.solo) { if (mp === 5 && opSide < 5) knock(opEl, 350); if (opSide === 5 && mp < 5) knock(meEl, 350); }
      else if (mySide !== opSide) knock(mySide > opSide ? opEl : meEl, 350);
    }
    if (!meEl) return;
    run.combo = mp === 5 ? run.combo + 1 : 0;
    if (run.combo >= 2) { const c = document.createElement("div"); c.className = "combo"; c.textContent = `🔥 คอมโบ x${run.combo}!`; meEl.appendChild(c); }
    if (isFireStep(run.combo)) fireStreak(run.combo);
    const w = byId[Q.t];
    if (w) { record(w.id, !!(mine && mine.correct)); save(); }
    // mark the right choice on the question still on screen
    const box = $("q");
    if (box && box.dataset.q === String(qi)) box.querySelectorAll(".choice").forEach((b, i) => { b.disabled = true; if (Q.c[i] === Q.t) b.classList.add("correct"); });
    if (box && w && !box.querySelector(".feedback")) {
      const f = document.createElement("div");
      f.className = "feedback " + (mine && mine.correct ? "good" : "bad");
      f.innerHTML = `<b>${disp(w)}</b> = ${esc(w.m)}`;
      box.appendChild(f);
    }
  }

  function finishRoom(run) {
    go(() => {
      screen = "result";
      const r = run.room, meId = Online.user.id, me = run.players.find(p => p.user_id === meId) || run.me;
      let result;   // 1 win, 0.5 draw, 0 loss
      if (run.ffa) result = me.place === 1 ? 1 : 0;
      else result = r.winner_team == null ? 0.5 : r.winner_team === me.team ? 1 : 0;
      const before = state.rating, delta = r.rated ? (me.delta || 0) : 0;
      state.rating = before + delta;
      const lvBefore = level();
      state.xp += me.score;
      state.duels[result === 1 ? "w" : result === 0 ? "l" : "d"]++;
      save(); syncRating();
      if (result === 1) setTimeout(() => confetti(90), 250);
      const lgBefore = league(before), lgAfter = league(state.rating);
      const pl = p => `${cc(p.flag)} ${seatName(p, meId)}`;
      let body, title;
      if (run.ffa) {
        const order = run.players.slice().sort((a, b) => (a.place || 9) - (b.place || 9));
        title = me.place === 1 ? "ที่ 1! ชนะทั้งห้อง 👑" : `ได้ที่ ${me.place}`;
        body = `<ol class="board podium">${order.map(p => `<li class="${p.user_id === meId ? "me" : ""} ${p.place <= 3 ? "top" + p.place : ""}"><span class="rank">${["🥇", "🥈", "🥉", "4"][p.place - 1] || p.place}</span><span class="nm">${pl(p)}</span><span class="spacer"></span><span class="muted">ถูก ${p.correct}</span><b data-count="${p.score}">${p.score}</b></li>`).join("")}</ol>`;
      } else {
        const my = teamScore(run, me.team), op = run.players.filter(p => p.team !== me.team).reduce((t, p) => t + p.score, 0);
        const o = run.players.find(p => p.team !== me.team);
        title = result === 1 ? (run.solo ? "ชนะ! 🏆" : "ทีมคุณชนะ! 🏆") : result === 0 ? "แพ้ ไว้แก้มือนะ" : "เสมอ";
        const list = team => `<ul class="board">${run.players.filter(p => p.team === team).sort((a, b) => b.score - a.score).map(p => `<li class="${p.user_id === meId ? "me" : ""}"><span class="nm">${pl(p)}</span><span class="spacer"></span><span class="muted">ถูก ${p.correct}</span><b>${p.score}</b></li>`).join("")}</ul>`;
        body = `<div class="arena">
            <div class="fighter ${result === 1 ? "champ" : ""}"><div class="who">${run.solo ? "คุณ" : "ทีมคุณ"}</div>${Mascot.svg(result === 1 ? "win" : result === 0 ? "lose" : "idle", "player")}<div class="score" data-count="${my}">${my}</div></div>
            <div class="vs">VS</div>
            <div class="fighter ${result === 0 ? "champ" : ""}"><div class="who">${run.solo ? pl(o) : "ทีมคู่แข่ง"}</div>${Mascot.svg(result === 0 ? "win" : result === 1 ? "lose" : "idle", "bot")}<div class="score" data-count="${op}">${op}</div></div>
          </div>${run.solo ? "" : `<div class="roster">${list(me.team)}${list(1 - me.team)}</div>`}`;
      }
      const ratingLine = r.rated
        ? `<p class="rating-change ${delta >= 0 ? "up" : "down"}">แต้มแรงค์ ${before} → <b>${state.rating}</b> (${delta >= 0 ? "+" : ""}${delta})</p>
           ${lgAfter !== lgBefore ? `<div class="levelup">${lgAfter.min > lgBefore.min ? "เลื่อนขึ้น" : "ย้ายไป"}ลีก${lgAfter.name} ${lgAfter.icon}</div>` : ""}`
        : `<p class="muted">${r.mode === "casual" ? "โหมดธรรมดา ไม่คิดแต้มแรงค์" : "แมตช์นี้ไม่มีผู้เล่นจริงอยู่ฝั่งตรงข้าม (เป็นบอท) จึงไม่คิดแต้มแรงค์"}</p>`;
      app.innerHTML = `${hud()}
        <div class="narrow ${run.solo ? "" : "wide"}">
        <div class="card center">
          ${body}
          <h2 class="stamp ${result === 1 ? "win" : result === 0 ? "lose" : "draw"}">${title}</h2>${levelUpHTML(lvBefore)}
          ${ratingLine}
          <p class="muted">${MODES[r.mode].icon} ${MODES[r.mode].name} · ${FORMATS[r.format].name} · ความยาก <span class="pips">${pips(r.difficulty || 0.3)}</span> · คะแนนและเวลาตัดสินโดยเซิร์ฟเวอร์ · +${me.score} XP</p>
        </div>
        <button class="btn violet" id="again">เล่นอีกรอบ (${MODES[r.mode].name} · ${FORMATS[r.format].name}) 🔎</button>
        <button class="btn secondary" id="arena">กลับสนามดวล</button></div>`;
      bindBack(renderArena);
      $("again").onclick = () => go(findDuel, r.mode, r.format);
      $("arena").onclick = () => go(renderArena);
      animateResult();
    });
  }

  // keep the local rating in step with the server's (per learning language)
  function syncRating() {
    if (!online()) return;
    const lang = state.lang;
    Online.myRating(lang).then(r => { if (r && state.lang === lang && r.rating !== state.rating) { state.rating = r.rating; save(); } }).catch(() => {});
  }

  function renderMatchFound(opp, note) {
    screen = "found";
    app.innerHTML = `${hud()}
      <div class="narrow wide">
      <div class="vs-splash">
        <div class="vs-card me">${Mascot.svg("idle", "player")}<b>คุณ</b><span>${league(state.rating).icon} ${state.rating}</span></div>
        <div class="vs-big">VS</div>
        <div class="vs-card opp">${Mascot.svg("idle", "bot")}<b>${cc(opp.flag)} ${esc(opp.name)} <span class="botbadge">BOT</span></b><span>${league(opp.rating).icon} ${opp.rating}</span></div>
      </div>
      <div class="count" id="count">3</div>
      <p class="muted center">${esc(note || "โหมดออฟไลน์: คู่แข่งเป็นบอทฝึกซ้อมที่จับคู่ตามแต้มของคุณ")}</p></div>`;
    bindBack(renderArena);
    let c = 3;
    const step = () => {
      c--;
      const el = $("count"); if (!el) return;
      if (c > 0) { el.textContent = c; bump(el, "tick"); later(step, 800); }
      else { el.textContent = "เริ่ม!"; el.classList.add("go"); bump(el, "tick"); later(() => go(startDuel, opp), 600); }
    };
    later(step, 900);
  }

  // ---------- Leaderboard ----------
  function renderOnlineBoard(tab) {
    screen = "board";
    app.innerHTML = `${hud()}
      <div class="narrow">
      <h2>🏆 ตารางอันดับ <span class="chip">🌐 ผู้เล่นจริง</span></h2>
      <div class="tabs"><button class="tab ${tab === "world" ? "on" : ""}" id="tw">🌏 โลก</button><button class="tab ${tab === "th" ? "on" : ""}" id="tt">ประเทศไทย</button></div>
      <div class="card" id="boardcard"><p class="muted">กำลังโหลดอันดับ…</p></div>
      <button class="btn violet" id="play">ดวลแรงค์เพื่อไต่อันดับ 🎯</button></div>`;
    bindBack(renderArena);
    $("tw").onclick = () => go(renderLeaderboard, "world");
    $("tt").onclick = () => go(renderLeaderboard, "th");
    $("play").onclick = () => go(findDuel, "ranked");
    const lang = state.lang;
    Promise.all([Online.leaderboard(lang, tab === "th" ? "TH" : null), Online.myRank(lang)]).then(([rows, rank]) => {
      const card = $("boardcard"); if (!card || screen !== "board") return;
      const meId = Online.user.id;
      const list = rows.map((r, i) => `<li class="${r.id === meId ? "me" : ""} ${i < 3 ? "top" + (i + 1) : ""}"><span class="rank">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>${cc(r.flag)}<span class="nm">${esc(r.name)}${r.id === meId ? " (คุณ)" : ""}</span><span class="spacer"></span><span>${league(r.rating).icon}</span><b>${r.rating}</b></li>`).join("");
      card.innerHTML = `<p class="muted">อันดับโลกของคุณ: <b>#${rank}</b> · ${ccB(LANG().cc)} ${LANG().name} · ${state.rating} แต้ม</p>
        ${rows.length ? `<ol class="board">${list}</ol>` : `<p>ยังไม่มีใครในตารางนี้ ดวลชนะคนแรกเพื่อขึ้นอันดับ 1!</p>`}`;
    }).catch(e => { console.warn(e); const card = $("boardcard"); if (card) card.innerHTML = `<p class="muted">โหลดอันดับไม่ได้ ลองใหม่อีกครั้ง</p>`; });
  }
  function renderLeaderboard(tab) {
    if (!guardArena()) return;
    if (online()) return renderOnlineBoard(tab);
    screen = "board";
    const me = { name: "คุณ", flag: "TH", rating: state.rating, me: true };
    let rows = [...LADDER_BOTS, me];
    if (tab === "th") rows = rows.filter(r => r.flag === "TH");
    rows.sort((a, b) => b.rating - a.rating);
    const myRank = rows.findIndex(r => r.me);
    const show = new Set([...rows.keys()].filter(i => i < 10 || Math.abs(i - myRank) <= 2));
    let html = "", gap = false;
    rows.forEach((r, i) => {
      if (!show.has(i)) { if (!gap) { html += `<li class="gap">⋯</li>`; gap = true; } return; }
      gap = false;
      html += `<li class="${r.me ? "me" : ""} ${i < 3 ? "top" + (i + 1) : ""}"><span class="rank">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>${cc(r.flag)}<span class="nm">${esc(r.name)}${r.bot ? ` <span class="botbadge">BOT</span>` : ""}</span><span class="spacer"></span><span>${league(r.rating).icon}</span><b>${r.rating}</b></li>`;
    });
    app.innerHTML = `${hud()}
      <div class="narrow">
      <h2>🏆 ตารางอันดับ</h2>
      <div class="tabs"><button class="tab ${tab === "world" ? "on" : ""}" id="tw">🌏 โลก</button><button class="tab ${tab === "th" ? "on" : ""}" id="tt">ประเทศไทย</button></div>
      <div class="card"><p class="muted">อันดับของคุณ: <b>#${myRank + 1}</b> จาก ${rows.length} · แยกอันดับตามภาษาที่เรียน (${ccB(LANG().cc)} ${LANG().name})</p><ol class="board">${html}</ol></div>
      <p class="muted center">ช่วงทดสอบ: ผู้เล่นอื่นในตารางเป็นบอทจำลอง จนกว่าจะมีเซิร์ฟเวอร์ออนไลน์</p>
      <button class="btn violet" id="play">ดวลแรงค์เพื่อไต่อันดับ 🎯</button></div>`;
    bindBack(renderArena);
    $("tw").onclick = () => go(renderLeaderboard, "world");
    $("tt").onclick = () => go(renderLeaderboard, "th");
    $("play").onclick = () => go(findDuel, "ranked");
  }

  // ---------- Ranked speed duel ----------
  const pointsFor = sec => { for (const [lim, p] of RULES.ladder) if (sec <= lim) return p; return 0; };

  function duelQuestions() {
    const pool = passedWords();
    const traps = shuffle(pool.filter(w => state.missed.includes(w.id))).slice(0, 3);
    const others = shuffle(pool.filter(w => !traps.includes(w)));
    const words = shuffle([...traps, ...others].slice(0, RULES.duelQuestions));
    return { words, traps: traps.map(w => w.id) };
  }

  function startDuel(opp) {
    const { words, traps } = duelQuestions();
    const types = shuffle(["meaning", "meaning", "meaning", "meaning", "reverse", "reverse", "reverse", "type", "type", "type"]);
    const qs = words.map((w, i) => buildQ(w, types[i % types.length]));
    const bot = {
      ...opp,
      acc: clamp(0.55 + (opp.rating - 900) / 1000, 0.5, 0.93),
      speed: clamp(1.25 - (opp.rating - 900) / 800, 0.55, 1.3) // lower = faster
    };
    renderDuelQ({ qs, i: 0, me: 0, bot: 0, meTime: 0, botTime: 0, meCorrect: 0, opp: bot, trapIds: traps, combo: 0 });
  }

  function renderDuelQ(run) {
    screen = "duel";
    const q = run.qs[run.i], n = run.qs.length, limit = RULES.duelSeconds;
    const isTrap = run.trapIds.includes(q.word.id);
    app.innerHTML = `
      <div class="narrow">
      <header class="hud"><button class="back" id="back" aria-label="ยอมแพ้">✕</button><b>ข้อ ${run.i + 1}/${n}</b><span class="spacer"></span><span class="chip">${league(state.rating).icon} ${state.rating}</span></header>
      <div class="arena">
        <div class="fighter" id="fme"><div class="who">คุณ</div>${Mascot.svg("idle", "player")}<div class="score">${run.me}</div></div>
        <div class="vs">VS</div>
        <div class="fighter" id="fbot"><div class="who">${cc(run.opp.flag)} ${esc(run.opp.name)} <span class="botbadge">BOT</span></div>${Mascot.svg("idle", "bot")}<div class="score">${run.bot}</div><div class="muted" id="botstat">กำลังคิด…</div></div>
      </div>
      <div class="timer"><i id="bar"></i></div>
      <div class="ladder" id="ladder">${RULES.ladder.map(([s, p]) => `<span data-p="${p}">+${p} ≤${s}วิ</span>`).join("")}</div>
      <div id="q" class="q-in">${questionHTML(q, { trap: isTrap })}</div></div>`;
    const backBtn = $("back");
    backBtn.onclick = async () => { if (await ask("ออกจากดวล? จะนับเป็นแพ้", "ออก") && backBtn.isConnected) finishDuel(run, true); };

    const meEl = $("fme"), botEl = $("fbot");
    const bar = $("bar"), ladderEls = [...document.querySelectorAll("#ladder span")];
    // Timer starts when the question is on screen. A server would stamp this time in the real version.
    const t0 = performance.now();
    let meRes = null, botRes = null, ended = false, raf;

    // Bot decides its answer time and correctness up front (typing takes longer).
    const botAt = rand(1.2, 6.5) * run.opp.speed * (q.type === "type" ? 1.6 : 1);
    const botOk = Math.random() < run.opp.acc;
    if (botAt < limit) later(() => { botRes = { ok: botOk, t: botAt }; const st = $("botstat"); if (st) st.textContent = "ตอบแล้ว!"; maybeEnd(); }, botAt * 1000);

    // speed is measured at the moment you CONFIRM; a selection left unconfirmed is sent when time runs out
    const handle = bindQuestion($("q"), q, (ok, info) => {
      meRes = { ok, t: Math.min((performance.now() - t0) / 1000, limit), timeout: !!info.timeout && !ok };
      if (ok) burst($("q").querySelector(".choice.correct, #typein"), 8); else edgeFlash("bad");
      maybeEnd();
    });
    if (run.i === n - 1) banner("ข้อสุดท้าย! ⚡", "last", 1000);

    const tick = () => {
      const el = (performance.now() - t0) / 1000;
      bar.style.transform = `scaleX(${clamp(1 - el / limit, 0, 1)})`;
      const p = pointsFor(el);
      ladderEls.forEach(s => s.classList.toggle("on", +s.dataset.p === p && !meRes));
      bar.parentElement.classList.toggle("danger", el >= limit - 3 && !meRes);
      if (el >= limit) {
        if (!meRes) handle.timeout();
        if (!meRes) { meRes = { ok: false, t: limit, timeout: true }; handle.lock(); }
        if (!botRes) botRes = { ok: false, t: limit };
        maybeEnd(); return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    onLeave(() => cancelAnimationFrame(raf));

    function maybeEnd() {
      if (ended || !meRes || !botRes) return;
      ended = true;
      cancelAnimationFrame(raf);
      handle.lock();
      record(q.word.id, meRes.ok); save();
      const mp = meRes.ok ? pointsFor(meRes.t) : 0, bp = botRes.ok ? pointsFor(botRes.t) : 0;
      run.me += mp; run.bot += bp;
      if (meRes.ok) { run.meTime += meRes.t; run.meCorrect++; }
      if (botRes.ok) run.botTime += botRes.t;
      bar.parentElement.classList.remove("danger");
      showHit(meEl, mp, meRes); showHit(botEl, bp, botRes);
      if (mp === 5 && bp < 5) knock(botEl, 350);
      if (bp === 5 && mp < 5) knock(meEl, 350);
      run.combo = mp === 5 ? run.combo + 1 : 0;
      if (run.combo >= 2) { const c = document.createElement("div"); c.className = "combo"; c.textContent = `🔥 คอมโบ x${run.combo}!`; meEl.appendChild(c); }
      if (isFireStep(run.combo)) fireStreak(run.combo);
      meEl.querySelector(".score").textContent = run.me;
      botEl.querySelector(".score").textContent = run.bot;
      if (mp) bump(meEl.querySelector(".score"));
      if (bp) bump(botEl.querySelector(".score"));
      $("botstat").textContent = botRes.ok ? `ถูก ${botRes.t.toFixed(1)} วิ` : "ผิด/หมดเวลา";
      const ans = document.createElement("div");
      ans.className = "feedback " + (meRes.ok ? "good" : "bad");
      ans.innerHTML = `${meRes.timeout ? "หมดเวลา" : meRes.ok ? `ถูก! ${meRes.t.toFixed(1)} วิ` : "ผิด"} · <b>${disp(q.word)}</b> = ${esc(q.word.m)}`;
      $("q").appendChild(ans);
      later(() => { run.i++; run.i < n ? go(renderDuelQ, run) : finishDuel(run, false); }, 1800);
    }
  }

  // 5 points = special attack pose, 1-4 = happy, 0 = stumble
  function showHit(fighter, pts, res) {
    Mascot.setPose(fighter, pts >= 5 ? "attack" : pts > 0 ? "happy" : "hurt", 1400);
    const pop = document.createElement("div");
    pop.className = "pop" + (pts ? "" : " zero");
    pop.textContent = pts ? `+${pts}${pts >= 5 ? "!" : ""}` : (res && res.t >= RULES.duelSeconds ? "⏱" : "✗");
    fighter.appendChild(pop);
  }
  function knock(fighter, delay) {
    setTimeout(() => {
      bump(fighter, "knock");
      const fx = document.createElement("div");
      fx.className = "impact"; fx.textContent = "💥";
      fighter.appendChild(fx);
      setTimeout(() => fx.remove(), 700);
    }, delay);
  }

  function finishDuel(run, forfeit) {
    go(() => {
      screen = "result";
      let result; // 1 win, 0.5 draw, 0 loss
      if (forfeit) result = 0;
      else if (run.me !== run.bot) result = run.me > run.bot ? 1 : 0;
      else if (run.meTime !== run.botTime && run.me > 0) result = run.meTime < run.botTime ? 1 : 0;
      else result = 0.5;
      const tieBreak = !forfeit && run.me === run.bot && result !== 0.5;

      const before = state.rating, lgBefore = league(before);
      const expected = 1 / (1 + Math.pow(10, (run.opp.rating - before) / 400));
      // online players: practice bots never change the real (server) rating
      const after = online() ? before : Math.max(Math.round(before + RULES.eloK * (result - expected)), lgBefore.floor);
      state.rating = after;
      const lvBefore = level();
      state.xp += forfeit ? 0 : run.me;
      state.duels[result === 1 ? "w" : result === 0 ? "l" : "d"]++;
      save();
      if (result === 1) setTimeout(() => confetti(90), 250);
      const lgAfter = league(after), delta = after - before;
      const title = result === 1 ? "ชนะ! 🏆" : result === 0 ? (forfeit ? "ออกจากดวล" : "แพ้ ไว้แก้มือนะ") : "เสมอ";
      app.innerHTML = `${hud()}
        <div class="narrow">
        <div class="card center">
          <div class="arena">
            <div class="fighter ${result === 1 ? "champ" : ""}"><div class="who">คุณ</div>${Mascot.svg(result === 1 ? "win" : result === 0 ? "lose" : "idle", "player")}<div class="score" data-count="${run.me}">${run.me}</div></div>
            <div class="vs">VS</div>
            <div class="fighter ${result === 0 && !forfeit ? "champ" : ""}"><div class="who">${cc(run.opp.flag)} ${esc(run.opp.name)} <span class="botbadge">BOT</span></div>${Mascot.svg(result === 0 ? "win" : result === 1 ? "lose" : "idle", "bot")}<div class="score" data-count="${run.bot}">${run.bot}</div></div>
          </div>
          <h2 class="stamp ${result === 1 ? "win" : result === 0 ? "lose" : "draw"}">${title}</h2>${levelUpHTML(lvBefore)}
          ${tieBreak ? `<p class="muted">คะแนนเท่ากัน ตัดสินด้วยเวลารวมในข้อที่ถูก: คุณ ${run.meTime.toFixed(1)} วิ / คู่แข่ง ${run.botTime.toFixed(1)} วิ</p>` : ""}
          <p class="rating-change ${delta >= 0 ? "up" : "down"}">แต้มอันดับ ${before} → <b>${after}</b> (${delta >= 0 ? "+" : ""}${delta})</p>
          ${lgAfter !== lgBefore ? `<div class="levelup">${lgAfter.min > lgBefore.min ? "เลื่อนขึ้น" : "ย้ายไป"}ลีก${lgAfter.name} ${lgAfter.icon}</div>` : ""}
          <p class="muted">ตอบถูก ${run.meCorrect}/${run.qs.length} · +${forfeit ? 0 : run.me} XP</p>
        </div>
        <button class="btn violet" id="again">จับคู่อีกรอบ 🎯</button>
        <button class="btn secondary" id="arena">กลับสนามดวล</button></div>`;
      bindBack(renderArena);
      $("again").onclick = () => go(renderMatchmaking);
      $("arena").onclick = () => go(renderArena);
      animateResult();
    });
  }

  // ---------- Local 2-player duel (same device) ----------
  const P_KEYS = [["a", "s", "d", "f"], ["j", "k", "l", ";"]];

  function renderLocalSetup() {
    if (!guardArena()) return;
    screen = "localsetup";
    app.innerHTML = `${hud()}
      <div class="narrow">
      <h2>👥 ดวลกับเพื่อนข้าง ๆ</h2>
      <div class="card">
        <p>2 คนเล่นบนเครื่องเดียว เห็นโจทย์เดียวกัน ใครตอบถูกไวกว่าได้คะแนนมากกว่า · 10 ข้อ ข้อละ ${RULES.duelSeconds} วิ</p>
        <div class="p2setup">
          <label>ผู้เล่น 1 (ซ้าย)<input class="typebox" id="n1" value="ผู้เล่น 1" maxlength="16"><span class="muted">ปุ่ม <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> หรือแตะปุ่มฝั่งซ้าย</span></label>
          <label>ผู้เล่น 2 (ขวา)<input class="typebox" id="n2" value="ผู้เล่น 2" maxlength="16"><span class="muted">ปุ่ม <kbd>J</kbd><kbd>K</kbd><kbd>L</kbd><kbd>;</kbd> หรือแตะปุ่มฝั่งขวา</span></label>
        </div>
        <p class="muted">โหมดนี้เป็นการเล่นสนุก ไม่มีผลกับแต้มอันดับ</p>
      </div>
      <button class="btn violet" id="start">เริ่มดวล! ⚔️</button></div>`;
    bindBack(renderArena);
    $("start").onclick = () => {
      const names = [$("n1").value.trim() || "ผู้เล่น 1", $("n2").value.trim() || "ผู้เล่น 2"];
      go(startLocal, names);
    };
  }

  function startLocal(names) {
    const { words } = duelQuestions();
    const qs = words.map(w => buildQ(w, Math.random() < 0.5 ? "meaning" : "reverse"));
    const run = { qs, i: 0, names, p: [0, 1].map(() => ({ score: 0, time: 0, correct: 0 })) };
    fightIntro(names, () => renderLocalQ(run));
  }

  function renderLocalQ(run) {
    screen = "duel";
    const q = run.qs[run.i], n = run.qs.length, limit = RULES.duelSeconds;
    const panel = k => `
      <div class="ppanel p${k + 1}" id="pp${k}">
        <div class="row"><b>${esc(run.names[k])}</b><span class="spacer"></span><span class="score" id="ps${k}">${run.p[k].score}</span></div>
        <div class="fighter pf" id="pf${k}">${Mascot.svg("idle", k ? "bot" : "player")}</div>
        <div class="choices">${q.choices.map((c, i) => `<button class="choice" data-k="${k}" data-i="${i}"><kbd>${P_KEYS[k][i].toUpperCase()}</kbd>${esc(c)}</button>`).join("")}</div>
        <div class="pstat muted" id="pst${k}">รอคำตอบ…</div>
      </div>`;
    app.innerHTML = `
      <div class="wide-duel">
      <header class="hud"><button class="back" id="back" aria-label="ออก">✕</button><b>ข้อ ${run.i + 1}/${n}</b><span class="spacer"></span><span class="chip">👥 ดวลกับเพื่อน</span></header>
      <div class="card center qcard q-in">
        <div class="prompt">${q.type === "meaning" ? "คำนี้แปลว่าอะไร?" : `เลือกคำภาษา${LANG().short}ของ`}</div>
        <div class="qword">${q.type === "meaning" ? disp(q.word) : esc(q.word.m)}</div>
        <div class="timer"><i id="bar"></i></div>
      </div>
      <div class="p2grid">${panel(0)}<div class="vs">VS</div>${panel(1)}</div></div>`;
    const backBtn = $("back");
    backBtn.onclick = async () => { if (await ask("ออกจากดวล?", "ออก") && backBtn.isConnected) go(renderArena); };
    if (q.type === "meaning") setTimeout(() => speak(T(q.word)), 250);
    if (run.i === n - 1) banner("ข้อสุดท้าย! ⚡", "last", 1000);

    const t0 = performance.now(), res = [null, null];
    let ended = false, raf;
    const answer = (k, i) => {
      if (ended || res[k]) return;
      const btn = app.querySelector(`.choice[data-k="${k}"][data-i="${i}"]`);
      res[k] = { ok: q.choices[i] === q.answer, t: (performance.now() - t0) / 1000, btn };
      btn.classList.add("picked");
      app.querySelectorAll(`.choice[data-k="${k}"]`).forEach(b => b.disabled = true);
      $("pst" + k).textContent = `ล็อกคำตอบแล้ว ✓ ${res[k].t.toFixed(1)} วิ`;
      if (res[0] && res[1]) end();
    };
    app.querySelectorAll(".choice").forEach(b => b.onclick = () => answer(+b.dataset.k, +b.dataset.i));
    onKeys(e => {
      const key = e.key.toLowerCase();
      P_KEYS.forEach((ks, k) => { const i = ks.indexOf(key); if (i >= 0) answer(k, i); });
    });
    const bar = $("bar");
    const tick = () => {
      const el = (performance.now() - t0) / 1000;
      bar.style.transform = `scaleX(${clamp(1 - el / limit, 0, 1)})`;
      bar.parentElement.classList.toggle("danger", el >= limit - 3);
      if (el >= limit) return end();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    onLeave(() => cancelAnimationFrame(raf));

    function end() {
      if (ended) return;
      ended = true; cancelAnimationFrame(raf);
      bar.parentElement.classList.remove("danger");
      const pts = [0, 1].map(k => {
        const r = res[k];
        app.querySelectorAll(`.choice[data-k="${k}"]`).forEach(b => {
          b.disabled = true;
          if (q.choices[+b.dataset.i] === q.answer) b.classList.add("correct");
          else if (r && b === r.btn) b.classList.add("wrong");
        });
        const p = r && r.ok ? pointsFor(r.t) : 0;
        run.p[k].score += p;
        if (r && r.ok) { run.p[k].time += r.t; run.p[k].correct++; }
        $("ps" + k).textContent = run.p[k].score;
        if (p) bump($("ps" + k));
        $("pst" + k).textContent = !r ? "หมดเวลา" : r.ok ? `ถูก! ${r.t.toFixed(1)} วิ` : "ผิด";
        showHit($("pf" + k), p, r || { t: limit });
        return p;
      });
      pts[0] || pts[1] ? SFX.correct() : SFX.wrong();
      if (pts[0] === 5 && pts[1] < 5) knock($("pf1"), 350);
      if (pts[1] === 5 && pts[0] < 5) knock($("pf0"), 350);
      later(() => { run.i++; run.i < n ? go(renderLocalQ, run) : go(renderLocalResult, run); }, 2000);
    }
  }

  function renderLocalResult(run) {
    screen = "result";
    const [a, b] = run.p;
    let w = a.score !== b.score ? (a.score > b.score ? 0 : 1) : a.time !== b.time && a.score > 0 ? (a.time < b.time ? 0 : 1) : -1;
    if (w >= 0) setTimeout(() => confetti(90), 250);
    const pose = k => w === -1 ? "idle" : w === k ? "win" : "lose";
    app.innerHTML = `${hud()}
      <div class="narrow">
      <div class="card center">
        <div class="arena">
          <div class="fighter ${w === 0 ? "champ" : ""}"><div class="who">${esc(run.names[0])}</div>${Mascot.svg(pose(0), "player")}<div class="score" data-count="${a.score}">${a.score}</div><div class="muted">ถูก ${a.correct}/10</div></div>
          <div class="vs">VS</div>
          <div class="fighter ${w === 1 ? "champ" : ""}"><div class="who">${esc(run.names[1])}</div>${Mascot.svg(pose(1), "bot")}<div class="score" data-count="${b.score}">${b.score}</div><div class="muted">ถูก ${b.correct}/10</div></div>
        </div>
        <h2 class="stamp ${w === -1 ? "draw" : "win"}">${w === -1 ? "เสมอ!" : `${esc(run.names[w])} ชนะ! 🏆`}</h2>
        ${a.score === b.score && w >= 0 ? `<p class="muted">คะแนนเท่ากัน ตัดสินด้วยเวลารวมในข้อที่ถูก (${a.time.toFixed(1)} / ${b.time.toFixed(1)} วิ)</p>` : ""}
      </div>
      <button class="btn violet" id="again">แก้มือ! ⚔️</button>
      <button class="btn secondary" id="arena">กลับสนามดวล</button></div>`;
    bindBack(renderArena);
    $("again").onclick = () => go(startLocal, run.names);
    $("arena").onclick = () => go(renderArena);
    animateResult();
  }

  // ---------- Placement quiz: questions from easy to hard worlds decide where a new player starts ----------
  // Two questions per level; the quiz stops at the first wrong answer. Each fully-correct level skips the worlds before it.
  const PLACE_LEVELS = [1, 3, 6, 10, 15, 21, 26].filter(wi => wi < WORLDS.length);
  const PLACE_NAMES = ["มือใหม่", "พื้นฐาน", "เริ่มคล่อง", "ระดับกลาง", "กลางค่อนสูง", "สูง", "เชี่ยวชาญ", "สุดยอด"];
  const needsPlacement = () => !state.placed && !Object.keys(state.words || {}).length && !Object.keys(state.passed || {}).length;
  function renderPlacementIntro() {
    screen = "placement";
    app.innerHTML = `${hud(false)}<div class="narrow welcome">
      <div class="card hero">${Mascot.svg("idle")}<div class="bubble" id="say"></div></div>
      <div class="card">
        <h2 class="center" style="margin-top:0">🎯 วัดระดับก่อนเริ่ม</h2>
        <p class="muted">ตอบคำถามภาษา${LANG().name} จากง่ายไปยาก ไม่เกิน ${PLACE_LEVELS.length * 2} ข้อ (ประมาณ 2 นาที) แล้วโมจิจะพาไปเริ่มที่โลกที่เหมาะกับคุณ ข้ามส่วนที่รู้แล้วได้เลย</p>
        <p class="muted">ไม่เสียชีวิต · ไม่รู้ก็ตอบผิดได้ ไม่ต้องเดา</p>
        <button class="btn" id="pstart">เริ่มวัดระดับ</button>
        <button class="btn secondary" id="pzero">🌱 ยังไม่เคยเรียน เริ่มจากด่านแรก</button>
      </div></div>`;
    later(() => mascotSay($("say"), "เคยเรียนมาบ้างไหม? มาวัดระดับกันก่อน จะได้ไม่ต้องเริ่มจากคำง่ายๆ", app.querySelector(".hero")), 300);
    $("pstart").onclick = startPlacement;
    $("pzero").onclick = () => { state.placed = 1; state.difficulty = 0; save(); go(renderHome, "map"); };
  }
  function startPlacement() {
    const qs = [];
    PLACE_LEVELS.forEach((wi, lv) => {
      shuffle(ALL.filter(w => w.wi === wi && hasForm(w))).slice(0, 2).forEach((w, k) =>
        qs.push(Object.assign(buildQ(w, k ? "reverse" : "meaning", false, 0, { t: 0.4, near: false, typeHint: false }), { lv })));
    });
    go(renderPlacementQ, { qs, i: 0, right: 0 });
  }
  function renderPlacementQ(run) {
    screen = "placement";
    const q = run.qs[run.i];
    app.innerHTML = `${hud(false)}<div class="narrow">
      <div class="row wraprow"><b>🎯 วัดระดับ</b><span class="chip">ระดับ ${q.lv + 1}/${PLACE_LEVELS.length}</span><span class="spacer"></span><button class="back" id="pstop" style="font-size:13px">ไม่รู้แล้ว หยุดตรงนี้</button></div>
      <div class="row"><div class="progress"><i style="width:${run.i / run.qs.length * 100}%"></i></div><span class="muted">${run.i + 1}/${run.qs.length}</span></div>
      <div id="q">${questionHTML(q)}</div><div id="fb"></div></div>`;
    $("pstop").onclick = () => go(renderPlacementResult, run);
    bindQuestion($("q"), q, ok => {
      if (ok) run.right++;
      const end = !ok || run.i === run.qs.length - 1;
      const w = q.word;
      $("fb").innerHTML = `<div class="feedback ${ok ? "good" : "bad"}">${ok ? "ถูกต้อง!" : "ยังไม่ถูก"} · <b>${disp(w)}</b> = ${esc(w.m)}</div>
        <div style="height:12px"></div><button class="btn" id="nx">${end ? "ดูผลวัดระดับ" : "ข้อถัดไป"} <kbd>Enter</kbd></button>`;
      const nx = $("nx");
      setTimeout(() => nx.focus(), 50);
      nx.onclick = () => { run.i++; end ? go(renderPlacementResult, run) : go(renderPlacementQ, run); };
    });
  }
  function renderPlacementResult(run) {
    screen = "placement";
    const lv = Math.min(PLACE_LEVELS.length, Math.floor(run.right / 2));
    const startWi = lv ? PLACE_LEVELS[lv - 1] : 0, wd = WORLDS[startWi];
    const skip = STAGES.filter(s => s.wi < startWi).length;
    app.innerHTML = `${hud(false)}<div class="narrow welcome">
      <div class="card hero">${Mascot.svg(lv ? "happy" : "idle")}<div class="bubble" id="say"></div></div>
      <div class="card center">
        <p class="muted" style="margin:0">ระดับของคุณ</p>
        <h2 style="margin:4px 0">${PLACE_NAMES[lv]}</h2>
        <p>ตอบถูก ${run.right} ข้อ · เริ่มที่โลก ${startWi + 1}: <b>${wd.icon} ${esc(wd.title)}</b></p>
        ${skip ? `<p class="muted">ข้าม ${skip} ด่านที่รู้แล้ว${startWi >= TUTORIAL_COUNT ? " · สนามดวลเปิดให้แล้ว ⚔️" : ""}</p>` : ""}
        <button class="btn" id="pgo">🚀 ${skip ? `เริ่มที่โลก ${startWi + 1}` : "เริ่มเรียนเลย"}</button>
        ${skip ? `<button class="btn secondary" id="pzero">🌱 เริ่มจากด่านแรกแทน</button>` : ""}
      </div></div>`;
    later(() => mascotSay($("say"), lv ? `เก่งมาก! ไปเริ่มที่${wd.title}กัน` : "ไม่เป็นไร เริ่มจากพื้นฐานไปด้วยกันนะ 🌱", app.querySelector(".hero")), 300);
    if (lv) confetti(40);
    $("pgo").onclick = () => {
      STAGES.forEach(s => { if (s.wi < startWi) state.passed[s.id] = true; });
      state.difficulty = lv === 0 ? 0 : lv >= 2 ? 2 : 1;
      state.placed = startWi + 1; save(); go(renderHome, "map");
    };
    if ($("pzero")) $("pzero").onclick = () => { state.placed = 1; save(); go(renderHome, "map"); };
  }

  // ---------- Welcome: sign in with Google first; signed-in players skip it ----------
  function renderWelcome() {
    screen = "welcome";
    app.innerHTML = `<div class="narrow welcome">
      <div class="logo big">🥟 โมจิ<span>ดวลคำศัพท์</span></div>
      <div class="card hero">${Mascot.svg("idle")}<div class="bubble" id="say"></div></div>
      <div class="card">
        <h3 class="center" style="margin-top:0">เข้าสู่ระบบ</h3>
        <p class="muted center">ความคืบหน้าจะไม่หาย และเล่นต่อได้ทุกเครื่อง</p>
        <div id="wsocial"></div>
        <p class="muted" id="wmsg"></p>
      </div>
    </div>`;
    later(() => mascotSay($("say"), "สวัสดี! ฉันชื่อโมจิ เข้าสู่ระบบแล้วมาเรียนด้วยกันนะ", app.querySelector(".hero")), 300);
    const msg = t => { $("wmsg").textContent = t; };
    Online.providers().then(list => {
      const box = $("wsocial"); if (!box) return;
      const known = list.filter(k => PROVIDERS[k]);
      if (!known.length) known.push("google");   // settings couldn't be read (offline?): Google is the sign-in in use
      box.innerHTML = known.map(k => `<button class="btn social-btn sb-${k}" data-p="${k}"><span class="sb-ico">${PROVIDERS[k].icon}</span>เข้าสู่ระบบด้วย ${PROVIDERS[k].name}</button>`).join("");
      box.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try { await Online.signInWith(b.dataset.p); } catch (e) { b.disabled = false; msg("ไม่สำเร็จ: " + e.message); }
      });
    });
  }

  // Scene change around signing in: liquid mochi flows across the screen from the top and covers it (cover),
  // holds while Google / the account loads, then keeps flowing out the bottom to show the game (open()).
  function mochiCurtain(instant) {
    if (calm() || matchMedia("(prefers-reduced-motion: reduce)").matches) return { open() {} };
    const c = document.createElement("div");
    c.className = "mochi-curtain" + (instant ? " now" : ""); c.setAttribute("aria-hidden", "true");
    const cols = ["#ffb3c7", "#ffd9c2", "#fff6ec"];   // strawberry, peach, plain: the last one is on top
    const edge = col => "url(\"data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='260' height='90' viewBox='0 0 260 90'><path d='M0 0V34C22 58 34 84 62 66C88 50 98 26 128 46C160 68 176 86 202 62C220 46 234 26 260 36V0Z' fill='${col}'/></svg>`) + "\")";
    c.innerHTML = cols.map((col, i) => `<div class="mc-layer" style="--i:${i};--e:${edge(col)};--c:${col}"><i class="mc-edge l"></i><i class="mc-body"></i><i class="mc-edge r"></i></div>`).join("")
      + `<div class="mc-hero">${Mascot.svg("win")}<p>ยินดีต้อนรับ!</p></div>`;
    document.body.appendChild(c);
    const shown = Date.now();
    let done = false;
    return { open() {
      if (done) return; done = true;
      setTimeout(() => { c.classList.add("out"); setTimeout(() => c.remove(), 1900); }, Math.max(0, (instant ? 900 : 1700) - (Date.now() - shown)));
    } };
  }
  let curtain = null;

  tickLives(); save();
  // Online: wait for the account and the cloud save, then the welcome screen (guests) or the game (signed in)
  if (window.Online && Online.enabled) {
    // The sign-in this device already has (Supabase keeps it in localStorage) lets the right screen show at once,
    // without waiting for the network; the cloud save is merged in the background and the map redrawn if it was newer.
    let stored = null;
    try { const ref = new URL(window.MOCHI_CONFIG.supabaseUrl).hostname.split(".")[0]; stored = JSON.parse(localStorage.getItem("sb-" + ref + "-auth-token") || "null"); } catch (e) { /* none */ }
    const storedUser = stored && (stored.user || (stored.currentSession && stored.currentSession.user));
    const hasLocal = Object.keys(state.words || {}).length > 0 || !!state.placed;
    const justSignedIn = /access_token|code=/.test(location.hash + location.search);
    if (!justSignedIn && (!storedUser || storedUser.is_anonymous)) go(renderWelcome);
    else if (!justSignedIn && hasLocal) go(renderHome);
    else {   // first visit on this device for an account: wait for its cloud save (at most 4 s)
      if (justSignedIn) { curtain = mochiCurtain(true); setTimeout(() => curtain && curtain.open(), 4200); }
      screen = "splash";
      app.innerHTML = `<div class="narrow welcome"><div class="logo big">🥟 โมจิ<span>ดวลคำศัพท์</span></div><div class="card hero">${Mascot.svg("idle")}<div class="bubble">กำลังโหลด…</div></div></div>`;
      setTimeout(() => { if (screen === "splash") go(renderHome); }, 4000);
    }
  } else go(renderHome);
  const enterGame = () => {
    if (screen === "splash") go(Online.user && !Online.isGuest ? renderHome : renderWelcome);
    if (curtain) curtain.open();
  };

  // ---------- Online start-up: guest sign-in, then pick the newer of local vs cloud save ----------
  if (window.Online && Online.enabled) {
    let lastUid = null;
    Online.onAuth(u => {
      checkOwner(u);
      if (u && !u.is_anonymous && state.pendingEmail) { delete state.pendingEmail; save(); }
      const uid = u ? u.id : null;
      if (uid !== lastUid) { lastUid = uid; if (screen === "home") go(uid ? renderHome : renderWelcome); }
      // signed in from the welcome screen (e.g. the email link opened in another tab): reload to pick up that account's save
      if (screen === "welcome" && u && !u.is_anonymous) location.reload();
    });
    // a sign-in that failed at the provider comes back with an error in the address
    const back = new URLSearchParams(location.hash.slice(1) + "&" + location.search.slice(1));
    if (back.get("error_description")) {
      setTimeout(() => banner("เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง", "bad", 2500), 800);
      console.warn("sign-in error:", back.get("error_description"));
      history.replaceState(null, "", location.pathname);
    }
    Online.init().then(async u => {
      if (!u) { if (screen !== "welcome") go(renderWelcome); return; }   // no account on this device: sign in first
      try {
        const cloud = await Online.loadSave();
        const localHasProgress = Object.keys(state.words || {}).length > 0 || Object.keys(state.prog || {}).length > 0;
        if (cloud && cloud.data && (!localHasProgress || (cloud.data._savedAt || 0) > (state._savedAt || 0))) {
          state = Object.assign(fresh(), cloud.data); applyMotion();
          localStorage.setItem(KEY, JSON.stringify(state));
          if (screen === "home") go(renderHome);
        } else {
          Online.pushSave(state);
        }
        syncRating();
      } catch (e) { console.warn("cloud sync failed", e); }
      enterGame();
    });
    // Playing on two devices: upload right away when leaving the app, and pick up the
    // other device's newer progress when coming back (only between games, never mid-run).
    document.addEventListener("visibilitychange", async () => {
      if (!Online.user) return;
      if (document.visibilityState === "hidden") { if (Online.savePending) Online.pushSave(state, true); return; }
      if (state.pendingEmail) checkLinked();
      if (screen !== "home" || Online.savePending) return;
      try {
        const cloud = await Online.loadSave();
        if (cloud && cloud.data && (cloud.data._savedAt || 0) > (state._savedAt || 0) && screen === "home") {
          state = Object.assign(fresh(), cloud.data); applyMotion();
          localStorage.setItem(KEY, JSON.stringify(state));
          go(renderHome);
        }
      } catch (e) { console.warn("cloud refresh failed", e); }
    });
  }
})();
