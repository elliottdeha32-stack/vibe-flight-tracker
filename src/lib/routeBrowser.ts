import { mulberry32, shuffle } from "./geo";
import { groupByRoute, type RouteGroup } from "./group";
import type { Airport, Flight } from "./types";

export const ROUTE_ORDER = {
  mostFlights: "Most flights",
  newest: "Latest departures",
  shortest: "Shortest duration",
  longest: "Longest duration",
  nearest: "Nearest first",
  farthest: "Farthest first",
  destination: "Destination A–Z",
  shuffle: "Shuffled",
};

export type RouteOrder = keyof typeof ROUTE_ORDER;

// Airport records often include a long municipality qualifier, e.g. Paris (Roissy-en-France, Val-d’Oise).
export function cityLabel(airport: Airport) {
  return airport.city?.split(" (")[0] || airport.name;
}

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]/g, "");
}

function matches(flight: Flight, query: string) {
  const { dep, arr: { airport }, airline, aircraft } = flight;
  const fields = [
    dep.airport.icao, dep.airport.iata, dep.airport.name, dep.airport.city, dep.airport.country,
    airport.icao, airport.iata, airport.name, airport.city, airport.country,
    airline.name, airline.icao, airline.iata, flight.number, flight.callsign,
    aircraft.reg, aircraft.model, ...(flight.typeCandidates ?? [aircraft.typeCode]),
  ];
  return fields.some((field) => field && normalize(field).includes(query));
}

function newestFirst(a: RouteGroup, b: RouteGroup) {
  return Date.parse(b.options[0].dep.scheduledUtc) - Date.parse(a.options[0].dep.scheduledUtc);
}

// Order both the routes and their individual departures so the best match is always visible.
export function browseRoutes(flights: Flight[], filter: string, order: RouteOrder, seed: number) {
  const query = normalize(filter);
  const routes = groupByRoute(query ? flights.filter((flight) => matches(flight, query)) : flights);
  switch (order) {
    case "mostFlights":
      return routes.sort((a, b) => b.options.length - a.options.length || newestFirst(a, b) || a.id.localeCompare(b.id));
    case "shuffle":
      return shuffle(routes, mulberry32(seed));
    case "nearest":
    case "farthest":
      return routes.sort((a, b) => (a.distanceNm - b.distanceNm) * (order === "nearest" ? 1 : -1));
    case "destination":
      return routes.sort((a, b) => cityLabel(a.arr).localeCompare(cityLabel(b.arr)));
    case "shortest":
    case "longest": {
      const byDuration = (a: Flight, b: Flight) => (a.blockMinutes - b.blockMinutes) * (order === "shortest" ? 1 : -1);
      for (const route of routes) route.options.sort(byDuration);
      return routes.sort((a, b) => byDuration(a.options[0], b.options[0]));
    }
    case "newest":
      return routes.sort(newestFirst);
  }
}
