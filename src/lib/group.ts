import type { Airport, Flight } from "./types";

export interface RouteGroup {
  id: string;
  dep: Airport;
  arr: Airport;
  distanceNm: number;
  /** Operating options for this route, newest departure first */
  options: Flight[];
}

/** Groups flights that fly the same origin → destination so each route is listed once with its registrations as options. */
export function groupByRoute(flights: Flight[]): RouteGroup[] {
  const groups = new Map<string, RouteGroup>();
  for (const f of flights) {
    const id = `${f.dep.airport.icao}-${f.arr.airport.icao}`;
    const g = groups.get(id) ?? { id, dep: f.dep.airport, arr: f.arr.airport, distanceNm: f.distanceNm, options: [] };
    g.options.push(f);
    groups.set(id, g);
  }
  for (const g of groups.values()) {
    g.options.sort((a, b) => Date.parse(b.dep.scheduledUtc) - Date.parse(a.dep.scheduledUtc));
  }
  return [...groups.values()];
}
