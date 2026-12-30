import { describe, expect, it } from "vitest";
import { matchAircraftType } from "./aircraft";

describe("matchAircraftType", () => {
  const cases: [string, string][] = [
    ["Airbus A319", "A319"],
    ["Airbus A320", "A320"],
    ["Airbus A320-214", "A320"],
    ["Airbus A320neo", "A20N"],
    ["Airbus A320-271N", "A20N"],
    ["Airbus A321-251NX", "A21N"],
    ["Airbus A321", "A321"],
    ["Airbus A321LR", "A21N"],
    ["Airbus A220-300", "BCS3"],
    ["Airbus A220-100", "BCS1"],
    ["Airbus A330-300", "A333"],
    ["Airbus A330-941", "A339"],
    ["Airbus A350-900", "A359"],
    ["Airbus A350-1000", "A35K"],
    ["Boeing 737-800", "B738"],
    ["Boeing 737-800 (winglets)", "B738"],
    ["Boeing 737-8AS", "B738"],
    ["Boeing 737-900", "B739"],
    ["Boeing 737-9GPER", "B739"],
    ["Boeing 737-700", "B737"],
    ["Boeing 737 MAX 8", "B38M"],
    ["Boeing 737-800 (MAX 8)", "B38M"],
    ["Boeing 737-8200", "B38M"],
    ["Boeing 737-8-200", "B38M"],
    ["b38m", "B38M"],
    ["Boeing 737-8", "B38M"],
    ["Boeing 737-9", "B39M"],
    ["Boeing 737-10", "B3XM"],
    ["Boeing 777-300ER", "B77W"],
    ["Boeing 777-300", "B773"],
    ["Boeing 777-200ER", "B772"],
    ["Boeing 777F", "B77L"],
    ["Boeing 787-9", "B789"],
    ["Boeing 787-10 Dreamliner", "B78X"],
    ["Embraer E190", "E190"],
    ["Embraer ERJ-175", "E175"],
    ["Embraer E190-E2", "E290"],
    ["Bombardier CRJ-900", "CRJ9"],
    ["ATR 72-600", "AT72"],
    ["De Havilland Canada Dash 8-400", "DH8D"],
  ];

  it.each(cases)("%s -> %s", (model, code) => {
    expect(matchAircraftType(model)?.code).toBe(code);
  });

  it("returns undefined for unsupported types", () => {
    expect(matchAircraftType("Cessna 172")).toBeUndefined();
    expect(matchAircraftType(undefined)).toBeUndefined();
  });
});
