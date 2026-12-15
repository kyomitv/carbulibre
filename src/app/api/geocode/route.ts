import { NextRequest, NextResponse } from "next/server";
import type { GeocodeResult } from "@/lib/types";

interface GeoPfCompletionItem {
  x: number;
  y: number;
  city?: string;
  zipcode?: string;
  fulltext?: string;
  kind?: string;
  names?: string[];
}

interface GeoPfSearchFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    label?: string;
    city?: string;
    postcode?: string;
    type?: string;
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const completionUrl = `https://data.geopf.fr/geocodage/completion?text=${encodeURIComponent(
      query
    )}&maximumResponses=6`;
    const res = await fetch(completionUrl, {
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 },
    });

    if (res.ok) {
      const data = (await res.json()) as { results?: GeoPfCompletionItem[] };
      const items = data.results ?? [];
      if (items.length > 0) {
        const results: GeocodeResult[] = items.map((item) => ({
          label: item.fulltext || item.names?.[0] || item.city || query,
          city: item.city || item.names?.[0] || "",
          postcode: item.zipcode || "",
          lat: item.y,
          lon: item.x,
          kind: item.kind || "address",
        }));
        return NextResponse.json({ results });
      }
    }

    // Fallback vers /geocodage/search (très efficace sur les codes postaux et communes)
    const searchUrl = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(
      query
    )}&limit=6`;
    const searchRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 },
    });
    if (searchRes.ok) {
      const data = (await searchRes.json()) as { features?: GeoPfSearchFeature[] };
      const results: GeocodeResult[] = (data.features ?? [])
        .filter((f) => f.geometry?.coordinates && f.properties?.label)
        .map((f) => ({
          label: f.properties!.label!,
          city: f.properties!.city ?? "",
          postcode: f.properties!.postcode ?? "",
          lat: f.geometry!.coordinates![1],
          lon: f.geometry!.coordinates![0],
          kind: f.properties!.type ?? "address",
        }));
      return NextResponse.json({ results });
    }

    return NextResponse.json({ results: [] });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
