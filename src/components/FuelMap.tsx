"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, Layers } from "lucide-react";
import type { ComputedStationMetrics } from "@/lib/geo";
import {
  formatDistanceKm,
  formatEuros,
  formatPricePerLiter,
  formatRelativeTimeFr,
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
}

type BaseLayerKind = "osm" | "ign";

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

    map.on("zoomend", () => {
      setZoomLevel(map.getZoom());
    });

    map.on("moveend", () => {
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
    map.flyTo([center.lat, center.lon], targetZoom, { duration: 0.6 });
  }, [center.lat, center.lon, radiusKm]);

  // Mise à jour des marqueurs prix avec anti-chevauchement intelligent selon le zoom
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    markerByIdRef.current.clear();

    let cheapestId: number | null = null;
    let minPrice = Infinity;
    for (const item of items) {
      if (item.pricePerLiter < minPrice) {
        minPrice = item.pricePerLiter;
        cheapestId = item.station.id;
      }
    }

    // Priorité d'affichage en pastille complète : station sélectionnée, puis les moins chères
    const ordered = [...items].sort((a, b) => {
      if (a.station.id === selectedStationId) return -1;
      if (b.station.id === selectedStationId) return 1;
      return a.pricePerLiter - b.pricePerLiter;
    });

    const placedPillPoints: Array<{ x: number; y: number }> = [];
    const PILL_MIN_DX = 78;
    const PILL_MIN_DY = 30;

    for (const item of ordered) {
      const { station, pricePerLiter, tankCost, tier, updatedAt, ruptureTemp } = item;
      const isSelected = station.id === selectedStationId;
      const isCheapest = station.id === cheapestId;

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
          html: `<div class="carbu-dot-marker tier-${tier}" title="${station.name} — ${formatPricePerLiter(
            pricePerLiter
          )}"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
      } else {
        placedPillPoints.push({ x: pt.x, y: pt.y });
        const pillClasses = [
          "carbu-price-pill",
          `tier-${tier}`,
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
          iconSize: [78, 28],
          iconAnchor: [39, 14],
        });
      }

      const marker = L.marker([station.lat, station.lon], {
        icon,
        zIndexOffset: isSelected
          ? 1200
          : isCheapest
          ? 900
          : collides
          ? 50
          : tier === "cheap"
          ? 450
          : 200,
      });

      const freshness = formatRelativeTimeFr(updatedAt);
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

      const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}`;
      const osmUrl = `https://www.openstreetmap.org/directions?to=${station.lat},${station.lon}`;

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
            </div>
            <div class="popup-hl-right">
              <span class="popup-hl-label">Plein (${litersToFill} L)</span>
              <div class="popup-hl-tank">${formatEuros(tankCost)}</div>
            </div>
          </div>
          <div class="popup-meta">
            <span>Maj : ${freshness.label}</span>
            ${station.is24h ? "<span>• Automate 24/24</span>" : ""}
            ${station.isHighway ? "<span>• Autoroute</span>" : ""}
          </div>
          <div class="popup-fuels-grid">${allFuelsHtml}</div>
          <div class="popup-actions">
            <a href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn primary">Google Maps</a>
            <a href="${osmUrl}" target="_blank" rel="noopener noreferrer" class="popup-btn secondary">OpenStreetMap</a>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        maxWidth: 300,
        minWidth: 250,
        className: "carbu-leaflet-popup",
      });

      marker.on("click", () => {
        onSelectStation(station.id);
      });

      marker.addTo(markersLayer);
      markerByIdRef.current.set(station.id, marker);
    }
  }, [items, selectedStationId, activeFuel, litersToFill, zoomLevel, onSelectStation]);

  // Ouvrir la popup quand on clique sur une carte dans la liste
  useEffect(() => {
    if (!selectedStationId || !mapRef.current) return;
    const marker = markerByIdRef.current.get(selectedStationId);
    if (marker) {
      isProgrammaticMoveRef.current = true;
      mapRef.current.panTo(marker.getLatLng(), { animate: true, duration: 0.35 });
      marker.openPopup();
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
          <i className="dot cheap" /> Moins chères
        </span>
        <span className="legend-item">
          <i className="dot mid" /> Moyenne
        </span>
        <span className="legend-item">
          <i className="dot high" /> Plus chères
        </span>
      </div>
    </div>
  );
}
