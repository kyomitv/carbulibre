import type { FuelCode, Station } from "./types";

const EARTH_RADIUS_KM = 6371;
const STALE_THRESHOLD_MS = 72 * 60 * 60 * 1000; // 72 heures (3 jours)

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
  exactLabel: string;
  isStale: boolean;
} {
  if (!isoDate) {
    return { label: "Date inconnue", exactLabel: "Date inconnue", isStale: true };
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { label: "Date inconnue", exactLabel: "Date inconnue", isStale: true };
  }

  const exactLabel = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  })
    .format(date)
    .replace(",", " à");

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const isStale = diffMs > STALE_THRESHOLD_MS;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  let label: string;
  if (diffMin < 2) label = "À l'instant";
  else if (diffMin < 60) label = `Il y a ${diffMin} min`;
  else if (diffHours < 24) label = `Il y a ${diffHours} h`;
  else if (diffDays === 1) label = "Hier";
  else label = `Il y a ${diffDays} j`;

  return { label, exactLabel, isStale };
}

export function getGoogleMapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
}

export function getWazeUrl(lat: number, lon: number): string {
  return `https://waze.com/ul?ll=${lat},${lon}&navigate=yes`;
}

export function formatPriceDelta(delta: number | null | undefined): {
  text: string;
  direction: "up" | "down" | "flat";
} | null {
  if (typeof delta !== "number" || Number.isNaN(delta)) return null;
  if (delta >= 0.001) {
    return {
      text: `+${delta.toFixed(3).replace(".", ",")} € vs hier`,
      direction: "up",
    };
  }
  if (delta <= -0.001) {
    return {
      text: `${delta.toFixed(3).replace(".", ",")} € vs hier`,
      direction: "down",
    };
  }
  return {
    text: "Stable vs hier",
    direction: "flat",
  };
}

export type PriceTier = "cheap" | "mid" | "high";

export interface ComputedStationMetrics {
  station: Station;
  pricePerLiter: number;
  updatedAt: string | null;
  deltaYesterday: number | null;
  isStale: boolean;
  ruptureTemp: boolean;
  tankCost: number;
  detourCost: number;
  totalRealCost: number;
  tier: PriceTier;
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
  const p30 = prices[Math.floor(prices.length * 0.3)] ?? prices[0];
  const p75 = prices[Math.floor(prices.length * 0.75)] ?? prices[prices.length - 1];

  return valid.map((station) => {
    const info = station.fuels[fuel]!;
    const pricePerLiter = info.price;
    const { isStale } = formatRelativeTimeFr(info.updatedAt);
    const tankCost = pricePerLiter * litersToFill;
    const detourLiters = ((station.distanceKm * 2) / 100) * consumptionL100;
    const detourCost = detourLiters * pricePerLiter;
    const totalRealCost = tankCost + detourCost;

    // Code couleur :
    // - Si la dernière maj date (> 72h) -> jaune ("mid") même si le prix est bas
    // - Sinon : vert ("cheap") <= p30, rouge ("high") >= p75, jaune ("mid") entre les deux
    let tier: PriceTier = "mid";
    if (isStale) {
      tier = pricePerLiter >= p75 && p75 > p30 ? "high" : "mid";
    } else if (pricePerLiter <= p30) {
      tier = "cheap";
    } else if (pricePerLiter >= p75 && p75 > p30) {
      tier = "high";
    }

    return {
      station,
      pricePerLiter,
      updatedAt: info.updatedAt,
      deltaYesterday: info.deltaYesterday ?? null,
      isStale,
      ruptureTemp: info.ruptureTemp,
      tankCost,
      detourCost,
      totalRealCost,
      tier,
    };
  });
}
