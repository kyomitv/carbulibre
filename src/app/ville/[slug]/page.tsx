import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CarbuLibreApp from "@/components/CarbuLibreApp";
import { FRENCH_CITIES, getCityBySlug } from "@/lib/cities";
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
  const city = getCityBySlug(slug);
  if (!city) {
    return {
      title: "Ville introuvable",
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
      url: `https://carbulibre.vercel.app${canonicalPath}`,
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
  const city = getCityBySlug(slug);
  if (!city) {
    notFound();
  }

  let initialData: StationsApiResponse | null = null;
  try {
    initialData = await fetchStationsAround(city.lat, city.lon, 10);
  } catch {
    initialData = null;
  }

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
      />
    </>
  );
}
