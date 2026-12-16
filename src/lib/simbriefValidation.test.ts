import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/simbrief/validate/route";

async function check(id: unknown) {
  const request = new Request("https://example.test/api/simbrief/validate", {
    method: "POST",
    body: JSON.stringify({ id }),
  });
  return (await POST(request)).json();
}

describe("SimBrief pilot validation", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rejects malformed identifiers before lookup", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await check(["123"])).toMatchObject({ valid: false });
    expect(await check("alias&userid=123")).toMatchObject({ valid: false });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["Success", true],
    ["Unknown username", false],
    ["No flight plan on file", true],
    ["Service unavailable", null],
  ])("interprets %s", async (status, valid) => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ fetch: { status } }));
    vi.stubGlobal("fetch", fetch);
    expect(await check("Test Pilot")).toMatchObject({ valid });
    expect(fetch).toHaveBeenCalledWith(
      "https://www.simbrief.com/api/xml.fetcher.php?username=Test%20Pilot&json=1",
      expect.objectContaining({ cache: "no-store" }),
    );
  });
});
