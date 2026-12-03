import type { NextConfig } from "next";

// Built as plain files (`next build` writes them to out/) and served by GitHub Pages, next to the game.
// No server means nothing to break into: every page is a file made at build time.
const base = (process.env.BASE_PATH || "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "export",
  basePath: base || undefined,
  trailingSlash: true,          // /words/apple/ -> words/apple/index.html, which GitHub Pages serves directly
  images: { unoptimized: true },
  poweredByHeader: false,
  env: { BASE_PATH: base },
};

export default nextConfig;
