import { GAME, BASE } from "@/lib/site";
import Link from "next/link";

export function Header() {
  return (
    <header className="topbar">
      <Link href="/learn" className="brand">🥟 โมจิ <span>ดวลคำศัพท์</span></Link>
      <nav>
        <Link href="/words">คลังคำศัพท์</Link>
        {/* a plain <a>: the game page is a full page load (the game script runs once per load) */}
        <a href={GAME} className="btn small">เล่นเลย</a>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <p>© {new Date().getFullYear()} โมจิ ดวลคำศัพท์ · เรียนฟรี เล่นได้ทั้งมือถือและคอม</p>
      <p>
        <Link href="/english">คำศัพท์ภาษาอังกฤษ</Link> · <Link href="/chinese">คำศัพท์ภาษาจีน</Link> ·{" "}
        <Link href="/japanese">คำศัพท์ภาษาญี่ปุ่น</Link> · <Link href="/words">คลังคำศัพท์ทั้งหมด</Link>
      </p>
      <p><Link href="/privacy">นโยบายความเป็นส่วนตัว</Link></p>
    </footer>
  );
}
