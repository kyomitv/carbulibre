"use client";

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
  const gmapsUrl = getGoogleMapsUrl(station.lat, station.lon);
  const wazeUrl = getWazeUrl(station.lat, station.lon);
  const displayTier = isViewportCheapest ? "best" : tier;

  const metaTags = [
    `#${rank}`,
    isViewportCheapest ? "Moins chère" : null,
    station.brand,
    station.is24h ? "24h/24" : null,
    station.isHighway ? "Autoroute" : null,
  ].filter(Boolean);

  return (
    <article
      className={`station-card ${isSelected ? "is-selected" : ""} ${
        isViewportCheapest ? "is-best" : ""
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
          <div className="station-meta-line">
            <span className={`status-dot tier-${displayTier}`} aria-hidden="true" />
            <span className="station-meta-text">{metaTags.join(" · ")}</span>
          </div>
          <h3 className="station-name">{station.name}</h3>
          <p className="station-address">
            {station.address ? `${station.address}, ` : ""}
            {station.postcode} {station.city}
          </p>
        </div>

        <div className="station-pricing">
          <div className={`price-liter mono tier-${displayTier}`}>
            {formatPricePerLiter(pricePerLiter)}
          </div>
          <div className="tank-total mono">
            {formatEuros(includeDetour ? totalRealCost : tankCost)}
            <span> · {litersToFill} L</span>
          </div>
        </div>
      </div>

      <div className="station-card-bottom">
        <div className="station-foot-meta">
          <span className="mono">{formatDistanceKm(station.distanceKm)}</span>
          <span className="sep">·</span>
          <span
            className={freshness.isStale ? "meta-stale" : undefined}
            title={`Dernière mise à jour : ${freshness.exactLabel}`}
          >
            Maj {freshness.exactLabel}
          </span>
          {includeDetour && (
            <>
              <span className="sep">·</span>
              <span className="mono">+{formatEuros(detourCost)} A/R</span>
            </>
          )}
          {trend && trend.direction !== "flat" && (
            <>
              <span className="sep">·</span>
              <span className={`trend-inline mono ${trend.direction}`}>
                {trend.text}
              </span>
            </>
          )}
          {ruptureTemp && (
            <>
              <span className="sep">·</span>
              <span className="rupture-inline">Rupture {activeFuel}</span>
            </>
          )}
        </div>

        <div className="route-links-group">
          <a
            href={gmapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="route-link"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Itinéraire Google Maps vers ${station.name}`}
          >
            Maps
          </a>
          <a
            href={wazeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="route-link"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Itinéraire Waze vers ${station.name}`}
          >
            Waze
          </a>
        </div>
      </div>
    </article>
  );
}
