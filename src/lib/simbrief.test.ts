import { describe, expect, it } from "vitest";
import { getAirport } from "./airports";
import {
  buildSimbriefExport,
  dispatchDetails,
  dispatchErrors,
  formatSimbriefDate,
  parseDepartureUtc,
  parseFlightNumber,
  resolveDeparture,
  simbriefLookupParam,
} from "./simbrief";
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
    expect(parseFlightNumber("BA 12345")).toBeUndefined();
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

  it("uses a manual UTC time exactly, even on a leap day", () => {
    const departureUtc = parseDepartureUtc("2028-02-29", "00:05")!;
    expect(departureUtc.toISOString()).toBe("2028-02-29T00:05:00.000Z");
    const { params } = buildSimbriefExport(flight, { departureUtc });
    expect(params).toMatchObject({ date: "29FEB28", deph: "0", depm: "5", steh: "2", stem: "30" });
  });

  it.each([
    ["2027-02-29", "12:30"],
    ["2028-02-29", "24:00"],
    ["2028-02-29", "07:60"],
    ["2028-01-01", ""],
    ["", "15:30"],
    ["2100-01-01", "00:00"],
  ])("rejects incomplete or invalid departure %s %s", (date, time) => {
    expect(parseDepartureUtc(date, time)).toBeNull();
  });

  it("uses the chosen variant and custom flight identity, keeping the source flight intact", () => {
    const edits = { airline: "swr", fltnum: "421", reg: "hb-abc", callsign: "swr42j" };
    const { params } = buildSimbriefExport(flight, { typeCode: "A20N", edits });
    expect(params).toMatchObject({ type: "A20N", airline: "SWR", fltnum: "421", reg: "HB-ABC", callsign: "SWR42J" });
    expect(buildSimbriefExport(flight).params).toMatchObject({ type: "A320", reg: "G-EUUU", callsign: "BAW303" });
  });

  it("updates the suggested callsign when the flight identity changes", () => {
    const sample = { ...flight, callsign: "BAW7XB" };
    expect(dispatchDetails(sample).callsign).toBe("BAW7XB");
    expect(dispatchDetails(sample, { fltnum: "88" }).callsign).toBe("BAW88");
    expect(dispatchDetails(sample, { airline: "BA", fltnum: "88", callsign: "BAW6X" }).callsign).toBe("BAW6X");
  });

  it("handles compact IATA flight numbers where the prefix includes digits", () => {
    const sample = { ...flight, number: "U2123", airline: { name: "easyJet", iata: "U2", icao: "EZY" } };
    expect(dispatchDetails(sample).fltnum).toBe("123");
  });

  it("omits intentionally cleared fields, including the callsign", () => {
    const edits = { reg: "", callsign: "", airline: "", fltnum: "" };
    const { params } = buildSimbriefExport(flight, { edits });
    for (const field of Object.keys(edits)) expect(params).not.toHaveProperty(field);
  });

  it("flags invalid overrides before creating a link", () => {
    const edits = { reg: "A&B", callsign: "TOOLONG42", airline: "K", fltnum: "23851" };
    expect(Object.keys(dispatchErrors(edits)).sort()).toEqual(Object.keys(edits).sort());
    expect(() => buildSimbriefExport(flight, { edits })).toThrow();
    expect(() => buildSimbriefExport(flight, { departureUtc: new Date(NaN) })).toThrow();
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
