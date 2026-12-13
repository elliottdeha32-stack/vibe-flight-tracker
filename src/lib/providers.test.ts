import { afterEach, describe, expect, it, vi } from "vitest";
import { getAirport } from "./airports";
import { createAeroDataBoxProvider, mapAdbFlight, parseAdbTime, type AdbFlight } from "./providers/aerodatabox";
import { deriveCategory, toMetarInfo } from "./metar";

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
