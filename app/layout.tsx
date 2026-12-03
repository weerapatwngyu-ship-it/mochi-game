import type { Metadata, Viewport } from "next";
import { SITE_URL, SITE_NAME, SITE_DESC } from "@/lib/site";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — เกมเรียนคำศัพท์ อังกฤษ จีน ญี่ปุ่น ฟรี`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESC,
  applicationName: SITE_NAME,
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "โมจิ", statusBarStyle: "default" },
  openGraph: {
    type: "website", locale: "th_TH", siteName: SITE_NAME,
    title: SITE_NAME, description: SITE_DESC,
    // the image itself comes from app/opengraph-image.tsx (and app/words/[slug]/opengraph-image.tsx per word)
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESC },
  alternates: { canonical: "/" },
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
      <body>{children}</body>
    </html>
  );
}
