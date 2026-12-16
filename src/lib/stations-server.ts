import { haversineKm } from "./geo";
import type { FuelCode, FuelPriceInfo, Station, StationsApiResponse } from "./types";
import { getYesterdayPricesMap } from "./yesterday-prices";

const GOUV_API_BASE =
  "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records";

const AAZ_API_BASE = "https://api.prix-carburants.2aaz.fr/stations/around";

interface GouvRecord {
  id: number;
  adresse?: string;
  ville?: string;
  cp?: string;
  pop?: string;
  geom?: { lat: number; lon: number };
  horaires_automate_24_24?: string;
  services_service?: string[] | null;
  carburants_rupture_temporaire?: string | null;
  gazole_prix?: number | null;
  gazole_maj?: string | null;
  e10_prix?: number | null;
  e10_maj?: string | null;
  sp95_prix?: number | null;
  sp95_maj?: string | null;
  sp98_prix?: number | null;
  sp98_maj?: string | null;
  e85_prix?: number | null;
  e85_maj?: string | null;
  gplc_prix?: number | null;
  gplc_maj?: string | null;
}

interface AazFuel {
  shortName?: string;
  available?: boolean;
  Update?: { value?: string };
  Price?: { value?: number };
}

interface AazStation {
  id: number;
  name?: string;
  type?: string;
  Brand?: { name?: string };
  Address?: { street_line?: string; city_line?: string };
  Coordinates?: { latitude?: number; longitude?: number };
  Fuels?: AazFuel[];
}

const SELECT_FIELDS = [
  "id",
  "adresse",
  "ville",
  "cp",
  "pop",
  "geom",
  "horaires_automate_24_24",
  "services_service",
  "carburants_rupture_temporaire",
  "gazole_prix",
  "gazole_maj",
  "e10_prix",
  "e10_maj",
  "sp95_prix",
  "sp95_maj",
  "sp98_prix",
  "sp98_maj",
  "e85_prix",
  "e85_maj",
  "gplc_prix",
  "gplc_maj",
].join(",");

async function fetchGouvStations(
  lat: number,
  lon: number,
  radiusKm: number
): Promise<GouvRecord[]> {
  const whereClause = `within_distance(geom,geom'POINT(${lon} ${lat})',${radiusKm}km)`;
  const baseUrl = `${GOUV_API_BASE}?select=${encodeURIComponent(
    SELECT_FIELDS
  )}&where=${encodeURIComponent(whereClause)}&limit=100`;

  const res = await fetch(baseUrl, {
    signal: AbortSignal.timeout(5500),
    next: { revalidate: 300 },
  });

  if (!res.ok) {
    throw new Error(`data.economie.gouv.fr HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    total_count?: number;
    results?: GouvRecord[];
  };
  const records = data.results ?? [];

  if ((data.total_count ?? 0) > 100 && records.length === 100) {
    try {
      const page2Res = await fetch(`${baseUrl}&offset=100`, {
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 300 },
      });
      if (page2Res.ok) {
        const page2Data = (await page2Res.json()) as { results?: GouvRecord[] };
        if (page2Data.results) {
          records.push(...page2Data.results);
        }
      }
    } catch {
      // Keep first 100 stations if page 2 times out
    }
  }

  return records;
}

async function fetchAazEnrichment(
  lat: number,
  lon: number,
  radiusKm: number
): Promise<AazStation[]> {
  const url = `${AAZ_API_BASE}/${lat.toFixed(5)},${lon.toFixed(
    5
  )}?responseFields=Fuels,Price&distance=${radiusKm}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(2800),
    next: { revalidate: 300 },
  });
  if (!res.ok) {
    throw new Error(`2aaz HTTP ${res.status}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as AazStation[]) : [];
}

function mapAazFuelCode(shortName?: string): FuelCode | null {
  switch (shortName) {
    case "Gazole":
      return "Gazole";
    case "SP95-E10":
    case "E10":
      return "E10";
    case "SP95":
      return "SP95";
    case "SP98":
      return "SP98";
    case "E85":
      return "E85";
    case "GPLc":
      return "GPLc";
    default:
      return null;
  }
}

export async function fetchStationsAround(
  lat: number,
  lon: number,
  rawRadius = 10
): Promise<StationsApiResponse> {
  const radiusKm = Math.min(50, Math.max(1, Number.isNaN(rawRadius) ? 10 : rawRadius));

  const [gouvResult, aazResult, yesterdayResult] = await Promise.allSettled([
    fetchGouvStations(lat, lon, radiusKm),
    fetchAazEnrichment(lat, lon, radiusKm),
    getYesterdayPricesMap(),
  ]);

  const yesterdayMap =
    yesterdayResult.status === "fulfilled" ? yesterdayResult.value : new Map();

  const sources: string[] = [];
  const aazMap = new Map<number, AazStation>();

  if (aazResult.status === "fulfilled") {
    sources.push("prix-carburants.2aaz.fr");
    for (const s of aazResult.value) {
      aazMap.set(s.id, s);
    }
  }

  let stations: Station[] = [];

  if (gouvResult.status === "fulfilled") {
    sources.unshift("data.economie.gouv.fr");

    stations = gouvResult.value
      .filter((r) => r.geom && typeof r.geom.lat === "number" && typeof r.geom.lon === "number")
      .map((r) => {
        const enriched = aazMap.get(r.id);
        const ydayFuels = yesterdayMap.get(r.id);
        const brand = enriched?.Brand?.name ?? null;
        const stationName =
          enriched?.name?.trim() ||
          (brand ? `${brand} ${r.ville ?? ""}`.trim() : `Station ${r.ville ?? r.cp ?? ""}`.trim());

        const tempRuptures = new Set(
          (r.carburants_rupture_temporaire ?? "")
            .split(";")
            .map((x) => x.trim().toLowerCase())
            .filter(Boolean)
        );

        const fuels: Partial<Record<FuelCode, FuelPriceInfo>> = {};
        const fuelSpecs: Array<{
          code: FuelCode;
          key: string;
          price: number | null | undefined;
          maj: string | null | undefined;
        }> = [
          { code: "Gazole", key: "gazole", price: r.gazole_prix, maj: r.gazole_maj },
          { code: "E10", key: "e10", price: r.e10_prix, maj: r.e10_maj },
          { code: "SP95", key: "sp95", price: r.sp95_prix, maj: r.sp95_maj },
          { code: "SP98", key: "sp98", price: r.sp98_prix, maj: r.sp98_maj },
          { code: "E85", key: "e85", price: r.e85_prix, maj: r.e85_maj },
          { code: "GPLc", key: "gplc", price: r.gplc_prix, maj: r.gplc_maj },
        ];

        for (const spec of fuelSpecs) {
          if (typeof spec.price === "number" && spec.price > 0) {
            const ydayPrice = ydayFuels?.[spec.code];
            const deltaYesterday =
              typeof ydayPrice === "number" && ydayPrice > 0
                ? Number((spec.price - ydayPrice).toFixed(3))
                : null;
            fuels[spec.code] = {
              code: spec.code,
              price: spec.price,
              updatedAt: spec.maj ?? null,
              ruptureTemp: tempRuptures.has(spec.key),
              deltaYesterday,
            };
          }
        }

        const stLat = r.geom!.lat;
        const stLon = r.geom!.lon;

        return {
          id: r.id,
          name: stationName,
          brand,
          address: r.adresse ?? "",
          city: r.ville ?? "",
          postcode: r.cp ?? "",
          lat: stLat,
          lon: stLon,
          distanceKm: haversineKm(lat, lon, stLat, stLon),
          isHighway: r.pop === "A",
          is24h: r.horaires_automate_24_24 === "Oui",
          services: Array.isArray(r.services_service) ? r.services_service : [],
          fuels,
        };
      });
  } else if (aazResult.status === "fulfilled") {
    stations = aazResult.value
      .filter(
        (s) =>
          s.Coordinates &&
          typeof s.Coordinates.latitude === "number" &&
          typeof s.Coordinates.longitude === "number"
      )
      .map((s) => {
        const ydayFuels = yesterdayMap.get(s.id);
        const fuels: Partial<Record<FuelCode, FuelPriceInfo>> = {};
        for (const f of s.Fuels ?? []) {
          const code = mapAazFuelCode(f.shortName);
          if (code && f.Price?.value && f.Price.value > 0) {
            const ydayPrice = ydayFuels?.[code];
            const deltaYesterday =
              typeof ydayPrice === "number" && ydayPrice > 0
                ? Number((f.Price.value - ydayPrice).toFixed(3))
                : null;
            fuels[code] = {
              code,
              price: f.Price.value,
              updatedAt: f.Update?.value ?? null,
              ruptureTemp: f.available === false,
              deltaYesterday,
            };
          }
        }
        const stLat = s.Coordinates!.latitude!;
        const stLon = s.Coordinates!.longitude!;
        const cityLine = s.Address?.city_line ?? "";
        const cpMatch = cityLine.match(/^(\d{5})\s+(.*)$/);

        return {
          id: s.id,
          name: s.name ?? s.Brand?.name ?? "Station-service",
          brand: s.Brand?.name ?? null,
          address: s.Address?.street_line ?? "",
          city: cpMatch ? cpMatch[2] : cityLine,
          postcode: cpMatch ? cpMatch[1] : "",
          lat: stLat,
          lon: stLon,
          distanceKm: haversineKm(lat, lon, stLat, stLon),
          isHighway: s.type === "A",
          is24h: false,
          services: [],
          fuels,
        };
      });
  } else {
    throw new Error("Impossible de joindre les APIs open data carburant.");
  }

  return {
    stations,
    totalFound: stations.length,
    center: { lat, lon },
    radiusKm,
    fetchedAt: new Date().toISOString(),
    sources,
  };
}
