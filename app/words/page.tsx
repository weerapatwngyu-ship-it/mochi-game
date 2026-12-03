import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/SiteChrome";
import { getWorlds, getAllWords } from "@/lib/words";

export function generateMetadata(): Metadata {
  const n = getAllWords().length;
  return {
    title: `คลังคำศัพท์ ${n} คำ — อังกฤษ จีน ญี่ปุ่น พร้อมคำแปลไทย`,
    description: `รวมคำศัพท์ ${n} คำ แปลไทย พร้อมภาษาจีน (พินอิน) ญี่ปุ่น (คานะ/โรมาจิ) เสียงอ่าน และตัวอย่างประโยค แบ่งตามหมวดในชีวิตจริง`,
    alternates: { canonical: "/words" },
  };
}

export default function WordsIndex() {
  const worlds = getWorlds();
  return (
    <div className="site">
      <Header />
      <main id="main" className="wrap">
        <nav className="crumbs"><Link href="/learn">หน้าแรก</Link> › คลังคำศัพท์</nav>
        <h1>คลังคำศัพท์ {getAllWords().length.toLocaleString("th-TH")} คำ</h1>
        <p className="lead">ทุกคำมีคำแปลไทย ภาษาจีนพร้อมพินอิน ภาษาญี่ปุ่นพร้อมคานะ และตัวอย่างประโยค เลือกคำเพื่อดูรายละเอียดและฟังเสียง</p>
        <nav className="toc">
          {worlds.map(wd => <a key={wd.id} href={`#${wd.id}`}>{wd.icon} {wd.title}</a>)}
        </nav>
        {worlds.map(wd => (
          <section key={wd.id} id={wd.id} className="world">
            <h2><Link href={`/topics/${wd.id}`}>{wd.icon} โลก {wd.index + 1}: {wd.title}</Link></h2>
            {wd.stages.map(st => (
              <div key={st.id} className="stage">
                <h3>{st.icon} {st.title}</h3>
                <ul className="word-list">
                  {st.words.map(w => (
                    <li key={w.slug}>
                      <Link href={`/words/${w.slug}`}><b>{w.w}</b> <span>{w.m}</span></Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
