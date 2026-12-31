import type { FlightCategory, MetarInfo } from "./types";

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

export function weatherHighlight(metar: MetarInfo | undefined, now: number) {
  if (!metar?.observedAt) return null;
  const age = now - Date.parse(metar.observedAt);
  if (!Number.isFinite(age) || age > 2 * 60 * 60_000 || age < -5 * 60_000) return null;

  const conditions: { score: number; label: string }[] = [];
  if (/(?:^|\s)[+-]?(?:VC)?TS(?:[A-Z]{2})*(?=\s|$)/.test(metar.raw?.split(" RMK ")[0] ?? "")) {
    conditions.push({ score: 5, label: "Thunderstorms" });
  }
  const { windGustKt = 0, windSpeedKt = 0, visibilitySm = Infinity, category } = metar;
  if (windGustKt >= 25 && windGustKt >= windSpeedKt) {
    conditions.push({ score: windGustKt >= 35 ? 5 : 3, label: `Gusts to ${windGustKt} kt` });
  } else if (windSpeedKt >= 20) {
    conditions.push({ score: windSpeedKt >= 30 ? 5 : 3, label: `Winds ${windSpeedKt} kt` });
  }
  if (visibilitySm <= 3) {
    conditions.push({ score: visibilitySm < 1 ? 5 : 4, label: "Low visibility" });
  } else if (category === "IFR" || category === "LIFR") {
    conditions.push({ score: category === "LIFR" ? 5 : 4, label: `${category} conditions` });
  } else if (category === "MVFR") {
    conditions.push({ score: 1, label: "Marginal VFR" });
  }
  return conditions.sort((a, b) => b.score - a.score)[0] ?? null;
}
