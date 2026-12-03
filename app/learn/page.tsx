import Cc from "@/components/Cc";
import { GAME, BASE } from "@/lib/site";
import Link from "next/link";
import { Header, Footer } from "@/components/SiteChrome";
import { getWorlds, getAllWords } from "@/lib/words";
import { SITE_URL, SITE_NAME, SITE_DESC } from "@/lib/site";

export const metadata = { alternates: { canonical: "/learn" } };

export default function Home() {
  const worlds = getWorlds();
  const words = getAllWords();
  const featured = words.filter(w => w.zh && w.ja).slice(0, 12);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["VideoGame", "WebApplication"],
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESC,
    inLanguage: "th",
    applicationCategory: "EducationalApplication",
    genre: ["Educational", "Quiz"],
    gamePlatform: ["Web browser", "Android", "iOS"],
    playMode: ["SinglePlayer", "MultiPlayer"],
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "THB" },
  };

  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Header />
      <main id="main" className="wrap">
        <section className="hero">
          <div>
            <h1>เรียนคำศัพท์ <em>อังกฤษ จีน ญี่ปุ่น</em> แบบเล่นเกม</h1>
            <p className="lead">
              {words.length.toLocaleString("th-TH")} คำ ใน {worlds.length} โลก ผ่านด่านทีละนิด มีเสียงอ่าน ตัวอย่างประโยค
              แต่งประโยค มินิเกม และดวลความเร็วกับผู้เล่นทั่วประเทศ เล่นฟรีบนมือถือหรือคอม
            </p>
            <div className="cta">
              <a href={GAME} className="btn">เริ่มเล่นฟรี</a>
              <Link href="/words" className="btn ghost">ดูคลังคำศัพท์</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">🥟</div>
        </section>

        <section className="features">
          {[
            ["🗺️", `${worlds.length} โลก 4 ภาษา`, "อังกฤษแบบอเมริกันและบริติช จีนกลางพร้อมพินอิน ญี่ปุ่นพร้อมคานะ"],
            ["🔊", "ฟังเสียงจริง", "เสียงอ่านภาษาจีนและญี่ปุ่นที่บันทึกไว้ ไม่ต้องติดตั้งเสียงในเครื่อง"],
            ["⚔️", "ดวลออนไลน์", "1v1, 2v2, 4v4 และแบบ 4 คน ทั้งโหมดสบายๆ และจัดอันดับ"],
            ["📱", "ติดตั้งเป็นแอป", "เพิ่มลงหน้าจอโฮม เล่นต่อได้แม้ไม่มีเน็ต ความคืบหน้าซิงก์ข้ามเครื่อง"],
          ].map(([icon, title, text]) => (
            <div className="card" key={title}>
              <div className="icon">{icon}</div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="section-title">เลือกภาษาที่อยากเรียน</h2>
          <ul className="world-list">
            <li><Link href="/english"><span className="wicon"><Cc code="US" /></span><span>คำศัพท์ภาษาอังกฤษ</span><small>US / UK</small></Link></li>
            <li><Link href="/chinese"><span className="wicon"><Cc code="CN" /></span><span>คำศัพท์ภาษาจีน</span><small>พร้อมพินอิน</small></Link></li>
            <li><Link href="/japanese"><span className="wicon"><Cc code="JP" /></span><span>คำศัพท์ภาษาญี่ปุ่น</span><small>พร้อมคานะ</small></Link></li>
          </ul>
        </section>

        <section>
          <h2 className="section-title">ตัวอย่างคำศัพท์</h2>
          <ul className="word-grid">
            {featured.map(w => (
              <li key={w.slug}>
                <Link href={`/words/${w.slug}`} className="word-chip">
                  <b>{w.w}</b>
                  <span>{w.m}</span>
                  <small>{w.zh} · {w.ja}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="section-title">คำศัพท์แยกตามหมวด</h2>
          <ul className="world-list">
            {worlds.map(wd => (
              <li key={wd.id}>
                <Link href={`/topics/${wd.id}`}>
                  <span className="wicon">{wd.icon}</span>
                  <span>โลก {wd.index + 1}: {wd.title}</span>
                  <small>{wd.stages.reduce((n, s) => n + s.words.length, 0)} คำ</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
