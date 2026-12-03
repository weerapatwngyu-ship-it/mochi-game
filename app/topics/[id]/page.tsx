import { GAME, BASE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/SiteChrome";
import SpeakButton from "@/components/SpeakButton";
import { getWorlds } from "@/lib/words";

type Props = { params: Promise<{ id: string }> };

// One page per world (topic): "คำศัพท์หมวดร้านกาแฟและร้านอาหาร"
export const dynamicParams = false;
export function generateStaticParams() {
  return getWorlds().map(w => ({ id: w.id }));
}

const findWorld = (id: string) => getWorlds().find(w => w.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const wd = findWorld((await params).id);
  if (!wd) return {};
  const words = wd.stages.flatMap(s => s.words);
  const sample = words.slice(0, 6).map(w => `${w.w} (${w.m})`).join(", ");
  return {
    title: `คำศัพท์หมวด${wd.title} ${words.length} คำ — อังกฤษ จีน ญี่ปุ่น`,
    description: `รวมคำศัพท์หมวด${wd.title} ${words.length} คำ แปลไทย พร้อมภาษาจีน ญี่ปุ่น และเสียงอ่าน เช่น ${sample}`.slice(0, 160),
    alternates: { canonical: `/topics/${wd.id}` },
  };
}

export default async function TopicPage({ params }: Props) {
  const wd = findWorld((await params).id);
  if (!wd) notFound();
  const worlds = getWorlds();
  const prev = worlds[wd.index - 1], next = worlds[wd.index + 1];
  const total = wd.stages.reduce((n, s) => n + s.words.length, 0);

  return (
    <div className="site">
      <Header />
      <main id="main" className="wrap">
        <nav className="crumbs">
          <Link href="/learn">หน้าแรก</Link> › <Link href="/words">คลังคำศัพท์</Link> › {wd.title}
        </nav>
        <h1>{wd.icon} คำศัพท์หมวด{wd.title}</h1>
        <p className="lead">
          {total} คำในโลกที่ {wd.index + 1} ของเกมโมจิ แบ่งเป็น {wd.stages.length} บทเรียน
          ทุกคำมีคำแปลไทย ภาษาจีนพร้อมพินอิน และภาษาญี่ปุ่นพร้อมคำอ่าน กดชื่อคำเพื่อดูตัวอย่างประโยค
        </p>
        <div className="cta"><a href={GAME} className="btn">ฝึกหมวดนี้ในเกม</a></div>

        {wd.stages.map(st => (
          <section key={st.id} className="stage">
            <h2>{st.icon} {st.title}</h2>
            <table className="vocab">
              <thead><tr><th>อังกฤษ</th><th>ความหมาย</th><th>จีน</th><th>ญี่ปุ่น</th></tr></thead>
              <tbody>
                {st.words.map(w => (
                  <tr key={w.slug}>
                    <td>
                      <Link href={`/words/${w.slug}`}><b>{w.w}</b></Link>{" "}
                      <SpeakButton text={w.us || w.w} lang="en-US" />
                    </td>
                    <td>{w.m}</td>
                    <td lang="zh-CN">{w.zh}<br /><span className="reading">{w.py}</span></td>
                    <td lang="ja">{w.ja}<br /><span className="reading">{w.ro}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}

        <nav className="pager">
          {prev ? <Link href={`/topics/${prev.id}`}>← {prev.icon} {prev.title}</Link> : <span />}
          {next ? <Link href={`/topics/${next.id}`}>{next.icon} {next.title} →</Link> : <span />}
        </nav>
      </main>
      <Footer />
    </div>
  );
}
