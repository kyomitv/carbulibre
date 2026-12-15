import type { FuelCode, Station } from "./types";

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function formatPricePerLiter(price: number): string {
  return price.toFixed(3).replace(".", ",") + " €/L";
}

export function formatEuros(amount: number): string {
  return amount.toFixed(2).replace(".", ",") + " €";
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function formatRelativeTimeFr(isoDate: string | null): {
  label: string;
  isStale: boolean;
} {
  if (!isoDate) return { label: "Date inconnue", isStale: true };
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { label: "Date inconnue", isStale: true };
  }

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMin < 2) return { label: "À l'instant", isStale: false };
  if (diffMin < 60) return { label: `Il y a ${diffMin} min`, isStale: false };
  if (diffHours < 24) return { label: `Il y a ${diffHours} h`, isStale: false };
  if (diffDays === 1) return { label: "Hier", isStale: false };
  if (diffDays <= 4) return { label: `Il y a ${diffDays} j`, isStale: false };
  return { label: `Il y a ${diffDays} j`, isStale: true };
}

export interface ComputedStationMetrics {
  station: Station;
  pricePerLiter: number;
  updatedAt: string | null;
  ruptureTemp: boolean;
  tankCost: number;
  detourCost: number;
  totalRealCost: number;
  tier: "cheap" | "mid" | "high";
}

export function computeStationMetrics(
  stations: Station[],
  fuel: FuelCode,
  litersToFill: number,
  consumptionL100: number
): ComputedStationMetrics[] {
  const valid = stations.filter((s) => {
    const info = s.fuels[fuel];
    return info && typeof info.price === "number" && info.price > 0;
  });

  if (valid.length === 0) return [];

  const prices = valid.map((s) => s.fuels[fuel]!.price).sort((a, b) => a - b);
  const p25 = prices[Math.floor(prices.length * 0.25)] ?? prices[0];
  const p75 = prices[Math.floor(prices.length * 0.75)] ?? prices[prices.length - 1];

  return valid.map((station) => {
    const info = station.fuels[fuel]!;
    const pricePerLiter = info.price;
    const tankCost = pricePerLiter * litersToFill;
    // Coût aller-retour du détour en litres consommés × prix/L
    const detourLiters = ((station.distanceKm * 2) / 100) * consumptionL100;
    const detourCost = detourLiters * pricePerLiter;
    const totalRealCost = tankCost + detourCost;

    let tier: "cheap" | "mid" | "high" = "mid";
    if (pricePerLiter <= p25) tier = "cheap";
    else if (pricePerLiter >= p75 && p75 > p25) tier = "high";

    return {
      station,
      pricePerLiter,
      updatedAt: info.updatedAt,
      ruptureTemp: info.ruptureTemp,
      tankCost,
      detourCost,
      totalRealCost,
      tier,
    };
  });
}
