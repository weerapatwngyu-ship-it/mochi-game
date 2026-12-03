import type { Metadata } from "next";
import GameLoader from "./GameLoader";

export const metadata: Metadata = {
  title: "เล่นเกม",
  description: "เล่นโมจิ ดวลคำศัพท์ — เรียนคำศัพท์อังกฤษ จีน ญี่ปุ่น 300 ด่าน และดวลความเร็วกับเพื่อนออนไลน์",
  alternates: { canonical: "/play" },
};

// The game itself (public/js/app.js) still runs as the original plain-JavaScript app.
// It draws everything into <main id="app">; GameLoader loads its scripts in order.
export default function PlayPage() {
  return (
    <>
      <link rel="stylesheet" href="/css/styles.css" precedence="game" />
      <main id="app" aria-live="polite">
        <noscript>เกมนี้ต้องเปิด JavaScript</noscript>
      </main>
      <GameLoader />
    </>
  );
}
