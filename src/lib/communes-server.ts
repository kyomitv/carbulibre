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

interface CommunesIndex {
  bySlug: Map<string, FrenchCity>;
  sitemapEntries: Array<{ slug: string; priority: number }>;
}

const INDEX_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures
let cachedIndex: CommunesIndex | null = null;
let cachedAt = 0;
let inFlightIndex: Promise<CommunesIndex> | null = null;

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

async function buildCommunesIndex(): Promise<CommunesIndex> {
  const res = await fetch(
    "https://geo.api.gouv.fr/communes?fields=nom,code,codesPostaux,centre,codeDepartement,population",
    {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`geo.api.gouv.fr HTTP ${res.status}`);
  }

  const all = (await res.json()) as GeoApiCommune[];
  const sorted = [...all].sort((a, b) => (b.population ?? 0) - (a.population ?? 0));

  const bySlug = new Map<string, FrenchCity>();
  const usedSitemapSlugs = new Set<string>();
  const sitemapEntries: Array<{ slug: string; priority: number }> = [];

  for (const c of sorted) {
    const base = slugifyCommune(c.nom);
    if (!base) continue;

    const cityObj = toFrenchCity(c, base);
    if (!cityObj) continue;

    // Slug court pour la commune la plus peuplée
    if (!bySlug.has(base)) {
      bySlug.set(base, cityObj);
    }

    // Slugs désambiguïsés par code postal (ex: saint-denis-97400)
    for (const cp of c.codesPostaux ?? []) {
      const cpSlug = `${base}-${cp}`;
      if (!bySlug.has(cpSlug)) {
        bySlug.set(cpSlug, {
          ...cityObj,
          slug: cpSlug,
          postcode: cp,
          label: `${c.nom} (${cp})`,
        });
      }
    }

    // Sitemap : communes >= 1000 hab.
    const pop = c.population ?? 0;
    if (pop >= 1000) {
      let sitemapSlug = base;
      if (usedSitemapSlugs.has(sitemapSlug)) {
        const cp = c.codesPostaux?.[0];
        if (!cp) continue;
        sitemapSlug = `${base}-${cp}`;
        if (usedSitemapSlugs.has(sitemapSlug)) continue;
      }
      usedSitemapSlugs.add(sitemapSlug);
      const priority = pop >= 50000 ? 0.85 : pop >= 10000 ? 0.75 : 0.65;
      sitemapEntries.push({ slug: sitemapSlug, priority });
    }
  }

  return { bySlug, sitemapEntries };
}

async function getCommunesIndex(): Promise<CommunesIndex | null> {
  const now = Date.now();
  if (cachedIndex && now - cachedAt < INDEX_TTL_MS) {
    return cachedIndex;
  }

  if (inFlightIndex) {
    return inFlightIndex.catch(() => cachedIndex);
  }

  inFlightIndex = buildCommunesIndex()
    .then((idx) => {
      cachedIndex = idx;
      cachedAt = Date.now();
      return idx;
    })
    .finally(() => {
      inFlightIndex = null;
    });

  return inFlightIndex.catch(() => cachedIndex);
}

/**
 * Reconstruit les apostrophes françaises courantes (d', l', c', s', n', j', t')
 * pour les requêtes vers geo.api.gouv.fr si le cache complet est indisponible.
 */
function reconstructFrenchQuery(baseSlug: string): string {
  return baseSlug
    .replace(/(^|-)([ldcsnjt])-([a-z])/g, "$1$2'$3")
    .replace(/-/g, " ");
}

/**
 * Résout n'importe quelle commune française depuis un slug (/ville/sens,
 * /ville/germigny-l-eveque, /ville/villeneuve-sur-yonne, /ville/saint-denis-93200).
 */
export async function resolveCityBySlug(rawSlug: string): Promise<FrenchCity | null> {
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase();
  if (!slug) return null;

  const preset = getCityBySlug(slug);
  if (preset) return preset;

  // 1. Recherche instantanée dans l'index complet en mémoire (35 000 communes)
  const index = await getCommunesIndex();
  if (index) {
    const hit = index.bySlug.get(slug);
    if (hit) return hit;
  }

  // 2. Fallback ciblé geo.api.gouv.fr (avec reconstruction d'apostrophes)
  const cpSuffixMatch = slug.match(/^(.+)-(\d{5})$/);
  const baseSlug = cpSuffixMatch ? cpSuffixMatch[1] : slug;
  const targetPostcode = cpSuffixMatch ? cpSuffixMatch[2] : null;
  const queries = Array.from(
    new Set([reconstructFrenchQuery(baseSlug), baseSlug.replace(/-/g, " ")])
  );

  for (const q of queries) {
    try {
      const url = `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(
        q
      )}&fields=nom,code,codesPostaux,centre,codeDepartement,population&boost=population&limit=15`;

      const res = await fetch(url, {
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 86400 },
      });

      if (!res.ok) continue;
      const candidates = (await res.json()) as GeoApiCommune[];
      if (!Array.isArray(candidates) || candidates.length === 0) continue;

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

      if (targetPostcode) {
        const byPostcode = candidates.find((c) =>
          (c.codesPostaux ?? []).includes(targetPostcode)
        );
        if (byPostcode) return toFrenchCity(byPostcode, slug);
      }
    } catch {
      // Essayer la requête suivante
    }
  }

  return null;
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
 */
export async function fetchSitemapCommuneSlugs(): Promise<
  Array<{ slug: string; priority: number }>
> {
  const index = await getCommunesIndex();
  if (index && index.sitemapEntries.length > 0) {
    return index.sitemapEntries;
  }
  return FRENCH_CITIES.map((c) => ({ slug: c.slug, priority: 0.85 }));
}
