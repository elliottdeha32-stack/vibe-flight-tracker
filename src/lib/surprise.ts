import type { Flight } from "./types";

function differentAirports(a: Flight, b: Flight): boolean {
  return a.dep.airport.icao !== b.dep.airport.icao && a.arr.airport.icao !== b.arr.airport.icao;
}

function canChangeAirports(flights: Flight[]): boolean {
  return flights.some((first) => flights.some((second) => differentAirports(first, second)));
}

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
  const worldwide = groups.filter(canChangeAirports);
  const rerollable = groups.filter((group) => group.length > 1);
  const pool = worldwide.length ? worldwide : rerollable.length ? rerollable : groups;
  return pool[Math.floor(random() * pool.length)] ?? [];
}

export function hasWorldwideSurprises(flights: Flight[]): boolean {
  return canChangeAirports(surpriseFlights(flights, () => 0));
}

export function pickAnotherFlight(
  flights: Flight[],
  seen: Flight[],
  random: () => number = Math.random,
): Flight | undefined {
  const current = seen.at(-1);
  if (!current) {
    const worldwide = flights.filter((flight) => flights.some((other) => differentAirports(flight, other)));
    const pool = worldwide.length ? worldwide : flights;
    return pool[Math.floor(random() * pool.length)];
  }

  const alternatives = flights.filter(({ id }) => id !== current.id);
  const worldwide = alternatives.filter((flight) => differentAirports(flight, current));
  const otherRoutes = alternatives.filter((flight) =>
    flight.dep.airport.icao !== current.dep.airport.icao || flight.arr.airport.icao !== current.arr.airport.icao);
  const routes = worldwide.length ? worldwide : otherRoutes.length ? otherRoutes : alternatives;
  const seenIds = new Set(seen.map(({ id }) => id));
  const fresh = routes.filter(({ id }) => !seenIds.has(id));
  const pool = fresh.length ? fresh : routes;
  return pool[Math.floor(random() * pool.length)];
}
