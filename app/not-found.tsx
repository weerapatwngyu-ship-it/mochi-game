import Link from "next/link";
import { Header, Footer } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <div className="site">
      <Header />
      <main id="main" className="wrap narrow center">
        <h1>ไม่พบหน้านี้</h1>
        <p className="lead">ลองกลับไปที่ <Link href="/learn">หน้าแรก</Link> หรือ <Link href="/words">คลังคำศัพท์</Link></p>
      </main>
      <Footer />
    </div>
  );
}
