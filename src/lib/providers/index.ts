import { createAeroDataBoxProvider } from "./aerodatabox";
import { demoProvider } from "./demo";
import type { FlightProvider } from "./types";

/**
 * FLIGHT_PROVIDER=aerodatabox|demo forces a provider; otherwise AeroDataBox is used
 * when RAPIDAPI_KEY is set and the demo dataset when it isn't.
 */
export function getProvider(): FlightProvider {
  const key = process.env.RAPIDAPI_KEY;
  const forced = process.env.FLIGHT_PROVIDER;
  if (forced === "demo") return demoProvider;
  if (forced === "aerodatabox" && !key) throw new Error("FLIGHT_PROVIDER=aerodatabox requires RAPIDAPI_KEY.");
  return key ? createAeroDataBoxProvider(key) : demoProvider;
}
