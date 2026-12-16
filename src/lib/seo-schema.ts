import type { FrenchCity } from "./cities";
import type { Station } from "./types";

const SITE_URL = "https://carbulibre.simonpb.fr";

export const FAQ_ITEMS = [
  {
    question: "Comment sont mis à jour les prix des carburants sur CarbuLibre ?",
    answer:
      "Les tarifs affichés proviennent directement du flux instantané officiel du Ministère de l'Économie (DGCCRF via data.economie.gouv.fr), actualisé toutes les 10 minutes. La date et l'heure exactes de mise à jour figurent sur chaque station.",
  },
  {
    question: "Comment fonctionne le calcul du prix du plein avec ma voiture ?",
    answer:
      "Sélectionnez votre modèle via la base ouverte ADEME Car Labelling ou réglez manuellement la capacité du réservoir (en litres) et le taux de remplissage. CarbuLibre calcule le coût total du plein et peut intégrer le coût du détour aller-retour.",
  },
  {
    question: "Que signifient les couleurs vert plein, vert, jaune et rouge ?",
    answer:
      "Le vert plein (★) indique la station la moins chère de la zone visible. Le vert désigne les stations les moins chères à jour, le jaune les prix intermédiaires ou les relevés de plus de 72 h, et le rouge les stations les plus chères.",
  },
];

export function buildHomeJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "CarbuLibre",
      url: SITE_URL,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      inLanguage: "fr",
      isAccessibleForFree: true,
      description:
        "Carte interactive open source des stations-service les moins chères en France avec calcul du prix du plein selon votre voiture.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];
}

export function buildCityJsonLd(city: FrenchCity, stations: Station[]) {
  const topStations = [...stations]
    .filter((s) => typeof s.fuels.E10?.price === "number" || typeof s.fuels.Gazole?.price === "number")
    .sort((a, b) => {
      const pa = a.fuels.E10?.price ?? a.fuels.Gazole?.price ?? 99;
      const pb = b.fuels.E10?.price ?? b.fuels.Gazole?.price ?? 99;
      return pa - pb;
    })
    .slice(0, 10);

  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Accueil",
          item: SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: `Carburants à ${city.city}`,
          item: `${SITE_URL}/ville/${city.slug}`,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Stations-service les moins chères à ${city.city}`,
      numberOfItems: topStations.length,
      itemListElement: topStations.map((st, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "GasStation",
          name: st.name,
          address: {
            "@type": "PostalAddress",
            streetAddress: st.address,
            addressLocality: st.city,
            postalCode: st.postcode,
            addressCountry: "FR",
          },
          geo: {
            "@type": "GeoCoordinates",
            latitude: st.lat,
            longitude: st.lon,
          },
        },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];
}
