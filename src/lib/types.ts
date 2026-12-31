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
  /** Optional departure airport ICAO. */
  airport?: string;
  /** Optional arrival airport ICAO */
  destination?: string;
  /** How far back to look for departures. 24 h costs twice the API calls of 12 h. */
  hours: SearchHours;
  surprise?: boolean;
}

export const SEARCH_HOURS = [12, 24] as const;
export type SearchHours = (typeof SEARCH_HOURS)[number];

export interface FlightSearchResult {
  flights: Flight[];
  source: "aerodatabox" | "demo";
  origin?: Airport;
  destination?: Airport;
  generatedAt: string;
  warnings: string[];
}

export interface MetarInfo {
  icao: string;
  category: FlightCategory | null;
  raw?: string;
  observedAt?: string;
  visibilitySm?: number;
  windSpeedKt?: number;
  windGustKt?: number;
}
