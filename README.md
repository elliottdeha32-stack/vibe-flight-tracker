# Simple Flights

Pick an aircraft (or a whole family), optionally airlines by ICAO code, a flight-duration range, a departure airport (optionally an arrival airport) and whether to look back 12 or 24 hours. Get a refreshable list of 10 routes, each with the recent flights (registrations) that operate it, with live METAR colouring, aircraft photos, and one-click export to SimBrief.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add RAPIDAPI_KEY
npm run dev                   # http://localhost:3000
```

## Flight data

| Mode | When | Notes |
| --- | --- | --- |
| **AeroDataBox** (live) | `RAPIDAPI_KEY` is set | Last 12 h or 24 h of departures from the chosen airport via the [RapidAPI listing](https://rapid.aerodatabox.com/). Registration, gate and terminal appear when AeroDataBox has them. |
| **Demo** | no key | Generated, plausible flights so the app is usable offline. The UI shows a "demo data" banner. |

- The free RapidAPI plan allows roughly 400 API units a month (one airport lookup costs a couple), so searches are cached. Watch your usage on RapidAPI.
- Flights older than 5 years are never shown (`MAX_AGE_DAYS` in `src/lib/search.ts`).
- Duration is the scheduled block time (arrival − departure); if the arrival time is missing it is estimated from distance and marked "est.".
- The AeroDataBox endpoint returns at most 12 hours per call, so a 12 h search is one API call and a 24 h search is two (the last 12 h, then the 12 h before). Each 12-hour block is cached per airport for 60 minutes, so a 24 h search right after a 12 h one at the same airport only costs one extra call.
- Aircraft models from AeroDataBox are mapped to ICAO/SimBrief type codes in `src/lib/aircraft.ts`; flights with unrecognised models are skipped.
- **Variant accuracy (ceo vs neo, 777-300 vs 300ER, …):** the feed's model text is unreliable (a neo is often reported as plain "Airbus A320", and occasionally the reverse). Every flight is therefore checked against a bundled airframe database (`data/airframes.json`, built from the [OpenSky aircraft database](https://opensky-network.org/data/aircraft) by `npm run build:airframes`), looked up by registration, then Mode-S hex. The airframe's real type wins. If a generic model can't be verified (no registration/hex, or an airframe not in the database) the flight is only shown when *all* possible variants are selected, labelled "variant unverified", and the export dialog asks which variant to plan with. Re-run the script occasionally to pick up new airframes.

## Other data sources

- **Weather**: [aviationweather.gov](https://aviationweather.gov/data/api/) METARs, cached 5 minutes. Airport dots: green VFR, blue MVFR, red IFR, magenta LIFR, grey no METAR.
- **Photos**: [Planespotters.net](https://www.planespotters.net/photo/api) by registration (credited and linked). JetPhotos has no public API. When an airframe has no photo, a representative photo of the type from its Wikipedia article is shown, labelled "Reference image".
- **Airports**: [OurAirports](https://ourairports.com/data/) (public domain), committed as `data/airports.json`. Regenerate with `npm run build:airports`.

## SimBrief export

"Export to SimBrief" opens `https://dispatch.simbrief.com/options/custom` with the flight prefilled:
`airline`, `fltnum`, `type`, `orig`, `dest`, `date` (DDMMMYY, UTC), `deph`/`depm` (UTC), `steh`/`stem` (scheduled block time, only when real), `reg`, `callsign`.

- The departure time sent defaults to **now + 45 minutes (UTC)**, leaving time to start the sim and preflight. "Original schedule" is available in the export dialog.
- SimBrief has no way to pass an account in that link: it uses whoever is logged in on simbrief.com. The Pilot ID / alias you link (first visit, or the account icon at top right) is verified against SimBrief and stored in your browser's localStorage only.

## Development

```bash
npm test           # unit tests (SimBrief URL, aircraft matching, AeroDataBox mapping, METAR, search)
npm run typecheck
npm run lint
```

Adding an aircraft type: add it to `AIRCRAFT_TYPES` and a group in `src/lib/aircraft.ts`.
