// Builds data/airframes.json from the OpenSky aircraft database: registration / Mode-S hex -> ICAO type code.
// Only airframes of types the app supports are kept. Usage: node scripts/build-airframes.mjs
import { createInterface } from "node:readline";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";

const SOURCE = "https://s3.opensky-network.org/data-samples/metadata/aircraftDatabase.csv";

// Supported type codes are read from the catalog so the two can't drift apart.
const catalog = await readFile(new URL("../src/lib/aircraft.ts", import.meta.url), "utf8");
const codes = new Set([...catalog.matchAll(/^\s*T\("([A-Z0-9]{3,4})"/gm)].map((m) => m[1]));
if (codes.size < 40) throw new Error(`Only found ${codes.size} catalog types; has aircraft.ts changed shape?`);

function parseLine(line) {
  const out = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      out.push(field);
      field = "";
    } else field += c;
  }
  out.push(field);
  return out;
}

const res = await fetch(SOURCE);
if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
const rl = createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });

let col;
let pending = "";
const byType = {};
let total = 0;
for await (const raw of rl) {
  // A quoted field can contain a newline; keep joining until quotes balance.
  pending = pending ? `${pending}\n${raw}` : raw;
  if ((pending.match(/"/g) ?? []).length % 2 === 1) continue;
  const row = parseLine(pending);
  pending = "";
  if (!col) {
    col = Object.fromEntries(row.map((h, i) => [h, i]));
    continue;
  }
  total++;
  const type = (row[col.typecode] ?? "").toUpperCase();
  if (!codes.has(type)) continue;
  const hex = (row[col.icao24] ?? "").toLowerCase();
  const reg = (row[col.registration] ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const entry = (byType[type] ??= { h: [], r: [] });
  if (/^[0-9a-f]{6}$/.test(hex)) entry.h.push(hex);
  if (reg) entry.r.push(reg);
}

const out = {};
let kept = 0;
for (const [type, { h, r }] of Object.entries(byType).sort()) {
  out[type] = { h: h.sort().join(" "), r: r.sort().join(" ") };
  kept += r.length;
}
await mkdir("data", { recursive: true });
await writeFile("data/airframes.json", JSON.stringify(out));
console.log(`Scanned ${total} aircraft, kept ${kept} airframes across ${Object.keys(out).length} types`);
