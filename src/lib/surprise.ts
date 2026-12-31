import type { Flight } from "./types";

export function surpriseFlights(flights: Flight[], random: () => number = Math.random): Flight[] {
  const byType = new Map<string, Flight[]>();
  for (const flight of flights) {
    if (flight.typeCandidates?.length) continue;
    const type = flight.aircraft.typeCode;
    const group = byType.get(type) ?? [];
    group.push(flight);
    byType.set(type, group);
  }
  const groups = [...byType.values()];
  const rerollable = groups.filter((group) => group.length > 1);
  const pool = rerollable.length ? rerollable : groups;
  return pool[Math.floor(random() * pool.length)] ?? [];
}

export function pickAnotherFlight(
  flights: Flight[],
  seen: Flight[],
  random: () => number = Math.random,
): Flight | undefined {
  const current = seen.at(-1);
  if (!current) return flights[Math.floor(random() * flights.length)];

  const seenIds = new Set(seen.map(({ id }) => id));
  const fresh = flights.filter(({ id }) => !seenIds.has(id));
  const alternatives = fresh.length ? fresh : flights.filter(({ id }) => id !== current.id);
  const otherRoutes = alternatives.filter((flight) => flight.arr.airport.icao !== current.arr.airport.icao);
  const pool = otherRoutes.length ? otherRoutes : alternatives;
  return pool[Math.floor(random() * pool.length)];
}
