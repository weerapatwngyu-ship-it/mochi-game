import type { Metadata, Viewport } from "next";
import { SITE_URL, SITE_NAME, SITE_DESC, BASE, OG_IMAGE } from "@/lib/site";
import IconSwap from "@/components/IconSwap";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL + "/"),
  title: { default: `${SITE_NAME} — เกมเรียนคำศัพท์ อังกฤษ จีน ญี่ปุ่น ฟรี`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESC,
  applicationName: SITE_NAME,
  manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: `${BASE}/icons/icon-192.png`, apple: `${BASE}/icons/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: "โมจิ", statusBarStyle: "default" },
  openGraph: {
    type: "website", locale: "th_TH", siteName: SITE_NAME,
    title: SITE_NAME, description: SITE_DESC,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESC, images: [OG_IMAGE] },
};

export const viewport: Viewport = {
  themeColor: "#ff7a59",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <a href="#main" className="skip">ข้ามไปที่เนื้อหา</a>
        {children}
        <IconSwap base={BASE} />
      </body>
    </html>
  );
}
