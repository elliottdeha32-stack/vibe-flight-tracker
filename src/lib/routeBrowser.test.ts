import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import { browseRoutes, cityLabel } from "./routeBrowser";
import type { Flight } from "./types";

const departure = (number: string, destination: string, minutes: number): Flight => ({
  id: number,
  number: "BA " + number,
  airline: { name: "British Airways", icao: "BAW" },
  aircraft: { reg: "G-AA" + number, typeCode: "A320", model: "Airbus A320" },
  dep: { airport: getAirport("EGLL")!, scheduledUtc: `2026-04-04T${number}:00:00Z` },
  arr: { airport: getAirport(destination)!, scheduledUtc: "2026-04-04T20:00:00Z" },
  blockMinutes: minutes,
  blockEstimated: false,
  distanceNm: destination === "LFPG" ? 186 : 430,
});

const flights = [departure("11", "LSZH", 80), departure("12", "LFPG", 90), departure("13", "LSZH", 110)];

describe("browseRoutes", () => {
  it("trims municipality qualifiers in cards without hiding them from searches", () => {
    const airport = { ...getAirport("LFPG")!, city: "Paris (Roissy-en-France)" };
    const flight = { ...flights[1], arr: { ...flights[1].arr, airport } };
    expect(cityLabel(airport)).toBe("Paris");
    expect(browseRoutes([flight], "roissy", "newest", 0)).toHaveLength(1);
  });

  it("finds destinations, flight numbers and registrations without punctuation or case", () => {
    expect(browseRoutes(flights, "cdg", "newest", 0)[0].arr.icao).toBe("LFPG");
    expect(browseRoutes(flights, "ba11", "newest", 0)[0].options).toEqual([flights[0]]);
    expect(browseRoutes(flights, "gaa13", "newest", 0)[0].options).toEqual([flights[2]]);
    expect(browseRoutes(flights, "missing", "newest", 0)).toEqual([]);
  });

  it("surfaces the matching departure, including when several fly the same route", () => {
    expect(browseRoutes(flights, "", "newest", 0)[0].options[0].id).toBe("13");
    expect(browseRoutes(flights, "", "shortest", 0)[0].options[0].id).toBe("11");
    expect(browseRoutes(flights, "", "longest", 0)[0].options[0].id).toBe("13");
    expect(browseRoutes(flights, "", "nearest", 0)[0].arr.icao).toBe("LFPG");
    expect(flights.map((f) => f.id)).toEqual(["11", "12", "13"]);
  });

  it("ranks routes by matching departure count and breaks ties by latest departure", () => {
    const swiss = { ...flights[2], airline: { name: "Swiss", icao: "SWR" } };
    const sample = [flights[0], swiss, departure("14", "LFPG", 90), departure("15", "EHAM", 80)];

    const routes = browseRoutes(sample, "", "mostFlights", 0);
    expect(routes.map(({ arr }) => arr.icao)).toEqual(["LSZH", "EHAM", "LFPG"]);
    expect(routes[0].options).toEqual([swiss, flights[0]]);
    expect(browseRoutes(sample, "BAW", "mostFlights", 0).map(({ arr }) => arr.icao)).toEqual(["EHAM", "LFPG", "LSZH"]);
  });

  it("shuffles repeatably across pages and keeps every departure", () => {
    const shuffled = browseRoutes(flights, "", "shuffle", 21);
    expect(shuffled).toEqual(browseRoutes(flights, "", "shuffle", 21));
    expect(shuffled.flatMap((r) => r.options).map((f) => f.id).sort()).toEqual(["11", "12", "13"]);
  });
});
