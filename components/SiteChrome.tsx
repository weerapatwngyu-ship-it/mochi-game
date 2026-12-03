import Link from "next/link";

export function Header() {
  return (
    <header className="topbar">
      <Link href="/" className="brand">🥟 โมจิ <span>ดวลคำศัพท์</span></Link>
      <nav>
        <Link href="/words">คลังคำศัพท์</Link>
        {/* a plain <a>: the game page is a full page load (the game script runs once per load) */}
        <a href="/play" className="btn small">เล่นเลย</a>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <p>© {new Date().getFullYear()} โมจิ ดวลคำศัพท์ · เรียนฟรี เล่นได้ทั้งมือถือและคอม</p>
      <p><Link href="/words">คลังคำศัพท์ทั้งหมด</Link> · <a href="/privacy.html">นโยบายความเป็นส่วนตัว</a></p>
    </footer>
  );
}
