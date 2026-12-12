import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import { groupByRoute } from "./group";
import type { Flight } from "./types";

const make = (id: string, reg: string, dep: string, arr: string, utc: string): Flight => ({
  id,
  number: `BA ${id}`,
  airline: { name: "British Airways", icao: "BAW" },
  aircraft: { typeCode: "A320", model: "Airbus A320", reg },
  dep: { airport: getAirport(dep)!, scheduledUtc: utc },
  arr: { airport: getAirport(arr)!, scheduledUtc: utc },
  distanceNm: 700,
  blockMinutes: 150,
  blockEstimated: false,
});

describe("groupByRoute", () => {
  it("lists each route once with all registrations, newest first", () => {
    const groups = groupByRoute([
      make("1", "G-AAAA", "EGLL", "LEMD", "2026-12-11T08:00:00Z"),
      make("2", "G-BBBB", "EGLL", "LEMD", "2026-12-11T14:00:00Z"),
      make("3", "G-CCCC", "EGLL", "LFPG", "2026-12-11T10:00:00Z"),
      make("4", "G-DDDD", "LEMD", "EGLL", "2026-12-11T10:00:00Z"),
    ]);
    expect(groups.map((g) => g.id)).toEqual(["EGLL-LEMD", "EGLL-LFPG", "LEMD-EGLL"]);
    expect(groups[0].options.map((f) => f.aircraft.reg)).toEqual(["G-BBBB", "G-AAAA"]);
  });
});
