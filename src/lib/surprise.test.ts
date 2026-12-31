import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import { pickAnotherFlight, surpriseFlights } from "./surprise";
import type { Flight } from "./types";

function departure(id: string, typeCode: string, destination: string, typeCandidates?: string[], origin = "EGLL"): Flight {
  return {
    id, number: id, airline: { name: "Demo airline" },
    aircraft: { typeCode, model: typeCode }, typeCandidates,
    dep: { airport: getAirport(origin)!, scheduledUtc: "2026-12-11T12:00:00Z" },
    arr: { airport: getAirport(destination)!, scheduledUtc: "2026-12-11T14:00:00Z" },
    blockMinutes: 120, blockEstimated: false, distanceNm: 510,
  };
}

describe("Surprise me", () => {
  const first = departure("one", "A320", "LOWI");
  const sameRoute = departure("two", "A320", "LOWI");
  const otherRoute = departure("three", "A320", "EGPH");
  const neo = departure("four", "A20N", "EGPH");
  const unknown = departure("five", "A320", "EGPH", ["A320", "A20N"]);
  const random = () => 0;

  it("picks one confirmed variant and prefers a variant with another matching flight", () => {
    expect(surpriseFlights([neo, unknown, first, sameRoute, otherRoute], random)).toEqual([first, sameRoute, otherRoute]);
    expect(surpriseFlights([neo, unknown], random)).toEqual([neo]);
    expect(surpriseFlights([unknown], random)).toEqual([]);
  });

  it("picks an unseen departure on another route before revisiting routes", () => {
    const pool = [first, sameRoute, otherRoute];
    expect(pickAnotherFlight(pool, [first], random)).toBe(otherRoute);
    expect(pickAnotherFlight(pool, [first, otherRoute], random)).toBe(sameRoute);
    expect(pickAnotherFlight(pool, [first, otherRoute, sameRoute], random)).toBe(otherRoute);
    expect(pickAnotherFlight([first], [first], random)).toBeUndefined();
  });

  it("prefers changing both airports while keeping the same type", () => {
    const both = departure("six", "A320", "LEAS", undefined, "LEMD");
    const sameArrival = departure("seven", "A320", "LOWI", undefined, "EDDF");
    const pool = [first, sameArrival, otherRoute, both];
    expect(pickAnotherFlight(pool, [first], random)).toBe(both);
    expect(pickAnotherFlight(pool, [both, first], random)).toBe(both);
  });
});
