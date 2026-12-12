"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_DURATION, MIN_DURATION, toQuery } from "@/lib/query";
import type { Airport } from "@/lib/types";
import { AircraftPicker } from "./AircraftPicker";
import { DeparturePicker, type Departure } from "./DeparturePicker";
import { DurationSlider } from "./DurationSlider";
import { useHydrated, useLocalStorage } from "./useLocalStorage";

interface LastSearch {
  types: string[];
  min: number;
  max: number;
  airport?: Airport;
  region?: string;
}

const LAST_KEY = "sf.lastSearch";
const NONE = null;

export function SearchWizard() {
  const hydrated = useHydrated();
  const [last] = useLocalStorage<LastSearch | null>(LAST_KEY, NONE);
  // Remount once hydrated so the form starts from the user's previous search without an SSR mismatch.
  return <WizardForm key={hydrated ? "client" : "server"} initial={hydrated ? last : null} />;
}

function WizardForm({ initial }: { initial: LastSearch | null }) {
  const router = useRouter();
  const [, saveLast] = useLocalStorage<LastSearch | null>(LAST_KEY, NONE);
  const [types, setTypes] = useState<string[]>(initial?.types ?? []);
  const [min, setMin] = useState(initial?.min ?? 60);
  const [max, setMax] = useState(initial?.max ?? 240);
  const [departure, setDeparture] = useState<Departure>(
    initial?.airport
      ? { kind: "airport", airport: initial.airport }
      : initial?.region
        ? { kind: "region", region: initial.region }
        : null,
  );

  const ready = types.length > 0 && departure !== null;

  function search() {
    if (!ready || !departure) return;
    const airport = departure.kind === "airport" ? departure.airport : undefined;
    const region = departure.kind === "region" ? departure.region : undefined;
    saveLast({ types, min, max, airport, region });
    router.push(`/results?${toQuery({ types, minMinutes: min, maxMinutes: max >= MAX_DURATION ? 24 * 60 : max, airport: airport?.icao, region })}`);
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
          <span className="step">2</span> Flight duration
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
          <span className="step">3</span> Departure
        </h2>
        <DeparturePicker value={departure} onChange={setDeparture} />
      </section>

      <div className="row center">
        <button className="btn primary large" onClick={search} disabled={!ready}>
          Search flights
        </button>
      </div>
      {!ready && (
        <p className="muted center-text">
          {types.length === 0 ? "Choose at least one aircraft type" : "Choose a departure airport or region"} to search.
        </p>
      )}
    </div>
  );
}
