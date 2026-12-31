import { beforeAll, describe, expect, it } from "vitest";
import { AIRCRAFT_TYPES } from "./aircraft";
import { featuredRoutes } from "./featuredRoutes";
import { mulberry32 } from "./geo";
import { parseQuery, sliderDurationRange, toQuery } from "./query";
import { searchFlights } from "./search";
import { hasWorldwideSurprises } from "./surprise";

beforeAll(() => {
  process.env.FLIGHT_PROVIDER = "demo";
});

describe("query parsing", () => {
  it("round-trips search params", () => {
    const params = { types: ["A319", "A320"], airlines: [], minMinutes: 60, maxMinutes: 180, airport: "EGLL", hours: 24 as const };
    const parsed = parseQuery(new URLSearchParams(toQuery(params)));
    expect(parsed).toEqual({ params: { ...params, destination: undefined } });
    expect(toQuery({ ...params, airlines: [] })).not.toContain("airlines");
  });

  it("normalises airline codes and rejects malformed ones", () => {
    const ok = parseQuery(new URLSearchParams("types=A320&airport=EGLL&airlines=baw, ezy baw"));
    expect(ok).toHaveProperty("params.airlines", ["BAW", "EZY"]);
    expect(parseQuery(new URLSearchParams("types=A320&airport=EGLL&airlines=BA"))).toHaveProperty("error");
  });

  it("rejects bad input", () => {
    expect(parseQuery(new URLSearchParams("types=ZZZZ&airport=EGLL"))).toHaveProperty("error");
    expect(parseQuery(new URLSearchParams("types=A320"))).toHaveProperty("error");
    expect(parseQuery(new URLSearchParams("types=A320&airport=EGLL&min=200&max=100"))).toHaveProperty("error");
    expect(parseQuery(new URLSearchParams("types=A320&airport=EGLL&hours=48"))).toHaveProperty("error");
  });

  it("defaults to a 12-hour window", () => {
    expect(parseQuery(new URLSearchParams("types=A320&airport=EGLL"))).toHaveProperty("params.hours", 12);
  });

  it("round-trips Anywhere as the departure while keeping the arrival filter", () => {
    const parsed = parseQuery(new URLSearchParams("types=A320&airport=anywhere&destination=LEAS"));
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.params.airport).toBeUndefined();
    expect(parsed.params.destination).toBe("LEAS");
    expect(new URLSearchParams(toQuery(parsed.params)).get("airport")).toBe("anywhere");
  });

  it("applies only the aircraft selection to Surprise me, including on older links", () => {
    const previous = "surprise=1&types=A320,B738&airport=EGLL&destination=EGLL&airlines=BAW&min=600&max=660&hours=24";
    const parsed = parseQuery(new URLSearchParams(previous));
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.params).toEqual({
      surprise: true, types: ["A320", "B738"], airlines: [], minMinutes: 0, maxMinutes: 1440, hours: 12,
    });
    expect([...new URLSearchParams(toQuery(parsed.params)).keys()]).toEqual(["types", "surprise"]);
  });

  it("rounds a saved quarter-hour range outward when loaded into the hourly slider", () => {
    expect(sliderDurationRange(75, 225)).toEqual([60, 240]);
    expect(sliderDurationRange(30, 45)).toEqual([0, 60]);
    expect(sliderDurationRange(840, 1440)).toEqual([780, 840]);
    const legacy = parseQuery(new URLSearchParams("types=A320&airport=EGLL&min=75&max=225"));
    expect(legacy).toHaveProperty("params.minMinutes", 75);
    expect(legacy).toHaveProperty("params.maxMinutes", 225);
  });
});

describe("searchFlights (demo provider)", () => {
  const now = new Date("2026-12-11T12:00:00Z");

  it("filters by arrival airport when given", async () => {
    const base = { types: ["A319", "A320", "A321"], airlines: [], minMinutes: 30, maxMinutes: 840, airport: "EGLL", hours: 12 as const };
    const all = await searchFlights(base, { now });
    const dest = all.flights[0].arr.airport.icao;
    const res = await searchFlights({ ...base, destination: dest }, { now });
    expect(res.destination?.icao).toBe(dest);
    expect(res.flights.length).toBeGreaterThan(0);
    for (const f of res.flights) expect(f.arr.airport.icao).toBe(dest);
    expect(parseQuery(new URLSearchParams(`types=A320&airport=EGLL&destination=EGLL`))).toHaveProperty("error");
  });

  it("returns only flights matching type and duration from the chosen airport", async () => {
    const res = await searchFlights(
      { types: ["A319", "A320", "A321"], airlines: [], minMinutes: 60, maxMinutes: 180, airport: "EGLL", hours: 12 as const },
      { now },
    );
    expect(res.source).toBe("demo");
    expect(res.flights.length).toBeGreaterThan(0);
    for (const f of res.flights) {
      expect(f.dep.airport.icao).toBe("EGLL");
      expect(["A319", "A320", "A321"]).toContain(f.aircraft.typeCode);
      expect(f.blockMinutes).toBeGreaterThanOrEqual(60);
      expect(f.blockMinutes).toBeLessThanOrEqual(180);
      expect(Date.parse(f.dep.scheduledUtc)).toBeLessThanOrEqual(now.getTime());
    }
    const times = res.flights.map((f) => Date.parse(f.dep.scheduledUtc));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("looks back as far as the chosen window", async () => {
    const base = { types: ["A319", "A320", "A321"], airlines: [], minMinutes: 30, maxMinutes: 840, airport: "EGLL" };
    const oldest = (r: { flights: { dep: { scheduledUtc: string } }[] }) =>
      Math.max(...r.flights.map((f) => now.getTime() - Date.parse(f.dep.scheduledUtc)));
    const twelve = await searchFlights({ ...base, hours: 12 }, { now });
    const day = await searchFlights({ ...base, hours: 24 }, { now });
    expect(oldest(twelve)).toBeLessThanOrEqual(12 * 3600_000);
    expect(oldest(day)).toBeGreaterThan(12 * 3600_000);
    expect(oldest(day)).toBeLessThanOrEqual(24 * 3600_000);
  });

  it("only returns the requested airlines", async () => {
    const res = await searchFlights(
      { types: ["A320", "A319", "A321"], airlines: ["BAW"], minMinutes: 30, maxMinutes: 600, airport: "EGLL", hours: 12 as const },
      { now },
    );
    expect(res.flights.length).toBeGreaterThan(0);
    for (const f of res.flights) expect(f.airline.icao).toBe("BAW");
  });

  const allTypes = AIRCRAFT_TYPES.map((t) => t.code);
  const anyFlight = { airport: "EGLL", types: allTypes, airlines: [], hours: 12 as const, minMinutes: 30, maxMinutes: 1440 };

  it("finds matching flights from several airports into a selected regional destination", async () => {
    const { flights } = await searchFlights({
      ...anyFlight, airport: undefined, destination: "LEAS", types: ["A320"], airlines: ["IBE"], minMinutes: 60, maxMinutes: 120,
    }, { now, random: mulberry32(34) });
    expect(new Set(flights.map(({ dep }) => dep.airport.icao)).size).toBeGreaterThan(1);
    for (const flight of flights) {
      expect(flight.arr.airport.icao).toBe("LEAS");
      expect(flight.aircraft.typeCode).toBe("A320");
      expect(flight.airline.icao).toBe("IBE");
      expect(flight.blockMinutes).toBeGreaterThanOrEqual(60);
      expect(flight.blockMinutes).toBeLessThanOrEqual(120);
    }
  });

  it.each(["AT72", "A388"])("finds worldwide surprise flights for %s without tying them to one airport", async (type) => {
    const { flights } = await searchFlights({
      ...anyFlight, airport: undefined, surprise: true, types: [type],
    }, { now, random: mulberry32(4) });
    expect(hasWorldwideSurprises(flights)).toBe(true);
    expect(flights.every(({ aircraft }) => aircraft.typeCode === type)).toBe(true);
  });

  it.each([
    ["EGLL", "LFPG", "BAW", "A320", 60, 90],
    ["KLAX", "KSFO", "SWA", "B738", 60, 90],
    ["OMDB", "WSSS", "UAE", "A388", 390, 510],
    ["KJFK", "EGLL", "VIR", "B789", 390, 450],
    ["NZAA", "NZCH", "ANZ", "AT72", 105, 135],
  ] as const)("generates matching services directly for %s to %s", async (airport, destination, carrier, type, minMinutes, maxMinutes) => {
    const params = { ...anyFlight, airport, destination, airlines: [carrier], types: [type], minMinutes, maxMinutes };
    const { flights } = await searchFlights(params, { now });
    expect(flights.length).toBeGreaterThan(0);
    for (const f of flights) {
      expect(f.arr.airport.icao).toBe(destination);
      expect(f.aircraft.typeCode).toBe(type);
      expect(f.airline.icao).toBe(carrier);
      expect(f.blockMinutes).toBeGreaterThanOrEqual(minMinutes);
      expect(f.blockMinutes).toBeLessThanOrEqual(maxMinutes);
      expect(Date.parse(f.arr.scheduledUtc) - Date.parse(f.dep.scheduledUtc)).toBe(f.blockMinutes * 60_000);
    }
  });

  it.each([[30, 60], [90, 90], [720, 840]])("offers a range of routes within %i–%i min across the catalog", async (minMinutes, maxMinutes) => {
    const params = { ...anyFlight, minMinutes, maxMinutes };
    const { flights } = await searchFlights(params, { now });
    expect(new Set(flights.map((f) => f.arr.airport.icao)).size).toBeGreaterThanOrEqual(10);
    expect(flights.every((f) => f.blockMinutes >= minMinutes && f.blockMinutes <= maxMinutes)).toBe(true);
    const reordered = await searchFlights({ ...params, types: [...allTypes].reverse() }, { now });
    expect(reordered.flights).toEqual(flights);
  });

  it("respects aircraft range, duration and fleet exclusions even with a specific destination", async () => {
    const params = { ...anyFlight, destination: "KJFK" };
    expect((await searchFlights({ ...params, types: ["AT72"] }, { now })).flights).toEqual([]);
    expect((await searchFlights({ ...params, maxMinutes: 90 }, { now })).flights).toEqual([]);
    const unsupported = await searchFlights({ ...params, types: ["B789"], airlines: ["SWA"] }, { now });
    expect(unsupported.flights).toEqual([]);
    expect(unsupported.warnings.join(" ")).toContain("airline");
  });

  it("rejects unknown airports", async () => {
    await expect(searchFlights({ types: ["A320"], airlines: [], minMinutes: 0, maxMinutes: 600, airport: "ZZZZ", hours: 12 })).rejects.toThrow();
    await expect(
      searchFlights({ types: ["A320"], airlines: [], minMinutes: 0, maxMinutes: 600, airport: "EGLL", destination: "ZZZZ", hours: 12 }),
    ).rejects.toThrow();
  });
});

describe("featured destinations", () => {
  it.each(["LEAS", "KFAT", "ENRS", "CYXP"])("includes %s as a featured endpoint and weather station", (icao) => {
    expect(featuredRoutes.some(({ destination, stations }) => destination === icao && stations.includes(icao))).toBe(true);
  });
});

describe("all aircraft shortcut", () => {
  it("expands the whole catalog and preserves a compact result link", () => {
    const result = parseQuery(new URLSearchParams("types=all&airport=EGLL"));
    if ("error" in result) throw new Error(result.error);
    expect(result.params.types).toEqual(AIRCRAFT_TYPES.map((a) => a.code));
    expect(new URLSearchParams(toQuery(result.params)).get("types")).toBe("all");
  });
});
