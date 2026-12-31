import { AIRCRAFT_TYPES, getAircraftType } from "./aircraft";
import { SEARCH_HOURS, type FlightSearchParams, type SearchHours } from "./types";

export const ALL_TYPES = AIRCRAFT_TYPES.map((t) => t.code);
export const MIN_DURATION = 30;
export const MAX_DURATION = 840;
export const DURATION_STEP = 60;

export function sliderDurationRange(min: number, max: number): [number, number] {
  const lower = Math.max(0, Math.min(Math.floor(min / DURATION_STEP) * DURATION_STEP, MAX_DURATION - DURATION_STEP));
  const upper = Math.min(Math.ceil(max / DURATION_STEP) * DURATION_STEP, MAX_DURATION);
  return [lower, Math.max(lower + DURATION_STEP, upper)];
}

type Source = { get(name: string): string | null };

/** "baw, ezy ryr" -> ["BAW","EZY","RYR"] (valid 3-letter codes only, deduplicated). */
export function parseAirlineCodes(input: string): string[] {
  const codes = input
    .split(/[\s,]+/)
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z]{3}$/.test(c));
  return [...new Set(codes)];
}

export function toQuery(p: FlightSearchParams): string {
  const q = new URLSearchParams();
  q.set("types", ALL_TYPES.every((code) => p.types.includes(code)) ? "all" : p.types.join(","));
  if (p.surprise) {
    q.set("surprise", "1");
    return q.toString();
  }
  if (p.airlines.length) q.set("airlines", p.airlines.join(","));
  q.set("min", String(p.minMinutes));
  q.set("max", String(p.maxMinutes));
  q.set("airport", p.airport ?? "anywhere");
  if (p.destination) q.set("destination", p.destination);
  q.set("hours", String(p.hours));
  return q.toString();
}

export function parseQuery(src: Source): { params: FlightSearchParams } | { error: string } {
  const rawTypes = src.get("types") ?? "";
  const types = rawTypes.toLowerCase() === "all" ? [...ALL_TYPES] : rawTypes
    .split(",")
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  const unknown = types.filter((t) => !getAircraftType(t));
  if (!types.length) return { error: "Choose at least one aircraft type." };
  if (unknown.length) return { error: `Unknown aircraft type: ${unknown.join(", ")}` };

  if (src.get("surprise") === "1") {
    return { params: { types, airlines: [], minMinutes: 0, maxMinutes: 1440, hours: 12, surprise: true } };
  }

  const airlines = parseAirlineCodes(src.get("airlines") ?? "");
  const badAirline = (src.get("airlines") ?? "").split(/[\s,]+/).filter(Boolean).find((c) => !/^[A-Za-z]{3}$/.test(c));
  if (badAirline) return { error: `"${badAirline}" is not a 3-letter ICAO airline code.` };

  const min = Number(src.get("min") ?? MIN_DURATION);
  const max = Number(src.get("max") ?? MAX_DURATION);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
    return { error: "Invalid flight duration range." };
  }

  const departure = src.get("airport")?.trim().toUpperCase();
  if (!departure) return { error: "Choose a departure airport or Anywhere." };
  const airport = departure === "ANYWHERE" ? undefined : departure;

  const destination = src.get("destination")?.trim().toUpperCase() || undefined;
  if (destination && destination === airport) return { error: "Departure and arrival airports must differ." };

  const hours = Number(src.get("hours") ?? 12) as SearchHours;
  if (!SEARCH_HOURS.includes(hours)) return { error: `Search window must be ${SEARCH_HOURS.join(" or ")} hours.` };

  return { params: { types, airlines, minMinutes: min, maxMinutes: max, airport, destination, hours } };
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}
