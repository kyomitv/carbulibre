import { inflateRawSync } from "node:zlib";
import type { FuelCode } from "./types";

const DAILY_FEED_URL = "https://donnees.roulez-eco.fr/opendata/jour";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 heures

export type YesterdayPriceMap = Map<number, Partial<Record<FuelCode, number>>>;

let cachedMap: YesterdayPriceMap | null = null;
let cachedAt = 0;
let inFlightPromise: Promise<YesterdayPriceMap> | null = null;

function extractFirstZipEntry(zipBuffer: Buffer): Buffer {
  // Recherche du End of Central Directory (PK\x05\x06) depuis la fin du fichier
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuffer.length - 65557);
  for (let i = zipBuffer.length - 22; i >= minOffset; i--) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP archive: EOCD not found");
  }

  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);
  if (zipBuffer.readUInt32LE(cdOffset) !== 0x02014b50) {
    throw new Error("Invalid ZIP archive: Central Directory header not found");
  }

  const compressionMethod = zipBuffer.readUInt16LE(cdOffset + 10);
  const compressedSize = zipBuffer.readUInt32LE(cdOffset + 20);
  const localHeaderOffset = zipBuffer.readUInt32LE(cdOffset + 42);

  if (zipBuffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
    throw new Error("Invalid ZIP archive: Local File Header not found");
  }

  const fileNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
  const extraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + fileNameLen + extraLen;
  const compressedSlice = zipBuffer.subarray(dataStart, dataStart + compressedSize);

  if (compressionMethod === 0) {
    return compressedSlice;
  }
  if (compressionMethod === 8) {
    return inflateRawSync(compressedSlice);
  }
  throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
}

function mapXmlFuelName(name: string): FuelCode | null {
  switch (name) {
    case "Gazole":
      return "Gazole";
    case "E10":
      return "E10";
    case "SP95":
      return "SP95";
    case "SP98":
      return "SP98";
    case "E85":
      return "E85";
    case "GPLc":
      return "GPLc";
    default:
      return null;
  }
}

function parseDailyXml(xml: string): YesterdayPriceMap {
  const map: YesterdayPriceMap = new Map();
  const pdvRegex = /<pdv\s+id="(\d+)"[\s\S]*?<\/pdv>/g;
  const prixRegex = /<prix\s+nom="([^"]+)"[^>]*\bvaleur="([\d.]+)"/g;

  let pdvMatch: RegExpExecArray | null;
  while ((pdvMatch = pdvRegex.exec(xml)) !== null) {
    const stationId = Number.parseInt(pdvMatch[1], 10);
    if (Number.isNaN(stationId)) continue;

    const block = pdvMatch[0];
    const fuels: Partial<Record<FuelCode, number>> = {};
    prixRegex.lastIndex = 0;

    let prixMatch: RegExpExecArray | null;
    while ((prixMatch = prixRegex.exec(block)) !== null) {
      const code = mapXmlFuelName(prixMatch[1]);
      const val = Number.parseFloat(prixMatch[2]);
      if (code && !Number.isNaN(val) && val > 0) {
        fuels[code] = val;
      }
    }

    if (Object.keys(fuels).length > 0) {
      map.set(stationId, fuels);
    }
  }

  return map;
}

async function downloadAndParseDailyFeed(): Promise<YesterdayPriceMap> {
  const res = await fetch(DAILY_FEED_URL, {
    signal: AbortSignal.timeout(4500),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`donnees.roulez-eco.fr HTTP ${res.status}`);
  }
  const arrayBuf = await res.arrayBuffer();
  const xmlBuf = extractFirstZipEntry(Buffer.from(arrayBuf));
  const xmlText = xmlBuf.toString("latin1");
  return parseDailyXml(xmlText);
}

export async function getYesterdayPricesMap(): Promise<YesterdayPriceMap> {
  const now = Date.now();
  if (cachedMap && now - cachedAt < CACHE_TTL_MS) {
    return cachedMap;
  }

  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = downloadAndParseDailyFeed()
    .then((map) => {
      cachedMap = map;
      cachedAt = Date.now();
      return map;
    })
    .catch(() => cachedMap ?? new Map())
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}
