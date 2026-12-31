import { describe, expect, it } from "vitest";
import { toMetarInfo } from "./metar";
import { weatherHighlight } from "./weather";

describe("featured route weather", () => {
  const reportTime = "2026-12-11T11:55:00Z";
  const now = Date.parse("2026-12-11T12:00:00Z");
  const station = { icaoId: "EGLL", reportTime };

  it("highlights low visibility even when the flight category is absent", () => {
    const metar = toMetarInfo({ ...station, visib: 0.5 });
    expect(metar.category).toBe("LIFR");
    expect(weatherHighlight(metar, now)?.label).toBe("Low visibility");
  });

  it("highlights strong gusts in otherwise visual conditions", () => {
    const metar = toMetarInfo({ ...station, fltCat: "VFR", visib: "6+", wspd: 23, wgst: 38 });
    expect(weatherHighlight(metar, now)?.label).toBe("Gusts to 38 kt");
  });

  it("uses current thunderstorm observations and ignores stale or missing reports", () => {
    const metar = toMetarInfo({ ...station, rawOb: "METAR EGLL 111155Z 26013KT 5000 TSRA BKN010" });
    expect(weatherHighlight(metar, now)?.label).toBe("Thunderstorms");
    expect(weatherHighlight(metar, now + 3 * 3_600_000)).toBeNull();
    expect(weatherHighlight(undefined, now)).toBeNull();
  });
});
