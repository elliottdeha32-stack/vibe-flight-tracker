"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_DURATION, MIN_DURATION, toQuery } from "@/lib/query";
import type { Airport } from "@/lib/types";
import { AircraftPicker } from "./AircraftPicker";
import { AirlineFilter } from "./AirlineFilter";
import { DeparturePicker, type Departure } from "./DeparturePicker";
import { DurationSlider } from "./DurationSlider";
import { useHydrated, useLocalStorage } from "./useLocalStorage";

export interface SearchSettings {
  types: string[];
  airlines?: string[];
  min: number;
  max: number;
  airport?: Airport;
  destination?: Airport;
  region?: string;
}

const LAST_KEY = "sf.lastSearch";
const NONE = null;

export function SearchWizard() {
  const hydrated = useHydrated();
  const [last] = useLocalStorage<SearchSettings | null>(LAST_KEY, NONE);
  // Remount once hydrated so the form starts from the user's previous search without an SSR mismatch.
  return <SearchForm key={hydrated ? "client" : "server"} initial={hydrated ? last : null} />;
}

/** The full search form: used on the home page and, prefilled, in the "Edit search" dropdown on the results page. */
export function SearchForm({
  initial,
  submitLabel = "Search flights",
  onSubmitted,
}: {
  initial: SearchSettings | null;
  submitLabel?: string;
  onSubmitted?: () => void;
}) {
  const router = useRouter();
  const [, saveLast] = useLocalStorage<SearchSettings | null>(LAST_KEY, NONE);
  const [types, setTypes] = useState<string[]>(initial?.types ?? []);
  const [airlines, setAirlines] = useState<string[]>(initial?.airlines ?? []);
  const [min, setMin] = useState(Math.min(initial?.min ?? 60, MAX_DURATION));
  const [max, setMax] = useState(Math.min(initial?.max ?? 240, MAX_DURATION));
  const [departure, setDeparture] = useState<Departure>(
    initial?.airport
      ? { kind: "airport", airport: initial.airport }
      : initial?.region
        ? { kind: "region", region: initial.region }
        : null,
  );

  const [arrival, setArrival] = useState<Airport | null>(initial?.destination ?? null);
  const sameAirport = departure?.kind === "airport" && arrival?.icao === departure.airport.icao;

  const ready = !sameAirport && types.length > 0 && departure !== null;

  function search() {
    if (!ready || !departure) return;
    const airport = departure.kind === "airport" ? departure.airport : undefined;
    const region = departure.kind === "region" ? departure.region : undefined;
    const destination = airport ? (arrival ?? undefined) : undefined;
    saveLast({ types, airlines, min, max, airport, destination, region });
    router.push(
      `/results?${toQuery({
        types,
        airlines,
        minMinutes: min,
        maxMinutes: max >= MAX_DURATION ? 24 * 60 : max,
        airport: airport?.icao,
        destination: destination?.icao,
        region,
      })}`,
    );
    onSubmitted?.();
  }

  return (
    <div className="wizard">
      <section className="card">
        <h2>
          <span className="step">1</span> Aircraft
        </h2>
        <p className="muted">Pick one or more types, or a whole family. Save selections you use often as presets.</p>
        <AircraftPicker selected={types} onChange={setTypes} />
      </section>

      <section className="card">
        <h2>
          <span className="step">2</span> Airlines <span className="optional">optional</span>
        </h2>
        <p className="muted">Only show flights operated by these airlines (ICAO codes). Leave empty for all airlines.</p>
        <AirlineFilter value={airlines} onChange={setAirlines} />
      </section>

      <section className="card">
        <h2>
          <span className="step">3</span> Flight duration
        </h2>
        <DurationSlider
          min={min}
          max={max}
          onChange={(a, b) => {
            setMin(Math.max(MIN_DURATION, a));
            setMax(Math.min(MAX_DURATION, b));
          }}
        />
      </section>

      <section className="card">
        <h2>
          <span className="step">4</span> Departure
        </h2>
        <DeparturePicker value={departure} onChange={setDeparture} arrival={arrival} onArrivalChange={setArrival} />
      </section>

      <div className="row center">
        <button className="btn primary large" onClick={search} disabled={!ready}>
          {submitLabel}
        </button>
      </div>
      {!ready && (
        <p className="muted center-text">
          {types.length === 0
            ? "Choose at least one aircraft type to search."
            : sameAirport
              ? "Departure and arrival airports must differ."
              : "Choose a departure airport or region to search."}
        </p>
      )}
    </div>
  );
}
