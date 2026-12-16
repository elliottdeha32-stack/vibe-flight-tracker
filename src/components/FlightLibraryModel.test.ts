import { describe, expect, it } from "vitest";
import { getAirport } from "../lib/airports";
import { createLogEntry, filterLibrary, libraryStats, logbookCsv } from "./FlightLibraryModel";

const from = getAirport("EGLL")!;
const to = getAirport("LFPG")!;
const source = { id: "1", callsign: "BAW301", from, to };
const details = {
  departure: "2026-12-31T23:45", minutes: 71, registration: "g-uabc", type: "A320", notes: " Stormy! ",
};
const flight = createLogEntry(source, details);
const returnFlight = createLogEntry(
  { id: "2", callsign: "AFR52", from: to, to: from },
  { ...details, departure: "2027-01-01T04:30", minutes: 88, notes: "" },
);
const both = [flight, returnFlight];

describe("flight library", () => {
  it("computes overnight UTC arrivals and normalizes registration and notes", () => {
    expect(flight.flight.dep.scheduledUtc).toBe("2026-12-31T23:45:00.000Z");
    expect(flight.flight.arr.scheduledUtc).toBe("2027-01-01T00:56:00.000Z");
    expect(flight.flight.aircraft.reg).toBe("G-UABC");
    expect(flight.flight.airline.icao).toBe("BAW");
    expect(flight.notes).toBe("Stormy!");
  });

  it("preserves source identity and demo label when editing without changing the saved flight", () => {
    const edit = createLogEntry({ entry: { ...flight, demo: true } }, { ...details, minutes: 60, type: "A20N" });
    expect(edit.demo).toBe(true);
    expect(edit.flight.id).toBe(source.id);
    expect(edit.flight.aircraft.typeCode).toBe("A20N");
    expect(flight.flight.blockMinutes).toBe(71);
  });

  it("rejects impossible routes, invalid dates and empty durations", () => {
    expect(() => createLogEntry({ ...source, to: from }, details)).toThrow(/different/);
    expect(() => createLogEntry(source, { ...details, departure: "oops" })).toThrow(/UTC/);
    expect(() => createLogEntry(source, { ...details, minutes: 0 })).toThrow(/block/);
  });

  it("supports SimBrief types outside the search catalog and rejects invalid type codes", () => {
    const plan = createLogEntry({ ...source, id: "manual-plan-7" }, { ...details, type: "C172" });
    expect(plan.flight.aircraft.typeCode).toBe("C172");
    expect(plan.flight.airline.name).toBe("SimBrief plan");
    expect(() => createLogEntry(source, { ...details, type: "C?72" })).toThrow(/ICAO/);
    expect(() => createLogEntry(source, { ...details, departure: "2026-02-31T12:00" })).toThrow(/UTC/);
  });

  it("totals time and distance while deduplicating airports", () => {
    expect(libraryStats(both)).toEqual({ flights: 2, airports: 2, minutes: 159, nm: flight.flight.distanceNm * 2 });
  });

  it("filters by route, notes, date and flight number without reordering stored flights", () => {
    expect(filterLibrary(both, "LHR lfpg storm", "short")).toEqual([flight]);
    expect(filterLibrary(both, "2027 afr", "short")).toEqual([returnFlight]);
    expect(filterLibrary(both, "", "date")).toEqual([returnFlight, flight]);
    expect(both[0]).toBe(flight);
  });

  it("quotes CSV commas, quotes and newlines, and escapes spreadsheet formulas", () => {
    const csv = logbookCsv([{ ...flight, notes: '=1,"abc"\nMore' }]);
    expect(csv).toContain(`"'=1,""abc""\nMore"\r\n`);
    expect(csv).toContain('"EGLL","LFPG","A320","G-UABC","71"');
  });
});
