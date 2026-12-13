import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import { mapAdbFlight, type AdbFlight } from "./providers/aerodatabox";
import { resolveType } from "./resolveType";
import { matchesCriteria } from "./search";

describe("resolveType", () => {
  it("uses the airframe, not the generic feed text (G-TTNB is a neo reported as 'Airbus A320')", () => {
    expect(resolveType("Airbus A320", "G-TTNB")).toEqual({ typeCode: "A20N" });
    expect(resolveType("Airbus A320 (Sharklets)", "G-TTND")).toEqual({ typeCode: "A20N" });
    expect(resolveType("Airbus A321", "G-NEOP")).toEqual({ typeCode: "A21N" });
  });

  it("keeps genuine ceo airframes as ceo", () => {
    expect(resolveType("Airbus A320", "G-EUYD")).toEqual({ typeCode: "A320" });
    expect(resolveType("Airbus A320 (sharklets)", "G-EUYP")).toEqual({ typeCode: "A320" });
    expect(resolveType("Airbus A319", "G-EUPT")).toEqual({ typeCode: "A319" });
  });

  it("falls back to the Mode-S hex when the registration is missing", () => {
    expect(resolveType("Airbus A320", undefined, "407463")).toEqual({ typeCode: "A20N" });
    expect(resolveType("Airbus A320", undefined, "407463".toUpperCase())).toEqual({ typeCode: "A20N" });
  });

  it("flags generic models it cannot verify instead of guessing", () => {
    expect(resolveType("Airbus A320", "G-NOPE")).toEqual({ typeCode: "A320", candidates: ["A320", "A20N"] });
    expect(resolveType("Airbus A321 (Sharklets)")).toEqual({ typeCode: "A321", candidates: ["A321", "A21N"] });
    expect(resolveType("Boeing 777-300")?.candidates).toEqual(["B773", "B77W"]);
  });

  it("trusts specific feed models when the airframe is unknown", () => {
    expect(resolveType("Airbus A320 NEO")).toEqual({ typeCode: "A20N" });
    expect(resolveType("Airbus A320-232")).toEqual({ typeCode: "A320" });
    expect(resolveType("Boeing 737 MAX 8")).toEqual({ typeCode: "B38M" });
  });

  it("rejects flights where feed and airframe disagree about the aircraft, or the type is unknown", () => {
    expect(resolveType("Boeing 737-800", "G-TTNB")).toBeNull();
    expect(resolveType("Cessna 172")).toBeNull();
    expect(resolveType("Boeing 737")).toBeNull();
  });
});

describe("A320 ceo-only selection", () => {
  const origin = getAirport("EGLL")!;
  const now = new Date("2026-12-12T12:00:00Z");
  const item = (reg: string | undefined, model: string): AdbFlight => ({
    number: "BA 504",
    status: "Departed",
    departure: { scheduledTime: { utc: "2026-12-12 10:00Z" } },
    arrival: {
      airport: { icao: "LEMD", name: "Madrid", countryCode: "ES", location: { lat: 40.47, lon: -3.56 } },
      scheduledTime: { utc: "2026-12-12 12:30Z" },
    },
    aircraft: { reg, model },
    airline: { name: "British Airways", icao: "BAW" },
  });
  const ceoOnly = { types: ["A318", "A319", "A320", "A321"], airlines: [], minMinutes: 0, maxMinutes: 1440, airport: "EGLL", hours: 12 as const };
  const neoOnly = { ...ceoOnly, types: ["A19N", "A20N", "A21N"] };
  const both = { ...ceoOnly, types: [...ceoOnly.types, ...neoOnly.types] };

  it("excludes G-TTNB (A320neo) and verified neos, includes real ceos", () => {
    const neo = mapAdbFlight(item("G-TTNB", "Airbus A320"), origin)!;
    const ceo = mapAdbFlight(item("G-EUYD", "Airbus A320"), origin)!;
    expect(neo.aircraft.typeCode).toBe("A20N");
    expect(matchesCriteria(neo, ceoOnly, now)).toBe(false);
    expect(matchesCriteria(ceo, ceoOnly, now)).toBe(true);
    expect(matchesCriteria(neo, neoOnly, now)).toBe(true);
    expect(matchesCriteria(ceo, neoOnly, now)).toBe(false);
  });

  it("only shows unverifiable variants when both variants are selected", () => {
    const unknown = mapAdbFlight(item(undefined, "Airbus A320"), origin)!;
    expect(unknown.typeCandidates).toEqual(["A320", "A20N"]);
    expect(matchesCriteria(unknown, ceoOnly, now)).toBe(false);
    expect(matchesCriteria(unknown, neoOnly, now)).toBe(false);
    expect(matchesCriteria(unknown, both, now)).toBe(true);
  });
});
