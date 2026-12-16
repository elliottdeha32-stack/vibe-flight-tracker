import { getAirport } from "./airports";
import { getProvider } from "./providers";
import { ProviderError } from "./providers/types";
import type { Flight, FlightSearchParams, FlightSearchResult } from "./types";

/** Flight data older than this is never shown. */
export const MAX_AGE_DAYS = 5 * 365;
const DEFAULT_LIMIT = 80;
const MAX_LIMIT = 200;

export class SearchInputError extends Error {}

export function matchesCriteria(f: Flight, p: FlightSearchParams, now: Date): boolean {
  const age = now.getTime() - Date.parse(f.dep.scheduledUtc);
  return (
    // An unverified variant (A320 or A320neo?) is only shown if the user selected every possibility.
    (f.typeCandidates ?? [f.aircraft.typeCode]).every((c) => p.types.includes(c)) &&
    (p.airlines.length === 0 || (!!f.airline.icao && p.airlines.includes(f.airline.icao.toUpperCase()))) &&
    (!p.destination || f.arr.airport.icao.toUpperCase() === p.destination) &&
    f.blockMinutes >= p.minMinutes &&
    f.blockMinutes <= p.maxMinutes &&
    age <= MAX_AGE_DAYS * 86400000
  );
}

export async function searchFlights(
  params: FlightSearchParams,
  opts: { limit?: number; now?: Date } = {},
): Promise<FlightSearchResult> {
  const now = opts.now ?? new Date();
  const limit = Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const provider = getProvider();

  const origin = getAirport(params.airport);
  if (!origin) throw new SearchInputError(`Unknown airport: ${params.airport}`);
  const destination = params.destination ? getAirport(params.destination) : undefined;
  if (params.destination && !destination) throw new SearchInputError(`Unknown airport: ${params.destination}`);

  let departures: Flight[];
  try {
    departures = await provider.getDepartures(origin, {
      types: params.types,
      airlines: params.airlines,
      destination,
      minMinutes: params.minMinutes,
      maxMinutes: params.maxMinutes,
      hours: params.hours,
      now,
    });
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw new ProviderError(err instanceof Error ? err.message : "Flight lookup failed.", "upstream");
  }

  // Newest first.
  const flights = departures
    .filter((f) => matchesCriteria(f, params, now))
    .sort((a, b) => Date.parse(b.dep.scheduledUtc) - Date.parse(a.dep.scheduledUtc))
    .slice(0, limit);

  return {
    flights,
    source: provider.name,
    origin,
    destination,
    generatedAt: now.toISOString(),
    warnings: provider.name === "demo" && params.airlines.length && !flights.length
      ? ["Demo flights cover a limited set of airlines and aircraft. Try clearing the airline filter."]
      : [],
  };
}
