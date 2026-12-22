"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Car,
  Coffee,
  Fuel,
  Info,
  List,
  LocateFixed,
  Map as MapIcon,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { FRENCH_CITIES, searchLocalCities } from "@/lib/cities";
import {
  computeStationMetrics,
  formatDistanceKm,
  formatEuros,
  formatPricePerLiter,
  formatRelativeTimeFr,
  getGoogleMapsUrl,
  getWazeUrl,
} from "@/lib/geo";
import { FAQ_ITEMS } from "@/lib/seo-schema";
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
      <span>Chargement de la carte</span>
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

  // Popover filtres
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(false);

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
  const filtersPopoverRef = useRef<HTMLDivElement | null>(null);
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

  // Sauvegarder le profil auto et les préférences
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

  // Fermer l'autocomplétion et le popover filtres au clic extérieur
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setShowSuggestions(false);
      }
      if (filtersPopoverRef.current && !filtersPopoverRef.current.contains(target)) {
        setIsFiltersOpen(false);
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
          throw new Error("Impossible de récupérer les prix");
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
            : "Impossible de charger les stations à proximité"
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
      setErrorMsg("La géolocalisation n'est pas disponible sur ce navigateur");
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
          label: "Ma position",
        });
      },
      () => {
        setLocating(false);
        setErrorMsg("Position GPS indisponible. Saisissez une ville ou un code postal");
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
  }, [
    stations,
    only24h,
    activeFuel,
    litersToFill,
    consumptionL100,
    sortMode,
    includeDetour,
  ]);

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

  const hasCustomFilter = only24h || radiusKm !== 10 || sortMode !== "price";

  return (
    <div className="app-shell">
      {/* Barre supérieure unique et sobre en verre liquide */}
      <header className="top-header glass-surface">
        <div className="header-inner">
          <Link href="/" className="brand-block" aria-label="CarbuLibre accueil">
            <span className="brand-mark" aria-hidden="true">
              <Fuel size={16} strokeWidth={1.5} />
            </span>
            <span className="brand-name">CarbuLibre</span>
          </Link>

          {/* Recherche ville / adresse + GPS intégré */}
          <div className="address-search-area" ref={searchBoxRef}>
            <div className="address-input-wrap">
              <Search size={15} strokeWidth={1.5} className="search-leading-icon" />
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
                placeholder="Ville ou code postal"
                aria-label="Rechercher une ville ou une adresse"
                autoComplete="off"
              />
              {addressQuery && (
                <button
                  type="button"
                  className="inline-input-btn"
                  onClick={() => {
                    setAddressQuery("");
                    setSuggestions([]);
                  }}
                  aria-label="Effacer"
                >
                  <X size={14} strokeWidth={1.5} />
                </button>
              )}
              <button
                type="button"
                className="inline-input-btn locate"
                onClick={handleGeolocate}
                disabled={locating}
                title="Autour de moi"
                aria-label="Utiliser ma position GPS"
              >
                <LocateFixed
                  size={15}
                  strokeWidth={1.5}
                  className={locating ? "spin" : ""}
                />
              </button>
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <ul className="geocode-dropdown glass-surface" role="listbox">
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
                      {item.postcode && (
                        <span className="geo-cp mono">{item.postcode}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Contrôles compacts : Véhicule, Filtres, Thème, Info */}
          <div className="header-actions">
            <button
              type="button"
              id="vehicle-config-btn"
              className="vehicle-pill-btn"
              onClick={() => setIsVehicleDrawerOpen(true)}
            >
              <Car size={15} strokeWidth={1.5} />
              <span className="vehicle-pill-label">
                {selectedVehicle
                  ? `${selectedVehicle.brand} ${selectedVehicle.model}`
                  : "Véhicule"}
              </span>
              <span className="vehicle-pill-liters mono">{litersToFill} L</span>
            </button>

            <div className="filters-popover-wrap" ref={filtersPopoverRef}>
              <button
                type="button"
                className={`icon-btn ${isFiltersOpen || hasCustomFilter ? "is-active" : ""}`}
                onClick={() => setIsFiltersOpen((v) => !v)}
                title="Filtres et tri"
                aria-label="Filtres et tri"
                aria-expanded={isFiltersOpen}
              >
                <SlidersHorizontal size={15} strokeWidth={1.5} />
                {hasCustomFilter && <span className="filter-active-dot" />}
              </button>

              {isFiltersOpen && (
                <div className="filters-popover glass-surface">
                  <div className="popover-field">
                    <label htmlFor="radius-select">Rayon</label>
                    <select
                      id="radius-select"
                      value={radiusKm}
                      onChange={(e) => setRadiusKm(Number(e.target.value))}
                      className="clean-select"
                    >
                      <option value={5}>5 km</option>
                      <option value={10}>10 km</option>
                      <option value={20}>20 km</option>
                      <option value={35}>35 km</option>
                    </select>
                  </div>

                  <div className="popover-field">
                    <label htmlFor="sort-select">Trier par</label>
                    <select
                      id="sort-select"
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      className="clean-select"
                    >
                      <option value="price">Prix au litre</option>
                      <option value="totalCost">Plein + trajet A/R</option>
                      <option value="distance">Distance</option>
                    </select>
                  </div>

                  <label className="popover-toggle">
                    <input
                      type="checkbox"
                      checked={only24h}
                      onChange={(e) => setOnly24h(e.target.checked)}
                    />
                    <span>Automates 24h/24 uniquement</span>
                  </label>
                </div>
              )}
            </div>

            <PwaManager />

            <button
              type="button"
              id="theme-toggle-btn"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === "light" ? "Thème sombre" : "Thème clair"}
              aria-label={theme === "light" ? "Passer en thème sombre" : "Passer en thème clair"}
            >
              {theme === "light" ? (
                <Moon size={15} strokeWidth={1.5} />
              ) : (
                <Sun size={15} strokeWidth={1.5} />
              )}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowAboutModal(true)}
              title="Sources Open Data"
              aria-label="À propos des données ouvertes"
            >
              <Info size={15} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Switch Mobile Liste / Carte */}
      <div className="mobile-view-switcher">
        <div className="mobile-fuel-row" role="tablist" aria-label="Carburant">
          {FUEL_OPTIONS.map((fuel) => {
            const isActive = activeFuel === fuel.code;
            return (
              <button
                key={fuel.code}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`fuel-chip ${isActive ? "active" : ""}`}
                onClick={() => setActiveFuel(fuel.code)}
              >
                {fuel.shortLabel}
              </button>
            );
          })}
        </div>
        <div className="mobile-mode-row">
          <button
            type="button"
            className={mobileView === "list" ? "active" : ""}
            onClick={() => setMobileView("list")}
          >
            <List size={15} strokeWidth={1.5} />
            <span>Liste ({computedItems.length})</span>
          </button>
          <button
            type="button"
            className={mobileView === "map" ? "active" : ""}
            onClick={() => setMobileView("map")}
          >
            <MapIcon size={15} strokeWidth={1.5} />
            <span>Carte</span>
          </button>
        </div>
      </div>

      {/* Workspace scindé sobre */}
      <main className="workspace-split">
        {/* Panneau gauche : carburants, synthèse sobre, liste */}
        <section
          className={`stations-panel ${
            mobileView === "list" ? "mobile-visible" : "mobile-hidden"
          }`}
          aria-label="Stations-service classées par prix"
        >
          <div className="panel-top-block">
            <div className="fuel-bar desktop-only" role="tablist" aria-label="Type de carburant">
              {FUEL_OPTIONS.map((fuel) => {
                const isActive = activeFuel === fuel.code;
                return (
                  <button
                    key={fuel.code}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`fuel-chip ${isActive ? "active" : ""}`}
                    onClick={() => setActiveFuel(fuel.code)}
                  >
                    {fuel.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="panel-heading-row">
              <h1 className="panel-seo-title">
                {headingTitle ?? `Stations autour de ${center.label}`}
              </h1>
              {stats && (
                <p className="panel-summary-line mono">
                  <span>{computedItems.length} stations</span>
                  <span>·</span>
                  <span>Moy. {formatPricePerLiter(stats.avgPrice)}</span>
                  {stats.maxSavings >= 1 && (
                    <>
                      <span>·</span>
                      <span className="summary-savings">
                        -{formatEuros(stats.maxSavings)} max
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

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
              <h3>Aucune station pour {activeFuel}</h3>
              <p>Élargissez le rayon ou désactivez le filtre 24h/24.</p>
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
                <Fragment key={item.station.id}>
                  <StationCard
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
                  {index === 1 && computedItems.length >= 2 && (
                    <aside
                      className="support-card"
                      aria-label="Soutenir CarbuLibre"
                    >
                      <div className="support-card-left">
                        <span className="support-icon-wrap" aria-hidden="true">
                          <Coffee size={15} strokeWidth={1.5} />
                        </span>
                        <div className="support-copy">
                          <span className="support-title">
                            CarbuLibre vous aide ?
                          </span>
                          <span className="support-subtitle">
                            Gratuit, open source et sans pub
                          </span>
                        </div>
                      </div>
                      <a
                        href={
                          process.env.NEXT_PUBLIC_SUPPORT_URL ||
                          "https://buymeacoffee.com/carbulibre"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="support-btn"
                      >
                        Offrir un café
                      </a>
                    </aside>
                  )}
                </Fragment>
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
              Flux officiel actualisé toutes les 10 min ·{" "}
              {sources.join(" · ") || "data.economie.gouv.fr"}
            </footer>
          )}
        </section>

        {/* Panneau droit : Carte vectorielle sobre */}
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

          {/* Bandeau flottant mobile sobre lorsqu'une station est sélectionnée */}
          {selectedItem && (
            <div className="mobile-selected-toast glass-surface">
              <div className="toast-info">
                <span className="toast-name">{selectedItem.station.name}</span>
                <span className="toast-sub mono">
                  {formatDistanceKm(selectedItem.station.distanceKm)} · Maj{" "}
                  {formatRelativeTimeFr(selectedItem.updatedAt).exactLabel}
                </span>
              </div>
              <div className="toast-price mono">
                <strong>{formatPricePerLiter(selectedItem.pricePerLiter)}</strong>
                <span>{formatEuros(selectedItem.tankCost)}</span>
              </div>
              <div className="toast-actions">
                <a
                  href={getGoogleMapsUrl(
                    selectedItem.station.lat,
                    selectedItem.station.lon
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="toast-go primary"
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
                  className="toast-go"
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

      {/* Modale Sources Open Data */}
      {showAboutModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAboutModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Sources ouvertes et licence"
        >
          <div className="modal-panel compact glass-surface" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <div>
                  <h2>À propos de CarbuLibre</h2>
                  <p>PWA Open Source (MIT) · 100 % données publiques</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setShowAboutModal(false)}
                aria-label="Fermer"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <div className="modal-body about-list">
              <div className="about-item">
                <strong>Prix des carburants (flux instantané v2 & J-1)</strong>
                <p>
                  Ministère de l&apos;Économie (DGCCRF) via <code>data.economie.gouv.fr</code> et{" "}
                  <code>donnees.roulez-eco.fr</code>.
                </p>
              </div>
              <div className="about-item">
                <strong>Enseignes &amp; noms des stations</strong>
                <p>
                  Enrichissement open data via <code>api.prix-carburants.2aaz.fr</code>.
                </p>
              </div>
              <div className="about-item">
                <strong>Adresses &amp; communes</strong>
                <p>
                  Géoplateforme IGN (<code>data.geopf.fr</code>) et API Découpage Administratif (
                  <code>geo.api.gouv.fr</code>).
                </p>
              </div>
              <div className="about-item">
                <strong>Modèles de véhicules</strong>
                <p>
                  Base Car Labelling de l&apos;ADEME via <code>data.ademe.fr</code>.
                </p>
              </div>
              <div className="about-item">
                <strong>Fond de carte</strong>
                <p>
                  Tuiles vectorielles OpenFreeMap (Positron / Dark) et données OpenStreetMap via MapLibre GL.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
