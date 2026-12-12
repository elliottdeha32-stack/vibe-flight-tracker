# Simple Flights

Pick an aircraft (or a whole family), a flight-duration range and a departure airport or region. Get recent real-world flights on a map or as a random list of 10, with live METAR colouring, aircraft photos, and one-click export to SimBrief.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add RAPIDAPI_KEY
npm run dev                   # http://localhost:3000
```

## Flight data

| Mode | When | Notes |
| --- | --- | --- |
| **AeroDataBox** (live) | `RAPIDAPI_KEY` is set | Last 12 h of departures per airport via the [RapidAPI listing](https://rapid.aerodatabox.com/). Registration, gate and terminal appear when AeroDataBox has them. |
| **Demo** | no key | Generated, plausible flights so the app is usable offline. The UI shows a "demo data" banner. |

- Flights older than 5 years are never shown (`MAX_AGE_DAYS` in `src/lib/search.ts`).
- Duration is the scheduled block time (arrival − departure); if the arrival time is missing it is estimated from distance and marked "est.".
- Region searches sample several large airports per search (`AERODATABOX_MAX_AIRPORTS_PER_SEARCH`, default 6, up to two rounds). Each airport is one API call; results are cached for 15 minutes.
- Aircraft models from AeroDataBox are mapped to ICAO/SimBrief type codes in `src/lib/aircraft.ts`; flights with unrecognised models are skipped.

## Other data sources

- **Weather**: [aviationweather.gov](https://aviationweather.gov/data/api/) METARs, cached 5 minutes. Markers: green VFR, blue MVFR, red IFR, magenta LIFR, grey no METAR.
- **Photos**: [Planespotters.net](https://www.planespotters.net/photo/api) by registration (credited and linked). JetPhotos has no public API.
- **Airports**: [OurAirports](https://ourairports.com/data/) (public domain), committed as `data/airports.json`. Regenerate with `npm run build:airports`.
- **Map**: OpenStreetMap tiles by default; override with `NEXT_PUBLIC_MAP_TILE_URL` for production.

## SimBrief export

"Export to SimBrief" opens `https://dispatch.simbrief.com/options/custom` with the flight prefilled:
`airline`, `fltnum`, `type`, `orig`, `dest`, `date` (DDMMMYY, UTC), `deph`/`depm` (UTC), `steh`/`stem` (scheduled block time, only when real), `reg`, `callsign`.

- Historic flights are in the past, so the dialog defaults to the **next occurrence of the same UTC departure time**. "Original date" is available as an option.
- SimBrief has no way to pass an account in that link: it uses whoever is logged in on simbrief.com. The Pilot ID / alias you link (first visit, or the account icon at top right) is verified against SimBrief and stored in your browser's localStorage only.

## Development

```bash
npm test           # unit tests (SimBrief URL, aircraft matching, AeroDataBox mapping, METAR, search)
npm run typecheck
npm run lint
```

Adding a region: add an entry to `REGIONS` in `src/lib/regions.ts` (list of ISO country codes). Adding an aircraft type: add it to `AIRCRAFT_TYPES` and a group in `src/lib/aircraft.ts`.
