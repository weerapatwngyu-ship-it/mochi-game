import Cc from "@/components/Cc";
import { GAME, BASE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/SiteChrome";
import { getWorlds } from "@/lib/words";
import { LANG_PAGES, type LangKey } from "@/lib/langs";

export function langMetadata(key: LangKey): Metadata {
  const L = LANG_PAGES[key];
  const n = getWorlds().flatMap(w => w.stages.flatMap(s => s.words)).filter(L.has).length;
  return {
    title: `${L.title} (${n} คำ)`,
    description: `${L.intro} รวม ${n} คำ ฟรี`.slice(0, 160),
    alternates: { canonical: L.path },
  };
}

// One page listing every word in one language, grouped by topic
export default function LangPage({ lang }: { lang: LangKey }) {
  const L = LANG_PAGES[lang];
  const worlds = getWorlds()
    .map(wd => ({ ...wd, words: wd.stages.flatMap(s => s.words).filter(L.has) }))
    .filter(wd => wd.words.length);
  const total = worlds.reduce((n, wd) => n + wd.words.length, 0);

  return (
    <div className="site">
      <Header />
      <main id="main" className="wrap">
        <nav className="crumbs"><Link href="/learn">หน้าแรก</Link> › {L.name}</nav>
        <h1><Cc code={L.flag} /> คำศัพท์{L.name} {total.toLocaleString("th-TH")} คำ</h1>
        <p className="lead">{L.intro}</p>
        <nav className="toc">
          {(Object.keys(LANG_PAGES) as LangKey[]).filter(k => k !== lang).map(k => (
            <Link key={k} href={LANG_PAGES[k].path}><Cc code={LANG_PAGES[k].flag} /> คำศัพท์{LANG_PAGES[k].name}</Link>
          ))}
          <a href={GAME}>🎮 ฝึกในเกม</a>
        </nav>
        {worlds.map(wd => (
          <section key={wd.id} className="world">
            <h2>
              <Link href={`/topics/${wd.id}`}>{wd.icon} {wd.title}</Link>{" "}
              <small className="muted">{wd.words.length} คำ</small>
            </h2>
            <table className="vocab">
              <thead><tr><th>{L.name}</th><th>คำอ่าน</th><th>ความหมาย</th></tr></thead>
              <tbody>
                {wd.words.map(w => (
                  <tr key={w.slug}>
                    <td lang={L.tts}><Link href={`/words/${w.slug}`}>{L.form(w)}</Link></td>
                    <td className="reading">{L.reading(w)}</td>
                    <td>{w.m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
