import type { MetadataRoute } from "next";
import { getAllWords } from "@/lib/words";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/play`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/words`, changeFrequency: "weekly", priority: 0.8 },
    ...getAllWords().map(w => ({ url: `${SITE_URL}/words/${w.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
