import data from "../../data/airports.json";
import type { Airport } from "./types";

export const airports = data as Airport[];

const byIcao = new Map(airports.map((a) => [a.icao, a]));

export function getAirport(icao: string): Airport | undefined {
  return byIcao.get(icao.toUpperCase());
}

export function searchAirports(query: string, limit = 8): Airport[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const scored: { a: Airport; score: number }[] = [];
  for (const a of airports) {
    const icao = a.icao.toLowerCase();
    const iata = a.iata?.toLowerCase();
    let score = 0;
    if (icao === q || iata === q) score = 100;
    else if (icao.startsWith(q) || iata?.startsWith(q)) score = 80;
    else if (a.city?.toLowerCase().startsWith(q)) score = 60;
    else if (a.name.toLowerCase().includes(q) || a.city?.toLowerCase().includes(q)) score = 40;
    if (score) scored.push({ a, score: score + (a.type === "L" ? 5 : a.type === "M" ? 2 : 0) });
  }
  return scored
    .sort((x, y) => y.score - x.score || x.a.icao.localeCompare(y.a.icao))
    .slice(0, limit)
    .map((s) => s.a);
}
