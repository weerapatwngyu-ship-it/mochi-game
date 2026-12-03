import { GAME, BASE } from "@/lib/site";
import type { Metadata } from "next";
import { Header, Footer } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "นโยบายความเป็นส่วนตัว",
  description: "ข้อมูลที่เกมโมจิ ดวลคำศัพท์เก็บ วิธีใช้ และวิธีขอลบข้อมูล",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <div className="site">
      <Header />
      <main id="main" className="wrap narrow prose">
        <h1>นโยบายความเป็นส่วนตัว</h1>
        <p>เกม <b>โมจิ ดวลคำศัพท์</b> เก็บข้อมูลเท่าที่จำเป็นเพื่อให้เล่นต่อได้ทุกเครื่อง</p>

        <h2>ข้อมูลที่เก็บ</h2>
        <ul>
          <li>อีเมลและชื่อจากบัญชีที่ใช้ล็อกอิน (เช่น Google) เพื่อระบุบัญชีของคุณ</li>
          <li>ความคืบหน้าในเกม (ด่าน คำศัพท์ คะแนน) และชื่อ/ธงประเทศที่คุณตั้งเอง</li>
          <li>ผลการดวลและคะแนนจัดอันดับ</li>
        </ul>

        <h2>การใช้ข้อมูล</h2>
        <p>ใช้เพื่อบันทึกและซิงก์ความคืบหน้า และแสดงชื่อในการดวลและตารางอันดับเท่านั้น ไม่ขาย ไม่แชร์ให้บุคคลอื่น ไม่ใช้โฆษณา</p>

        <h2>ที่เก็บข้อมูล</h2>
        <p>ข้อมูลเก็บบน Supabase และแต่ละบัญชีเข้าถึงได้เฉพาะข้อมูลของตัวเอง</p>

        <h2>ลบข้อมูล</h2>
        <p>ต้องการลบบัญชีและข้อมูลทั้งหมด ติดต่อ <a href="mailto:weerapatwngyu@gmail.com">weerapatwngyu@gmail.com</a></p>

        <hr />
        <h2 lang="en">Privacy Policy (English)</h2>
        <p lang="en">
          Mochi Vocabulary Duel stores only your login email and name, your game progress, duel results and the display name
          you choose, so you can continue on any device. Data is kept on Supabase, is never sold or shared, and is not used
          for ads. To delete your account, email the address above.
        </p>
        <p><a href={GAME}>← กลับไปเล่นเกม</a></p>
      </main>
      <Footer />
    </div>
  );
}
