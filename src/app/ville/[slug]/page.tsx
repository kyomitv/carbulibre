import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CarbuLibreApp from "@/components/CarbuLibreApp";
import { FRENCH_CITIES } from "@/lib/cities";
import { fetchNearbyCommunes, resolveCityBySlug } from "@/lib/communes-server";
import { buildCityJsonLd } from "@/lib/seo-schema";
import { fetchStationsAround } from "@/lib/stations-server";
import type { StationsApiResponse } from "@/lib/types";

export const revalidate = 900;

export function generateStaticParams() {
  return FRENCH_CITIES.map((city) => ({ slug: city.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const city = await resolveCityBySlug(slug);
  if (!city) {
    return {
      title: "Commune introuvable",
      robots: { index: false, follow: false },
    };
  }

  const title = `Prix des carburants à ${city.city} (${city.postcode}) — Stations moins chères`;
  const description = `Comparez les prix des carburants en direct à ${city.city} (${city.department}) : SP95-E10, Gazole, SP98, E85 et GPLc. Trouvez la station la moins chère et calculez votre plein.`;
  const canonicalPath = `/ville/${city.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${title} | CarbuLibre`,
      description,
      url: `https://carbulibre.simonpb.fr${canonicalPath}`,
      type: "website",
      locale: "fr_FR",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: `Prix des carburants à ${city.city} sur CarbuLibre`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | CarbuLibre`,
      description,
      images: ["/og-image.jpg"],
    },
  };
}

export default async function CityFuelPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const city = await resolveCityBySlug(slug);
  if (!city) {
    notFound();
  }

  const [stationsResult, nearbyResult] = await Promise.allSettled([
    fetchStationsAround(city.lat, city.lon, 10),
    fetchNearbyCommunes(city.department, city.slug, 16),
  ]);

  let initialData: StationsApiResponse | null =
    stationsResult.status === "fulfilled" ? stationsResult.value : null;

  // Si aucune station dans les 10 km (zone rurale), élargir automatiquement à 25 km
  if (initialData && initialData.stations.length === 0) {
    try {
      initialData = await fetchStationsAround(city.lat, city.lon, 25);
    } catch {
      // Conserver initialData vide
    }
  }

  const nearbyCities =
    nearbyResult.status === "fulfilled" ? nearbyResult.value : undefined;

  const schemas = buildCityJsonLd(city, initialData?.stations ?? []);

  return (
    <>
      {schemas.map((schema, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <CarbuLibreApp
        initialCenter={{
          lat: city.lat,
          lon: city.lon,
          label: `${city.city} (${city.postcode})`,
        }}
        initialData={initialData}
        headingTitle={`Stations-service les moins chères à ${city.city} (${city.postcode})`}
        ignoreSavedLocation
        nearbyCities={nearbyCities}
        nearbyHeading={`Communes proches (${city.department})`}
      />
    </>
  );
}
