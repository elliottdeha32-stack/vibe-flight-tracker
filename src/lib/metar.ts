import type { FlightCategory, MetarInfo } from "./types";

const API = "https://aviationweather.gov/api/data/metar";
const TTL_MS = 5 * 60 * 1000;
const CHUNK = 100;

interface AwcMetar {
  icaoId: string;
  rawOb?: string;
  reportTime?: string;
  visib?: number | string;
  wspd?: number;
  wgst?: number;
  clouds?: { cover: string; base: number | null }[];
  fltCat?: string;
}

function visibilityMiles(value: AwcMetar["visib"]): number | undefined {
  const miles = typeof value === "string" ? parseFloat(value) : value;
  return miles != null && Number.isFinite(miles) ? miles : undefined;
}

/** Fallback when the API omits fltCat: derive from visibility (SM) and lowest BKN/OVC/VV ceiling (ft). */
export function deriveCategory(visib: number | string | undefined, clouds: AwcMetar["clouds"]): FlightCategory | null {
  const vis = visibilityMiles(visib) ?? Infinity;
  const ceiling = (clouds ?? [])
    .filter((c) => ["BKN", "OVC", "OVX", "VV"].includes(c.cover) && c.base != null)
    .reduce((min, c) => Math.min(min, c.base as number), Infinity);
  if (vis === Infinity && ceiling === Infinity) return null;
  if (vis < 1 || ceiling < 500) return "LIFR";
  if (vis < 3 || ceiling < 1000) return "IFR";
  if (vis <= 5 || ceiling <= 3000) return "MVFR";
  return "VFR";
}

const CATEGORIES = new Set(["VFR", "MVFR", "IFR", "LIFR"]);

export function toMetarInfo(m: AwcMetar): MetarInfo {
  const cat = m.fltCat && CATEGORIES.has(m.fltCat) ? (m.fltCat as FlightCategory) : deriveCategory(m.visib, m.clouds);
  return {
    icao: m.icaoId, category: cat, raw: m.rawOb, observedAt: m.reportTime,
    visibilitySm: visibilityMiles(m.visib), windSpeedKt: m.wspd ?? undefined, windGustKt: m.wgst ?? undefined,
  };
}

const g = globalThis as unknown as { __metarCache?: Map<string, { at: number; info: MetarInfo }> };
const cache = (g.__metarCache ??= new Map());

export async function getMetars(icaos: string[]): Promise<Record<string, MetarInfo>> {
  const wanted = [...new Set(icaos.map((i) => i.toUpperCase()).filter((i) => /^[A-Z0-9]{4}$/.test(i)))];
  const now = Date.now();
  const result: Record<string, MetarInfo> = {};
  const missing: string[] = [];
  for (const id of wanted) {
    const hit = cache.get(id);
    if (hit && now - hit.at < TTL_MS) result[id] = hit.info;
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += CHUNK) {
    const ids = missing.slice(i, i + CHUNK);
    try {
      const res = await fetch(`${API}?ids=${ids.join(",")}&format=json`, {
        headers: { "User-Agent": "SimpleFlights/0.1" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) continue;
      const text = await res.text();
      const list: AwcMetar[] = text ? JSON.parse(text) : [];
      for (const m of list) {
        const info = toMetarInfo(m);
        result[info.icao] = info;
        cache.set(info.icao, { at: now, info });
      }
    } catch {
      // Weather is decorative: a failed chunk just leaves those airports uncoloured.
    }
    for (const id of ids) {
      // Cache negatives briefly so airports without a METAR aren't re-requested on every search.
      if (!result[id]) {
        const info: MetarInfo = { icao: id, category: null };
        result[id] = info;
        cache.set(id, { at: now - TTL_MS + 60_000, info });
      }
    }
  }
  return result;
}
