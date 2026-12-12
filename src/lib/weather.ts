import type { FlightCategory } from "./types";

export const CATEGORY_COLORS: Record<FlightCategory, string> = {
  VFR: "#16a34a",
  MVFR: "#2563eb",
  IFR: "#dc2626",
  LIFR: "#d400d4",
};

export const UNKNOWN_COLOR = "#9ca3af";

export function categoryColor(cat: FlightCategory | null | undefined): string {
  return cat ? CATEGORY_COLORS[cat] : UNKNOWN_COLOR;
}
