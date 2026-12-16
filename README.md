# Simple Flights

A flight simulator companion for finding routes, sending flights to SimBrief, reviewing an operational flight plan (OFP) and logging simulator time. For simulation use only.

## Plan a flight

1. **Explore** starts at Heathrow with a 1–4 hour duration range. Change airports by city, airport name, ICAO or IATA code. Pick types, aircraft families or saved presets. Search for airlines by name or enter ICAO codes. Leaving either filter empty includes all options.
2. **Search flights** finds recent departures. The search URL includes your filters, so you can share it. Narrow the results, sort or shuffle them, check METARs, or select a destination on the map. The map shows great-circle paths for the current page. SimBrief calculates the actual plan.
3. **Plan directly** appears when you choose an arrival. Use it to dispatch any airport pair without a schedule lookup. You can enter an ICAO aircraft type outside the search catalog.
4. **Surprise me** opens a random featured route when the arrival is set to Anywhere. Featured times are approximate. Live departures depend on the selected time window.
5. **Saved** keeps bookmarked flights ready for dispatch. **Logbook** records flights from search, saved flights, imported plans or manual entries. Edit UTC times, aircraft and notes. Filter to see totals and export matching entries to CSV.

## Run it

```bash
npm ci
cp .env.example .env.local   # optional: add RAPIDAPI_KEY
npm run dev                   # http://localhost:3000
```

Use Node 24 for development. The app runs in demo mode with no credentials. Searches, presets, bookmarks, log entries, pilot identifier, checklists and notes stay in browser storage on that device. Clearing site data removes them. Export the logbook before clearing your browser.

## Flight data

| Mode | When | Notes |
| --- | --- | --- |
| **AeroDataBox** (live) | `RAPIDAPI_KEY` is set | Last 12 h or 24 h of departures from the chosen airport via the [RapidAPI listing](https://rapid.aerodatabox.com/). Registration, gate and terminal appear when AeroDataBox has them. |
| **Demo** | no key | Generated departures with simulated flight numbers, schedules and registrations. Results are labeled as demo data. Weather, photos and SimBrief require internet access. |

- The free RapidAPI plan allows roughly 400 API units a month (one airport lookup costs a couple), so searches are cached. Watch your usage on RapidAPI.
- Flights older than 5 years are never shown (`MAX_AGE_DAYS` in `src/lib/search.ts`).
- Duration is the scheduled block time (arrival − departure); if the arrival time is missing it is estimated from distance and marked "est.".
- The AeroDataBox endpoint returns at most 12 hours per call, so a 12 h search is one API call and a 24 h search is two (the last 12 h, then the 12 h before). Each 12-hour block is cached per airport for 60 minutes, so a 24 h search right after a 12 h one at the same airport only costs one extra call.
- Aircraft models from AeroDataBox are mapped to ICAO/SimBrief type codes in `src/lib/aircraft.ts`; flights with unrecognised models are skipped.
- **Variant accuracy (ceo vs neo, 777-300 vs 300ER, …):** the feed's model text is unreliable (a neo is often reported as plain "Airbus A320", and occasionally the reverse). Every flight is therefore checked against a bundled airframe database (`data/airframes.json`, built from the [OpenSky aircraft database](https://opensky-network.org/data/aircraft) by `npm run build:airframes`), looked up by registration, then Mode-S hex. The airframe's real type wins. If a generic model can't be verified (no registration/hex, or an airframe not in the database) the flight is only shown when *all* possible variants are selected, labelled "variant unverified", and the export dialog asks which variant to plan with. Re-run the script occasionally to pick up new airframes.

## Other data sources

- **Map** uses bundled Natural Earth geographic outlines via [world-atlas](https://github.com/topojson/world-atlas), loaded on demand. No tile server or key is needed.
- **Explore artwork** uses generated illustrations of an airliner and nine destinations, served locally as WebP files.

- **Weather**: [aviationweather.gov](https://aviationweather.gov/data/api/) METARs, cached 5 minutes. Airport dots: green VFR, blue MVFR, red IFR, magenta LIFR, grey no METAR.
- **Photos**: [Planespotters.net](https://www.planespotters.net/photo/api) by registration (credited and linked). JetPhotos has no public API. When an airframe has no photo, a representative photo of the type from its Wikipedia article is shown, labelled "Reference image".
- **Airports**: [OurAirports](https://ourairports.com/data/) (public domain), committed as `data/airports.json`. Regenerate with `npm run build:airports`.

## SimBrief dispatch and briefing

The export dialog lets you edit the airline, flight number, callsign and registration, then copy a link or open `https://dispatch.simbrief.com/options/custom` with the flight prefilled:
`airline`, `fltnum`, `type`, `orig`, `dest`, `date` (DDMMMYY, UTC), `deph`/`depm` (UTC), `steh`/`stem` (scheduled block time, only when real), `reg`, `callsign`.

- The departure time sent defaults to **now + 45 minutes (UTC)**. You can also enter a custom UTC date and time or use the original schedule when available.
- Dispatch uses the active login at SimBrief. Linking your ID here is optional. Review the options and generate the plan in SimBrief.
- **Briefing** can import your latest generated OFP. Use Link SimBrief to save your Pilot ID or alias. The app sends this identifier to SimBrief’s public flight plan fetcher for validation and on explicit import. It never needs a password. If validation is unavailable, you may save the identifier unverified.
- Import displays available route, runways, schedule, fuel, weights, weather and a PDF link. The app does not cache the OFP on the server. Each plan has its own local preflight checklist and scratchpad. A general checklist and scratchpad work without linking.

## Development

```bash
npm test           # Vitest unit and API tests
npm run typecheck
npm run lint
npm run build
```

Adding an aircraft type: add it to `AIRCRAFT_TYPES` and a group in `src/lib/aircraft.ts`.
