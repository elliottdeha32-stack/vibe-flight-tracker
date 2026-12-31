import { getAirport } from "../airports";
import { distanceNm, estimateBlockMinutes } from "../geo";
import { resolveType } from "../resolveType";
import type { Airport, Flight, FlightEndpoint } from "../types";
import { ProviderError, type DepartureOptions, type FlightProvider } from "./types";

const HOST = "aerodatabox.p.rapidapi.com";
const TTL_MS = 60 * 60 * 1000;
/** The free plan allows only about one request per second; on a 429, wait and retry this many times. */
const RATE_LIMIT_RETRIES = 2;
const RETRY_DELAY_MS = 1200;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SKIP_STATUS = new Set(["Canceled", "CanceledUncertain", "Diverted"]);

interface AdbTime {
  utc?: string;
  local?: string;
}
interface AdbAirport {
  icao?: string;
  iata?: string;
  name?: string;
  shortName?: string;
  municipalityName?: string;
  countryCode?: string;
  location?: { lat: number; lon: number };
}
interface AdbMovement {
  airport?: AdbAirport;
  scheduledTime?: AdbTime;
  revisedTime?: AdbTime;
  terminal?: string;
  gate?: string;
}
export interface AdbFlight {
  number?: string;
  callSign?: string;
  status?: string;
  isCargo?: boolean;
  departure?: AdbMovement;
  arrival?: AdbMovement;
  movement?: AdbMovement;
  aircraft?: { reg?: string; modeS?: string; model?: string };
  airline?: { name?: string; iata?: string; icao?: string };
}

/** AeroDataBox times look like "2026-12-11 21:35Z" or "2026-12-11 22:35+01:00". */
export function parseAdbTime(t: string | undefined): string | undefined {
  if (!t) return undefined;
  const d = new Date(t.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function toAirport(a: AdbAirport | undefined): Airport | undefined {
  if (!a?.icao) return undefined;
  const known = getAirport(a.icao);
  if (known) return known;
  if (!a.location) return undefined;
  return {
    icao: a.icao,
    iata: a.iata,
    name: a.name ?? a.shortName ?? a.icao,
    city: a.municipalityName,
    country: a.countryCode ?? "",
    lat: a.location.lat,
    lon: a.location.lon,
    type: "M",
  };
}

type Direction = "Departure" | "Arrival";

/** The requested airport can be omitted on its own leg in FIDS responses. */
export function mapAdbFlight(item: AdbFlight, airport: Airport, direction: Direction = "Departure"): Flight | null {
  if (item.isCargo || (item.status && SKIP_STATUS.has(item.status))) return null;
  const type = resolveType(item.aircraft?.model, item.aircraft?.reg, item.aircraft?.modeS);
  if (!type || !item.number) return null;

  const departure = item.departure ?? (direction === "Departure" ? item.movement : undefined);
  const arrival = item.arrival ?? (direction === "Arrival" ? item.movement : undefined);
  const depUtc = parseAdbTime(departure?.scheduledTime?.utc);
  const depAirport = toAirport(departure?.airport) ?? (direction === "Departure" ? airport : undefined);
  const arrAirport = toAirport(arrival?.airport) ?? (direction === "Arrival" ? airport : undefined);
  if (!depUtc || !depAirport || !arrAirport || depAirport.icao === arrAirport.icao) return null;

  const nm = distanceNm(depAirport.lat, depAirport.lon, arrAirport.lat, arrAirport.lon);
  const arrUtc = parseAdbTime(arrival?.scheduledTime?.utc);
  let blockMinutes = arrUtc ? Math.round((Date.parse(arrUtc) - Date.parse(depUtc)) / 60000) : NaN;
  const blockEstimated = !(blockMinutes >= 20 && blockMinutes <= 20 * 60);
  if (blockEstimated) blockMinutes = estimateBlockMinutes(nm);

  const dep: FlightEndpoint = {
    airport: depAirport,
    scheduledUtc: depUtc,
    scheduledLocal: departure?.scheduledTime?.local,
    gate: departure?.gate,
    terminal: departure?.terminal,
  };
  const arr: FlightEndpoint = {
    airport: arrAirport,
    scheduledUtc: arrUtc ?? new Date(Date.parse(depUtc) + blockMinutes * 60000).toISOString(),
    scheduledLocal: arrival?.scheduledTime?.local,
    gate: arrival?.gate,
    terminal: arrival?.terminal,
  };

  const reg = item.aircraft?.reg;
  return {
    id: `${item.number.replace(/\s+/g, "")}-${depUtc}-${reg ?? depAirport.icao}`,
    number: item.number,
    callsign: item.callSign,
    airline: {
      name: item.airline?.name ?? item.airline?.icao ?? item.airline?.iata ?? "Unknown airline",
      iata: item.airline?.iata,
      icao: item.airline?.icao,
    },
    aircraft: { typeCode: type.typeCode, model: item.aircraft?.model ?? type.typeCode, reg, modeS: item.aircraft?.modeS },
    typeCandidates: type.candidates,
    dep,
    arr,
    distanceNm: Math.round(nm),
    blockMinutes,
    blockEstimated,
    status: item.status,
  };
}

/** The endpoint returns at most 12 hours per call, so longer searches are made of several 12-hour blocks. */
const BLOCK_MINUTES = 720;

const g = globalThis as unknown as { __adbCache?: Map<string, { at: number; flights: Flight[] }> };
const cache = (g.__adbCache ??= new Map());

async function fetchBlock(apiKey: string, airport: Airport, direction: Direction, block: number, now: Date): Promise<Flight[]> {
  // Cached per airport and block, so a 24 h search right after a 12 h one only costs one extra call.
  const key = `${airport.icao}:${direction}:${block}`;
  const hit = cache.get(key);
  if (hit && now.getTime() - hit.at < TTL_MS) return hit.flights;

  // Block 0 is the last 12 hours, block 1 the 12 hours before that, … relative to the airport's own clock.
  const query = new URLSearchParams({
    offsetMinutes: String(-BLOCK_MINUTES * (block + 1)),
    durationMinutes: String(BLOCK_MINUTES),
    direction,
    withLeg: "true",
    withCancelled: "false",
    withCodeshared: "false",
    withCargo: "false",
    withPrivate: "false",
  });
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(`https://${HOST}/flights/airports/icao/${airport.icao}?${query}`, {
      headers: { "X-RapidAPI-Key": apiKey, "X-RapidAPI-Host": HOST },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status !== 429 || attempt >= RATE_LIMIT_RETRIES) break;
    await sleep(RETRY_DELAY_MS * (attempt + 1));
  }
  if (res.status === 401 || res.status === 403) {
    throw new ProviderError("AeroDataBox rejected the API key (check RAPIDAPI_KEY and your subscription).", "auth");
  }
  if (res.status === 429) {
    throw new ProviderError("AeroDataBox rate limit reached; try again shortly.", "rate-limit");
  }
  if (res.status === 204 || res.status === 404) {
    cache.set(key, { at: now.getTime(), flights: [] });
    return [];
  }
  if (!res.ok) throw new ProviderError(`AeroDataBox returned HTTP ${res.status} for ${airport.icao}.`, "upstream");

  const body = (await res.json()) as { departures?: AdbFlight[] | null; arrivals?: AdbFlight[] | null };
  const flights = ((direction === "Departure" ? body.departures : body.arrivals) ?? [])
    .map((f) => mapAdbFlight(f, airport, direction))
    .filter((f): f is Flight => f !== null);
  cache.set(key, { at: now.getTime(), flights });
  return flights;
}

export function createAeroDataBoxProvider(apiKey: string): FlightProvider {
  async function getMovements(airport: Airport, direction: Direction, opts: DepartureOptions) {
    const blocks = Math.max(1, Math.ceil((opts.hours * 60) / BLOCK_MINUTES));
    // One block at a time to respect the free plan's per-second rate limit.
    const byId = new Map<string, Flight>();
    for (let i = 0; i < blocks; i++) {
      for (const flight of await fetchBlock(apiKey, airport, direction, i, opts.now)) byId.set(flight.id, flight);
    }
    return [...byId.values()];
  }
  return {
    name: "aerodatabox",
    getDepartures: (origin, opts) => getMovements(origin, "Departure", opts),
    getArrivals: (destination, opts) => getMovements(destination, "Arrival", opts),
  };
}
