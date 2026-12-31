import type { Airport, Flight } from "../types";

export interface DepartureOptions {
  /** Catalog type codes the user is interested in. Real providers may ignore this; the demo provider uses it to generate relevant flights. */
  types: string[];
  /** ICAO airline codes to restrict to (demo provider only; real providers are filtered afterwards) */
  airlines?: string[];
  /** Demo generation hints. Live providers still fetch all departures for the airport. */
  destination?: Airport;
  minMinutes?: number;
  maxMinutes?: number;
  now: Date;
  /** How many hours back from `now` to return departures for. */
  hours: number;
}

export interface FlightProvider {
  name: "aerodatabox" | "demo";
  /** Departures from an airport over the last `opts.hours` hours. Throws on provider errors. */
  getDepartures(origin: Airport, opts: DepartureOptions): Promise<Flight[]>;
  getArrivals?(destination: Airport, opts: DepartureOptions): Promise<Flight[]>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate-limit" | "upstream",
  ) {
    super(message);
  }
}
