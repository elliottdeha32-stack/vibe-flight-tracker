import type { Airport, Flight } from "../types";

export interface DepartureOptions {
  /** Catalog type codes the user is interested in. Real providers may ignore this; the demo provider uses it to generate relevant flights. */
  types: string[];
  /** ICAO airline codes to restrict to (demo provider only; real providers are filtered afterwards) */
  airlines?: string[];
  now: Date;
}

export interface FlightProvider {
  name: "aerodatabox" | "demo";
  /** How many origin airports one region search may query (each can cost API credits). */
  maxOriginsPerSearch: number;
  /** Extra batches of origins to try when a region search finds too few flights. */
  maxRounds: number;
  /** Recent departures from an airport, newest data available. Throws on provider errors. */
  getDepartures(origin: Airport, opts: DepartureOptions): Promise<Flight[]>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate-limit" | "upstream",
  ) {
    super(message);
  }
}
