import { getAircraftType } from "../aircraft";
import { airports } from "../airports";
import { distanceNm, estimateBlockMinutes, hashString, mulberry32 } from "../geo";
import type { Airport, Flight } from "../types";
import type { DepartureOptions, FlightProvider } from "./types";

// Fleets are coarse on purpose: this is placeholder data that keeps the app usable without an API key.
const A320CEO = ["A318", "A319", "A320", "A321"];
const A320NEO = ["A19N", "A20N", "A21N"];
const B737NG = ["B736", "B737", "B738", "B739"];
const B737MAX = ["B37M", "B38M", "B39M", "B3XM"];
const WIDE_A = ["A332", "A333", "A338", "A339", "A359", "A35K", "A388"];
const WIDE_B = ["B744", "B748", "B772", "B77L", "B773", "B77W", "B788", "B789", "B78X", "B763", "B764"];
const REGIONAL = ["E170", "E175", "E190", "E195", "E290", "E295", "CRJ2", "CRJ7", "CRJ9", "CRJX", "AT72", "DH8D"];

interface DemoAirline {
  name: string;
  iata: string;
  icao: string;
  countries: string[];
  fleet: string[];
}

const AIRLINES: DemoAirline[] = [
  { name: "British Airways", iata: "BA", icao: "BAW", countries: ["GB"], fleet: [...A320CEO, ...A320NEO, ...WIDE_A, ...WIDE_B, "E190"] },
  { name: "easyJet", iata: "U2", icao: "EZY", countries: ["GB", "FR", "DE", "IT", "ES", "CH", "PT", "NL"], fleet: [...A320CEO, ...A320NEO] },
  { name: "Ryanair", iata: "FR", icao: "RYR", countries: ["GB", "IE", "ES", "IT", "PT", "DE", "FR", "BE", "SE", "DK", "NO"], fleet: ["B738", "B38M"] },
  { name: "Aer Lingus", iata: "EI", icao: "EIN", countries: ["IE", "GB"], fleet: [...A320CEO, "A20N", "A21N", "A333"] },
  { name: "Air France", iata: "AF", icao: "AFR", countries: ["FR"], fleet: [...A320CEO, "A20N", "BCS3", ...WIDE_A, "B772", "B77W", "B789"] },
  { name: "Lufthansa", iata: "LH", icao: "DLH", countries: ["DE"], fleet: [...A320CEO, "A20N", "A21N", ...WIDE_A, "B744", "B748", "B789", "B77W"] },
  { name: "KLM", iata: "KL", icao: "KLM", countries: ["NL"], fleet: [...B737NG, "E175", "E190", "E195", "B772", "B77W", "B789", "A333"] },
  { name: "Iberia", iata: "IB", icao: "IBE", countries: ["ES"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A339", "A359"] },
  { name: "Vueling", iata: "VY", icao: "VLG", countries: ["ES", "IT", "FR", "PT"], fleet: [...A320CEO, "A20N"] },
  { name: "ITA Airways", iata: "AZ", icao: "ITY", countries: ["IT"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A359"] },
  { name: "SWISS", iata: "LX", icao: "SWR", countries: ["CH"], fleet: [...A320CEO, "A20N", "A21N", "BCS1", "BCS3", "A333", "B77W"] },
  { name: "Austrian", iata: "OS", icao: "AUA", countries: ["AT"], fleet: [...A320CEO, "E195", "B763", "B772", "B788"] },
  { name: "Brussels Airlines", iata: "SN", icao: "BEL", countries: ["BE"], fleet: ["A319", "A320", "A333"] },
  { name: "TAP Air Portugal", iata: "TP", icao: "TAP", countries: ["PT"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A339", "E190", "E195"] },
  { name: "SAS", iata: "SK", icao: "SAS", countries: ["DK", "NO", "SE"], fleet: [...A320CEO, "A20N", "A21N", "A333", "A359", "CRJ7", "CRJ9"] },
  { name: "American Airlines", iata: "AA", icao: "AAL", countries: ["US"], fleet: [...A320CEO, "A21N", "B738", "B38M", "B772", "B77W", "B788", "B789", "E175", "CRJ7", "CRJ9"] },
  { name: "Delta Air Lines", iata: "DL", icao: "DAL", countries: ["US"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A339", "A359", "BCS1", "BCS3", "B738", "B739", "B752", "B753", "B763", "B764", "E175", "CRJ7", "CRJ9"] },
  { name: "United Airlines", iata: "UA", icao: "UAL", countries: ["US"], fleet: [...A320CEO, "A20N", "B38M", "B39M", "B738", "B739", "B752", "B753", "B763", "B764", "B772", "B77W", "B788", "B789", "B78X", "E175", "CRJ7"] },
  { name: "Southwest Airlines", iata: "WN", icao: "SWA", countries: ["US"], fleet: ["B737", "B738", "B38M"] },
  { name: "JetBlue", iata: "B6", icao: "JBU", countries: ["US"], fleet: ["A320", "A321", "A21N", "E190"] },
  { name: "Alaska Airlines", iata: "AS", icao: "ASA", countries: ["US"], fleet: ["B738", "B739", "B38M", "B39M", "E175"] },
  { name: "Japan Airlines", iata: "JL", icao: "JAL", countries: ["JP"], fleet: ["B738", "B772", "B773", "B77W", "B788", "B789", "A359", "E170", "E190"] },
  { name: "All Nippon Airways", iata: "NH", icao: "ANA", countries: ["JP"], fleet: ["A320", "A20N", "A21N", "B738", "B772", "B773", "B77W", "B788", "B789", "B78X"] },
  { name: "Peach", iata: "MM", icao: "APJ", countries: ["JP"], fleet: ["A320", "A20N"] },
  { name: "Skymark Airlines", iata: "BC", icao: "SKY", countries: ["JP"], fleet: ["B738"] },
  { name: "StarFlyer", iata: "7G", icao: "SFJ", countries: ["JP"], fleet: ["A320", "A20N"] },
  { name: "Demo Air", iata: "DX", icao: "DMO", countries: [], fleet: [...A320CEO, ...B737NG, ...B737MAX, ...A320NEO, ...WIDE_A, ...WIDE_B, ...REGIONAL] },
];

const REG_PREFIX: Record<string, string> = {
  GB: "G-", IE: "EI-", FR: "F-", DE: "D-", NL: "PH-", BE: "OO-", CH: "HB-", AT: "OE-",
  ES: "EC-", PT: "CS-", IT: "I-", DK: "OY-", NO: "LN-", SE: "SE-",
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomRegistration(country: string, rand: () => number): string {
  const L = () => LETTERS[Math.floor(rand() * 26)];
  if (country === "US") return `N${100 + Math.floor(rand() * 899)}${L()}${L()}`;
  if (country === "JP") return `JA${100 + Math.floor(rand() * 899)}${L()}`;
  const prefix = REG_PREFIX[country] ?? "9H-";
  const len = prefix === "G-" || prefix === "D-" || prefix === "I-" || prefix === "F-" ? 4 : 3;
  return prefix + Array.from({ length: len }, L).join("");
}

function randomGate(rand: () => number): string | undefined {
  if (rand() < 0.25) return undefined;
  const letter = LETTERS[Math.floor(rand() * 6)];
  return rand() < 0.5 ? `${letter}${1 + Math.floor(rand() * 40)}` : String(1 + Math.floor(rand() * 60));
}

function generate(origin: Airport, opts: DepartureOptions): Flight[] {
  // Stable for a few hours so refreshing the page doesn't reshuffle the "latest flights" underneath the user.
  const bucket = Math.floor(opts.now.getTime() / (3 * 3600 * 1000));
  const wanted = opts.airlines ?? [];
  const rand = mulberry32(hashString(`${origin.icao}:${bucket}:${opts.hours}:${[...opts.types].sort().join(",")}:${[...wanted].sort().join(",")}`));
  const flights: Flight[] = [];
  const types = opts.types.length ? opts.types : ["A320"];

  // Roughly two flights per hour of the search window.
  for (let i = 0; i < opts.hours * 2; i++) {
    const type = getAircraftType(types[i % types.length]);
    if (!type) continue;
    const [minNm, maxNm] = type.rangeNm;
    const regionalType = REGIONAL.includes(type.code);
    const candidates = airports.filter((a) => {
      if (a.icao === origin.icao || (!regionalType && a.type === "S")) return false;
      const nm = distanceNm(origin.lat, origin.lon, a.lat, a.lon);
      return nm >= minNm && nm <= maxNm;
    });
    if (!candidates.length) continue;
    // Real schedules concentrate on major airports, so favour them when there is a choice.
    const major = candidates.filter((a) => a.type === "L");
    const pickFrom = major.length && rand() < 0.75 ? major : candidates;
    const dest = pickFrom[Math.floor(rand() * pickFrom.length)];

    const allowed = AIRLINES.filter((a) => !wanted.length || wanted.includes(a.icao));
    const operators = allowed.filter((a) => a.fleet.includes(type.code) && a.countries.includes(origin.country));
    const pool = operators.length ? operators : allowed.filter((a) => a.fleet.includes(type.code));
    if (!pool.length) continue;
    const airline = pool[Math.floor(rand() * pool.length)];

    const nm = distanceNm(origin.lat, origin.lon, dest.lat, dest.lon);
    const block = estimateBlockMinutes(nm) + Math.round((rand() - 0.5) * 10);
    const minutesAgo = 20 + Math.floor((rand() * (opts.hours - 0.5) * 60) / 5) * 5;
    const dep = new Date(Math.floor((opts.now.getTime() - minutesAgo * 60000) / 300000) * 300000);
    const arr = new Date(dep.getTime() + block * 60000);
    const num = 1 + Math.floor(rand() * 9000);
    const country = airline.countries.includes(origin.country) ? origin.country : airline.countries[0] ?? origin.country;
    const reg = randomRegistration(country, rand);

    flights.push({
      id: `demo-${airline.icao}${num}-${dep.toISOString()}-${reg}`,
      number: `${airline.iata} ${num}`,
      callsign: `${airline.icao}${num}`,
      airline: { name: airline.name, iata: airline.iata, icao: airline.icao },
      aircraft: { typeCode: type.code, model: type.name, reg },
      dep: { airport: origin, scheduledUtc: dep.toISOString(), gate: randomGate(rand) },
      arr: { airport: dest, scheduledUtc: arr.toISOString(), gate: randomGate(rand) },
      distanceNm: Math.round(nm),
      blockMinutes: block,
      blockEstimated: false,
      status: "Departed",
    });
  }
  return flights;
}

export const demoProvider: FlightProvider = {
  name: "demo",
  async getDepartures(origin, opts) {
    return generate(origin, opts);
  },
};
