import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const SITE_URL = "https://carbulibre.simonpb.fr";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CarbuLibre — Prix des carburants en direct & stations moins chères en France",
    template: "%s | CarbuLibre",
  },
  description:
    "Comparez les prix des carburants en temps réel en France (E10, Gazole, SP95, SP98, E85, GPLc) et calculez le coût exact du plein selon votre voiture.",
  keywords: [
    "prix carburants",
    "station essence moins chère",
    "prix essence autour de moi",
    "prix gazole",
    "prix SP95 E10",
    "prix E85",
    "calcul prix plein essence",
    "open data carburants",
  ],
  authors: [{ name: "CarbuLibre Open Source" }],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "CarbuLibre",
    title: "CarbuLibre — Stations-service les moins chères & calcul du plein",
    description:
      "Carte open source des prix officiels des carburants en direct (DGCCRF) avec calculateur du prix du plein selon votre voiture.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "CarbuLibre — Carte et calculateur de prix des carburants en France",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CarbuLibre — Prix des carburants en direct & stations moins chères",
    description:
      "Trouvez la station-service la moins chère à proximité et calculez le prix du plein selon votre véhicule.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CarbuLibre",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1D4ED8",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${sans.variable} ${mono.variable}`}>
      <body>
        {children}
        <Script
          src="https://www.googletagmanager.com/gtm.js?id=GTM-WKNL5D27"
          strategy="afterInteractive"
        />
        <Script id="google-analytics-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'GTM-WKNL5D27');
          `}
        </Script>
      </body>
    </html>
  );
}
