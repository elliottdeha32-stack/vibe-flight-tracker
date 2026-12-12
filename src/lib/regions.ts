import { airports } from "./airports";
import type { Airport } from "./types";

export interface Region {
  id: string;
  name: string;
  countries: string[];
  /** Initial map view when no flights are shown */
  center: [number, number];
  zoom: number;
}

export const REGIONS: Region[] = [
  {
    id: "weu",
    name: "Western Europe",
    countries: ["GB", "IE", "FR", "DE", "NL", "BE", "LU", "CH", "AT", "ES", "PT", "IT", "DK", "NO", "SE"],
    center: [48.5, 6],
    zoom: 5,
  },
  { id: "jp", name: "Japan", countries: ["JP"], center: [36, 137], zoom: 5 },
  { id: "us", name: "United States", countries: ["US"], center: [39, -96], zoom: 4 },
];

export function getRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id);
}

export function regionAirports(region: Region): Airport[] {
  const set = new Set(region.countries);
  return airports.filter((a) => set.has(a.country));
}
