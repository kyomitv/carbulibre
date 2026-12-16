"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Car,
  Clock,
  Fuel,
  Info,
  List,
  LocateFixed,
  Map as MapIcon,
  Moon,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { FRENCH_CITIES, searchLocalCities } from "@/lib/cities";
import { FAQ_ITEMS } from "@/lib/seo-schema";
import {
  computeStationMetrics,
  formatDistanceKm,
  formatEuros,
  formatPricePerLiter,
  formatRelativeTimeFr,
  getGoogleMapsUrl,
  getWazeUrl,
} from "@/lib/geo";
import {
  FUEL_OPTIONS,
  type FuelCode,
  type GeocodeResult,
  type SortMode,
  type Station,
  type StationsApiResponse,
  type VehicleProfile,
} from "@/lib/types";
import PwaManager from "./PwaManager";
import StationCard from "./StationCard";
import VehicleDrawer from "./VehicleDrawer";

const FuelMap = dynamic(() => import("./FuelMap"), {
  ssr: false,
  loading: () => (
    <div className="map-loading-skeleton">
      <div className="spinner" />
      <span>Chargement de la carte OpenStreetMap...</span>
    </div>
  ),
});

const DEFAULT_CENTER = {
  lat: 48.8566,
  lon: 2.3522,
  label: "Paris (centre)",
};

const STORAGE_KEY = "carbulibre_prefs_v1";
const LOCATION_STORAGE_KEY = "carbulibre_location_v1";
const THEME_STORAGE_KEY = "carbulibre_theme_v1";

interface SavedLocation {
  lat: number;
  lon: number;
  label: string;
}

interface SavedPrefs {
  fuel: FuelCode;
  tankLiters: number;
  fillPercent: number;
  consumptionL100: number;
  includeDetour: boolean;
  radiusKm: number;
  sortMode: SortMode;
  only24h: boolean;
  vehicle: VehicleProfile | null;
}

interface CarbuLibreAppProps {
  initialCenter?: SavedLocation;
  initialData?: StationsApiResponse | null;
  headingTitle?: string;
  ignoreSavedLocation?: boolean;
  nearbyCities?: Array<{ slug: string; city: string }>;
  nearbyHeading?: string;
}

export default function CarbuLibreApp({
  initialCenter,
  initialData,
  headingTitle,
  ignoreSavedLocation = false,
  nearbyCities,
  nearbyHeading,
}: CarbuLibreAppProps = {}) {
  const effectiveInitialCenter = initialCenter ?? DEFAULT_CENTER;

  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [center, setCenter] = useState<SavedLocation>(effectiveInitialCenter);
  const [radiusKm, setRadiusKm] = useState<number>(initialData?.radiusKm ?? 10);
  const [activeFuel, setActiveFuel] = useState<FuelCode>("E10");
  const [sortMode, setSortMode] = useState<SortMode>("price");
  const [only24h, setOnly24h] = useState<boolean>(false);

  // Véhicule & calcul du plein
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleProfile | null>(null);
  const [tankLiters, setTankLiters] = useState<number>(50);
  const [fillPercent, setFillPercent] = useState<number>(100);
  const [consumptionL100, setConsumptionL100] = useState<number>(5.5);
  const [includeDetour, setIncludeDetour] = useState<boolean>(false);
  const [isVehicleDrawerOpen, setIsVehicleDrawerOpen] = useState<boolean>(false);

  // Données stations (hydratées depuis le SSR si présentes)
  const [stations, setStations] = useState<Station[]>(initialData?.stations ?? []);
  const [sources, setSources] = useState<string[]>(initialData?.sources ?? []);
  const [fetchedAt, setFetchedAt] = useState<string | null>(
    initialData?.fetchedAt ?? null
  );
  const [loadingStations, setLoadingStations] = useState<boolean>(!initialData);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<number | null>(null);
  const [viewportCheapestId, setViewportCheapestId] = useState<number | null>(null);

  // Recherche adresse IGN
  const [addressQuery, setAddressQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);

  // Mobile view switcher & modal infos open-source
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const suppressSuggestRef = useRef<boolean>(false);
  const hasHydratedStorageRef = useRef<boolean>(false);
  const skipInitialFetchRef = useRef<boolean>(Boolean(initialData));

  // Charger le thème, le profil auto et la localisation sauvegardés
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme === "dark" || savedTheme === "light") {
          setTheme(savedTheme);
          document.documentElement.setAttribute("data-theme", savedTheme);
        } else if (
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches
        ) {
          setTheme("dark");
          document.documentElement.setAttribute("data-theme", "dark");
        }

        if (!ignoreSavedLocation) {
          const rawLocation = localStorage.getItem(LOCATION_STORAGE_KEY);
          if (rawLocation) {
            const parsedLoc = JSON.parse(rawLocation) as Partial<SavedLocation>;
            if (
              typeof parsedLoc.lat === "number" &&
              typeof parsedLoc.lon === "number" &&
              !Number.isNaN(parsedLoc.lat) &&
              !Number.isNaN(parsedLoc.lon)
            ) {
              setCenter({
                lat: parsedLoc.lat,
                lon: parsedLoc.lon,
                label:
                  typeof parsedLoc.label === "string" && parsedLoc.label.trim()
                    ? parsedLoc.label
                    : "Position sauvegardée",
              });
            }
          }
        }

        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
          if (parsed.fuel) setActiveFuel(parsed.fuel);
          if (typeof parsed.tankLiters === "number") setTankLiters(parsed.tankLiters);
          if (typeof parsed.fillPercent === "number") setFillPercent(parsed.fillPercent);
          if (typeof parsed.consumptionL100 === "number")
            setConsumptionL100(parsed.consumptionL100);
          if (typeof parsed.includeDetour === "boolean")
            setIncludeDetour(parsed.includeDetour);
          if (typeof parsed.radiusKm === "number") setRadiusKm(parsed.radiusKm);
          if (parsed.sortMode) setSortMode(parsed.sortMode);
          if (typeof parsed.only24h === "boolean") setOnly24h(parsed.only24h);
          if (parsed.vehicle !== undefined) setSelectedVehicle(parsed.vehicle);
        }
      } catch {
        // Ignore storage errors
      } finally {
        hasHydratedStorageRef.current = true;
      }
    });
  }, [ignoreSavedLocation]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Sauvegarder la localisation (après hydratation initiale, sauf sur page ville dédiée)
  useEffect(() => {
    if (!hasHydratedStorageRef.current || ignoreSavedLocation) return;
    try {
      const loc: SavedLocation = {
        lat: center.lat,
        lon: center.lon,
        label: center.label,
      };
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
    } catch {
      // Ignore storage errors
    }
  }, [center, ignoreSavedLocation]);

  // Sauvegarder le profil auto et les préférences (après hydratation initiale)
  useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    try {
      const prefs: SavedPrefs = {
        fuel: activeFuel,
        tankLiters,
        fillPercent,
        consumptionL100,
        includeDetour,
        radiusKm,
        sortMode,
        only24h,
        vehicle: selectedVehicle,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [
    activeFuel,
    tankLiters,
    fillPercent,
    consumptionL100,
    includeDetour,
    radiusKm,
    sortMode,
    only24h,
    selectedVehicle,
  ]);

  // Fermer le menu d'autocomplétion au clic extérieur
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Charger les stations autour du centre actif
  const loadStations = useCallback(
    async (lat: number, lon: number, radius: number) => {
      setLoadingStations(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/stations?lat=${lat}&lon=${lon}&radius=${radius}`
        );
        if (!res.ok) {
          throw new Error("Erreur lors de la récupération des prix");
        }
        const data = (await res.json()) as StationsApiResponse;
        setStations(data.stations);
        setSources(data.sources);
        setFetchedAt(data.fetchedAt);
        setSelectedStationId(null);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Impossible de charger les stations à proximité."
        );
      } finally {
        setLoadingStations(false);
      }
    },
    []
  );

  useEffect(() => {
    if (
      skipInitialFetchRef.current &&
      initialData &&
      center.lat === initialData.center.lat &&
      center.lon === initialData.center.lon &&
      radiusKm === initialData.radiusKm
    ) {
      skipInitialFetchRef.current = false;
      return;
    }
    skipInitialFetchRef.current = false;

    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) {
        void loadStations(center.lat, center.lon, radiusKm);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [center.lat, center.lon, radiusKm, loadStations, initialData]);

  // Autocomplétion IGN Géoplateforme + fallback villes françaises
  useEffect(() => {
    if (suppressSuggestRef.current) {
      suppressSuggestRef.current = false;
      return;
    }
    const q = addressQuery.trim();
    if (q.length < 2) return;

    let cancelled = false;
    const localCities = searchLocalCities(q);
    if (localCities.length > 0) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setSuggestions(localCities);
          setShowSuggestions(true);
        }
      });
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { results: GeocodeResult[] };
          if (data.results.length > 0) {
            setSuggestions(data.results);
            setShowSuggestions(true);
          }
        }
      } catch {
        // Fallback local déjà affiché
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addressQuery]);

  // Géolocalisation navigateur
  const handleGeolocate = () => {
    if (!("geolocation" in navigator)) {
      setErrorMsg("La géolocalisation n'est pas disponible sur ce navigateur.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setAddressQuery("");
        setCenter({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: "Ma position GPS",
        });
      },
      () => {
        setLocating(false);
        setErrorMsg(
          "Position GPS refusée ou indisponible. Saisissez une ville ou un code postal."
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const litersToFill = Math.max(1, Math.round((tankLiters * fillPercent) / 100));

  const computedItems = useMemo(() => {
    const filtered = only24h ? stations.filter((s) => s.is24h) : stations;
    const metrics = computeStationMetrics(
      filtered,
      activeFuel,
      litersToFill,
      consumptionL100
    );

    const effectiveSort: SortMode =
      includeDetour && sortMode === "price" ? "totalCost" : sortMode;

    metrics.sort((a, b) => {
      if (effectiveSort === "distance") {
        return a.station.distanceKm - b.station.distanceKm;
      }
      if (effectiveSort === "totalCost") {
        return a.totalRealCost - b.totalRealCost;
      }
      if (a.pricePerLiter !== b.pricePerLiter) {
        return a.pricePerLiter - b.pricePerLiter;
      }
      return a.station.distanceKm - b.station.distanceKm;
    });

    return metrics;
  }, [stations, only24h, activeFuel, litersToFill, consumptionL100, sortMode, includeDetour]);

  const stats = useMemo(() => {
    if (computedItems.length === 0) return null;
    const prices = computedItems.map((i) => i.pricePerLiter);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const avgPrice = prices.reduce((acc, v) => acc + v, 0) / prices.length;
    const minTankCost = minPrice * litersToFill;
    const maxTankCost = maxPrice * litersToFill;
    return {
      minPrice,
      maxPrice,
      avgPrice,
      minTankCost,
      maxTankCost,
      maxSavings: Math.max(0, maxTankCost - minTankCost),
    };
  }, [computedItems, litersToFill]);

  const selectedItem = useMemo(
    () => computedItems.find((i) => i.station.id === selectedStationId) ?? null,
    [computedItems, selectedStationId]
  );

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="top-header">
        <div className="header-row-primary">
          <div className="brand-block">
            <div className="brand-logo" aria-hidden="true">
              <Fuel size={18} />
            </div>
            <div>
              <div className="brand-title-line">
                <Link href="/" className="brand-name-link">
                  CarbuLibre
                </Link>
                <span className="open-pill">Open Data</span>
              </div>
              <p className="brand-subtitle">
                Prix officiels en direct · {center.label}
              </p>
            </div>
          </div>

          {/* Barre de recherche adresse IGN */}
          <div className="address-search-area" ref={searchBoxRef}>
            <div className="address-input-wrap">
              <Search size={16} className="search-leading-icon" />
              <input
                id="address-search-input"
                type="text"
                value={addressQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setAddressQuery(val);
                  if (val.trim().length < 2) {
                    setSuggestions([]);
                  }
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const top = suggestions[0] ?? searchLocalCities(addressQuery)[0];
                    if (top) {
                      suppressSuggestRef.current = true;
                      setCenter({
                        lat: top.lat,
                        lon: top.lon,
                        label: top.city || top.label,
                      });
                      setAddressQuery(top.label);
                      setShowSuggestions(false);
                    }
                  }
                }}
                placeholder="Ville, code postal ou adresse (ex : Lyon, 33000)..."
                aria-label="Rechercher une ville ou une adresse"
                autoComplete="off"
              />
              {addressQuery && (
                <button
                  type="button"
                  className="clear-input-btn"
                  onClick={() => {
                    setAddressQuery("");
                    setSuggestions([]);
                  }}
                  aria-label="Effacer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="locate-btn"
              onClick={handleGeolocate}
              disabled={locating}
              title="Utiliser ma position GPS"
            >
              <LocateFixed size={16} className={locating ? "spin" : ""} />
              <span>{locating ? "Localisation..." : "Autour de moi"}</span>
            </button>

            {showSuggestions && suggestions.length > 0 && (
              <ul className="geocode-dropdown" role="listbox">
                {suggestions.map((item, idx) => (
                  <li key={`${item.label}-${idx}`}>
                    <button
                      type="button"
                      className="geocode-option"
                      onClick={() => {
                        suppressSuggestRef.current = true;
                        setCenter({
                          lat: item.lat,
                          lon: item.lon,
                          label: item.city || item.label,
                        });
                        setAddressQuery(item.label);
                        setShowSuggestions(false);
                      }}
                    >
                      <span className="geo-label">{item.label}</span>
                      {item.postcode && <span className="geo-cp">{item.postcode}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="header-actions-right">
            <PwaManager />
            <button
              type="button"
              id="theme-toggle-btn"
              className="icon-header-btn theme-toggle-btn"
              onClick={toggleTheme}
              title={theme === "light" ? "Passer en thème sombre" : "Passer en thème clair"}
              aria-label={theme === "light" ? "Passer en thème sombre" : "Passer en thème clair"}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button
              type="button"
              className="icon-header-btn"
              onClick={() => loadStations(center.lat, center.lon, radiusKm)}
              title="Actualiser les prix"
              aria-label="Actualiser les prix"
            >
              <RefreshCw size={16} className={loadingStations ? "spin" : ""} />
            </button>
            <button
              type="button"
              className="icon-header-btn"
              onClick={() => setShowAboutModal(true)}
              title="Sources Open Data & licence"
              aria-label="À propos des données ouvertes"
            >
              <Info size={16} />
            </button>
          </div>
        </div>

        {/* Barre carburants, rayon, véhicule */}
        <div className="header-row-controls">
          <div className="fuel-selector-scroll" role="tablist" aria-label="Type de carburant">
            {FUEL_OPTIONS.map((fuel) => {
              const isActive = activeFuel === fuel.code;
              return (
                <button
                  key={fuel.code}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`fuel-tab ${isActive ? "active" : ""}`}
                  onClick={() => setActiveFuel(fuel.code)}
                >
                  <span
                    className="fuel-dot"
                    style={{ backgroundColor: fuel.badgeColor }}
                  />
                  <span>{fuel.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="filters-group">
            <select
              id="radius-select"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="compact-select"
              aria-label="Rayon de recherche"
            >
              <option value={5}>Rayon 5 km</option>
              <option value={10}>Rayon 10 km</option>
              <option value={20}>Rayon 20 km</option>
              <option value={35}>Rayon 35 km</option>
            </select>

            <select
              id="sort-select"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="compact-select"
              aria-label="Trier les stations"
            >
              <option value="price">Tri : Moins chère</option>
              <option value="totalCost">Tri : Plein + trajet A/R</option>
              <option value="distance">Tri : Plus proche</option>
            </select>

            <button
              type="button"
              className={`toggle-pill ${only24h ? "active" : ""}`}
              onClick={() => setOnly24h((v) => !v)}
            >
              24h/24
            </button>
          </div>

          {/* Résumé véhicule & calculateur de plein */}
          <button
            type="button"
            id="vehicle-config-btn"
            className="vehicle-summary-btn"
            onClick={() => setIsVehicleDrawerOpen(true)}
          >
            <Car size={16} />
            <div className="vehicle-summary-text">
              <span className="vs-title">
                {selectedVehicle
                  ? `${selectedVehicle.brand} ${selectedVehicle.model}`
                  : "Ma voiture / Réservoir"}
              </span>
              <span className="vs-sub">
                {litersToFill} L ({fillPercent}%)
                {stats ? ` • Dès ${formatEuros(stats.minTankCost)}` : ""}
              </span>
            </div>
            <SlidersHorizontal size={14} className="vs-edit-icon" />
          </button>
        </div>
      </header>

      {/* Switch Mobile Liste / Carte */}
      <div className="mobile-view-switcher">
        <button
          type="button"
          className={mobileView === "list" ? "active" : ""}
          onClick={() => setMobileView("list")}
        >
          <List size={15} />
          <span>Liste ({computedItems.length})</span>
        </button>
        <button
          type="button"
          className={mobileView === "map" ? "active" : ""}
          onClick={() => setMobileView("map")}
        >
          <MapIcon size={15} />
          <span>Carte interactive</span>
        </button>
      </div>

      {/* Main Split Content */}
      <main className="workspace-split">
        {/* Colonne gauche : Liste classée */}
        <section
          className={`stations-panel ${
            mobileView === "list" ? "mobile-visible" : "mobile-hidden"
          }`}
          aria-label="Stations-service classées par prix"
        >
          <h1 className="panel-seo-title">
            {headingTitle ?? `Stations-service les moins chères — ${center.label}`}
          </h1>

          {stats && (
            <div className="summary-strip">
              <div className="summary-stat">
                <span>Stations</span>
                <strong>{computedItems.length}</strong>
              </div>
              <div className="summary-stat">
                <span>Moyenne {activeFuel}</span>
                <strong className="mono">{formatPricePerLiter(stats.avgPrice)}</strong>
              </div>
              <div className="summary-stat highlight">
                <span>Économie max</span>
                <strong className="mono">-{formatEuros(stats.maxSavings)}</strong>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="error-banner" role="alert">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => loadStations(center.lat, center.lon, radiusKm)}
              >
                Réessayer
              </button>
            </div>
          )}

          {loadingStations && (
            <div className="loading-list">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="skeleton-card" />
              ))}
            </div>
          )}

          {!loadingStations && computedItems.length === 0 && !errorMsg && (
            <div className="empty-state">
              <Fuel size={28} />
              <h3>Aucune station trouvée pour {activeFuel}</h3>
              <p>
                Essayez d&apos;élargir le rayon de recherche ou de désactiver le filtre
                24h/24.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setOnly24h(false);
                  setRadiusKm((r) => Math.min(35, r + 10));
                }}
              >
                Élargir à {Math.min(35, radiusKm + 10)} km
              </button>
            </div>
          )}

          {!loadingStations && computedItems.length > 0 && (
            <div className="stations-list">
              {computedItems.map((item, index) => (
                <StationCard
                  key={item.station.id}
                  item={item}
                  rank={index + 1}
                  isViewportCheapest={
                    item.station.id ===
                    (viewportCheapestId ?? computedItems[0]?.station.id)
                  }
                  maxTankCost={stats?.maxTankCost ?? item.tankCost}
                  litersToFill={litersToFill}
                  activeFuel={activeFuel}
                  includeDetour={includeDetour || sortMode === "totalCost"}
                  isSelected={selectedStationId === item.station.id}
                  onSelect={() => {
                    setSelectedStationId(item.station.id);
                    if (window.innerWidth < 960) {
                      setMobileView("map");
                    }
                  }}
                />
              ))}
            </div>
          )}

          <section className="seo-info-section" aria-label="Informations et villes">
            <h2 className="seo-section-heading">Questions fréquentes</h2>
            <div className="faq-list">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>

            <h2 className="seo-section-heading">
              {nearbyHeading ?? "Prix des carburants par ville"}
            </h2>
            <nav className="city-links-grid" aria-label="Communes à proximité">
              {(
                nearbyCities ??
                FRENCH_CITIES.slice(0, 16).map((c) => ({ slug: c.slug, city: c.city }))
              ).map((c) => (
                <Link
                  key={c.slug}
                  href={`/ville/${c.slug}`}
                  prefetch={false}
                  className="city-seo-pill"
                >
                  {c.city}
                </Link>
              ))}
            </nav>
          </section>

          {fetchedAt && (
            <footer className="panel-footer">
              <span>
                Flux officiel actualisé toutes les 10 min · Sources :{" "}
                {sources.join(" + ") || "data.economie.gouv.fr"}
              </span>
            </footer>
          )}
        </section>

        {/* Colonne droite : Carte Leaflet */}
        <section
          className={`map-panel ${
            mobileView === "map" ? "mobile-visible" : "mobile-hidden"
          }`}
          aria-label="Carte des stations-service"
        >
          <FuelMap
            center={{ lat: center.lat, lon: center.lon }}
            radiusKm={radiusKm}
            items={computedItems}
            selectedStationId={selectedStationId}
            activeFuel={activeFuel}
            litersToFill={litersToFill}
            theme={theme}
            onSelectStation={setSelectedStationId}
            onViewportCheapestChange={setViewportCheapestId}
            onSearchArea={(lat, lon) =>
              setCenter({ lat, lon, label: "Zone personnalisée" })
            }
          />

          {/* Mini-carte flottante sur mobile lorsqu'une station est sélectionnée */}
          {selectedItem && (
            <div className="mobile-selected-toast">
              <div className="toast-info">
                <span className="toast-name">
                  {selectedItem.station.brand
                    ? `${selectedItem.station.brand} · `
                    : ""}
                  {selectedItem.station.name}
                </span>
                <span className="toast-sub">
                  {formatDistanceKm(selectedItem.station.distanceKm)} ·{" "}
                  <Clock size={11} />{" "}
                  {formatRelativeTimeFr(selectedItem.updatedAt).exactLabel}
                </span>
              </div>
              <div className="toast-price">
                <strong>{formatPricePerLiter(selectedItem.pricePerLiter)}</strong>
                <span>{formatEuros(selectedItem.tankCost)} le plein</span>
              </div>
              <div className="toast-actions">
                <a
                  href={getGoogleMapsUrl(
                    selectedItem.station.lat,
                    selectedItem.station.lon
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="toast-go"
                  aria-label="Ouvrir dans Google Maps"
                >
                  Maps
                </a>
                <a
                  href={getWazeUrl(
                    selectedItem.station.lat,
                    selectedItem.station.lon
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="toast-go waze"
                  aria-label="Ouvrir dans Waze"
                >
                  Waze
                </a>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Modale Véhicule & Réservoir */}
      <VehicleDrawer
        isOpen={isVehicleDrawerOpen}
        onClose={() => setIsVehicleDrawerOpen(false)}
        selectedVehicle={selectedVehicle}
        tankLiters={tankLiters}
        fillPercent={fillPercent}
        consumptionL100={consumptionL100}
        activeFuel={activeFuel}
        includeDetour={includeDetour}
        onApply={(cfg) => {
          setSelectedVehicle(cfg.vehicle);
          setActiveFuel(cfg.fuel);
          setTankLiters(cfg.tankLiters);
          setFillPercent(cfg.fillPercent);
          setConsumptionL100(cfg.consumptionL100);
          setIncludeDetour(cfg.includeDetour);
        }}
      />

      {/* Modale À propos Open Source & APIs */}
      {showAboutModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAboutModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Sources ouvertes et licence"
        >
          <div className="modal-panel compact" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div className="modal-icon-badge">
                  <Info size={18} />
                </div>
                <div>
                  <h2>À propos de CarbuLibre</h2>
                  <p>PWA Open Source (Licence MIT) · 100% APIs gratuites et ouvertes</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setShowAboutModal(false)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body about-list">
              <div className="about-item">
                <strong>Prix des carburants (flux instantané v2)</strong>
                <p>
                  Ministère de l&apos;Économie et des Finances (DGCCRF) via{" "}
                  <code>data.economie.gouv.fr</code> — mis à jour toutes les 10 minutes.
                </p>
              </div>
              <div className="about-item">
                <strong>Enseignes & noms des stations</strong>
                <p>
                  Enrichissement communautaire open data via{" "}
                  <code>api.prix-carburants.2aaz.fr</code>.
                </p>
              </div>
              <div className="about-item">
                <strong>Recherche d&apos;adresses & communes</strong>
                <p>
                  Service de géocodage Géoplateforme IGN / Base Adresse Nationale via{" "}
                  <code>data.geopf.fr</code>.
                </p>
              </div>
              <div className="about-item">
                <strong>Modèles de voitures & consommations</strong>
                <p>
                  Base <em>Car Labelling</em> de l&apos;ADEME via{" "}
                  <code>data.ademe.fr</code> et capacités réservoir constructeurs.
                </p>
              </div>
              <div className="about-item">
                <strong>Fond de carte</strong>
                <p>
                  Contributeurs OpenStreetMap &amp; Plan IGN France (Géoplateforme) via Leaflet.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
