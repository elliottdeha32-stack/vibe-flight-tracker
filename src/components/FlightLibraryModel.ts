import { getAircraftType } from "../lib/aircraft";
import { distanceNm } from "../lib/geo";
import type { Airport, Flight } from "../lib/types";

export interface LibraryEntry {
  flight: Flight;
  demo: boolean;
  notes?: string;
}

export interface LogDetails {
  departure: string;
  minutes: number;
  type: string;
  registration: string;
  notes: string;
}

type LogSource = { entry: LibraryEntry } | { id: string; from: Airport; to: Airport; callsign: string };

/** A log entry records the simulated times, independently of the bookmarked schedule. */
export function createLogEntry(source: LogSource, details: LogDetails): LibraryEntry {
  const from = "entry" in source ? source.entry.flight.dep.airport : source.from;
  const to = "entry" in source ? source.entry.flight.arr.airport : source.to;
  if (!/^[A-Z0-9]{2,4}$/.test(details.type)) throw new Error("Enter a valid ICAO type code.");
  const aircraft = getAircraftType(details.type);
  if (from.icao === to.icao) throw new Error("Choose different departure and arrival airports.");
  if (!Number.isInteger(details.minutes) || details.minutes < 1 || details.minutes > 1440) {
    throw new Error("Enter a block time between 1 minute and 24 hours.");
  }
  const time = Date.parse(details.departure + "Z");
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 16) !== details.departure) {
    throw new Error("Enter a valid UTC departure.");
  }
  const identity = "entry" in source ? source.entry.flight : {
    id: source.id,
    callsign: source.callsign,
    number: source.callsign,
    airline: { name: source.id.startsWith("manual-plan-") ? "SimBrief plan" : "Manual entry", icao: source.callsign.match(/^([A-Z]{3})\d/)?.[1] },
  };
  return {
    demo: "entry" in source && source.entry.demo,
    notes: details.notes.trim(),
    flight: {
      id: identity.id,
      number: identity.number,
      callsign: identity.callsign,
      airline: identity.airline,
      dep: { airport: from, scheduledUtc: new Date(time).toISOString() },
      arr: { airport: to, scheduledUtc: new Date(time + details.minutes * 60_000).toISOString() },
      aircraft: { typeCode: details.type, model: aircraft?.name ?? details.type, reg: details.registration.trim().toUpperCase() || undefined },
      distanceNm: Math.round(distanceNm(from.lat, from.lon, to.lat, to.lon)),
      blockMinutes: details.minutes,
      blockEstimated: false,
    },
  };
}

export function libraryStats(entries: LibraryEntry[]) {
  const airports = new Set<string>();
  let minutes = 0;
  let nm = 0;
  for (const { flight } of entries) {
    minutes += flight.blockMinutes;
    nm += flight.distanceNm;
    airports.add(flight.dep.airport.icao);
    airports.add(flight.arr.airport.icao);
  }
  return { flights: entries.length, airports: airports.size, minutes, nm };
}

export function filterLibrary(entries: LibraryEntry[], query: string, sort: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = query.trim() ? entries.filter(({ flight, notes }) => {
    const { dep, arr, aircraft, airline, number, callsign, typeCandidates } = flight;
    const search = [
      ...[dep.airport, arr.airport].flatMap(a => [a.icao, a.iata, a.name, a.city, a.country]),
      aircraft.reg, aircraft.typeCode, aircraft.model, typeCandidates?.join(" "),
      airline.name, airline.icao, callsign, number, number.replace(/\s+/g, ""), dep.scheduledUtc, notes,
    ].join(" ").toLowerCase();
    return terms.every(term => search.includes(term));
  }) : [...entries];
  if (sort === "date") results.sort((a, b) => b.flight.dep.scheduledUtc.localeCompare(a.flight.dep.scheduledUtc));
  if (sort === "short") results.sort((a, b) => a.flight.blockMinutes - b.flight.blockMinutes);
  if (sort === "long") results.sort((a, b) => b.flight.blockMinutes - a.flight.blockMinutes);
  if (sort === "distance") results.sort((a, b) => b.flight.distanceNm - a.flight.distanceNm);
  return results;
}

function csvCell(value: string | number | undefined) {
  const text = String(value ?? "");
  // Protect spreadsheets from evaluating pasted or provider-supplied formulas.
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function logbookCsv(entries: LibraryEntry[]) {
  const headers = [
    "Departure UTC", "Arrival UTC", "Flight", "Callsign", "Airline", "From", "To",
    "Type", "Registration", "Block minutes", "Distance NM", "Demo", "Notes",
  ];
  const rows = entries.map(({ flight: f, demo, notes }) => [
    f.dep.scheduledUtc, f.arr.scheduledUtc, f.number, f.callsign, f.airline.name,
    f.dep.airport.icao, f.arr.airport.icao, f.aircraft.typeCode, f.aircraft.reg,
    f.blockMinutes, f.distanceNm, demo ? "Yes" : "No", notes,
  ]);
  return [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
