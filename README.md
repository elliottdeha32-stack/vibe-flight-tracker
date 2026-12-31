# Simple Flights

A flight simulator companion for finding routes, sending flights to SimBrief, reviewing an operational flight plan (OFP) and logging simulator time. For simulation use only.

## Plan a flight

1. **Explore** starts at Heathrow with a 1–4 hour duration range. The duration slider moves in one-hour steps. Find airports by city, airport name, ICAO or IATA code, or choose Anywhere for either airport. Open an aircraft family to select its variants, then uncheck any you want to omit. You can keep variants across multiple families or load a saved preset. Search for airlines by name or enter ICAO codes. Leaving either filter empty includes all options.
2. **Search flights** finds recent departures. The search URL includes your filters, so you can share it. Narrow the results, sort or shuffle them, check METARs, or select a destination on the map. The map shows great-circle paths for the current page. SimBrief calculates the actual plan.
3. **Surprise me** uses the aircraft filter to pick a flight between two randomly selected airports. **Another flight** keeps the exact aircraft type and looks for a different departure and arrival. If the live sample has too few confirmed matches, the app labels and shows simulated flights.
4. **Featured routes** rotate between hubs and regional airports such as Asturias and Fresno, with current METARs at the departure, arrival and selected stations near the route giving challenging conditions a higher chance of appearing. Featured durations are approximate.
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
- With Anywhere as the departure, live searches check the selected airport's arrivals or, when both airports are open, sample three departure airports. Refresh to check a new sample.
- Routes are ranked by their matching departures in the selected 12- or 24-hour window. The busiest routes appear first by default.
- Duration is the scheduled block time (arrival − departure); if the arrival time is missing it is estimated from distance and marked "est.".
- The AeroDataBox endpoint returns at most 12 hours per call, so a 12 h search is one API call and a 24 h search is two (the last 12 h, then the 12 h before). Each 12-hour block is cached per airport for 60 minutes, so a 24 h search right after a 12 h one at the same airport only costs one extra call.
- Aircraft models from AeroDataBox are mapped to ICAO/SimBrief type codes in `src/lib/aircraft.ts`; flights with unrecognised models are skipped.
- **Variant accuracy (ceo vs neo, NG vs MAX, 777-300 vs 300ER):** every flight is checked against a bundled airframe database (`data/airframes.json`, built from the [OpenSky aircraft database](https://opensky-network.org/data/aircraft) by `npm run build:airframes`), using the registration and then Mode-S hex. Labels like "Airbus A320" or "Boeing 737-800" can be ambiguous when there is no airframe match. When an explicit NG or MAX designator conflicts with the airframe database about the generation, both possibilities are kept. Unverified flights appear only when all possible variants are selected, and the export dialog asks which variant to plan with. Re-run the script occasionally to pick up new airframes.

## Other data sources

- **Map** uses bundled Natural Earth geographic outlines via [world-atlas](https://github.com/topojson/world-atlas), loaded on demand. No tile server or key is needed.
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
