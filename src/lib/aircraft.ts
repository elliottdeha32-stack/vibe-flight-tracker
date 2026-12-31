export interface AircraftType {
  /** ICAO type designator; also what SimBrief expects as `type` */
  code: string;
  name: string;
  /** Normalised model patterns (see normalizeModel). First catalog match wins, so keep specific entries first. */
  patterns: RegExp[];
  /** Typical operating range band, used only by the demo provider */
  rangeNm: [number, number];
}

const T = (code: string, name: string, patterns: RegExp[], rangeNm: [number, number]): AircraftType => ({
  code,
  name,
  patterns,
  rangeNm,
});

export const AIRCRAFT_TYPES: AircraftType[] = [
  // Airbus narrowbody (neo variants must precede ceo)
  T("A19N", "Airbus A319neo", [/^A319(NEO|\d{3}N(X)?)/], [200, 3200]),
  T("A20N", "Airbus A320neo", [/^A320(NEO|\d{3}N(X)?)/], [200, 3300]),
  T("A21N", "Airbus A321neo", [/^A321(NEO|\d{3}N(X)?|LR|XLR)/], [200, 4000]),
  T("A318", "Airbus A318", [/^A318/], [200, 2800]),
  T("A319", "Airbus A319", [/^A319/], [200, 3200]),
  T("A320", "Airbus A320", [/^A320/], [200, 3200]),
  T("A321", "Airbus A321", [/^A321/], [200, 3200]),
  T("BCS3", "Airbus A220-300", [/^(A220300|BCS3|CS300)/], [200, 3200]),
  T("BCS1", "Airbus A220-100", [/^(A220100|A220$|BCS1|CS100)/], [200, 2800]),
  // Airbus widebody
  T("A339", "Airbus A330-900", [/^A330(900|NEO|9\d\d)/], [600, 6500]),
  T("A338", "Airbus A330-800", [/^A330(800|8\d\d)/], [600, 6500]),
  T("A332", "Airbus A330-200", [/^A330(200|2\d\d)/], [600, 6500]),
  T("A333", "Airbus A330-300", [/^A330(300|3\d\d)/], [600, 5500]),
  T("A35K", "Airbus A350-1000", [/^A3501\d{3}/], [800, 7500]),
  T("A359", "Airbus A350-900", [/^A350(900|9\d\d)?$/], [800, 7500]),
  // 737-8 and 737-9 are MAX models. Two-character Boeing customer codes (e.g. 737-8AS) are NG.
  T("B3XM", "Boeing 737 MAX 10", [/^737(MAX10|10)(?!\d)/], [200, 3200]),
  T("B39M", "Boeing 737 MAX 9", [/^737MAX9(?!\d)/, /^7379(?:00)?MAX(?:9(?!\d)|$)/, /^7379$/], [200, 3200]),
  T("B38M", "Boeing 737 MAX 8", [/^737MAX8(?:200)?(?!\d)/, /^7378(?:00|200)?MAX(?:8(?:200)?(?!\d)|$)/, /^7378(?:200(?!\d)|$)/], [200, 3200]),
  T("B37M", "Boeing 737 MAX 7", [/^737MAX7(?!\d)/, /^7377(?:00)?MAX(?:7(?!\d)|$)/, /^7377$/], [200, 3200]),
  T("B739", "Boeing 737-900", [/^737900/, /^7379(?:\d[A-Z]|[A-Z][A-Z0-9])(?:ER)?$/], [200, 2800]),
  T("B738", "Boeing 737-800", [/^737(?:800|BBJ2)/, /^7378(?:\d[A-Z]|[A-Z][A-Z0-9])(?:WL|BCF|BDSF|SF|F)?$/], [200, 2800]),
  T("B737", "Boeing 737-700", [/^737700/, /^7377(?:\d[A-Z]|[A-Z][A-Z0-9])(?:WL)?$/], [200, 2800]),
  T("B736", "Boeing 737-600", [/^737600/, /^7376(?:\d[A-Z]|[A-Z][A-Z0-9])$/], [200, 2400]),
  // Boeing others
  T("B752", "Boeing 757-200", [/^757200/], [300, 3800]),
  T("B753", "Boeing 757-300", [/^757300/], [300, 3500]),
  T("B762", "Boeing 767-200", [/^767200/], [500, 5000]),
  T("B763", "Boeing 767-300", [/^767300/], [500, 5500]),
  T("B764", "Boeing 767-400", [/^767400/], [500, 5000]),
  T("B77L", "Boeing 777-200LR/F", [/^777(200LR|F|200F)/], [1000, 8000]),
  T("B77W", "Boeing 777-300ER", [/^777300ER/], [1000, 7500]),
  T("B772", "Boeing 777-200", [/^777200/], [600, 6500]),
  T("B773", "Boeing 777-300", [/^777300/], [600, 5500]),
  T("B78X", "Boeing 787-10", [/^(78710|787100)/], [800, 6500]),
  T("B789", "Boeing 787-9", [/^(7879|787900)/], [800, 7500]),
  T("B788", "Boeing 787-8", [/^(7878|787800)/], [800, 7000]),
  T("B744", "Boeing 747-400", [/^747400/], [1000, 7000]),
  T("B748", "Boeing 747-8", [/^(7478|747800)/], [1000, 7500]),
  T("A388", "Airbus A380", [/^A380/], [1000, 8000]),
  // Regional
  T("E295", "Embraer E195-E2", [/^(E295|195E2|E195E2)/], [150, 2200]),
  T("E290", "Embraer E190-E2", [/^(E290|190E2|E190E2)/], [150, 2200]),
  T("E195", "Embraer E195", [/^(ERJ|E)?195/], [150, 1800]),
  T("E190", "Embraer E190", [/^(ERJ|E)?190/], [150, 1800]),
  T("E175", "Embraer E175", [/^(ERJ|E)?175/], [100, 1500]),
  T("E170", "Embraer E170", [/^(ERJ|E)?170/], [100, 1500]),
  T("CRJX", "Bombardier CRJ-1000", [/CRJ1000/], [100, 1500]),
  T("CRJ9", "Bombardier CRJ-900", [/CRJ900/], [100, 1500]),
  T("CRJ7", "Bombardier CRJ-700", [/CRJ700/], [100, 1400]),
  T("CRJ2", "Bombardier CRJ-200", [/CRJ(200|100)/], [80, 1000]),
  T("AT72", "ATR 72", [/^ATR72|^AT72|ATR7[2-6]/], [50, 600]),
  T("DH8D", "De Havilland Dash 8 Q400", [/^(DASH8(Q)?400|DHC8400|Q400|DH8D)/], [50, 800]),
];

export interface AircraftGroup {
  id: string;
  name: string;
  codes: string[];
}

const B737_NG = ["B736", "B737", "B738", "B739"];
const B737_MAX = ["B37M", "B38M", "B39M", "B3XM"];

export const AIRCRAFT_GROUPS: AircraftGroup[] = [
  { id: "a320", name: "Airbus A320 family", codes: ["A318", "A319", "A320", "A321", "A19N", "A20N", "A21N"] },
  { id: "a320ceo", name: "A320 family (ceo)", codes: ["A318", "A319", "A320", "A321"] },
  { id: "a320neo", name: "A320 family (neo)", codes: ["A19N", "A20N", "A21N"] },
  { id: "a220", name: "Airbus A220", codes: ["BCS1", "BCS3"] },
  { id: "a330", name: "Airbus A330", codes: ["A332", "A333", "A338", "A339"] },
  { id: "a350", name: "Airbus A350", codes: ["A359", "A35K"] },
  { id: "a380", name: "Airbus A380", codes: ["A388"] },
  { id: "b737ng", name: "Boeing 737 NG", codes: B737_NG },
  { id: "b737max", name: "Boeing 737 MAX", codes: B737_MAX },
  { id: "b757", name: "Boeing 757", codes: ["B752", "B753"] },
  { id: "b767", name: "Boeing 767", codes: ["B762", "B763", "B764"] },
  { id: "b777", name: "Boeing 777", codes: ["B772", "B77L", "B773", "B77W"] },
  { id: "b787", name: "Boeing 787", codes: ["B788", "B789", "B78X"] },
  { id: "b747", name: "Boeing 747", codes: ["B744", "B748"] },
  { id: "ejets", name: "Embraer E-Jets", codes: ["E170", "E175", "E190", "E195", "E290", "E295"] },
  { id: "crj", name: "Bombardier CRJ", codes: ["CRJ2", "CRJ7", "CRJ9", "CRJX"] },
  { id: "turboprop", name: "Regional turboprops", codes: ["AT72", "DH8D"] },
];

const byCode = new Map(AIRCRAFT_TYPES.map((t) => [t.code, t]));

export function getAircraftType(code: string): AircraftType | undefined {
  return byCode.get(code.toUpperCase());
}

export function normalizeModel(model: string): string {
  return model
    .toUpperCase()
    .replace(/\b(AIRBUS|BOEING|EMBRAER|BOMBARDIER|CANADAIR|DE HAVILLAND CANADA|DE HAVILLAND|DEHAVILLAND)\b/g, " ")
    .replace(/\(\s*(NG|MAX(?:[\s-]*(?:7|8|9|10)(?:[\s-]*200)?)?)\s*\)/g, " $1 ")
    .replace(/\(.*?\)/g, " ")
    .replace(/[^A-Z0-9]/g, "");
}

/** Maps a free-text aircraft model ("Airbus A320neo", "Boeing 737-800") to a catalog type. */
export function matchAircraftType(model: string | undefined): AircraftType | undefined {
  if (!model) return undefined;
  const n = normalizeModel(model);
  return byCode.get(n) ?? AIRCRAFT_TYPES.find((t) => t.patterns.some((p) => p.test(n)));
}

/** Wikipedia article used for a representative photo when an airframe has none (see /api/type-photo). */
const WIKI_PAGES: Record<string, string> = {
  A318: "Airbus_A318", A319: "Airbus_A319", A320: "Airbus_A320_family", A321: "Airbus_A321",
  A19N: "Airbus_A320neo_family", A20N: "Airbus_A320neo_family", A21N: "Airbus_A320neo_family",
  BCS1: "Airbus_A220", BCS3: "Airbus_A220",
  A332: "Airbus_A330", A333: "Airbus_A330", A338: "Airbus_A330neo", A339: "Airbus_A330neo",
  A359: "Airbus_A350_XWB", A35K: "Airbus_A350_XWB", A388: "Airbus_A380",
  B736: "Boeing_737_Next_Generation", B737: "Boeing_737_Next_Generation", B738: "Boeing_737_Next_Generation", B739: "Boeing_737_Next_Generation",
  B37M: "Boeing_737_MAX", B38M: "Boeing_737_MAX", B39M: "Boeing_737_MAX", B3XM: "Boeing_737_MAX",
  B752: "Boeing_757", B753: "Boeing_757", B762: "Boeing_767", B763: "Boeing_767", B764: "Boeing_767",
  B772: "Boeing_777", B77L: "Boeing_777", B773: "Boeing_777", B77W: "Boeing_777",
  B788: "Boeing_787_Dreamliner", B789: "Boeing_787_Dreamliner", B78X: "Boeing_787_Dreamliner",
  B744: "Boeing_747-400", B748: "Boeing_747-8",
  E170: "Embraer_E-Jet_family", E175: "Embraer_E-Jet_family", E190: "Embraer_E-Jet_family", E195: "Embraer_E-Jet_family",
  E290: "Embraer_E-Jet_E2_family", E295: "Embraer_E-Jet_E2_family",
  CRJ2: "Bombardier_CRJ200", CRJ7: "Bombardier_CRJ700_series", CRJ9: "Bombardier_CRJ700_series", CRJX: "Bombardier_CRJ700_series",
  AT72: "ATR_72", DH8D: "De_Havilland_Canada_Dash_8",
};

export function getWikiPage(code: string): string | undefined {
  return WIKI_PAGES[code.toUpperCase()];
}

/**
 * A plain model can hide the variant when the feed abbreviates or mislabels it.
 * Use an airframe lookup to resolve labels like "A320", "737-800" and "777-300".
 */
const AMBIGUOUS_MODELS: { re: RegExp; codes: string[] }[] = [
  { re: /^A319$/, codes: ["A319", "A19N"] },
  { re: /^A320$/, codes: ["A320", "A20N"] },
  { re: /^A321$/, codes: ["A321", "A21N"] },
  { re: /^737(?:NG|NEXTGENERATION)$/, codes: B737_NG },
  { re: /^737MAX$/, codes: B737_MAX },
  { re: /^737700$/, codes: ["B737", "B37M"] },
  { re: /^737800$/, codes: ["B738", "B38M"] },
  { re: /^737900$/, codes: ["B739", "B39M"] },
  { re: /^777200$/, codes: ["B772", "B77L"] },
  { re: /^777300$/, codes: ["B773", "B77W"] },
];

/** Every catalog type this model string could really be; one entry means the feed was specific. */
export function candidateCodes(model: string | undefined): string[] {
  if (!model) return [];
  const n = normalizeModel(model);
  const ambiguous = AMBIGUOUS_MODELS.find((a) => a.re.test(n));
  if (ambiguous) return ambiguous.codes;
  const t = matchAircraftType(model);
  return t ? [t.code] : [];
}

export function conflicting737Generations(a: string, b: string): boolean {
  return (B737_NG.includes(a) && B737_MAX.includes(b)) ||
    (B737_MAX.includes(a) && B737_NG.includes(b));
}

/** Types that are variants of one another (ceo/neo, NG/MAX, ...); used to sanity-check airframe lookups against the feed. */
export function sameFamily(a: string, b: string): boolean {
  const key = (code: string) =>
    AIRCRAFT_GROUPS.filter((g) => g.codes.includes(code)).map((g) => g.id.replace(/(ng|max|ceo|neo)$/, ""));
  const ka = key(a);
  return key(b).some((k) => ka.includes(k));
}
