export type FlightCategory = "VFR" | "MVFR" | "IFR" | "LIFR";

export interface Airport {
  icao: string;
  iata?: string;
  name: string;
  city?: string;
  country: string;
  lat: number;
  lon: number;
  /** L = large, M = medium, S = small */
  type: "L" | "M" | "S";
}

export interface FlightEndpoint {
  airport: Airport;
  scheduledUtc: string;
  scheduledLocal?: string;
  gate?: string;
  terminal?: string;
}

export interface Flight {
  id: string;
  /** Flight number as published, e.g. "BA 303" */
  number: string;
  callsign?: string;
  airline: { name: string; iata?: string; icao?: string };
  aircraft: {
    /** ICAO type code from our catalog, also used as the SimBrief type */
    typeCode: string;
    model: string;
    reg?: string;
    modeS?: string;
  };
  /**
   * Set when the exact variant (e.g. A320 vs A320neo) could not be verified: every type it might be.
   * aircraft.typeCode is then only the first candidate and must not be treated as certain.
   */
  typeCandidates?: string[];
  dep: FlightEndpoint;
  arr: FlightEndpoint;
  distanceNm: number;
  blockMinutes: number;
  /** True when blockMinutes was estimated from distance instead of scheduled times */
  blockEstimated: boolean;
  status?: string;
}

export interface FlightSearchParams {
  types: string[];
  /** ICAO airline codes (e.g. BAW); empty means all airlines */
  airlines: string[];
  minMinutes: number;
  maxMinutes: number;
  airport?: string;
  /** Optional arrival airport ICAO; only valid together with `airport` */
  destination?: string;
  region?: string;
}

export interface FlightSearchResult {
  flights: Flight[];
  source: "aerodatabox" | "demo";
  origin?: Airport;
  destination?: Airport;
  region?: string;
  generatedAt: string;
  warnings: string[];
}

export interface MetarInfo {
  icao: string;
  category: FlightCategory | null;
  raw?: string;
  observedAt?: string;
}
