import { describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/simbrief/briefing/route";
import { parseBriefing } from "./briefing";

const fixture = {
  fetch: { status: "Success" },
  params: { units: "kgs", request_id: "plan-a", time_generated: "1767225600" },
  origin: { icao_code: "EHAM", plan_rwy: "09" },
  destination: { icao_code: "EGLL", plan_rwy: "27R" },
  alternate: { icao_code: "EGKK" },
  general: { route_distance: "231", route: "  DCT  ", initial_altitude: "20000", costindex: "0" },
  atc: { callsign: "KLM123" },
  aircraft: { icaocode: "B738", reg: "PH-XYZ" },
  times: { sched_block: "4500", sched_out: "1767228300", sched_in: "1767232800" },
  weights: { pax_count: 0, est_zfw: "56003" },
  fuel: { plan_ramp: "4240", reserve: "900", enroute_burn: "2215" },
  weather: { orig_metar: "EHAM 010000Z CAVOK", dest_metar: {} },
  files: { directory: "https://www.simbrief.com/ofp/flightplans/", pdf: { link: "plan.pdf" } },
  unrelated: "private",
};

describe("SimBrief import", () => {
  it("extracts only briefing data with UTC timestamps and source units", () => {
    const { plan } = parseBriefing(fixture);
    expect(plan).toMatchObject({
      generated: "2026-01-01T00:00:00.000Z",
      departure: "2026-01-01T00:45:00.000Z", arrival: "2026-01-01T02:00:00.000Z", blockMinutes: 75,
      origin: { icao: "EHAM", runway: "09" }, destination: { icao: "EGLL", runway: "27R" }, alternate: "EGKK",
      callsign: "KLM123", type: "B738", registration: "PH-XYZ", route: "DCT", distance: 231, altitude: 20000,
      costIndex: 0, passengers: 0, zfw: 56003, unit: "kg", blockFuel: 4240, reserve: 900, tripFuel: 2215,
      metars: ["EHAM 010000Z CAVOK"],
      pdf: "https://www.simbrief.com/ofp/flightplans/plan.pdf",
    });
    expect(plan).not.toHaveProperty("unrelated");
    expect(parseBriefing({ ...fixture, params: { units: "lbs" } }).plan?.unit).toBe("lb");
  });

  it("keeps checklists stable across imports but separate between plans", () => {
    const key = parseBriefing(fixture).plan?.key;
    expect(parseBriefing({ ...fixture }).plan?.key).toBe(key);
    expect(parseBriefing({ ...fixture, params: { ...fixture.params, request_id: "plan-b" } }).plan?.key).not.toBe(key);
  });

  it("handles empty XML nodes without fabricating timing, fuel or airport details", () => {
    const { plan } = parseBriefing({
      ...fixture, fuel: {}, times: { sched_block: {}, sched_in: "", sched_out: "NaN" },
      alternate: {}, atc: {}, general: { icao_airline: "KLM", flight_number: "456", route: {} },
    });
    expect(plan).toMatchObject({ alternate: "", blockMinutes: null, departure: null, arrival: null, blockFuel: null, callsign: "KLM456", route: "" });
  });

  it.each(["https://simbrief.com.example.org/test.pdf", "//sample.org/test.pdf", "javascript:alert(1)", "http://simbrief.com/test.pdf", "../index.html"])(
    "rejects untrusted PDF link %s", (link) => {
      expect(parseBriefing({ ...fixture, files: { ...fixture.files, pdf: { link } } }).plan?.pdf).toBeNull();
    },
  );

  it("distinguishes unknown pilot, empty account and corrupt responses", () => {
    expect(parseBriefing({ fetch: { status: "Error: Unknown UserID" } }).error).toBe("account");
    expect(parseBriefing({ fetch: { status: "Error: No Flight Plan on File" } }).error).toBe("missing");
    expect(parseBriefing({ fetch: { status: "Success" } }).error).toBe("unavailable");
    expect(parseBriefing(null).error).toBe("unavailable");
  });
});

describe("briefing endpoint", () => {
  it("requests only the supplied pilot and returns a private, reduced response", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(fixture));
    vi.stubGlobal("fetch", fetch);
    try {
      const response = await POST(new Request("https://example.test/api/simbrief/briefing", {
        method: "POST",
        body: JSON.stringify({ id: "12345" }),
      }));
      expect(fetch).toHaveBeenCalledWith(
        "https://www.simbrief.com/api/xml.fetcher.php?userid=12345&json=1",
        expect.objectContaining({ cache: "no-store" }),
      );
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(await response.json()).toEqual(parseBriefing(fixture));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
