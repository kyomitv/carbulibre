import type { FuelCode, VehicleProfile } from "./types";

/**
 * Base de référence open-source des véhicules les plus courants en France
 * avec capacité de réservoir constructeur (litres) et consommation mixte moyenne.
 */
export const POPULAR_VEHICLES: VehicleProfile[] = [
  {
    id: "renault-clio-5-essence",
    brand: "Renault",
    model: "Clio V",
    description: "Clio V 1.0 TCe 90ch (Essence)",
    fuel: "E10",
    tankLiters: 42,
    consumptionL100: 5.2,
    source: "popular",
  },
  {
    id: "peugeot-208-essence",
    brand: "Peugeot",
    model: "208 II",
    description: "208 PureTech 100ch (Essence)",
    fuel: "E10",
    tankLiters: 44,
    consumptionL100: 5.3,
    source: "popular",
  },
  {
    id: "dacia-sandero-3-essence",
    brand: "Dacia",
    model: "Sandero III",
    description: "Sandero TCe 90ch (Essence)",
    fuel: "E10",
    tankLiters: 50,
    consumptionL100: 5.3,
    source: "popular",
  },
  {
    id: "dacia-sandero-eco-g",
    brand: "Dacia",
    model: "Sandero ECO-G",
    description: "Sandero 1.0 ECO-G 100ch (GPL)",
    fuel: "GPLc",
    tankLiters: 40,
    consumptionL100: 6.7,
    source: "popular",
  },
  {
    id: "citroen-c3-essence",
    brand: "Citroën",
    model: "C3",
    description: "C3 PureTech 83ch (Essence)",
    fuel: "E10",
    tankLiters: 45,
    consumptionL100: 5.5,
    source: "popular",
  },
  {
    id: "peugeot-2008-diesel",
    brand: "Peugeot",
    model: "2008",
    description: "2008 BlueHDi 110/130ch (Diesel)",
    fuel: "Gazole",
    tankLiters: 41,
    consumptionL100: 4.5,
    source: "popular",
  },
  {
    id: "renault-captur-essence",
    brand: "Renault",
    model: "Captur II",
    description: "Captur TCe 90/140ch (Essence)",
    fuel: "E10",
    tankLiters: 48,
    consumptionL100: 5.8,
    source: "popular",
  },
  {
    id: "peugeot-3008-diesel",
    brand: "Peugeot",
    model: "3008 II",
    description: "3008 BlueHDi 130ch (Diesel)",
    fuel: "Gazole",
    tankLiters: 53,
    consumptionL100: 5.1,
    source: "popular",
  },
  {
    id: "toyota-yaris-hybride",
    brand: "Toyota",
    model: "Yaris Hybride",
    description: "Yaris IV 116h Hybride (Essence)",
    fuel: "E10",
    tankLiters: 36,
    consumptionL100: 3.9,
    source: "popular",
  },
  {
    id: "volkswagen-golf-8",
    brand: "Volkswagen",
    model: "Golf VIII",
    description: "Golf 1.5 TSI 130/150ch (Essence)",
    fuel: "E10",
    tankLiters: 50,
    consumptionL100: 5.6,
    source: "popular",
  },
  {
    id: "renault-clio-4-dci",
    brand: "Renault",
    model: "Clio IV dCi",
    description: "Clio IV 1.5 dCi 90ch (Diesel)",
    fuel: "Gazole",
    tankLiters: 45,
    consumptionL100: 4.2,
    source: "popular",
  },
  {
    id: "ford-puma-e85",
    brand: "Ford",
    model: "Puma Flexifuel",
    description: "Puma 1.0 EcoBoost E85 (Superéthanol)",
    fuel: "E85",
    tankLiters: 42,
    consumptionL100: 7.4,
    source: "popular",
  },
  {
    id: "dacia-duster-diesel",
    brand: "Dacia",
    model: "Duster",
    description: "Duster Blue dCi 115ch (Diesel)",
    fuel: "Gazole",
    tankLiters: 50,
    consumptionL100: 5.0,
    source: "popular",
  },
  {
    id: "renault-megane-4-dci",
    brand: "Renault",
    model: "Mégane IV",
    description: "Mégane IV 1.5 Blue dCi (Diesel)",
    fuel: "Gazole",
    tankLiters: 47,
    consumptionL100: 4.6,
    source: "popular",
  },
  {
    id: "peugeot-308-essence",
    brand: "Peugeot",
    model: "308 III",
    description: "308 PureTech 130ch (Essence)",
    fuel: "E10",
    tankLiters: 52,
    consumptionL100: 5.6,
    source: "popular",
  },
  {
    id: "toyota-corolla-hybride",
    brand: "Toyota",
    model: "Corolla Hybride",
    description: "Corolla 140h Hybride (Essence)",
    fuel: "E10",
    tankLiters: 43,
    consumptionL100: 4.5,
    source: "popular",
  },
];

// Capacités de réservoir connues par mot-clé de modèle (litres)
const MODEL_TANK_MAP: Array<[RegExp, number]> = [
  [/twingo|aygo|c1\b|108\b|panda|500\b|up!|picanto|i10\b/i, 35],
  [/yaris(?!\s*cross)/i, 36],
  [/yaris\s*cross/i, 36],
  [/clio/i, 42],
  [/208\b/i, 44],
  [/2008\b/i, 44],
  [/c3\b(?!\s*aircross)/i, 45],
  [/c3\s*aircross/i, 45],
  [/polo/i, 40],
  [/ibiza/i, 40],
  [/fabia/i, 40],
  [/corsa/i, 44],
  [/swift/i, 37],
  [/jazz/i, 40],
  [/fiesta/i, 42],
  [/puma/i, 42],
  [/captur/i, 48],
  [/sandero|logan/i, 50],
  [/duster/i, 50],
  [/jogger/i, 50],
  [/golf/i, 50],
  [/308\b/i, 52],
  [/megane|mégane/i, 49],
  [/austral/i, 55],
  [/3008|5008/i, 53],
  [/c4\b/i, 50],
  [/c5\s*aircross/i, 53],
  [/corolla/i, 43],
  [/c-hr|chr\b/i, 43],
  [/rav4/i, 55],
  [/tucson|sportage/i, 54],
  [/tiguan/i, 58],
  [/passat|508\b|talisman/i, 62],
  [/kangoo|berlingo|rifter|partner/i, 54],
  [/trafic|transporter|master|ducato/i, 75],
  [/serie\s*1|série\s*1|classe\s*a|a3\b/i, 48],
  [/serie\s*3|série\s*3|classe\s*c|a4\b/i, 58],
  [/x1\b|q3\b|gla\b/i, 51],
  [/x3\b|q5\b|glc\b/i, 62],
];

export function mapAdemeEnergieToFuel(energie: string | undefined): {
  fuel: FuelCode;
  isElectric: boolean;
} {
  const e = (energie ?? "").toUpperCase();
  if (e === "ELECTRIC" || e === "ELEC") {
    return { fuel: "E10", isElectric: true };
  }
  if (e.includes("GAZOLE")) {
    return { fuel: "Gazole", isElectric: false };
  }
  if (e.includes("SUPERETHANOL") || e.includes("E85")) {
    return { fuel: "E85", isElectric: false };
  }
  if (e.includes("G.P.L") || e.includes("GPL")) {
    return { fuel: "GPLc", isElectric: false };
  }
  return { fuel: "E10", isElectric: false };
}

export function estimateTankCapacity(
  model: string,
  gamme?: string,
  carrosserie?: string,
  isHybrid?: boolean
): number {
  for (const [pattern, liters] of MODEL_TANK_MAP) {
    if (pattern.test(model)) {
      return liters;
    }
  }

  const g = (gamme ?? "").toUpperCase();
  const c = (carrosserie ?? "").toUpperCase();

  if (c.includes("MINIBUS") || c.includes("UTIL")) return 70;
  if (g.includes("ECONOMIQUE")) return isHybrid ? 38 : 42;
  if (g.includes("INFERIEURE")) return isHybrid ? 43 : 48;
  if (g.includes("MOYENNE INFERIEURE")) return isHybrid ? 45 : 50;
  if (g.includes("MOYENNE SUPERIEURE") || c.includes("BREAK")) return 56;
  if (g.includes("SUPERIEURE") || g.includes("LUXE")) return 64;
  if (c.includes("TS TERRAINS")) return 54;

  return 50;
}
