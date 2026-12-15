<p align="center">
  <img src="./docs/banner.jpg" alt="CarbuLibre — Carte et calculateur de prix des carburants open source" width="100%" />
</p>

<h1 align="center">CarbuLibre</h1>

<p align="center">
  <strong>PWA open source en Next.js pour trouver la station-service la moins chère à proximité en France et calculer le coût exact du plein selon votre voiture.</strong>
</p>

<p align="center">
  <a href="https://carbulibre.vercel.app/">
    <img src="https://img.shields.io/badge/Démo_Live-carbulibre.vercel.app-059669?style=for-the-badge&logo=vercel" alt="Démo Live CarbuLibre" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-0f172a?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/PWA-Installable-1d4ed8?style=flat-square" alt="PWA Installable" />
  <img src="https://img.shields.io/badge/Open_Data-100%25_Gratuit-059669?style=flat-square" alt="Open Data 100% Gratuit" />
  <img src="https://img.shields.io/badge/Licence-MIT-475569?style=flat-square" alt="Licence MIT" />
</p>

> **Démo en ligne :** [https://carbulibre.vercel.app/](https://carbulibre.vercel.app/)

---

## Aperçu visuel (Thème Clair & Sombre — Liquid Glass)

CarbuLibre propose une interface **Liquid Glass / Glassmorphism** lisible de jour comme de nuit, avec bascule **Thème Clair / Thème Sombre** (et adaptation automatique des tuiles cartographiques).

| Mode Clair (OpenStreetMap) | Mode Sombre (Liquid Glass & Carte adaptée) |
| :---: | :---: |
| ![Mode Clair CarbuLibre](./docs/preview-light.png) | ![Mode Sombre CarbuLibre](./docs/preview-dark.png) |

---

## Fonctionnalités principales

- **Carte interactive & anti-chevauchement** :
  - Code couleur clair à 4 niveaux :
    - **Vert plein (`★`)** : la station la moins chère du viewport actuel.
    - **Vert** : les stations les moins chères (à jour).
    - **Jaune** : stations relativement peu chères **ou** dont la dernière mise à jour date (> 72 h).
    - **Rouge** : les stations les plus chères.
  - Regroupement visuel intelligent selon le niveau de zoom pour garder la carte lisible en zone urbaine dense.
  - Bascule instantanée entre **OpenStreetMap** et **Plan IGN France** (Géoplateforme).
  - Bouton **« Rechercher dans cette zone »** lors du déplacement sur la carte.
- **Prix officiels en direct & fraîcheur** :
  - Flux gouvernemental mis à jour toutes les 10 minutes (`E10`, `Gazole`, `SP95`, `SP98`, `E85`, `GPLc`).
  - Affichage de la **date et heure exactes** de la dernière mise à jour (`Maj 15/12 à 11:34 (Il y a 4 h)`) et signalement des ruptures temporaires.
- **Itinéraire Google Maps & Waze** :
  - Lancement direct de la navigation vers la station choisie sur **Google Maps** ou **Waze** depuis la liste, la popup carte ou la barre mobile.
- **Sélecteur de voiture & Calculateur de plein** :
  - Recherche de véhicule connectée à l'API ouverte **ADEME Car Labelling** (+ base de modèles populaires français).
  - Estimation automatique du carburant compatible, de la capacité du réservoir (20–90 L) et de la consommation mixte.
  - Choix du niveau de remplissage (`25%`, `50%`, `75%`, `100%`).
  - **Calcul du coût réel avec détour aller-retour** : permet de comparer si une station légèrement moins chère mais plus éloignée reste vraiment rentable.
- **Recherche d'adresse & GPS** :
  - Géolocalisation navigateur (*« Autour de moi »*) et autocomplétion des villes/codes postaux/adresses via la **Géoplateforme IGN**.
- **PWA Installable & Mobile-first** :
  - Manifeste Web App, icônes dédiées (`192px`, `512px`, `apple-touch-icon`), Service Worker léger, sauvegarde locale (`localStorage`) et ergonomie mobile dédiée (bottom-sheet, vue Liste/Carte).

---

## Architecture & APIs Open Data (0 € · sans clé API)

Toutes les données proviennent exclusivement d'APIs publiques, gratuites et ouvertes, relayées via des Route Handlers Next.js pour optimiser le cache et la résilience :

```mermaid
flowchart LR
  UI["PWA Next.js (Client + Leaflet)"] -->|/api/stations| ST["API Route /api/stations"]
  UI -->|/api/geocode| GEO["API Route /api/geocode"]
  UI -->|/api/vehicles| VEH["API Route /api/vehicles"]

  ST -->|Prix temps réel 10 min| GOUV["data.economie.gouv.fr (DGCCRF)"]
  ST -->|Enseignes & noms| AAZ["api.prix-carburants.2aaz.fr"]
  GEO -->|Autocomplétion BAN/IGN| IGNG["data.geopf.fr/geocodage"]
  VEH -->|Modèles & consos| ADEME["data.ademe.fr (Car Labelling)"]
  UI -->|Tuiles cartographiques| TILES["OpenStreetMap / Plan IGN"]
```

| Domaine | Source officielle / ouverte | Endpoint utilisé |
| --- | --- | --- |
| **Prix des carburants (v2)** | Ministère de l'Économie (DGCCRF) | `data.economie.gouv.fr/api/explore/v2.1/.../prix-des-carburants-en-france-flux-instantane-v2` |
| **Enseignes & noms des stations** | API communautaire Open Data | `api.prix-carburants.2aaz.fr/stations/around` |
| **Géocodage & autocomplétion** | Géoplateforme IGN / Base Adresse Nationale | `data.geopf.fr/geocodage/completion` & `/search` |
| **Fiches véhicules & consos** | ADEME — Car Labelling | `data.ademe.fr/data-fair/api/v1/datasets/ademe-car-labelling` |
| **Fonds de carte** | OpenStreetMap & IGN France | `tile.openstreetmap.org` & `data.geopf.fr/wmts` |

---

## Formule de calcul du plein & du détour

- **Litres à remplir** :
  $$L_{\text{plein}} = \text{Réservoir (L)} \times \frac{\text{Remplissage (\%)}}{100}$$
- **Coût du plein** :
  $$C_{\text{plein}} = P_{\text{litre}} \times L_{\text{plein}}$$
- **Coût réel avec détour aller-retour** (option activable) :
  $$C_{\text{réel}} = C_{\text{plein}} + \left(\frac{2 \times d_{\text{km}}}{100} \times \text{Conso}_{L/100}\right) \times P_{\text{litre}}$$

---

## Installation & Développement local

### Prérequis

- **Node.js 20+** (recommandé : Node 22)
- **npm** (ou `pnpm` / `yarn`)

### Lancer en local

```bash
git clone https://github.com/kyomitv/carbulibre.git
cd carbulibre
npm install
npm run dev
```

Ouvrez ensuite [http://localhost:3000](http://localhost:3000).

### Build de production

```bash
npm run lint
npm run build
npm start
```

---

## Déploiement sur Vercel

Le projet est prêt pour un déploiement instantané sur Vercel (aucune variable d'environnement ni clé API requise) :

```bash
npx vercel --prod
```

---

## Structure du projet

```text
carbulibre/
├── docs/                        # Bannière et captures d'écran du README
├── public/
│   ├── icons/                   # Icônes PWA (SVG, 192x192, 512x512)
│   └── sw.js                    # Service Worker (cache shell + bypass /api/)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── geocode/route.ts # Proxy Géoplateforme IGN
│   │   │   ├── stations/route.ts# Agrégation DGCCRF + 2aaz
│   │   │   └── vehicles/route.ts# Recherche ADEME Car Labelling + presets
│   │   ├── globals.css          # Thèmes Clair/Sombre & Liquid Glass
│   │   ├── layout.tsx           # Métadonnées PWA & polices
│   │   ├── manifest.ts          # Manifeste Web App
│   │   └── page.tsx             # Point d'entrée
│   ├── components/
│   │   ├── CarbuLibreApp.tsx    # Orchestration état, thèmes, filtres, liste
│   │   ├── FuelMap.tsx          # Carte Leaflet, marqueurs anti-chevauchement
│   │   ├── PwaManager.tsx       # Enregistrement SW & bouton d'installation
│   │   ├── StationCard.tsx      # Carte station classée avec économies
│   │   └── VehicleDrawer.tsx    # Modale véhicule & calculateur de plein
│   └── lib/
│       ├── cities.ts            # Index local rapide des villes françaises
│       ├── geo.ts               # Haversine, formatage FR, calcul coûts
│       ├── types.ts             # Types TypeScript partagés
│       └── vehicles.ts          # Modèles courants & estimateur réservoir
├── LICENSE                      # Licence MIT
└── README.md
```

---

## Licence

Distribué sous licence **MIT** — voir [LICENSE](./LICENSE).
