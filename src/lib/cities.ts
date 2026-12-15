import type { GeocodeResult } from "./types";

export const FRENCH_CITIES: GeocodeResult[] = [
  { label: "Paris (75001)", city: "Paris", postcode: "75001", lat: 48.8566, lon: 2.3522, kind: "city" },
  { label: "Marseille (13001)", city: "Marseille", postcode: "13001", lat: 43.2965, lon: 5.3698, kind: "city" },
  { label: "Lyon (69001)", city: "Lyon", postcode: "69001", lat: 45.764, lon: 4.8357, kind: "city" },
  { label: "Toulouse (31000)", city: "Toulouse", postcode: "31000", lat: 43.6047, lon: 1.4442, kind: "city" },
  { label: "Nice (06000)", city: "Nice", postcode: "06000", lat: 43.7102, lon: 7.262, kind: "city" },
  { label: "Nantes (44000)", city: "Nantes", postcode: "44000", lat: 47.2184, lon: -1.5536, kind: "city" },
  { label: "Montpellier (34000)", city: "Montpellier", postcode: "34000", lat: 43.6108, lon: 3.8767, kind: "city" },
  { label: "Strasbourg (67000)", city: "Strasbourg", postcode: "67000", lat: 48.5734, lon: 7.7521, kind: "city" },
  { label: "Bordeaux (33000)", city: "Bordeaux", postcode: "33000", lat: 44.8378, lon: -0.5792, kind: "city" },
  { label: "Lille (59000)", city: "Lille", postcode: "59000", lat: 50.6292, lon: 3.0573, kind: "city" },
  { label: "Rennes (35000)", city: "Rennes", postcode: "35000", lat: 48.1173, lon: -1.6778, kind: "city" },
  { label: "Reims (51100)", city: "Reims", postcode: "51100", lat: 49.2583, lon: 4.0317, kind: "city" },
  { label: "Toulon (83000)", city: "Toulon", postcode: "83000", lat: 43.1242, lon: 5.928, kind: "city" },
  { label: "Saint-Étienne (42000)", city: "Saint-Étienne", postcode: "42000", lat: 45.4397, lon: 4.3872, kind: "city" },
  { label: "Le Havre (76600)", city: "Le Havre", postcode: "76600", lat: 49.4944, lon: 0.1079, kind: "city" },
  { label: "Grenoble (38000)", city: "Grenoble", postcode: "38000", lat: 45.1885, lon: 5.7245, kind: "city" },
  { label: "Dijon (21000)", city: "Dijon", postcode: "21000", lat: 47.322, lon: 5.0415, kind: "city" },
  { label: "Angers (49000)", city: "Angers", postcode: "49000", lat: 47.4784, lon: -0.5632, kind: "city" },
  { label: "Nîmes (30000)", city: "Nîmes", postcode: "30000", lat: 43.8367, lon: 4.3601, kind: "city" },
  { label: "Clermont-Ferrand (63000)", city: "Clermont-Ferrand", postcode: "63000", lat: 45.7772, lon: 3.087, kind: "city" },
  { label: "Aix-en-Provence (13100)", city: "Aix-en-Provence", postcode: "13100", lat: 43.5297, lon: 5.4474, kind: "city" },
  { label: "Brest (29200)", city: "Brest", postcode: "29200", lat: 48.3904, lon: -4.4861, kind: "city" },
  { label: "Tours (37000)", city: "Tours", postcode: "37000", lat: 47.3941, lon: 0.6848, kind: "city" },
  { label: "Amiens (80000)", city: "Amiens", postcode: "80000", lat: 49.8941, lon: 2.2958, kind: "city" },
  { label: "Limoges (87000)", city: "Limoges", postcode: "87000", lat: 45.8336, lon: 1.2611, kind: "city" },
  { label: "Annecy (74000)", city: "Annecy", postcode: "74000", lat: 45.8992, lon: 6.1294, kind: "city" },
  { label: "Perpignan (66000)", city: "Perpignan", postcode: "66000", lat: 42.6887, lon: 2.8948, kind: "city" },
  { label: "Metz (57000)", city: "Metz", postcode: "57000", lat: 49.1193, lon: 6.1757, kind: "city" },
  { label: "Besançon (25000)", city: "Besançon", postcode: "25000", lat: 47.2378, lon: 6.0241, kind: "city" },
  { label: "Orléans (45000)", city: "Orléans", postcode: "45000", lat: 47.903, lon: 1.9093, kind: "city" },
  { label: "Rouen (76000)", city: "Rouen", postcode: "76000", lat: 49.4432, lon: 1.0999, kind: "city" },
  { label: "Mulhouse (68100)", city: "Mulhouse", postcode: "68100", lat: 47.7508, lon: 7.3359, kind: "city" },
  { label: "Caen (14000)", city: "Caen", postcode: "14000", lat: 49.1829, lon: -0.3707, kind: "city" },
  { label: "Nancy (54000)", city: "Nancy", postcode: "54000", lat: 48.6921, lon: 6.1844, kind: "city" },
  { label: "Avignon (84000)", city: "Avignon", postcode: "84000", lat: 43.9493, lon: 4.8055, kind: "city" },
  { label: "Poitiers (86000)", city: "Poitiers", postcode: "86000", lat: 46.5802, lon: 0.3404, kind: "city" },
  { label: "La Rochelle (17000)", city: "La Rochelle", postcode: "17000", lat: 46.1603, lon: -1.1511, kind: "city" },
  { label: "Pau (64000)", city: "Pau", postcode: "64000", lat: 43.2951, lon: -0.3708, kind: "city" },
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
