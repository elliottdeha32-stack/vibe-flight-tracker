import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getFlights } from "@/app/api/flights/route";
import { getAirport } from "./airports";
import { createAeroDataBoxProvider, mapAdbFlight, parseAdbTime, type AdbFlight } from "./providers/aerodatabox";
import { deriveCategory, toMetarInfo } from "./metar";
import { browseRoutes } from "./routeBrowser";
import type { FlightSearchResult } from "./types";

const origin = getAirport("EGLL")!;

// Shape follows AeroDataBox FIDS with withLeg=true: the departure airport is omitted when it is the requested one.
const item: AdbFlight = {
  number: "BA 303",
  callSign: "BAW303",
  status: "Arrived",
  isCargo: false,
  departure: { scheduledTime: { utc: "2026-12-11 09:30Z", local: "2026-12-11 09:30+00:00" }, terminal: "5", gate: "B42" },
  arrival: {
    airport: {
      icao: "LEMD",
      iata: "MAD",
      name: "Madrid Barajas",
      countryCode: "ES",
      location: { lat: 40.4719, lon: -3.5626 },
    },
    scheduledTime: { utc: "2026-12-11 12:00Z", local: "2026-12-11 13:00+01:00" },
  },
  aircraft: { reg: "G-EUUU", modeS: "406A12", model: "Airbus A320" },
  airline: { name: "British Airways", iata: "BA", icao: "BAW" },
};

describe("AeroDataBox mapping", () => {
  it("parses AeroDataBox time strings", () => {
    expect(parseAdbTime("2026-12-11 21:35Z")).toBe("2026-12-11T21:35:00.000Z");
    expect(parseAdbTime("2026-12-11 22:35+01:00")).toBe("2026-12-11T21:35:00.000Z");
    expect(parseAdbTime(undefined)).toBeUndefined();
  });

  it("maps a departure using the requested airport as origin", () => {
    const f = mapAdbFlight(item, origin)!;
    expect(f.dep.airport.icao).toBe("EGLL");
    expect(f.arr.airport.icao).toBe("LEMD");
    expect(f.aircraft).toMatchObject({ typeCode: "A320", reg: "G-EUUU" });
    expect(f.dep.gate).toBe("B42");
    expect(f.dep.terminal).toBe("5");
    expect(f.blockMinutes).toBe(150);
    expect(f.blockEstimated).toBe(false);
    expect(f.dep.scheduledUtc).toBe("2026-12-11T09:30:00.000Z");
    expect(f.distanceNm).toBeGreaterThan(600);
    expect(f.distanceNm).toBeLessThan(750);
  });

  it("estimates block time when the arrival time is missing", () => {
    const f = mapAdbFlight({ ...item, arrival: { ...item.arrival, scheduledTime: undefined } }, origin)!;
    expect(f.blockEstimated).toBe(true);
    expect(f.blockMinutes).toBeGreaterThan(60);
  });

  it("drops cancelled, cargo, unknown-aircraft and destination-less flights", () => {
    expect(mapAdbFlight({ ...item, status: "Canceled" }, origin)).toBeNull();
    expect(mapAdbFlight({ ...item, isCargo: true }, origin)).toBeNull();
    expect(mapAdbFlight({ ...item, aircraft: { model: "Cessna 172" } }, origin)).toBeNull();
    expect(mapAdbFlight({ ...item, arrival: undefined }, origin)).toBeNull();
  });
});

describe("metar categories", () => {
  it("uses the API category when present", () => {
    expect(toMetarInfo({ icaoId: "EGLL", fltCat: "MVFR" }).category).toBe("MVFR");
  });

  it("derives categories from visibility and ceiling", () => {
    expect(deriveCategory("10+", [{ cover: "FEW", base: 2000 }])).toBe("VFR");
    expect(deriveCategory(4, [])).toBe("MVFR");
    expect(deriveCategory(10, [{ cover: "BKN", base: 2500 }])).toBe("MVFR");
    expect(deriveCategory(2, [])).toBe("IFR");
    expect(deriveCategory(10, [{ cover: "OVC", base: 800 }])).toBe("IFR");
    expect(deriveCategory(0.5, [])).toBe("LIFR");
    expect(deriveCategory(10, [{ cover: "VV", base: 300 }])).toBe("LIFR");
    expect(deriveCategory(undefined, undefined)).toBeNull();
  });
});

describe("AeroDataBox search window", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("fetches one 12-hour block per 12 hours searched, cached per block", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ departures: [item] }), { status: 200 });
    });
    const provider = createAeroDataBoxProvider("test-key");
    const airport = getAirport("EDDF")!;
    const now = new Date("2026-12-11T12:00:00Z");

    await provider.getDepartures(airport, { types: [], now, hours: 12 });
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("offsetMinutes=-720&durationMinutes=720");

    // The last 12 hours are cached, so 24 hours only adds the older block.
    const flights = await provider.getDepartures(airport, { types: [], now, hours: 24 });
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("offsetMinutes=-1440&durationMinutes=720");
    // The same flight in both blocks is only returned once.
    expect(flights).toHaveLength(1);
  });
});

describe("flight search for route browsing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("uses one arrival-board request for Anywhere trips into a specific airport", async () => {
    vi.stubEnv("RAPIDAPI_KEY", "test-key");
    vi.stubEnv("FLIGHT_PROVIDER", "aerodatabox");
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
    const fetchFlights = vi.fn(async (url: string) => {
      expect(new URL(url).searchParams.get("direction")).toBe("Arrival");
      expect(new URL(url).pathname).toMatch(/\/LFPG$/);
      return Response.json({
        arrivals: [{
          ...item,
          departure: { ...item.departure, airport: { icao: "EGLL" } },
          arrival: undefined,
          movement: { scheduledTime: { utc: "2026-12-11 11:00Z" } },
        }],
      });
    });
    vi.stubGlobal("fetch", fetchFlights);

    const response = await getFlights(new Request("http://localhost/api/flights?airport=anywhere&destination=LFPG&types=A320"));
    expect(response.status).toBe(200);
    const data: FlightSearchResult = await response.json();
    expect(data.origin).toBeUndefined();
    expect(data.flights[0]).toMatchObject({ dep: { airport: { icao: "EGLL" } }, arr: { airport: { icao: "LFPG" } } });
    expect(fetchFlights).toHaveBeenCalledTimes(1);
  });

  it("limits a surprise lookup to three live airport boards before using labelled demo flights", async () => {
    vi.stubEnv("RAPIDAPI_KEY", "test-key");
    vi.stubEnv("FLIGHT_PROVIDER", "aerodatabox");
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchFlights = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchFlights);
    try {
      const response = await getFlights(new Request("http://localhost/api/flights?surprise=1&types=AT72"));
      expect(response.status).toBe(200);
      const data: FlightSearchResult = await response.json();
      expect(data.source).toBe("demo");
      expect(data.warnings.join(" ")).toContain("Showing simulated flights");
      expect(data.flights.length).toBeGreaterThan(1);
      expect(data.flights.every(({ aircraft }) => aircraft.typeCode === "AT72")).toBe(true);
      expect(fetchFlights).toHaveBeenCalledTimes(3);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("counts every matching departure in each window before ranking routes", async () => {
    vi.stubEnv("RAPIDAPI_KEY", "test-key");
    vi.stubEnv("FLIGHT_PROVIDER", "aerodatabox");
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));

    const madrid = Array.from({ length: 201 }, (_, index) => ({ ...item, number: `BA ${index + 1000}` }));
    const parisFlight: AdbFlight = {
      ...item,
      departure: { scheduledTime: { utc: "2026-12-10 20:00Z" } },
      arrival: { airport: { icao: "LFPG" }, scheduledTime: { utc: "2026-12-10 21:30Z" } },
    };
    const paris = Array.from({ length: 202 }, (_, index) => ({ ...parisFlight, number: `BA ${index + 2000}` }));
    const future = { ...item, departure: { scheduledTime: { utc: "2026-12-11 13:00Z" } } };
    const outside = { ...parisFlight, departure: { scheduledTime: { utc: "2026-12-10 11:59Z" } } };
    const otherAirline = { ...parisFlight, number: "AF 100", airline: { icao: "AFR" } };
    vi.stubGlobal("fetch", async (url: string) => Response.json({
      departures: new URL(url).searchParams.get("offsetMinutes") === "-720"
        ? [...madrid, future]
        : [...paris, outside, otherAirline, madrid[0]],
    }));

    const search = "http://localhost/api/flights?airport=EGLL&types=A320&airlines=BAW";
    for (const [hours, expected] of [
      [12, [["LEMD", 201]]],
      [24, [["LFPG", 202], ["LEMD", 201]]],
    ] as const) {
      const response = await getFlights(new Request(`${search}&hours=${hours}&limit=all`));
      expect(response.status).toBe(200);
      const data: FlightSearchResult = await response.json();
      const routes = browseRoutes(data.flights, "", "mostFlights", 0);
      expect(routes.map(({ arr, options }) => [arr.icao, options.length])).toEqual(expected);
    }
    const limited = await getFlights(new Request(`${search}&hours=24&limit=2`));
    expect((await limited.json()).flights).toHaveLength(2);
  });
});

describe("AeroDataBox rate limiting", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("waits and retries when the per-second limit is hit", async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls++;
      return calls === 1
        ? new Response("Too many requests", { status: 429 })
        : new Response(JSON.stringify({ departures: [item] }), { status: 200 });
    });
    const provider = createAeroDataBoxProvider("test-key");
    const pending = provider.getDepartures(getAirport("LFPG")!, { types: [], now: new Date("2026-12-11T12:00:00Z"), hours: 12 });
    await vi.advanceTimersByTimeAsync(2000);
    await expect(pending).resolves.toHaveLength(1);
    expect(calls).toBe(2);
  });

  it("gives up with a rate-limit error after repeated 429s", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", async () => new Response("Too many requests", { status: 429 }));
    const provider = createAeroDataBoxProvider("test-key");
    const pending = provider.getDepartures(getAirport("LEMD")!, { types: [], now: new Date("2026-12-11T12:00:00Z"), hours: 12 });
    const check = expect(pending).rejects.toMatchObject({ kind: "rate-limit" });
    await vi.advanceTimersByTimeAsync(10_000);
    await check;
  });
});
