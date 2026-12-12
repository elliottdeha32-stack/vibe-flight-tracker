import type { Flight } from "./types";

const DISPATCH_URL = "https://dispatch.simbrief.com/options/custom";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export type DateMode = "upcoming" | "original";

export interface SimbriefExport {
  url: string;
  /** Departure date/time actually sent to SimBrief (UTC) */
  departureUtc: Date;
  params: Record<string, string>;
}

/** SimBrief date format: DDMMMYY in UTC, e.g. 11JUL13 */
export function formatSimbriefDate(d: Date): string {
  const day = String(d.getUTCDate()).padStart(2, "0");
  const year = String(d.getUTCFullYear() % 100).padStart(2, "0");
  return `${day}${MONTHS[d.getUTCMonth()]}${year}`;
}

/** SimBrief wants the numeric part only ("BA 303" -> "303", "LH 1234A" -> "1234"). */
export function parseFlightNumber(number: string): string | undefined {
  const m = number.trim().match(/(\d{1,4})\D*$/);
  return m ? String(Number(m[1])) : undefined;
}

/**
 * The departure time to send. Historic flights are in the past, so by default
 * we keep the scheduled UTC time of day and move it to its next occurrence.
 */
export function resolveDeparture(scheduledUtc: string, mode: DateMode, now: Date = new Date()): Date {
  const original = new Date(scheduledUtc);
  if (Number.isNaN(original.getTime())) throw new Error(`Invalid departure time: ${scheduledUtc}`);
  if (mode === "original") return original;
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), original.getUTCHours(), original.getUTCMinutes()),
  );
  if (next.getTime() < now.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

const clean = (s: string, max: number) => s.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, max);

export function buildSimbriefExport(
  flight: Flight,
  options: { dateMode?: DateMode; now?: Date } = {},
): SimbriefExport {
  const departureUtc = resolveDeparture(flight.dep.scheduledUtc, options.dateMode ?? "upcoming", options.now);
  const params: Record<string, string> = {};

  const airline = flight.airline.icao ?? flight.airline.iata;
  if (airline) params.airline = clean(airline, 3);
  const fltnum = parseFlightNumber(flight.number);
  if (fltnum) params.fltnum = fltnum;
  params.type = flight.aircraft.typeCode;
  params.orig = flight.dep.airport.icao;
  params.dest = flight.arr.airport.icao;
  params.date = formatSimbriefDate(departureUtc);
  params.deph = String(departureUtc.getUTCHours());
  params.depm = String(departureUtc.getUTCMinutes());
  if (!flight.blockEstimated && flight.blockMinutes > 0) {
    params.steh = String(Math.floor(flight.blockMinutes / 60));
    params.stem = String(flight.blockMinutes % 60);
  }
  if (flight.aircraft.reg) params.reg = clean(flight.aircraft.reg, 10);
  const callsign = clean(flight.callsign ?? (airline && fltnum ? `${airline}${fltnum}` : ""), 8);
  if (callsign) params.callsign = callsign;

  const url = `${DISPATCH_URL}?${new URLSearchParams(params).toString()}`;
  return { url, departureUtc, params };
}

/** SimBrief user IDs are numeric; aliases (usernames) are not. */
export function simbriefLookupParam(idOrAlias: string): { key: "userid" | "username"; value: string } {
  const v = idOrAlias.trim();
  return /^\d+$/.test(v) ? { key: "userid", value: v } : { key: "username", value: v };
}

export function isPlausibleSimbriefId(v: string): boolean {
  return /^[A-Za-z0-9_.\- ]{2,64}$/.test(v.trim());
}
