"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, Layers } from "lucide-react";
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

type BaseLayerKind = "osm" | "ign";

interface MapBoundsSnapshot {
  north: number;
  south: number;
  east: number;
  west: number;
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
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const centerLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<number, L.Marker>>(new Map());
  const isProgrammaticMoveRef = useRef(false);

  const [baseLayer, setBaseLayer] = useState<BaseLayerKind>("osm");
  const [zoomLevel, setZoomLevel] = useState<number>(12);
  const [bounds, setBounds] = useState<MapBoundsSnapshot | null>(null);
  const [movedCenter, setMovedCenter] = useState<{ lat: number; lon: number } | null>(
    null
  );

  // Initialisation unique de la carte Leaflet
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lon],
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    });

    osmLayer.addTo(map);
    tileLayerRef.current = osmLayer;

    const centerLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    centerLayerRef.current = centerLayer;
    markersLayerRef.current = markersLayer;

    const syncViewport = () => {
      const size = map.getSize();
      if (size.x === 0 || size.y === 0) return;
      const b = map.getBounds();
      setBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    };

    syncViewport();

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

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Changement de fond de carte (OpenStreetMap <-> Plan IGN France)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextLayer =
      baseLayer === "ign"
        ? L.tileLayer(
            "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
            {
              attribution: '&copy; <a href="https://cartes.gouv.fr">IGN Géoplateforme</a>',
              maxZoom: 18,
            }
          )
        : L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
          });

    nextLayer.addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, [baseLayer]);

  // Recentrage quand l'utilisateur change de ville / GPS / rayon
  useEffect(() => {
    const map = mapRef.current;
    const centerLayer = centerLayerRef.current;
    if (!map || !centerLayer) return;

    centerLayer.clearLayers();

    L.circle([center.lat, center.lon], {
      radius: radiusKm * 1000,
      color: "#1D4ED8",
      weight: 1.5,
      opacity: 0.35,
      fillColor: "#3B82F6",
      fillOpacity: 0.05,
      dashArray: "6 6",
      interactive: false,
    }).addTo(centerLayer);

    const userIcon = L.divIcon({
      className: "carbu-user-pin-wrapper",
      html: `<div class="carbu-user-pin"><span class="carbu-user-pin-core"></span></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    L.marker([center.lat, center.lon], {
      icon: userIcon,
      interactive: false,
      zIndexOffset: 500,
    }).addTo(centerLayer);

    const targetZoom =
      radiusKm <= 5 ? 13 : radiusKm <= 10 ? 12 : radiusKm <= 20 ? 11 : 10;
    isProgrammaticMoveRef.current = true;
    const el = containerRef.current;
    const hasSize = Boolean(el && el.clientWidth > 0 && el.clientHeight > 0);
    map.setView([center.lat, center.lon], targetZoom, { animate: hasSize });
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

  // Mise à jour des marqueurs prix avec anti-chevauchement intelligent selon le zoom
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    markerByIdRef.current.clear();

    // Priorité d'affichage en pastille complète : sélectionnée, moins chère du viewport, puis moins chères
    const ordered = [...items].sort((a, b) => {
      if (a.station.id === selectedStationId) return -1;
      if (b.station.id === selectedStationId) return 1;
      if (a.station.id === viewportCheapestId) return -1;
      if (b.station.id === viewportCheapestId) return 1;
      return a.pricePerLiter - b.pricePerLiter;
    });

    const placedPillPoints: Array<{ x: number; y: number }> = [];
    const PILL_MIN_DX = 78;
    const PILL_MIN_DY = 30;

    for (const item of ordered) {
      const {
        station,
        pricePerLiter,
        tankCost,
        tier,
        updatedAt,
        deltaYesterday,
        ruptureTemp,
      } = item;
      const isSelected = station.id === selectedStationId;
      const isCheapest = station.id === viewportCheapestId;
      const visualTier = isCheapest ? "best" : tier;

      const pt = map.project([station.lat, station.lon], zoomLevel);
      const collides =
        !isSelected &&
        !isCheapest &&
        placedPillPoints.some(
          (p) => Math.abs(p.x - pt.x) < PILL_MIN_DX && Math.abs(p.y - pt.y) < PILL_MIN_DY
        );

      let icon: L.DivIcon;
      if (collides) {
        icon = L.divIcon({
          className: "carbu-price-pill-wrapper",
          html: `<div class="carbu-dot-marker tier-${visualTier}" title="${station.name} — ${formatPricePerLiter(
            pricePerLiter
          )}"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
      } else {
        placedPillPoints.push({ x: pt.x, y: pt.y });
        const pillClasses = [
          "carbu-price-pill",
          `tier-${visualTier}`,
          isCheapest ? "is-cheapest" : "",
          isSelected ? "is-selected" : "",
          ruptureTemp ? "is-rupture" : "",
        ]
          .filter(Boolean)
          .join(" ");

        const priceLabel = pricePerLiter.toFixed(3).replace(".", ",");
        icon = L.divIcon({
          className: "carbu-price-pill-wrapper",
          html: `<div class="${pillClasses}">${
            isCheapest ? '<span class="pill-crown">★</span>' : ""
          }<span>${priceLabel} €</span></div>`,
          iconSize: [82, 28],
          iconAnchor: [41, 14],
        });
      }

      const marker = L.marker([station.lat, station.lon], {
        icon,
        zIndexOffset: isSelected
          ? 1200
          : isCheapest
          ? 950
          : collides
          ? 50
          : tier === "cheap"
          ? 450
          : 200,
      });

      const freshness = formatRelativeTimeFr(updatedAt);
      const trend = formatPriceDelta(deltaYesterday);
      const trendHtml =
        trend && trend.direction !== "flat"
          ? `<div class="popup-trend ${trend.direction}">${
              trend.direction === "down" ? "▼" : "▲"
            } ${trend.text}</div>`
          : "";

      const allFuelsHtml = Object.values(station.fuels)
        .filter(Boolean)
        .map((f) => {
          const isCurrent = f!.code === activeFuel;
          return `<div class="popup-fuel-row ${isCurrent ? "active" : ""}">
            <span>${f!.code}</span>
            <strong>${formatPricePerLiter(f!.price)}</strong>
          </div>`;
        })
        .join("");

      const gmapsUrl = getGoogleMapsUrl(station.lat, station.lon);
      const wazeUrl = getWazeUrl(station.lat, station.lon);

      const popupHtml = `
        <div class="carbu-popup">
          <div class="popup-header">
            ${station.brand ? `<span class="popup-brand">${station.brand}</span>` : ""}
            <span class="popup-dist">${formatDistanceKm(station.distanceKm)}</span>
          </div>
          <div class="popup-title">${station.name}</div>
          <div class="popup-address">${station.address ? `${station.address}, ` : ""}${station.postcode} ${station.city}</div>
          <div class="popup-highlight">
            <div>
              <span class="popup-hl-label">${activeFuel}</span>
              <div class="popup-hl-price">${formatPricePerLiter(pricePerLiter)}</div>
              ${trendHtml}
            </div>
            <div class="popup-hl-right">
              <span class="popup-hl-label">Plein (${litersToFill} L)</span>
              <div class="popup-hl-tank">${formatEuros(tankCost)}</div>
            </div>
          </div>
          <div class="popup-meta">
            <span>Maj : ${freshness.exactLabel} (${freshness.label})</span>
            ${station.is24h ? "<span>• 24h/24</span>" : ""}
            ${station.isHighway ? "<span>• Autoroute</span>" : ""}
          </div>
          <div class="popup-fuels-grid">${allFuelsHtml}</div>
          <div class="popup-actions">
            <a href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn primary">Google Maps</a>
            <a href="${wazeUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn waze">Waze</a>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        maxWidth: 305,
        minWidth: 255,
        className: "carbu-leaflet-popup",
      });

      marker.on("click", () => {
        onSelectStation(station.id);
      });

      marker.addTo(markersLayer);
      markerByIdRef.current.set(station.id, marker);
    }
  }, [
    items,
    selectedStationId,
    viewportCheapestId,
    activeFuel,
    litersToFill,
    zoomLevel,
    onSelectStation,
  ]);

  // Redimensionner Leaflet quand le conteneur devient visible (bascule mobile Liste <-> Carte)
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      const size = map.getSize();
      map.invalidateSize({ animate: false });
      if (size.x > 0 && size.y > 0) {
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

  // Ouvrir la popup quand on clique sur une carte dans la liste (desktop)
  useEffect(() => {
    if (!selectedStationId || !mapRef.current) return;
    const map = mapRef.current;
    const marker = markerByIdRef.current.get(selectedStationId);
    if (marker) {
      const size = map.getSize();
      isProgrammaticMoveRef.current = true;
      if (size.x === 0 || size.y === 0) {
        map.setView(marker.getLatLng(), map.getZoom(), { animate: false });
      } else {
        map.panTo(marker.getLatLng(), { animate: true, duration: 0.35 });
      }
      if (typeof window !== "undefined" && window.innerWidth >= 960) {
        marker.openPopup();
      } else {
        marker.closePopup();
      }
    }
  }, [selectedStationId]);

  const showSearchAreaBtn =
    movedCenter !== null &&
    (Math.abs(movedCenter.lat - center.lat) > 0.015 ||
      Math.abs(movedCenter.lon - center.lon) > 0.02);

  return (
    <div className="map-shell" data-map-theme={theme} data-map-layer={baseLayer}>
      <div ref={containerRef} className="leaflet-container-box" />

      <button
        type="button"
        className="map-layer-toggle"
        onClick={() => setBaseLayer((prev) => (prev === "osm" ? "ign" : "osm"))}
        title="Changer le fond de carte"
      >
        <Layers size={14} />
        <span>{baseLayer === "osm" ? "Plan IGN" : "OpenStreetMap"}</span>
      </button>

      {showSearchAreaBtn && (
        <button
          type="button"
          className="search-area-btn"
          onClick={() => {
            if (movedCenter) {
              onSearchArea(movedCenter.lat, movedCenter.lon);
              setMovedCenter(null);
            }
          }}
        >
          <Compass size={15} />
          <span>Rechercher dans cette zone</span>
        </button>
      )}

      <div className="map-legend">
        <span className="legend-item">
          <i className="dot best" /> #1 Zone
        </span>
        <span className="legend-item">
          <i className="dot cheap" /> Moins chères
        </span>
        <span className="legend-item">
          <i className="dot mid" /> Moy. / Ancienne
        </span>
        <span className="legend-item">
          <i className="dot high" /> Plus chères
        </span>
      </div>
    </div>
  );
}
