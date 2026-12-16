import type { GeocodeResult } from "./types";

export interface FrenchCity extends GeocodeResult {
  slug: string;
  department: string;
}

export const FRENCH_CITIES: FrenchCity[] = [
  { slug: "paris", department: "75", label: "Paris (75001)", city: "Paris", postcode: "75001", lat: 48.8566, lon: 2.3522, kind: "city" },
  { slug: "marseille", department: "13", label: "Marseille (13001)", city: "Marseille", postcode: "13001", lat: 43.2965, lon: 5.3698, kind: "city" },
  { slug: "lyon", department: "69", label: "Lyon (69001)", city: "Lyon", postcode: "69001", lat: 45.764, lon: 4.8357, kind: "city" },
  { slug: "toulouse", department: "31", label: "Toulouse (31000)", city: "Toulouse", postcode: "31000", lat: 43.6047, lon: 1.4442, kind: "city" },
  { slug: "nice", department: "06", label: "Nice (06000)", city: "Nice", postcode: "06000", lat: 43.7102, lon: 7.262, kind: "city" },
  { slug: "nantes", department: "44", label: "Nantes (44000)", city: "Nantes", postcode: "44000", lat: 47.2184, lon: -1.5536, kind: "city" },
  { slug: "montpellier", department: "34", label: "Montpellier (34000)", city: "Montpellier", postcode: "34000", lat: 43.6108, lon: 3.8767, kind: "city" },
  { slug: "strasbourg", department: "67", label: "Strasbourg (67000)", city: "Strasbourg", postcode: "67000", lat: 48.5734, lon: 7.7521, kind: "city" },
  { slug: "bordeaux", department: "33", label: "Bordeaux (33000)", city: "Bordeaux", postcode: "33000", lat: 44.8378, lon: -0.5792, kind: "city" },
  { slug: "lille", department: "59", label: "Lille (59000)", city: "Lille", postcode: "59000", lat: 50.6292, lon: 3.0573, kind: "city" },
  { slug: "rennes", department: "35", label: "Rennes (35000)", city: "Rennes", postcode: "35000", lat: 48.1173, lon: -1.6778, kind: "city" },
  { slug: "reims", department: "51", label: "Reims (51100)", city: "Reims", postcode: "51100", lat: 49.2583, lon: 4.0317, kind: "city" },
  { slug: "toulon", department: "83", label: "Toulon (83000)", city: "Toulon", postcode: "83000", lat: 43.1242, lon: 5.928, kind: "city" },
  { slug: "saint-etienne", department: "42", label: "Saint-Étienne (42000)", city: "Saint-Étienne", postcode: "42000", lat: 45.4397, lon: 4.3872, kind: "city" },
  { slug: "le-havre", department: "76", label: "Le Havre (76600)", city: "Le Havre", postcode: "76600", lat: 49.4944, lon: 0.1079, kind: "city" },
  { slug: "grenoble", department: "38", label: "Grenoble (38000)", city: "Grenoble", postcode: "38000", lat: 45.1885, lon: 5.7245, kind: "city" },
  { slug: "dijon", department: "21", label: "Dijon (21000)", city: "Dijon", postcode: "21000", lat: 47.322, lon: 5.0415, kind: "city" },
  { slug: "angers", department: "49", label: "Angers (49000)", city: "Angers", postcode: "49000", lat: 47.4784, lon: -0.5632, kind: "city" },
  { slug: "nimes", department: "30", label: "Nîmes (30000)", city: "Nîmes", postcode: "30000", lat: 43.8367, lon: 4.3601, kind: "city" },
  { slug: "clermont-ferrand", department: "63", label: "Clermont-Ferrand (63000)", city: "Clermont-Ferrand", postcode: "63000", lat: 45.7772, lon: 3.087, kind: "city" },
  { slug: "aix-en-provence", department: "13", label: "Aix-en-Provence (13100)", city: "Aix-en-Provence", postcode: "13100", lat: 43.5297, lon: 5.4474, kind: "city" },
  { slug: "brest", department: "29", label: "Brest (29200)", city: "Brest", postcode: "29200", lat: 48.3904, lon: -4.4861, kind: "city" },
  { slug: "tours", department: "37", label: "Tours (37000)", city: "Tours", postcode: "37000", lat: 47.3941, lon: 0.6848, kind: "city" },
  { slug: "amiens", department: "80", label: "Amiens (80000)", city: "Amiens", postcode: "80000", lat: 49.8941, lon: 2.2958, kind: "city" },
  { slug: "limoges", department: "87", label: "Limoges (87000)", city: "Limoges", postcode: "87000", lat: 45.8336, lon: 1.2611, kind: "city" },
  { slug: "annecy", department: "74", label: "Annecy (74000)", city: "Annecy", postcode: "74000", lat: 45.8992, lon: 6.1294, kind: "city" },
  { slug: "perpignan", department: "66", label: "Perpignan (66000)", city: "Perpignan", postcode: "66000", lat: 42.6887, lon: 2.8948, kind: "city" },
  { slug: "metz", department: "57", label: "Metz (57000)", city: "Metz", postcode: "57000", lat: 49.1193, lon: 6.1757, kind: "city" },
  { slug: "besancon", department: "25", label: "Besançon (25000)", city: "Besançon", postcode: "25000", lat: 47.2378, lon: 6.0241, kind: "city" },
  { slug: "orleans", department: "45", label: "Orléans (45000)", city: "Orléans", postcode: "45000", lat: 47.903, lon: 1.9093, kind: "city" },
  { slug: "rouen", department: "76", label: "Rouen (76000)", city: "Rouen", postcode: "76000", lat: 49.4432, lon: 1.0999, kind: "city" },
  { slug: "mulhouse", department: "68", label: "Mulhouse (68100)", city: "Mulhouse", postcode: "68100", lat: 47.7508, lon: 7.3359, kind: "city" },
  { slug: "caen", department: "14", label: "Caen (14000)", city: "Caen", postcode: "14000", lat: 49.1829, lon: -0.3707, kind: "city" },
  { slug: "nancy", department: "54", label: "Nancy (54000)", city: "Nancy", postcode: "54000", lat: 48.6921, lon: 6.1844, kind: "city" },
  { slug: "avignon", department: "84", label: "Avignon (84000)", city: "Avignon", postcode: "84000", lat: 43.9493, lon: 4.8055, kind: "city" },
  { slug: "poitiers", department: "86", label: "Poitiers (86000)", city: "Poitiers", postcode: "86000", lat: 46.5802, lon: 0.3404, kind: "city" },
  { slug: "la-rochelle", department: "17", label: "La Rochelle (17000)", city: "La Rochelle", postcode: "17000", lat: 46.1603, lon: -1.1511, kind: "city" },
  { slug: "pau", department: "64", label: "Pau (64000)", city: "Pau", postcode: "64000", lat: 43.2951, lon: -0.3708, kind: "city" },
  { slug: "le-mans", department: "72", label: "Le Mans (72000)", city: "Le Mans", postcode: "72000", lat: 48.0061, lon: 0.1996, kind: "city" },
  { slug: "versailles", department: "78", label: "Versailles (78000)", city: "Versailles", postcode: "78000", lat: 48.8014, lon: 2.1301, kind: "city" },
];

export function searchLocalCities(query: string): GeocodeResult[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return FRENCH_CITIES.filter(
    (c) =>
      c.city.toLowerCase().includes(q) ||
      c.postcode.startsWith(q) ||
      c.label.toLowerCase().includes(q)
  ).slice(0, 5);
}

export function getCityBySlug(slug: string): FrenchCity | undefined {
  return FRENCH_CITIES.find((c) => c.slug === slug);
}
