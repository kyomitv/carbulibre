import { NextRequest, NextResponse } from "next/server";
import { fetchStationsAround } from "@/lib/stations-server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number.parseFloat(searchParams.get("lat") ?? "48.8566");
  const lon = Number.parseFloat(searchParams.get("lon") ?? "2.3522");
  const rawRadius = Number.parseFloat(searchParams.get("radius") ?? "10");

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    return NextResponse.json(
      { error: "Paramètres lat et lon invalides" },
      { status: 400 }
    );
  }

  try {
    const payload = await fetchStationsAround(lat, lon, rawRadius);
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible de joindre les APIs open data carburant pour le moment." },
      { status: 502 }
    );
  }
}
