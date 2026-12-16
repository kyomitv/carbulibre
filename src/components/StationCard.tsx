"use client";

import {
  AlertTriangle,
  Clock,
  MapPin,
  Navigation,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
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

interface StationCardProps {
  item: ComputedStationMetrics;
  rank: number;
  isViewportCheapest: boolean;
  maxTankCost: number;
  litersToFill: number;
  activeFuel: FuelCode;
  includeDetour: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

export default function StationCard({
  item,
  rank,
  isViewportCheapest,
  maxTankCost,
  litersToFill,
  activeFuel,
  includeDetour,
  isSelected,
  onSelect,
}: StationCardProps) {
  const {
    station,
    pricePerLiter,
    updatedAt,
    deltaYesterday,
    ruptureTemp,
    tankCost,
    detourCost,
    totalRealCost,
    tier,
  } = item;

  const freshness = formatRelativeTimeFr(updatedAt);
  const trend = formatPriceDelta(deltaYesterday);
  const savingsVsMax = Math.max(0, maxTankCost - tankCost);
  const gmapsUrl = getGoogleMapsUrl(station.lat, station.lon);
  const wazeUrl = getWazeUrl(station.lat, station.lon);
  const displayTier = isViewportCheapest ? "best" : tier;

  return (
    <article
      className={`station-card ${isSelected ? "is-selected" : ""} ${
        isViewportCheapest || rank === 1 ? "is-winner" : ""
      }`}
      onClick={onSelect}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="station-card-top">
        <div className="station-identity">
          <div className="station-badges-row">
            <span className={`rank-badge tier-${displayTier}`}>
              #{rank}
              {isViewportCheapest ? " ★ Moins chère" : rank === 1 ? " Moins chère" : ""}
            </span>
            {station.brand && <span className="brand-chip">{station.brand}</span>}
            {station.is24h && <span className="meta-chip">24h/24</span>}
            {station.isHighway && <span className="meta-chip highway">Autoroute</span>}
          </div>
          <h3 className="station-name">{station.name}</h3>
          <p className="station-address">
            <MapPin size={12} />
            <span>
              {station.address ? `${station.address}, ` : ""}
              {station.postcode} {station.city}
            </span>
          </p>
        </div>

        <div className="station-pricing">
          <div className={`price-liter tier-${displayTier}`}>
            {formatPricePerLiter(pricePerLiter)}
          </div>
          {trend && trend.direction !== "flat" && (
            <div className={`trend-badge ${trend.direction}`}>
              {trend.direction === "down" ? (
                <TrendingDown size={11} />
              ) : (
                <TrendingUp size={11} />
              )}
              <span>{trend.text}</span>
            </div>
          )}
          <div className="tank-total">
            <span>{formatEuros(includeDetour ? totalRealCost : tankCost)}</span>
            <small>
              {includeDetour
                ? `plein + A/R (${litersToFill} L)`
                : `le plein (${litersToFill} L)`}
            </small>
          </div>
        </div>
      </div>

      <div className="station-card-bottom">
        <div className="station-meta-left">
          <span className="distance-chip">{formatDistanceKm(station.distanceKm)}</span>
          {includeDetour && (
            <span className="detour-chip" title="Coût estimé du trajet aller-retour">
              trajet +{formatEuros(detourCost)}
            </span>
          )}
          <span
            className={`freshness-chip ${freshness.isStale ? "stale" : "fresh"}`}
            title={`Dernière mise à jour : ${freshness.exactLabel}`}
          >
            <Clock size={11} />
            <span>
              Maj {freshness.exactLabel} ({freshness.label})
            </span>
          </span>
          {ruptureTemp && (
            <span className="rupture-chip">
              <AlertTriangle size={11} /> Rupture ({activeFuel})
            </span>
          )}
        </div>

        <div className="station-actions-right">
          {savingsVsMax >= 0.5 && (
            <span className="savings-badge">
              <ShieldCheck size={12} /> -{formatEuros(savingsVsMax)}
            </span>
          )}
          <div className="route-links-group">
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="route-link"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Itinéraire Google Maps vers ${station.name}`}
            >
              <Navigation size={11} />
              <span>Maps</span>
            </a>
            <a
              href={wazeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="route-link waze"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Itinéraire Waze vers ${station.name}`}
            >
              <span>Waze</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
