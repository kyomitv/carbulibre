import type { MetadataRoute } from "next";
import { fetchSitemapCommuneSlugs } from "@/lib/communes-server";

const BASE_URL = "https://carbulibre.simonpb.fr";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const communes = await fetchSitemapCommuneSlugs();

  const cityEntries: MetadataRoute.Sitemap = communes.map((c) => ({
    url: `${BASE_URL}/ville/${c.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: c.priority,
  }));

  return [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "always",
      priority: 1.0,
    },
    ...cityEntries,
  ];
}
