import type { MetadataRoute } from "next";
import { FRENCH_CITIES } from "@/lib/cities";

const BASE_URL = "https://carbulibre.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const cityEntries: MetadataRoute.Sitemap = FRENCH_CITIES.map((city) => ({
    url: `${BASE_URL}/ville/${city.slug}`,
    lastModified: now,
    changeFrequency: "hourly",
    priority: 0.85,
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
