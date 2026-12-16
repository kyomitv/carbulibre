import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/ville/"],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://carbulibre.vercel.app/sitemap.xml",
    host: "https://carbulibre.vercel.app",
  };
}
