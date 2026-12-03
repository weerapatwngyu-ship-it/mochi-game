"use client";
import { useEffect } from "react";

// The game's emoji -> coloured icon swap (public/js/icons.js, then public/js/iconize.js), run once the page is up:
// it edits text React has already drawn, so it must start after hydration, and icons.js must be loaded first.
export default function IconSwap({ base }: { base: string }) {
  useEffect(() => {
    if (document.querySelector("script[data-iconswap]")) return;
    const add = (src: string, then?: () => void) => {
      const s = document.createElement("script");
      s.src = src; s.dataset.iconswap = "1";
      if (then) s.onload = then;
      document.body.appendChild(s);
    };
    add(`${base}/js/icons.js`, () => add(`${base}/js/iconize.js`));
  }, [base]);
  return null;
}
