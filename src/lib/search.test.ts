import { beforeAll, describe, expect, it } from "vitest";
import { parseQuery, toQuery } from "./query";
import { searchFlights } from "./search";

beforeAll(() => {
  process.env.FLIGHT_PROVIDER = "demo";
});

describe("query parsing", () => {
  it("round-trips search params", () => {
    const params = { types: ["A319", "A320"], airlines: [], minMinutes: 60, maxMinutes: 180, airport: "EGLL" };
    const parsed = parseQuery(new URLSearchParams(toQuery(params)));
    expect(parsed).toEqual({ params: { ...params, region: undefined } });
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
  });
});

describe("searchFlights (demo provider)", () => {
  const now = new Date("2026-12-11T12:00:00Z");

  it("filters by arrival airport when given", async () => {
    const base = { types: ["A319", "A320", "A321"], airlines: [], minMinutes: 30, maxMinutes: 840, airport: "EGLL" };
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
      { types: ["A319", "A320", "A321"], airlines: [], minMinutes: 60, maxMinutes: 180, airport: "EGLL" },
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

  it("spreads region searches across several departure airports in that region", async () => {
    const res = await searchFlights({ types: ["B738", "A320"], airlines: [], minMinutes: 60, maxMinutes: 240, region: "jp" }, { now });
    const origins = new Set(res.flights.map((f) => f.dep.airport.icao));
    expect(origins.size).toBeGreaterThan(3);
    for (const f of res.flights) expect(f.dep.airport.country).toBe("JP");
  });

  it("only returns the requested airlines", async () => {
    const res = await searchFlights(
      { types: ["A320", "A319", "A321"], airlines: ["BAW"], minMinutes: 30, maxMinutes: 600, airport: "EGLL" },
      { now },
    );
    expect(res.flights.length).toBeGreaterThan(0);
    for (const f of res.flights) expect(f.airline.icao).toBe("BAW");
  });

  it("rejects unknown airports and regions", async () => {
    await expect(searchFlights({ types: ["A320"], airlines: [], minMinutes: 0, maxMinutes: 600, airport: "ZZZZ" })).rejects.toThrow();
    await expect(searchFlights({ types: ["A320"], airlines: [], minMinutes: 0, maxMinutes: 600, region: "mars" })).rejects.toThrow();
  });
});
