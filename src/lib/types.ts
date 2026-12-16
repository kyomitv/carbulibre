export type FuelCode = "E10" | "Gazole" | "SP95" | "SP98" | "E85" | "GPLc";

export interface FuelOption {
  code: FuelCode;
  label: string;
  shortLabel: string;
  badgeColor: string;
}

export const FUEL_OPTIONS: FuelOption[] = [
  { code: "E10", label: "SP95-E10", shortLabel: "E10", badgeColor: "#059669" },
  { code: "Gazole", label: "Gazole (Diesel)", shortLabel: "Gazole", badgeColor: "#D97706" },
  { code: "SP95", label: "Sans Plomb 95", shortLabel: "SP95", badgeColor: "#0D9488" },
  { code: "SP98", label: "Sans Plomb 98", shortLabel: "SP98", badgeColor: "#2563EB" },
  { code: "E85", label: "Superéthanol E85", shortLabel: "E85", badgeColor: "#0284C7" },
  { code: "GPLc", label: "GPL-c", shortLabel: "GPLc", badgeColor: "#4F46E5" },
];

export interface FuelPriceInfo {
  code: FuelCode;
  price: number;
  updatedAt: string | null;
  ruptureTemp: boolean;
  deltaYesterday?: number | null;
}

export interface Station {
  id: number;
  name: string;
  brand: string | null;
  address: string;
  city: string;
  postcode: string;
  lat: number;
  lon: number;
  distanceKm: number;
  isHighway: boolean;
  is24h: boolean;
  services: string[];
  fuels: Partial<Record<FuelCode, FuelPriceInfo>>;
}

export interface StationsApiResponse {
  stations: Station[];
  totalFound: number;
  center: { lat: number; lon: number };
  radiusKm: number;
  fetchedAt: string;
  sources: string[];
}

export interface GeocodeResult {
  label: string;
  city: string;
  postcode: string;
  lat: number;
  lon: number;
  kind: string;
}

export interface VehicleProfile {
  id: string;
  brand: string;
  model: string;
  description: string;
  fuel: FuelCode;
  tankLiters: number;
  consumptionL100: number;
  source: "popular" | "ademe" | "custom";
  isElectric?: boolean;
}

export type SortMode = "price" | "totalCost" | "distance";
