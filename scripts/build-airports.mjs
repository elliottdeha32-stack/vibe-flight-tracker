// Builds data/airports.json from OurAirports (public domain).
// Usage: node scripts/build-airports.mjs
import { mkdir, writeFile } from "node:fs/promises";

const SOURCE = "https://davidmegginson.github.io/ourairports-data/airports.csv";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`Download failed: ${res.status}`);
const [header, ...rows] = parseCsv(await res.text());
const col = Object.fromEntries(header.map((h, i) => [h, i]));

const TYPES = new Set(["large_airport", "medium_airport", "small_airport"]);
const airports = [];
for (const r of rows) {
  if (!TYPES.has(r[col.type]) || r[col.scheduled_service] !== "yes") continue;
  const icao = (r[col.icao_code] || "").toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(icao)) continue;
  airports.push({
    icao,
    iata: r[col.iata_code] || undefined,
    name: r[col.name],
    city: r[col.municipality] || undefined,
    country: r[col.iso_country],
    lat: Math.round(Number(r[col.latitude_deg]) * 1e4) / 1e4,
    lon: Math.round(Number(r[col.longitude_deg]) * 1e4) / 1e4,
    type: r[col.type] === "large_airport" ? "L" : r[col.type] === "medium_airport" ? "M" : "S",
  });
}
airports.sort((a, b) => a.icao.localeCompare(b.icao));

await mkdir("data", { recursive: true });
await writeFile("data/airports.json", JSON.stringify(airports));
console.log(`Wrote ${airports.length} airports`);
