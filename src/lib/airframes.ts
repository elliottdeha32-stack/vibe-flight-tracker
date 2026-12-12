import data from "../../data/airframes.json";

// Server-only: built by scripts/build-airframes.mjs from the OpenSky aircraft database.
const entries = data as Record<string, { h: string; r: string }>;

const byReg = new Map<string, string>();
const byHex = new Map<string, string>();
for (const [type, { h, r }] of Object.entries(entries)) {
  for (const reg of r.split(" ")) if (reg) byReg.set(reg, type);
  for (const hex of h.split(" ")) if (hex) byHex.set(hex, type);
}

export const normalizeReg = (reg: string) => reg.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** ICAO type code of a specific airframe, by registration first and Mode-S hex second. */
export function lookupAirframeType(reg?: string, hex?: string): string | undefined {
  if (reg) {
    const t = byReg.get(normalizeReg(reg));
    if (t) return t;
  }
  return hex ? byHex.get(hex.toLowerCase()) : undefined;
}
