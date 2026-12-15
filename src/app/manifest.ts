import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CarbuLibre — Stations & Prix du Plein",
    short_name: "CarbuLibre",
    description:
      "Carte open source des stations-service à proximité en France avec prix officiels en direct et calculateur de plein selon votre voiture.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F8FA",
    theme_color: "#1D4ED8",
    orientation: "portrait-primary",
    lang: "fr",
    categories: ["navigation", "utilities", "travel"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
