"use client";

import { Clock, ExternalLink, MapPin, ShieldCheck, AlertTriangle } from "lucide-react";
import type { ComputedStationMetrics } from "@/lib/geo";
import {
  formatDistanceKm,
  formatEuros,
  formatPricePerLiter,
  formatRelativeTimeFr,
} from "@/lib/geo";
import type { FuelCode } from "@/lib/types";

interface StationCardProps {
  item: ComputedStationMetrics;
  rank: number;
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
  maxTankCost,
  litersToFill,
  activeFuel,
  includeDetour,
  isSelected,
  onSelect,
}: StationCardProps) {
  const { station, pricePerLiter, updatedAt, ruptureTemp, tankCost, detourCost, totalRealCost, tier } =
    item;

  const freshness = formatRelativeTimeFr(updatedAt);
  const savingsVsMax = Math.max(0, maxTankCost - tankCost);
  const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}`;

  return (
    <article
      className={`station-card ${isSelected ? "is-selected" : ""} ${
        rank === 1 ? "is-winner" : ""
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
            <span className={`rank-badge tier-${tier}`}>
              #{rank}
              {rank === 1 ? " Moins chère" : ""}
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
          <div className={`price-liter tier-${tier}`}>
            {formatPricePerLiter(pricePerLiter)}
          </div>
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
          <span className={`freshness-chip ${freshness.isStale ? "stale" : "fresh"}`}>
            <Clock size={11} />
            {freshness.label}
          </span>
          {ruptureTemp && (
            <span className="rupture-chip">
              <AlertTriangle size={11} /> Rupture signalée ({activeFuel})
            </span>
          )}
        </div>

        <div className="station-actions-right">
          {savingsVsMax >= 0.5 && (
            <span className="savings-badge">
              <ShieldCheck size={12} /> -{formatEuros(savingsVsMax)}
            </span>
          )}
          <a
            href={gmapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="route-link"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Itinéraire vers ${station.name}`}
          >
            <span>Y aller</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </article>
  );
}
