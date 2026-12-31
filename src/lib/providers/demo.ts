import { AIRCRAFT_TYPES } from "../aircraft";
import { airports } from "../airports";
import { distanceNm, estimateBlockMinutes, hashString, mulberry32, shuffle } from "../geo";
import type { Airport, Flight } from "../types";
import type { DepartureOptions, FlightProvider } from "./types";
import { AIRLINES, REGIONAL, type DemoAirline } from "../airlines";

const REG_PREFIX: Record<string, string> = {
  GB: "G-", IE: "EI-", FR: "F-", DE: "D-", NL: "PH-", BE: "OO-", CH: "HB-", AT: "OE-",
  CA: "C-", AE: "A6-", QA: "A7-", TR: "TC-", AU: "VH-", NZ: "ZK-", SG: "9V-", HK: "B-",
  ES: "EC-", PT: "CS-", IT: "I-", DK: "OY-", NO: "LN-", SE: "SE-",
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomRegistration(country: string, rand: () => number): string {
  const L = () => LETTERS[Math.floor(rand() * 26)];
  if (country === "US") return `N${100 + Math.floor(rand() * 899)}${L()}${L()}`;
  if (country === "JP") return `JA${100 + Math.floor(rand() * 899)}${L()}`;
  const prefix = REG_PREFIX[country] ?? "9H-";
  const len = ["C-", "G-", "D-", "I-", "F-"].includes(prefix) ? 4 : 3;
  return prefix + Array.from({ length: len }, L).join("");
}

function randomGate(rand: () => number): string | undefined {
  if (rand() < 0.25) return undefined;
  const letter = LETTERS[Math.floor(rand() * 6)];
  return rand() < 0.5 ? `${letter}${1 + Math.floor(rand() * 40)}` : String(1 + Math.floor(rand() * 60));
}

// Allow modest variation for winds, routing and busy airport taxi times.
function blockRange(estimate: number, opts: DepartureOptions) {
  const min = Math.max(Math.ceil(opts.minMinutes ?? 0), Math.floor(estimate * 0.92));
  const max = Math.min(Math.floor(opts.maxMinutes ?? 1440), Math.ceil(estimate * 1.08) + 10);
  return { min, max };
}

function eligibleRoutes(origin: Airport, opts: DepartureOptions, candidates = opts.destination ? [opts.destination] : airports) {
  const wanted = new Set(opts.airlines);
  const allowed = AIRLINES.filter((a) => !wanted.size || wanted.has(a.icao));
  const types = new Set(opts.types);
  const fleet = AIRCRAFT_TYPES.filter((t) => !types.size || types.has(t.code))
    .map((type) => ({
      type,
      // Allow short hops such as Heathrow–Paris below the typical narrowbody band.
      minNm: type.rangeNm[0] <= 300 ? Math.min(type.rangeNm[0], 100) : type.rangeNm[0],
      widebody: type.rangeNm[1] > 4000,
      speed: type.code === "AT72" || type.code === "DH8D" ? type.code : "jet",
      regional: REGIONAL.includes(type.code),
      operators: allowed.filter((a) => a.fleet.includes(type.code)),
    } as const))
    .filter(({ operators }) => operators.length);
  if (!fleet.length) return [];

  // Compute each distance once. Pick among feasible routes *before* sampling,
  // so an explicit destination or narrow time band cannot vanish by chance.
  return candidates.flatMap((dest) => {
    if (dest.icao === origin.icao) return [];
    const nm = distanceNm(origin.lat, origin.lon, dest.lat, dest.lon);
    // Turboprops cruise more slowly than the ~430 kt jets in estimateBlockMinutes.
    const times = {
      jet: blockRange(estimateBlockMinutes(nm), opts),
      AT72: blockRange(25 + (nm * 60) / 275, opts),
      DH8D: blockRange(25 + (nm * 60) / 350, opts),
    };
    if (Object.values(times).every(({ min, max }) => min > max)) return [];
    const small = dest.type === "S" || origin.type === "S";
    const choices = fleet.filter(({ type, regional, minNm, speed }) =>
      (!small || regional) && nm >= minNm && nm <= type.rangeNm[1] && times[speed].min <= times[speed].max
    );
    return choices.length ? [{ dest, nm, times, choices }] : [];
  });
}

const commercialAirports = airports.filter((airport) => airport.iata);

export function demoOrigins(opts: DepartureOptions): Airport[] {
  if (opts.destination) {
    // Aircraft range, airport size and block time apply equally to both directions.
    return eligibleRoutes(opts.destination, opts, commercialAirports).map(({ dest }) => dest);
  }
  return opts.types.some((type) => REGIONAL.includes(type))
    ? commercialAirports
    : commercialAirports.filter(({ type }) => type !== "S");
}

function generate(origin: Airport, opts: DepartureOptions): Flight[] {
  const routes = eligibleRoutes(origin, opts);
  if (!routes.length) return [];

  // Keep the sample stable for three hours and independent of filter order.
  const bucket = Math.floor(opts.now.getTime() / (3 * 3600 * 1000));
  const types = [...new Set(opts.types)].sort();
  const airlines = [...new Set(opts.airlines)].sort();
  const seed = [origin.icao, opts.destination?.icao, bucket, opts.hours, types, airlines];
  const rand = mulberry32(hashString(seed.join(":")));
  const pick = <T>(items: T[]) => items[Math.floor(rand() * items.length)];
  // Prefer hubs, retain some regional variety and offer multiple options per route.
  const major = shuffle(routes.filter((r) => r.dest.type === "L"), rand);
  const other = shuffle(routes.filter((r) => r.dest.type !== "L"), rand);
  const routeCount = Math.min(routes.length, Math.floor(opts.hours * 1.5));
  const majorCount = Math.max(Math.ceil(routeCount * 0.8), routeCount - other.length);
  const selected = shuffle([...major.slice(0, majorCount), ...other].slice(0, routeCount), rand);
  const flights: Flight[] = [];
  const count = Math.min(opts.hours * 2, selected.length * (opts.hours / 4));
  for (let i = 0; i < count; i++) {
    const { dest, nm, times, choices } = selected[i % selected.length];
    const local = (a: DemoAirline) => a.countries.includes(origin.country) || a.countries.includes(dest.country);
    // Favor widebodies on long sectors, single-aisle aircraft on shorter routes.
    const typical = choices.filter(({ widebody }) => widebody === (nm >= 2500));
    const pool = typical.length ? typical : choices;
    const preferred = pool.filter(({ operators }) => operators.some(local));
    const { type, operators, speed } = pick(preferred.length ? preferred : pool);
    const nearby = operators.filter(local);
    const airline = pick(nearby.length ? nearby : operators);
    const { min, max } = times[speed];
    const block = min + Math.floor(rand() * (max - min + 1));
    // Spread departures across the window, including repeated services on one city pair.
    const minutesAgo = 5 + Math.floor((i + rand()) * (opts.hours * 60 - 10) / count);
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
      status: arr <= opts.now ? "Arrived" : "Departed",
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
