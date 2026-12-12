import { airports } from "./airports";
import type { Airport } from "./types";

export interface Region {
  id: string;
  name: string;
  countries: string[];
}

export const REGIONS: Region[] = [
  {
    id: "weu",
    name: "Western Europe",
    countries: ["GB", "IE", "FR", "DE", "NL", "BE", "LU", "CH", "AT", "ES", "PT", "IT", "DK", "NO", "SE"],
  },
  { id: "jp", name: "Japan", countries: ["JP"] },
  { id: "us", name: "United States", countries: ["US"] },
];

export function getRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id);
}

export function regionAirports(region: Region): Airport[] {
  const set = new Set(region.countries);
  return airports.filter((a) => set.has(a.country));
}
