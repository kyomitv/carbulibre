"use client";

import { useEffect, useMemo, useState } from "react";
import { Car, Check, Fuel, Gauge, Search, X, Zap } from "lucide-react";
import { FUEL_OPTIONS, type FuelCode, type VehicleProfile } from "@/lib/types";
import { POPULAR_VEHICLES } from "@/lib/vehicles";

interface VehicleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVehicle: VehicleProfile | null;
  tankLiters: number;
  fillPercent: number;
  consumptionL100: number;
  activeFuel: FuelCode;
  includeDetour: boolean;
  onApply: (config: {
    vehicle: VehicleProfile | null;
    fuel: FuelCode;
    tankLiters: number;
    fillPercent: number;
    consumptionL100: number;
    includeDetour: boolean;
  }) => void;
}

const FILL_PRESETS = [
  { label: "Plein complet (100%)", value: 100 },
  { label: "3/4 (75%)", value: 75 },
  { label: "Demi-plein (50%)", value: 50 },
  { label: "Appoint (25%)", value: 25 },
];

export default function VehicleDrawer(props: VehicleDrawerProps) {
  if (!props.isOpen) return null;
  return <VehicleDrawerContent {...props} />;
}

function VehicleDrawerContent({
  onClose,
  selectedVehicle,
  tankLiters,
  fillPercent,
  consumptionL100,
  activeFuel,
  includeDetour,
  onApply,
}: VehicleDrawerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState<VehicleProfile[]>([]);
  const [loading, setLoading] = useState(false);

  const [draftVehicle, setDraftVehicle] = useState<VehicleProfile | null>(selectedVehicle);
  const [draftFuel, setDraftFuel] = useState<FuelCode>(activeFuel);
  const [draftTank, setDraftTank] = useState<number>(tankLiters);
  const [draftFill, setDraftFill] = useState<number>(fillPercent);
  const [draftConso, setDraftConso] = useState<number>(consumptionL100);
  const [draftDetour, setDraftDetour] = useState<boolean>(includeDetour);

  const trimmedQuery = searchQuery.trim();

  const localMatches = useMemo(() => {
    if (!trimmedQuery) return POPULAR_VEHICLES;
    const lower = trimmedQuery.toLowerCase();
    return POPULAR_VEHICLES.filter(
      (v) =>
        v.brand.toLowerCase().includes(lower) ||
        v.model.toLowerCase().includes(lower) ||
        v.description.toLowerCase().includes(lower)
    );
  }, [trimmedQuery]);

  useEffect(() => {
    if (!trimmedQuery) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/vehicles?q=${encodeURIComponent(trimmedQuery)}`);
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { results: VehicleProfile[] };
          setRemoteResults(data.results);
        }
      } catch {
        // On garde les correspondances locales en fallback hors-ligne
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  const vehicles = useMemo(() => {
    if (!trimmedQuery) return POPULAR_VEHICLES;
    const seen = new Set(localMatches.map((m) => m.id));
    const merged = [...localMatches];
    for (const r of remoteResults) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        merged.push(r);
      }
    }
    return merged;
  }, [trimmedQuery, localMatches, remoteResults]);

  const litersToFill = Math.max(1, Math.round((draftTank * draftFill) / 100));

  const handleSelectVehicle = (v: VehicleProfile) => {
    setDraftVehicle(v);
    if (!v.isElectric) {
      setDraftFuel(v.fuel);
      setDraftTank(v.tankLiters);
      setDraftConso(v.consumptionL100);
    }
  };

  const handleConfirm = () => {
    onApply({
      vehicle: draftVehicle,
      fuel: draftFuel,
      tankLiters: draftTank,
      fillPercent: draftFill,
      consumptionL100: draftConso,
      includeDetour: draftDetour,
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Configuration du véhicule et du plein"
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-badge">
              <Car size={18} />
            </div>
            <div>
              <h2>Mon véhicule &amp; calcul du plein</h2>
              <p>Données véhicules ouvertes (ADEME Car Labelling &amp; constructeurs)</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Recherche voiture */}
          <section className="drawer-section">
            <label htmlFor="vehicle-search-input" className="section-label">
              Rechercher votre modèle de voiture
            </label>
            <div className="search-input-box">
              <Search size={16} className="search-icon" />
              <input
                id="vehicle-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) setRemoteResults([]);
                }}
                placeholder="Ex : Clio, 208, Sandero, Golf, Yaris..."
                autoComplete="off"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="clear-input-btn"
                  onClick={() => {
                    setSearchQuery("");
                    setRemoteResults([]);
                  }}
                  aria-label="Effacer la recherche"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="vehicle-grid">
              {loading && vehicles.length === 0 && (
                <div className="vehicle-loading">Recherche dans la base ADEME...</div>
              )}
              {!loading && vehicles.length === 0 && (
                <div className="vehicle-empty">
                  Aucun modèle trouvé. Vous pouvez régler le réservoir manuellement
                  ci-dessous.
                </div>
              )}
              {vehicles.slice(0, 8).map((v) => {
                const isPicked = draftVehicle?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    className={`vehicle-option-card ${isPicked ? "active" : ""}`}
                    onClick={() => handleSelectVehicle(v)}
                  >
                    <div className="vehicle-card-top">
                      <span className="vehicle-brand">{v.brand}</span>
                      {v.isElectric ? (
                        <span className="vehicle-tag electric">
                          <Zap size={11} /> Électrique
                        </span>
                      ) : (
                        <span className="vehicle-tag">
                          {v.fuel} • {v.tankLiters} L
                        </span>
                      )}
                    </div>
                    <div className="vehicle-desc">{v.description}</div>
                    {!v.isElectric && (
                      <div className="vehicle-meta">
                        {v.consumptionL100} L/100 km •{" "}
                        {v.source === "ademe" ? "ADEME Open Data" : "Modèle courant"}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {draftVehicle?.isElectric && (
              <div className="electric-notice">
                <Zap size={16} />
                <span>
                  Ce modèle est 100% électrique. Choisissez un carburant ci-dessous si
                  vous souhaitez estimer un plein pour un autre véhicule.
                </span>
              </div>
            )}
          </section>

          {/* Réglages manuels / précision */}
          <section className="drawer-section manual-grid">
            <div className="control-block">
              <span className="section-label">
                <Fuel size={14} /> Carburant
              </span>
              <div className="fuel-pills-wrap">
                {FUEL_OPTIONS.map((f) => (
                  <button
                    key={f.code}
                    type="button"
                    className={`mini-pill ${draftFuel === f.code ? "active" : ""}`}
                    onClick={() => setDraftFuel(f.code)}
                  >
                    {f.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-block">
              <div className="label-with-value">
                <span className="section-label">Capacité du réservoir</span>
                <strong className="mono-val">{draftTank} L</strong>
              </div>
              <input
                type="range"
                min={20}
                max={90}
                step={1}
                value={draftTank}
                onChange={(e) => setDraftTank(Number(e.target.value))}
                className="range-slider"
              />
              <div className="range-hints">
                <span>20 L</span>
                <span>50 L</span>
                <span>90 L</span>
              </div>
            </div>

            <div className="control-block">
              <div className="label-with-value">
                <span className="section-label">Quantité à remplir</span>
                <strong className="mono-val">
                  {litersToFill} L ({draftFill}%)
                </strong>
              </div>
              <div className="fill-presets">
                {FILL_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`mini-pill ${draftFill === p.value ? "active" : ""}`}
                    onClick={() => setDraftFill(p.value)}
                  >
                    {p.value}%
                  </button>
                ))}
              </div>
            </div>

            <div className="control-block">
              <div className="label-with-value">
                <span className="section-label">
                  <Gauge size={14} /> Consommation moyenne
                </span>
                <strong className="mono-val">{draftConso.toFixed(1)} L/100km</strong>
              </div>
              <input
                type="range"
                min={3}
                max={14}
                step={0.1}
                value={draftConso}
                onChange={(e) => setDraftConso(Number(e.target.value))}
                className="range-slider"
              />
              <label className="detour-checkbox">
                <input
                  type="checkbox"
                  checked={draftDetour}
                  onChange={(e) => setDraftDetour(e.target.checked)}
                />
                <span>
                  Prendre en compte le coût du trajet aller-retour jusqu&apos;à la station
                </span>
              </label>
            </div>
          </section>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setDraftVehicle(null);
              setDraftTank(50);
              setDraftFill(100);
              setDraftConso(5.5);
            }}
          >
            Réinitialiser (50 L)
          </button>
          <button type="button" className="btn-primary" onClick={handleConfirm}>
            <Check size={16} />
            <span>
              Calculer pour {litersToFill} L de {draftFuel}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
