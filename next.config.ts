import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the word data lives in public/packs/*.js (shared with the game); make sure the server build can read it
  outputFileTracingIncludes: { "/**": ["./public/packs/**", "./public/icons/icon-192.png"] },
  async headers() {
    return [
      // the service worker must never be cached, or phones keep an old game
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      // recorded voices never change: cache them for a year
      { source: "/audio/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/privacy.html", destination: "/privacy", permanent: true },
    ];
  },
};

export default nextConfig;
