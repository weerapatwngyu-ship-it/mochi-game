import Cc from "@/components/Cc";
import { GAME, BASE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/SiteChrome";
import SpeakButton from "@/components/SpeakButton";
import { getAllWords, getWord, getWorlds } from "@/lib/words";
import { SITE_URL, OG_IMAGE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

// One static page per word, built at deploy time
export const dynamicParams = false;
export function generateStaticParams() {
  return getAllWords().map(w => ({ slug: w.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = getWord((await params).slug);
  if (!w) return {};
  const extra = [w.zh && `จีน ${w.zh} (${w.py})`, w.ja && `ญี่ปุ่น ${w.ja}`].filter(Boolean).join(" ");
  return {
    title: `${w.w} แปลว่า ${w.m}`,
    description: `${w.w} แปลว่า "${w.m}" ${extra} พร้อมเสียงอ่านและตัวอย่างประโยค${w.ex ? `: ${w.ex}` : ""}`.slice(0, 160),
    alternates: { canonical: `/words/${w.slug}` },
    openGraph: { title: `${w.w} แปลว่า ${w.m}`, url: `/words/${w.slug}`, images: [OG_IMAGE] },
    twitter: { title: `${w.w} แปลว่า ${w.m}`, images: [OG_IMAGE] },
  };
}

export default async function WordPage({ params }: Props) {
  const w = getWord((await params).slug);
  if (!w) notFound();
  const all = getAllWords();
  const i = all.indexOf(w);
  const prev = all[i - 1], next = all[i + 1];
  const stage = getWorlds()[w.world.index].stages.find(s => s.id === w.stage.id);
  const related = (stage?.words || []).filter(x => x !== w);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: w.w,
    description: w.m,
    inLanguage: "en",
    url: `${SITE_URL}/words/${w.slug}`,
    inDefinedTermSet: { "@type": "DefinedTermSet", name: "คลังคำศัพท์โมจิ", url: `${SITE_URL}/words` },
  };

  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Header />
      <main id="main" className="wrap narrow">
        <nav className="crumbs">
          <Link href="/learn">หน้าแรก</Link> › <Link href="/words">คลังคำศัพท์</Link> ›{" "}
          <Link href={`/topics/${w.world.id}`}>{w.world.title}</Link> › {w.w}
        </nav>

        <article className="card word-card">
          <h1>
            {w.w} <SpeakButton text={w.us || w.w} lang="en-US" label={`ฟังเสียง ${w.w}`} />
          </h1>
          <p className="meaning">แปลว่า <b>{w.m}</b></p>
          {(w.us || w.uk) && (
            <p className="muted">
              {w.us && <>อเมริกัน: <b>{w.us}</b> </>}
              {w.uk && <>บริติช: <b>{w.uk}</b> <SpeakButton text={w.uk} lang="en-GB" /></>}
            </p>
          )}

          <dl className="langs">
            {w.zh && (
              <div>
                <dt><Cc code="CN" /> ภาษาจีน</dt>
                <dd>
                  <span className="big" lang="zh-CN">{w.zh}</span> <span className="reading">{w.py}</span>{" "}
                  <SpeakButton text={w.zh} lang="zh-CN" src={w.audio.zh ? `${BASE}/audio/zh/${w.audioName}.m4a` : undefined} />
                </dd>
              </div>
            )}
            {w.ja && (
              <div>
                <dt><Cc code="JP" /> ภาษาญี่ปุ่น</dt>
                <dd>
                  <span className="big" lang="ja">{w.ja}</span>{" "}
                  <span className="reading">{w.kana !== w.ja && <>{w.kana} · </>}{w.ro}</span>{" "}
                  <SpeakButton text={w.ja} lang="ja-JP" src={w.audio.ja ? `${BASE}/audio/ja/${w.audioName}.m4a` : undefined} />
                </dd>
              </div>
            )}
          </dl>

          {w.ex && (
            <section className="example">
              <h2>ตัวอย่างประโยค</h2>
              <p lang="en">
                {w.ex} <SpeakButton text={w.ex} lang="en-US" label="ฟังประโยค" />
              </p>
              {w.exm && <p className="muted">{w.exm}</p>}
              {w.sent?.zh.length ? (
                <p lang="zh-CN" className="tiles">{w.sent.zh.map((t, k) => <ruby key={k}>{t.t}<rt>{t.r}</rt></ruby>)}</p>
              ) : null}
              {w.sent?.ja.length ? (
                <p lang="ja" className="tiles">{w.sent.ja.map((t, k) => <ruby key={k}>{t.t}<rt>{t.r}</rt></ruby>)}</p>
              ) : null}
            </section>
          )}

          <div className="cta">
            <a href={GAME} className="btn">ฝึกคำนี้ในเกม</a>
          </div>
        </article>

        {related.length > 0 && (
          <section>
            <h2 className="section-title">คำอื่นในหมวด {w.stage.icon} {w.stage.title}</h2>
            <ul className="word-list">
              {related.map(r => (
                <li key={r.slug}><Link href={`/words/${r.slug}`}><b>{r.w}</b> <span>{r.m}</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        <nav className="pager">
          {prev ? <Link href={`/words/${prev.slug}`}>← {prev.w}</Link> : <span />}
          {next ? <Link href={`/words/${next.slug}`}>{next.w} →</Link> : <span />}
        </nav>
      </main>
      <Footer />
    </div>
  );
}
