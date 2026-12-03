"use client";
import { useEffect } from "react";

// Same scripts, same order as the old index.html. The game reads window.* globals set by the earlier ones.
const SCRIPTS = [
  "/packs/en-th.js", "/packs/en-th-real-1.js", "/packs/en-th-real-2.js", "/packs/en-th-real-3.js", "/packs/en-th-real-4.js",
  "/packs/extra-1.js", "/packs/extra-2.js", "/packs/extra-3.js",
  "/packs/extra-ja-1.js", "/packs/extra-ja-2.js", "/packs/extra-ja-3.js", "/packs/sentences.js",
  "/js/icons.js", "/js/iconize.js", "/js/mascot.js",
  // online: Supabase (optional — the game runs offline if this can't load)
  "/js/config.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js",
  "/js/online.js",
  "/js/app.js",
];

declare global { interface Window { __mochiBooted?: boolean } }

export default function GameLoader() {
  useEffect(() => {
    // The game is a one-shot script: run it once per page load (React may run effects twice in dev)
    if (window.__mochiBooted) return;
    window.__mochiBooted = true;
    for (const src of SCRIPTS) {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;   // dynamic scripts with async=false still run in insertion order
      document.body.appendChild(s);
    }
    registerServiceWorker();
  }, []);
  return null;
}

// Offline support for the installed app (needs https or localhost).
// When a new version is published, the new service worker takes over and the page reloads once by itself,
// so phones never keep playing an old copy.
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    // don't interrupt a question: wait until the player is on the map / menus
    const tryReload = () => (document.querySelector(".qcard, #intro, .flash, .duel") ? setTimeout(tryReload, 2000) : location.reload());
    tryReload();
  });
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(r => {
    r.update();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update(); });
  }).catch(() => {});
}
