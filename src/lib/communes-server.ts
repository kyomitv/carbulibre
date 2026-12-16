import { FRENCH_CITIES, getCityBySlug, type FrenchCity } from "./cities";

interface GeoApiCommune {
  nom: string;
  code: string;
  codesPostaux?: string[];
  centre?: {
    type: string;
    coordinates: [number, number]; // [lon, lat]
  };
  codeDepartement?: string;
  population?: number;
}

export function slugifyCommune(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toFrenchCity(c: GeoApiCommune, slugOverride?: string): FrenchCity | null {
  const coords = c.centre?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [lon, lat] = coords;
  const postcode = c.codesPostaux?.[0] ?? "";
  const department = c.codeDepartement ?? postcode.slice(0, 2);

  return {
    slug: slugOverride ?? slugifyCommune(c.nom),
    department,
    label: postcode ? `${c.nom} (${postcode})` : c.nom,
    city: c.nom,
    postcode,
    lat,
    lon,
    kind: "city",
  };
}

/**
 * Résout n'importe quelle commune française depuis un slug (/ville/sens,
 * /ville/villeneuve-sur-yonne, ou /ville/saint-denis-93200 en cas d'homonyme).
 */
export async function resolveCityBySlug(rawSlug: string): Promise<FrenchCity | null> {
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();
  if (!slug) return null;

  const preset = getCityBySlug(slug);
  if (preset) return preset;

  // Supporte un éventuel suffixe code postal à 5 chiffres (ex: saint-denis-97400)
  const cpSuffixMatch = slug.match(/^(.+)-(\d{5})$/);
  const baseSlug = cpSuffixMatch ? cpSuffixMatch[1] : slug;
  const targetPostcode = cpSuffixMatch ? cpSuffixMatch[2] : null;
  const searchQuery = baseSlug.replace(/-/g, " ");

  try {
    const url = `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(
      searchQuery
    )}&fields=nom,code,codesPostaux,centre,codeDepartement,population&boost=population&limit=15`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 86400 },
    });

    if (!res.ok) return null;
    const candidates = (await res.json()) as GeoApiCommune[];
    if (!Array.isArray(candidates) || candidates.length === 0) return null;

    // 1. Correspondance exacte sur le slug (et code postal si fourni)
    const exactMatch = candidates.find((c) => {
      const normalized = slugifyCommune(c.nom);
      if (normalized !== baseSlug) return false;
      if (targetPostcode) {
        return (c.codesPostaux ?? []).includes(targetPostcode);
      }
      return true;
    });

    if (exactMatch) {
      return toFrenchCity(exactMatch, slug);
    }

    // 2. Fallback si le nom contient des apostrophes ou ligatures particulières
    const byPostcode = targetPostcode
      ? candidates.find((c) => (c.codesPostaux ?? []).includes(targetPostcode))
      : undefined;

    if (byPostcode) {
      return toFrenchCity(byPostcode, slug);
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Récupère les principales communes du même département pour le maillage interne SEO.
 */
export async function fetchNearbyCommunes(
  department: string,
  excludeSlug: string,
  limit = 16
): Promise<Array<{ slug: string; city: string }>> {
  if (!department) {
    return FRENCH_CITIES.slice(0, limit).map((c) => ({ slug: c.slug, city: c.city }));
  }

  try {
    const url = `https://geo.api.gouv.fr/departements/${encodeURIComponent(
      department
    )}/communes?fields=nom,codesPostaux,population`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return FRENCH_CITIES.slice(0, limit).map((c) => ({ slug: c.slug, city: c.city }));
    }

    const list = (await res.json()) as GeoApiCommune[];
    const seen = new Set<string>([excludeSlug]);
    const sorted = list
      .filter((c) => (c.population ?? 0) >= 500)
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0));

    const result: Array<{ slug: string; city: string }> = [];
    for (const c of sorted) {
      const s = slugifyCommune(c.nom);
      if (seen.has(s)) continue;
      seen.add(s);
      result.push({ slug: s, city: c.nom });
      if (result.length >= limit) break;
    }

    return result.length > 0
      ? result
      : FRENCH_CITIES.slice(0, limit).map((c) => ({ slug: c.slug, city: c.city }));
  } catch {
    return FRENCH_CITIES.slice(0, limit).map((c) => ({ slug: c.slug, city: c.city }));
  }
}

/**
 * Liste toutes les communes françaises (>= 1000 hab.) pour le sitemap SEO.
 * Les homonymes reçoivent un suffixe -codePostal afin d'avoir une URL unique.
 */
export async function fetchSitemapCommuneSlugs(): Promise<
  Array<{ slug: string; priority: number }>
> {
  try {
    const res = await fetch(
      "https://geo.api.gouv.fr/communes?fields=nom,codesPostaux,population",
      {
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return FRENCH_CITIES.map((c) => ({ slug: c.slug, priority: 0.85 }));
    }

    const all = (await res.json()) as GeoApiCommune[];
    const filtered = all
      .filter((c) => (c.population ?? 0) >= 1000)
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0));

    const usedSlugs = new Set<string>();
    const entries: Array<{ slug: string; priority: number }> = [];

    for (const c of filtered) {
      const base = slugifyCommune(c.nom);
      if (!base) continue;

      let slug = base;
      if (usedSlugs.has(slug)) {
        const cp = c.codesPostaux?.[0];
        if (!cp) continue;
        slug = `${base}-${cp}`;
        if (usedSlugs.has(slug)) continue;
      }

      usedSlugs.add(slug);
      const pop = c.population ?? 1000;
      const priority = pop >= 50000 ? 0.85 : pop >= 10000 ? 0.75 : 0.65;
      entries.push({ slug, priority });
    }

    return entries;
  } catch {
    return FRENCH_CITIES.map((c) => ({ slug: c.slug, priority: 0.85 }));
  }
}
