import { getAirport } from "./airports";
import { AIRLINES } from "./airlines";
import { shuffle } from "./geo";
import { getProvider } from "./providers";
import { demoOrigins, demoProvider } from "./providers/demo";
import { ProviderError, type DepartureOptions, type FlightProvider } from "./providers/types";
import { hasWorldwideSurprises } from "./surprise";
import type { Airport, Flight, FlightSearchParams, FlightSearchResult } from "./types";

const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_LIMIT = 80;
const MAX_LIMIT = 200;
const LIVE_ORIGIN_COUNT = 3;
const DEMO_ORIGIN_COUNT = 8;
const LIVE_ORIGINS = (
  "EGLL EGKK EGCC EGPH EIDW LFPG LFPO EHAM EDDF EDDM EDDL LEMD LEBL LEAS LPPT LIRF LSZH LOWW EKCH ENGM ESSA LTFM " +
  "KJFK KEWR KBOS KATL KORD KDFW KDEN KLAX KSFO KSEA KFAT KMIA CYYZ CYUL CYVR CYYC MMMX SBGR SCEL " +
  "OMDB OMAA OTHH OERK FAOR HECA VABB VIDP WSSS VTBS VHHH RCTP RKSI RJTT RJAA RJBB YSSY YMML YBBN YPAD NZAA NZCH"
).split(" ").map(getAirport).filter((airport) => airport !== undefined);

export class SearchInputError extends Error {}

export function matchesCriteria(f: Flight, p: FlightSearchParams, now: Date): boolean {
  const age = now.getTime() - Date.parse(f.dep.scheduledUtc);
  return (
    // An unverified variant (A320 or A320neo?) is only shown if the user selected every possibility.
    (f.typeCandidates ?? [f.aircraft.typeCode]).every((c) => p.types.includes(c)) &&
    (p.airlines.length === 0 || (!!f.airline.icao && p.airlines.includes(f.airline.icao.toUpperCase()))) &&
    (!p.airport || f.dep.airport.icao.toUpperCase() === p.airport) &&
    (!p.destination || f.arr.airport.icao.toUpperCase() === p.destination) &&
    f.blockMinutes >= p.minMinutes &&
    f.blockMinutes <= p.maxMinutes &&
    age >= 0 && age <= p.hours * HOUR_MS
  );
}

function liveOrigins(params: FlightSearchParams, random: () => number): Airport[] {
  const countries = new Set(AIRLINES.filter((airline) =>
    (!params.airlines.length || params.airlines.includes(airline.icao)) &&
    airline.fleet.some((type) => params.types.includes(type)),
  ).flatMap((airline) => airline.countries));
  const pool = shuffle(LIVE_ORIGINS, random);
  const likely = pool.filter((airport) => countries.has(airport.country));
  const other = pool.filter((airport) => !countries.has(airport.country));
  return [...likely, ...other].slice(0, LIVE_ORIGIN_COUNT);
}

async function collectFlights(
  provider: FlightProvider, params: FlightSearchParams, origin: Airport | undefined,
  options: DepartureOptions, random: () => number,
): Promise<Flight[]> {
  if (origin) return provider.getDepartures(origin, options);
  if (options.destination && provider.getArrivals) return provider.getArrivals(options.destination, options);
  const origins = provider.name === "demo"
    ? shuffle(demoOrigins(options), random).slice(0, DEMO_ORIGIN_COUNT)
    : liveOrigins(params, random);
  const flights: Flight[] = [];
  // Keep live lookups sequential and bounded so a worldwide search stays within the airport-based API's limits.
  for (const airport of origins) flights.push(...await provider.getDepartures(airport, options));
  return flights;
}

export async function searchFlights(
  params: FlightSearchParams,
  opts: { limit?: number | "all"; now?: Date; random?: () => number } = {},
): Promise<FlightSearchResult> {
  const now = opts.now ?? new Date();
  const random = opts.random ?? Math.random;
  let provider = getProvider();

  const origin = params.airport ? getAirport(params.airport) : undefined;
  if (params.airport && !origin) throw new SearchInputError(`Unknown airport: ${params.airport}`);
  const destination = params.destination ? getAirport(params.destination) : undefined;
  if (params.destination && !destination) throw new SearchInputError(`Unknown airport: ${params.destination}`);

  const options: DepartureOptions = {
    types: params.types, airlines: params.airlines, destination,
    minMinutes: params.minMinutes, maxMinutes: params.maxMinutes, hours: params.hours, now,
  };
  const warnings: string[] = [];
  let matches: Flight[];
  try {
    matches = (await collectFlights(provider, params, origin, options, random)).filter((flight) => matchesCriteria(flight, params, now));
    if (provider.name === "aerodatabox" && params.surprise && !hasWorldwideSurprises(matches)) {
      provider = demoProvider;
      matches = (await collectFlights(provider, params, origin, options, random)).filter((flight) => matchesCriteria(flight, params, now));
      warnings.push("The live sample had too few routes for a confirmed aircraft type. Showing simulated flights.");
    }
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw new ProviderError(err instanceof Error ? err.message : "Flight lookup failed.", "upstream");
  }

  if (provider.name === "aerodatabox" && !origin && !destination && !params.surprise) {
    warnings.push(`Anywhere searches sample ${LIVE_ORIGIN_COUNT} departure airports. Refresh to check a new sample.`);
  }
  if (provider.name === "demo" && params.airlines.length && !matches.length) {
    warnings.push("Demo flights cover a limited set of airlines and aircraft. Try clearing the airline filter.");
  }
  matches.sort((a, b) => Date.parse(b.dep.scheduledUtc) - Date.parse(a.dep.scheduledUtc));
  const flights = opts.limit === "all" ? matches : matches.slice(0, Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT));

  return {
    flights,
    source: provider.name,
    origin,
    destination,
    generatedAt: now.toISOString(),
    warnings,
  };
}
