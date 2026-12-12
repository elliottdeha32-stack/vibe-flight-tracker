import { getAircraftType } from "./aircraft";
import type { FlightSearchParams } from "./types";

export const MIN_DURATION = 30;
export const MAX_DURATION = 840;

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
  q.set("types", p.types.join(","));
  if (p.airlines.length) q.set("airlines", p.airlines.join(","));
  q.set("min", String(p.minMinutes));
  q.set("max", String(p.maxMinutes));
  if (p.airport) {
    q.set("airport", p.airport);
    if (p.destination) q.set("destination", p.destination);
  } else if (p.region) q.set("region", p.region);
  return q.toString();
}

export function parseQuery(src: Source): { params: FlightSearchParams } | { error: string } {
  const types = (src.get("types") ?? "")
    .split(",")
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  const unknown = types.filter((t) => !getAircraftType(t));
  if (!types.length) return { error: "Choose at least one aircraft type." };
  if (unknown.length) return { error: `Unknown aircraft type: ${unknown.join(", ")}` };

  const airlines = parseAirlineCodes(src.get("airlines") ?? "");
  const badAirline = (src.get("airlines") ?? "").split(/[\s,]+/).filter(Boolean).find((c) => !/^[A-Za-z]{3}$/.test(c));
  if (badAirline) return { error: `"${badAirline}" is not a 3-letter ICAO airline code.` };

  const min = Number(src.get("min") ?? MIN_DURATION);
  const max = Number(src.get("max") ?? MAX_DURATION);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
    return { error: "Invalid flight duration range." };
  }

  const airport = src.get("airport")?.trim().toUpperCase() || undefined;
  const region = src.get("region")?.trim().toLowerCase() || undefined;
  if (!airport && !region) return { error: "Choose a departure airport or region." };

  const destination = airport ? src.get("destination")?.trim().toUpperCase() || undefined : undefined;
  if (destination && destination === airport) return { error: "Departure and arrival airports must differ." };

  return { params: { types, airlines, minMinutes: min, maxMinutes: max, airport, destination, region } };
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}
