import type { Flight } from "./types";

const DISPATCH_URL = "https://dispatch.simbrief.com/options/custom";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "soon": now + DEFAULT_LEAD_MINUTES (time to start the sim and preflight); "original": the flight's real scheduled time. */
export type DateMode = "soon" | "original";

export const DEFAULT_LEAD_MINUTES = 45;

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
  const m = number.trim().match(/(?:^|\D)(\d{1,4})\D*$/);
  return m ? String(Number(m[1])) : undefined;
}

/** The departure time to send to SimBrief (UTC). */
export function resolveDeparture(
  scheduledUtc: string,
  mode: DateMode,
  now: Date = new Date(),
  leadMinutes: number = DEFAULT_LEAD_MINUTES,
): Date {
  if (mode === "soon") return new Date(now.getTime() + leadMinutes * 60000);
  const original = new Date(scheduledUtc);
  if (Number.isNaN(original.getTime())) throw new Error(`Invalid departure time: ${scheduledUtc}`);
  return original;
}

/** Interpret a date and time entered on the dispatch form as UTC in every browser timezone. */
export function parseDepartureUtc(date: string, time: string): Date | null {
  const iso = `${date}T${time}:00.000Z`;
  if (!/^20\d\d-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time)) return null;
  const instant = new Date(iso);
  // Date can silently normalize an invalid day or 24:00 to the next day.
  return Number.isFinite(instant.getTime()) && instant.toISOString() === iso ? instant : null;
}

export interface DispatchDetails {
  airline: string;
  fltnum: string;
  callsign: string;
  reg: string;
}

/** Unset fields follow the original flight. Clearing a field explicitly omits it from the link. */
export function dispatchDetails(flight: Flight, edits: Partial<DispatchDetails> = {}): DispatchDetails {
  const code = flight.airline.icao || flight.airline.iata || "";
  const number = flight.airline.iata && flight.number.startsWith(flight.airline.iata)
    ? flight.number.slice(flight.airline.iata.length) : flight.number;
  const originalNumber = parseFlightNumber(number) ?? "";
  const airline = (edits.airline ?? code).toUpperCase();
  const fltnum = edits.fltnum ?? originalNumber;
  // Keep the published ATC callsign until the pilot changes the flight identity.
  const published = airline === code.toUpperCase() && fltnum === originalNumber ? flight.callsign : undefined;
  const suggested = published || (airline && fltnum ? airline + fltnum : "");
  const callsign = (edits.callsign ?? suggested).toUpperCase();
  const reg = (edits.reg ?? flight.aircraft.reg ?? "").toUpperCase();
  return { airline, fltnum, callsign, reg };
}

export function dispatchErrors({ airline, fltnum, callsign, reg }: DispatchDetails) {
  const errors: Partial<Record<keyof DispatchDetails, string>> = {};
  if (airline && !/^([A-Z]{3}|[A-Z0-9]{2})$/.test(airline)) errors.airline = "Use an ICAO or IATA code.";
  if (fltnum && !/^\d{1,4}$/.test(fltnum)) errors.fltnum = "Use 1–4 digits.";
  if (callsign && !/^[A-Z0-9]{1,8}$/.test(callsign)) errors.callsign = "Use up to 8 letters or digits.";
  if (reg && (reg.length > 10 || !/^[A-Z0-9]+(-[A-Z0-9]+)?$/.test(reg))) errors.reg = "Use up to 10 letters, digits or a hyphen.";
  return errors;
}

export function buildSimbriefExport(
  flight: Flight,
  options: {
    dateMode?: DateMode;
    now?: Date;
    departureUtc?: Date;
    typeCode?: string;
    edits?: Partial<DispatchDetails>;
  } = {},
): SimbriefExport {
  const departureUtc = options.departureUtc ?? resolveDeparture(flight.dep.scheduledUtc, options.dateMode ?? "soon", options.now);
  if (!Number.isFinite(departureUtc.getTime())) throw new Error("Invalid departure time.");
  const details = dispatchDetails(flight, options.edits);
  const [error] = Object.values(dispatchErrors(details));
  if (error) throw new Error(error);
  const params: Record<string, string> = {};

  const { airline, fltnum, reg, callsign } = details;
  if (airline) params.airline = airline;
  if (fltnum) params.fltnum = fltnum;
  params.type = options.typeCode ?? flight.aircraft.typeCode;
  params.orig = flight.dep.airport.icao;
  params.dest = flight.arr.airport.icao;
  params.date = formatSimbriefDate(departureUtc);
  params.deph = String(departureUtc.getUTCHours());
  params.depm = String(departureUtc.getUTCMinutes());
  if (!flight.blockEstimated && flight.blockMinutes > 0) {
    params.steh = String(Math.floor(flight.blockMinutes / 60));
    params.stem = String(flight.blockMinutes % 60);
  }
  if (reg) params.reg = reg;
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
