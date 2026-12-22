"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Compass } from "lucide-react";
import type { ComputedStationMetrics } from "@/lib/geo";
import {
  formatDistanceKm,
  formatEuros,
  formatPriceDelta,
  formatPricePerLiter,
  formatRelativeTimeFr,
  getGoogleMapsUrl,
  getWazeUrl,
} from "@/lib/geo";
import type { FuelCode } from "@/lib/types";

interface FuelMapProps {
  center: { lat: number; lon: number };
  radiusKm: number;
  items: ComputedStationMetrics[];
  selectedStationId: number | null;
  activeFuel: FuelCode;
  litersToFill: number;
  theme: "light" | "dark";
  onSelectStation: (id: number) => void;
  onSearchArea: (lat: number, lon: number) => void;
  onViewportCheapestChange?: (id: number | null) => void;
}

interface MapBoundsSnapshot {
  north: number;
  south: number;
  east: number;
  west: number;
}

const LIGHT_STYLE = "https://tiles.openfreemap.org/styles/positron";
const DARK_STYLE = "https://tiles.openfreemap.org/styles/dark";

function radiusToZoom(radiusKm: number): number {
  if (radiusKm <= 5) return 12.2;
  if (radiusKm <= 10) return 11.2;
  if (radiusKm <= 20) return 10.2;
  return 9.4;
}

export default function FuelMap({
  center,
  radiusKm,
  items,
  selectedStationId,
  activeFuel,
  litersToFill,
  theme,
  onSelectStation,
  onSearchArea,
  onViewportCheapestChange,
}: FuelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const centerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const currentStyleRef = useRef<string>(theme === "dark" ? DARK_STYLE : LIGHT_STYLE);
  const isProgrammaticMoveRef = useRef<boolean>(false);

  const [zoomLevel, setZoomLevel] = useState<number>(() => radiusToZoom(radiusKm));
  const [bounds, setBounds] = useState<MapBoundsSnapshot | null>(null);
  const [movedCenter, setMovedCenter] = useState<{ lat: number; lon: number } | null>(
    null
  );

  // Initialisation unique de la carte MapLibre GL (OpenFreeMap Positron / Dark)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const initialStyle = theme === "dark" ? DARK_STYLE : LIGHT_STYLE;
    currentStyleRef.current = initialStyle;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: [center.lon, center.lat],
      zoom: radiusToZoom(radiusKm),
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right"
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "top-right"
    );

    const syncViewport = () => {
      const el = containerRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) return;
      const b = map.getBounds();
      setBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    };

    map.on("load", () => {
      syncViewport();
      const attribEl = containerRef.current?.querySelector(
        ".maplibregl-ctrl-attrib"
      );
      if (attribEl) {
        attribEl.classList.remove("maplibregl-compact-show");
        attribEl.removeAttribute("open");
      }
    });

    map.on("zoomend", () => {
      setZoomLevel(map.getZoom());
      syncViewport();
    });

    map.on("moveend", () => {
      syncViewport();
      if (isProgrammaticMoveRef.current) {
        isProgrammaticMoveRef.current = false;
        return;
      }
      const c = map.getCenter();
      setMovedCenter({ lat: c.lat, lon: c.lng });
    });

    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      markersRef.current.forEach((m) => m.remove());
      centerMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redimensionnement propre quand la carte passe de masquée à visible sur mobile
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        map.resize();
        const b = map.getBounds();
        setBounds({
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest(),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Changement de style vectoriel selon le thème clair / sombre
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const targetStyle = theme === "dark" ? DARK_STYLE : LIGHT_STYLE;
    if (currentStyleRef.current !== targetStyle) {
      currentStyleRef.current = targetStyle;
      map.setStyle(targetStyle);
    }
  }, [theme]);

  // Recentrage quand l'utilisateur change de ville / GPS / rayon
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    centerMarkerRef.current?.remove();
    const userEl = document.createElement("div");
    userEl.className = "carbu-user-pin";
    userEl.innerHTML = `<span class="carbu-user-pin-core"></span>`;

    centerMarkerRef.current = new maplibregl.Marker({
      element: userEl,
      anchor: "center",
    })
      .setLngLat([center.lon, center.lat])
      .addTo(map);

    const targetZoom = radiusToZoom(radiusKm);
    const el = containerRef.current;
    const hasSize = Boolean(el && el.clientWidth > 0 && el.clientHeight > 0);

    isProgrammaticMoveRef.current = true;
    if (hasSize) {
      map.easeTo({
        center: [center.lon, center.lat],
        zoom: targetZoom,
        duration: 420,
      });
    } else {
      map.jumpTo({
        center: [center.lon, center.lat],
        zoom: targetZoom,
      });
    }
  }, [center.lat, center.lon, radiusKm]);

  // Station la moins chère dans le viewport actuel (en priorisant les prix récents)
  const viewportCheapestId = useMemo(() => {
    if (items.length === 0) return null;
    const visible = bounds
      ? items.filter(
          ({ station }) =>
            station.lat <= bounds.north &&
            station.lat >= bounds.south &&
            station.lon <= bounds.east &&
            station.lon >= bounds.west
        )
      : items;

    const pool = visible.length > 0 ? visible : items;
    const freshPool = pool.filter((i) => !i.isStale);
    const targetPool = freshPool.length > 0 ? freshPool : pool;

    let bestId: number | null = null;
    let minPrice = Infinity;
    for (const item of targetPool) {
      if (item.pricePerLiter < minPrice) {
        minPrice = item.pricePerLiter;
        bestId = item.station.id;
      }
    }
    return bestId;
  }, [items, bounds]);

  useEffect(() => {
    onViewportCheapestChange?.(viewportCheapestId);
  }, [viewportCheapestId, onViewportCheapestChange]);

  const buildPopupHtml = (item: ComputedStationMetrics) => {
    const {
      station,
      pricePerLiter,
      tankCost,
      updatedAt,
      deltaYesterday,
    } = item;
    const freshness = formatRelativeTimeFr(updatedAt);
    const trend = formatPriceDelta(deltaYesterday);
    const trendHtml =
      trend && trend.direction !== "flat"
        ? `<span class="popup-trend ${trend.direction}">${trend.text}</span>`
        : "";

    const allFuelsHtml = Object.values(station.fuels)
      .filter(Boolean)
      .map((f) => {
        const isCurrent = f!.code === activeFuel;
        return `<div class="popup-fuel-row ${isCurrent ? "active" : ""}">
          <span>${f!.code}</span>
          <span class="mono">${formatPricePerLiter(f!.price)}</span>
        </div>`;
      })
      .join("");

    const gmapsUrl = getGoogleMapsUrl(station.lat, station.lon);
    const wazeUrl = getWazeUrl(station.lat, station.lon);

    return `
      <div class="carbu-popup">
        <div class="popup-header">
          <span class="popup-brand">${station.brand ?? (station.is24h ? "24h/24" : "Station")}</span>
          <span class="popup-dist mono">${formatDistanceKm(station.distanceKm)}</span>
        </div>
        <div class="popup-title">${station.name}</div>
        <div class="popup-address">${station.address ? `${station.address}, ` : ""}${station.postcode} ${station.city}</div>
        <div class="popup-highlight">
          <div>
            <span class="popup-hl-label">${activeFuel}</span>
            <div class="popup-hl-price mono">${formatPricePerLiter(pricePerLiter)}</div>
            ${trendHtml}
          </div>
          <div class="popup-hl-right">
            <span class="popup-hl-label">Plein · ${litersToFill} L</span>
            <div class="popup-hl-tank mono">${formatEuros(tankCost)}</div>
          </div>
        </div>
        <div class="popup-meta">
          <span>Maj ${freshness.exactLabel} (${freshness.label})</span>
          ${station.is24h ? "<span>· 24h/24</span>" : ""}
        </div>
        <div class="popup-fuels-grid">${allFuelsHtml}</div>
        <div class="popup-actions">
          <a href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn primary">Google Maps</a>
          <a href="${wazeUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn secondary">Waze</a>
        </div>
      </div>
    `;
  };

  // Rendu des pastilles de prix plates en verre liquide avec anti-chevauchement
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const ordered = [...items].sort((a, b) => {
      if (a.station.id === selectedStationId) return -1;
      if (b.station.id === selectedStationId) return 1;
      if (a.station.id === viewportCheapestId) return -1;
      if (b.station.id === viewportCheapestId) return 1;
      return a.pricePerLiter - b.pricePerLiter;
    });

    const placedPillPoints: Array<{ x: number; y: number }> = [];
    const PILL_MIN_DX = 74;
    const PILL_MIN_DY = 28;

    for (const item of ordered) {
      const { station, pricePerLiter, tier, ruptureTemp } = item;
      const isSelected = station.id === selectedStationId;
      const isCheapest = station.id === viewportCheapestId;
      const visualTier = isCheapest ? "best" : tier;

      const pt = map.project([station.lon, station.lat]);
      const collides =
        !isSelected &&
        !isCheapest &&
        placedPillPoints.some(
          (p) => Math.abs(p.x - pt.x) < PILL_MIN_DX && Math.abs(p.y - pt.y) < PILL_MIN_DY
        );

      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", `${station.name} — ${formatPricePerLiter(pricePerLiter)}`);

      if (collides) {
        el.className = `carbu-dot-marker tier-${visualTier}`;
      } else {
        placedPillPoints.push({ x: pt.x, y: pt.y });
        el.className = [
          "carbu-price-pill",
          `tier-${visualTier}`,
          isSelected ? "is-selected" : "",
          ruptureTemp ? "is-rupture" : "",
        ]
          .filter(Boolean)
          .join(" ");

        const priceLabel = pricePerLiter.toFixed(3).replace(".", ",");
        el.innerHTML =
          visualTier === "best"
            ? `<span class="pill-price">${priceLabel}</span>`
            : `<span class="pill-dot"></span><span class="pill-price">${priceLabel}</span>`;
      }

      el.style.zIndex = String(
        isSelected ? 40 : isCheapest ? 30 : collides ? 5 : tier === "cheap" ? 20 : 10
      );

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectStation(station.id);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([station.lon, station.lat])
        .addTo(map);

      markersRef.current.push(marker);
    }
  }, [items, selectedStationId, viewportCheapestId, zoomLevel, onSelectStation]);

  // Centrage et ouverture de la popup sur desktop lorsqu'une station est sélectionnée
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    popupRef.current?.remove();
    popupRef.current = null;

    if (!selectedStationId) return;
    const item = items.find((i) => i.station.id === selectedStationId);
    if (!item) return;

    const el = containerRef.current;
    const hasSize = Boolean(el && el.clientWidth > 0 && el.clientHeight > 0);
    isProgrammaticMoveRef.current = true;

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 960;

    if (hasSize) {
      map.easeTo({
        center: [item.station.lon, item.station.lat],
        offset: isDesktop ? [0, 120] : [0, 0],
        duration: 320,
      });
    } else {
      map.jumpTo({
        center: [item.station.lon, item.station.lat],
      });
    }

    if (isDesktop) {
      popupRef.current = new maplibregl.Popup({
        anchor: "bottom",
        offset: 18,
        closeButton: true,
        closeOnClick: true,
        maxWidth: "308px",
        className: "carbu-maplibre-popup",
      })
        .setLngLat([item.station.lon, item.station.lat])
        .setHTML(buildPopupHtml(item))
        .addTo(map);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStationId, activeFuel, litersToFill]);

  const showSearchAreaBtn =
    movedCenter !== null &&
    (Math.abs(movedCenter.lat - center.lat) > 0.015 ||
      Math.abs(movedCenter.lon - center.lon) > 0.02);

  return (
    <div className="map-shell" data-map-theme={theme}>
      <div ref={containerRef} className="maplibre-container-box" />

      {showSearchAreaBtn && (
        <button
          type="button"
          className="search-area-btn glass-surface"
          onClick={() => {
            if (movedCenter) {
              onSearchArea(movedCenter.lat, movedCenter.lon);
              setMovedCenter(null);
            }
          }}
        >
          <Compass size={15} strokeWidth={1.5} />
          <span>Rechercher ici</span>
        </button>
      )}

      <div className="map-legend glass-surface" aria-label="Légende des prix">
        <span className="legend-item">
          <i className="dot best" /> #1 zone
        </span>
        <span className="legend-item">
          <i className="dot cheap" /> Bas
        </span>
        <span className="legend-item">
          <i className="dot mid" /> Moy. / ancien
        </span>
        <span className="legend-item">
          <i className="dot high" /> Élevé
        </span>
      </div>
    </div>
  );
}
