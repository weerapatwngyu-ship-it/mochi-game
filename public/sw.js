// Service worker: lets the installed app open and play offline.
// Bump VERSION whenever you change any game file, so phones fetch the new version.
const VERSION = "mochi-v45";
const FILES = [
  "./", "index.html", "manifest.webmanifest",
  "css/styles.css", "js/app.js", "js/mascot.js", "js/icons.js", "js/iconize.js", "js/config.js", "js/online.js",
  "packs/en-th.js", "packs/en-th-real-1.js", "packs/en-th-real-2.js", "packs/en-th-real-3.js", "packs/en-th-real-4.js", "packs/en-th-real-5.js",
  "packs/extra-1.js", "packs/extra-2.js", "packs/extra-3.js", "packs/extra-4.js",
  "packs/extra-ja-1.js", "packs/extra-ja-2.js", "packs/extra-ja-3.js", "packs/extra-ja-4.js", "packs/sentences.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first (so updates arrive when online), cached copy when offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // only the game itself (its page, scripts, word packs, icons, voices); the word-library pages load normally
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (!(path === "" || path === "index.html" || path === "manifest.webmanifest" || /^(css|js|packs|icons|audio)\//.test(path))) return;
  e.respondWith(
    // always ask the server (cheap 304 when unchanged), never a stale browser copy;
    // a page navigation can't be copied with new options, so it is rebuilt from its URL
    fetch(e.request.mode === "navigate" ? new Request(e.request.url, { cache: "no-cache" }) : new Request(e.request, { cache: "no-cache" }))
      .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
