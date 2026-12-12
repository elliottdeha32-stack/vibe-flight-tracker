import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import { buildSimbriefExport, formatSimbriefDate, parseFlightNumber, resolveDeparture, simbriefLookupParam } from "./simbrief";
import type { Flight } from "./types";

const flight: Flight = {
  id: "x",
  number: "BA 303",
  callsign: "BAW303",
  airline: { name: "British Airways", iata: "BA", icao: "BAW" },
  aircraft: { typeCode: "A320", model: "Airbus A320", reg: "G-EUUU" },
  dep: { airport: getAirport("EGLL")!, scheduledUtc: "2026-12-11T09:30:00.000Z" },
  arr: { airport: getAirport("LEMD")!, scheduledUtc: "2026-12-11T12:00:00.000Z" },
  distanceNm: 700,
  blockMinutes: 150,
  blockEstimated: false,
};

describe("simbrief export", () => {
  it("formats dates as DDMMMYY in UTC", () => {
    expect(formatSimbriefDate(new Date("2013-07-11T23:59:00Z"))).toBe("11JUL13");
    expect(formatSimbriefDate(new Date("2026-01-05T00:00:00Z"))).toBe("05JAN26");
  });

  it("extracts the numeric flight number", () => {
    expect(parseFlightNumber("BA 303")).toBe("303");
    expect(parseFlightNumber("LH 1234A")).toBe("1234");
    expect(parseFlightNumber("EZY 0012")).toBe("12");
    expect(parseFlightNumber("XX")).toBeUndefined();
  });

  it("builds the exact dispatch URL with the original date", () => {
    const { url } = buildSimbriefExport(flight, { dateMode: "original" });
    expect(url).toBe(
      "https://dispatch.simbrief.com/options/custom?airline=BAW&fltnum=303&type=A320&orig=EGLL&dest=LEMD&date=11DEC26&deph=9&depm=30&steh=2&stem=30&reg=G-EUUU&callsign=BAW303",
    );
  });

  it("defaults to the current time plus 45 minutes", () => {
    const now = new Date("2030-03-01T08:10:30Z");
    expect(resolveDeparture(flight.dep.scheduledUtc, "soon", now).toISOString()).toBe("2030-03-01T08:55:30.000Z");
    const { params, departureUtc } = buildSimbriefExport(flight, { now });
    expect(departureUtc.toISOString()).toBe("2030-03-01T08:55:30.000Z");
    expect(params).toMatchObject({ date: "01MAR30", deph: "8", depm: "55" });
  });

  it("rolls the date over when now + 45 minutes crosses midnight UTC", () => {
    const { params } = buildSimbriefExport(flight, { now: new Date("2030-03-31T23:30:00Z") });
    expect(params).toMatchObject({ date: "01APR30", deph: "0", depm: "15" });
  });

  it("omits scheduled time when the block time was only estimated and skips missing fields", () => {
    const { params } = buildSimbriefExport(
      { ...flight, blockEstimated: true, callsign: undefined, aircraft: { ...flight.aircraft, reg: undefined } },
      { dateMode: "original" },
    );
    expect(params).not.toHaveProperty("steh");
    expect(params).not.toHaveProperty("reg");
    expect(params.callsign).toBe("BAW303");
  });

  it("treats numeric input as a user ID and anything else as an alias", () => {
    expect(simbriefLookupParam(" 123456 ")).toEqual({ key: "userid", value: "123456" });
    expect(simbriefLookupParam("MyAlias")).toEqual({ key: "username", value: "MyAlias" });
  });
});
