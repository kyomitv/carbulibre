import { NextRequest, NextResponse } from "next/server";
import type { VehicleProfile } from "@/lib/types";
import {
  estimateTankCapacity,
  mapAdemeEnergieToFuel,
  POPULAR_VEHICLES,
} from "@/lib/vehicles";

interface AdemeLine {
  _id?: string;
  Marque?: string;
  Modèle?: string;
  Description_Commerciale?: string;
  Energie?: string;
  Conso_vitesse_mixte_Min?: number;
  Conso_vitesse_mixte_Max?: number;
  Gamme?: string;
  Carrosserie?: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (!query) {
    return NextResponse.json({ results: POPULAR_VEHICLES });
  }

  const lower = query.toLowerCase();
  const localMatches = POPULAR_VEHICLES.filter(
    (v) =>
      v.brand.toLowerCase().includes(lower) ||
      v.model.toLowerCase().includes(lower) ||
      v.description.toLowerCase().includes(lower)
  );

  try {
    const ademeUrl = `https://data.ademe.fr/data-fair/api/v1/datasets/ademe-car-labelling/lines?q=${encodeURIComponent(
      query
    )}&size=15`;
    const res = await fetch(ademeUrl, {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 86400 },
    });

    if (!res.ok) {
      return NextResponse.json({ results: localMatches });
    }

    const data = (await res.json()) as { results?: AdemeLine[] };
    const seen = new Set<string>(
      localMatches.map((m) => `${m.brand.toUpperCase()}-${m.description.toUpperCase()}`)
    );

    const ademeProfiles: VehicleProfile[] = [];
    for (const row of data.results ?? []) {
      const brand = row.Marque?.trim() ?? "";
      const model = row.Modèle?.trim() ?? "";
      const desc = row.Description_Commerciale?.trim() || model;
      if (!brand || !desc) continue;

      const dedupeKey = `${brand.toUpperCase()}-${desc.toUpperCase()}-${row.Energie ?? ""}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const { fuel, isElectric } = mapAdemeEnergieToFuel(row.Energie);
      const isHybrid = (row.Energie ?? "").toUpperCase().includes("ELEC");
      const consoMin = row.Conso_vitesse_mixte_Min;
      const consoMax = row.Conso_vitesse_mixte_Max;
      const avgConso =
        typeof consoMin === "number" && typeof consoMax === "number"
          ? Number(((consoMin + consoMax) / 2).toFixed(1))
          : typeof consoMin === "number"
          ? Number(consoMin.toFixed(1))
          : 5.8;

      ademeProfiles.push({
        id: `ademe-${row._id ?? dedupeKey}`,
        brand: brand.charAt(0) + brand.slice(1).toLowerCase(),
        model,
        description: `${desc} (${row.Energie ?? "Thermique"})`,
        fuel,
        tankLiters: isElectric
          ? 0
          : estimateTankCapacity(model || desc, row.Gamme, row.Carrosserie, isHybrid),
        consumptionL100: isElectric ? 0 : avgConso,
        source: "ademe",
        isElectric,
      });
    }

    return NextResponse.json({
      results: [...localMatches, ...ademeProfiles].slice(0, 20),
    });
  } catch {
    return NextResponse.json({ results: localMatches });
  }
}
