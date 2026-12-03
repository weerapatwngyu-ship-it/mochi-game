export const dynamic = "force-static";
import type { MetadataRoute } from "next";
import { getAllWords, getWorlds } from "@/lib/words";
import { LANG_PAGES } from "@/lib/langs";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/learn/`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/words/`, changeFrequency: "weekly", priority: 0.8 },
    ...Object.values(LANG_PAGES).map(l => ({ url: `${SITE_URL}${l.path}/`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...getWorlds().map(w => ({ url: `${SITE_URL}/topics/${w.id}/`, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/privacy/`, changeFrequency: "yearly", priority: 0.2 },
    ...getAllWords().map(w => ({ url: `${SITE_URL}/words/${w.slug}/`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
