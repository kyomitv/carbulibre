import CarbuLibreApp from "@/components/CarbuLibreApp";
import { buildHomeJsonLd } from "@/lib/seo-schema";
import { fetchStationsAround } from "@/lib/stations-server";
import type { StationsApiResponse } from "@/lib/types";

export const revalidate = 600;

export default async function HomePage() {
  let initialData: StationsApiResponse | null = null;
  try {
    initialData = await fetchStationsAround(48.8566, 2.3522, 10);
  } catch {
    initialData = null;
  }

  const schemas = buildHomeJsonLd();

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
        initialData={initialData}
        headingTitle="Prix des carburants en direct & stations-service les moins chères"
      />
    </>
  );
}
