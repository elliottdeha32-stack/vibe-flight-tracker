import { getAirport } from "./airports";
import { shuffle } from "./geo";
import { getProvider } from "./providers";
import { ProviderError } from "./providers/types";
import { getRegion, regionAirports } from "./regions";
import type { Airport, Flight, FlightSearchParams, FlightSearchResult } from "./types";

/** Flight data older than this is never shown. */
export const MAX_AGE_DAYS = 5 * 365;
const TARGET_FLIGHTS = 25;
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

/** Newest first; in region mode, interleave origins so the map shows a spread instead of one busy hub. */
function arrange(flights: Flight[], interleave: boolean, limit: number): Flight[] {
  const sorted = [...flights].sort((a, b) => Date.parse(b.dep.scheduledUtc) - Date.parse(a.dep.scheduledUtc));
  if (!interleave) return sorted.slice(0, limit);
  const queues = new Map<string, Flight[]>();
  for (const f of sorted) {
    const q = queues.get(f.dep.airport.icao) ?? [];
    q.push(f);
    queues.set(f.dep.airport.icao, q);
  }
  const out: Flight[] = [];
  while (out.length < limit && queues.size) {
    for (const [icao, q] of queues) {
      const next = q.shift();
      if (next) out.push(next);
      if (!q.length) queues.delete(icao);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export async function searchFlights(
  params: FlightSearchParams,
  opts: { limit?: number; now?: Date } = {},
): Promise<FlightSearchResult> {
  const now = opts.now ?? new Date();
  const limit = Math.min(opts.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const provider = getProvider();
  const warnings: string[] = [];

  let origin: Airport | undefined;
  let destination: Airport | undefined;
  let queue: Airport[];
  if (params.airport) {
    origin = getAirport(params.airport);
    if (!origin) throw new SearchInputError(`Unknown airport: ${params.airport}`);
    if (params.destination) {
      destination = getAirport(params.destination);
      if (!destination) throw new SearchInputError(`Unknown airport: ${params.destination}`);
    }
    queue = [origin];
  } else {
    const region = getRegion(params.region ?? "");
    if (!region) throw new SearchInputError(`Unknown region: ${params.region}`);
    const all = regionAirports(region);
    const hubs = all.filter((a) => a.type === "L");
    // Large airports first, then medium ones if the region has few hubs.
    queue = [...shuffle(hubs), ...shuffle(all.filter((a) => a.type === "M"))];
  }

  const found = new Map<string, Flight>();
  const batchSize = params.airport ? 1 : provider.maxOriginsPerSearch;
  const rounds = params.airport ? 1 : provider.maxRounds;
  const errors = new Set<string>();

  for (let round = 0; round < rounds && queue.length; round++) {
    const batch = queue.splice(0, batchSize);
    const results = await Promise.allSettled(batch.map((o) => provider.getDepartures(o, { types: params.types, airlines: params.airlines, now })));
    for (const r of results) {
      if (r.status === "fulfilled") {
        for (const f of r.value) if (matchesCriteria(f, params, now)) found.set(f.id, f);
      } else {
        errors.add(r.reason instanceof Error ? r.reason.message : "Flight lookup failed.");
      }
    }
    if (found.size >= TARGET_FLIGHTS) break;
  }

  warnings.push(...errors);
  if (errors.size && !found.size) {
    // Surface total failure as an error rather than an empty "no flights" page.
    throw new ProviderError([...errors][0], "upstream");
  }

  return {
    flights: arrange([...found.values()], !params.airport, limit),
    source: provider.name,
    origin,
    destination,
    region: params.region,
    generatedAt: now.toISOString(),
    warnings,
  };
}
