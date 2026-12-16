"use client";

import { ArrowLeftRight, Building2, ChevronDown, Dices, Plane, Search, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ALL_TYPES, MAX_DURATION, MIN_DURATION, toQuery } from "@/lib/query";
import { SEARCH_HOURS, type Airport, type Flight, type SearchHours } from "@/lib/types";
import { AIRCRAFT_GROUPS, getAircraftType } from "@/lib/aircraft";
import { AircraftPicker } from "./AircraftPicker";
import { AirlineFilter } from "./AirlineFilter";
import { AirportPicker, DEFAULT_AIRPORT } from "./DeparturePicker";
import { distanceNm } from "@/lib/geo";
import { ExportDialog } from "./ExportDialog";
import { DurationSlider } from "./DurationSlider";
import { Modal } from "./Modal";
import { useHydrated, useLocalStorage } from "./useLocalStorage";

export interface SearchSettings {
  types: string[];
  airlines?: string[];
  min: number;
  max: number;
  airport?: Airport;
  destination?: Airport;
  hours?: SearchHours;
}

const LAST_KEY = "sf.lastSearch";
const EMPTY: SearchSettings[] = [];

function typesLabel(types: string[]) {
  if (!types.length || types.length === ALL_TYPES.length) return "Any aircraft";
  if (types.length === 1) return getAircraftType(types[0])?.name ?? types[0];
  const group = AIRCRAFT_GROUPS.find((g) => g.codes.length === types.length && g.codes.every((c) => types.includes(c)));
  return group?.name || types.length + " aircraft types";
}

export function searchLink(s: SearchSettings) {
  return '/results?' + toQuery({
    types: s.types.length ? s.types : ALL_TYPES, airlines: s.airlines ?? [],
    minMinutes: s.min, maxMinutes: s.max >= MAX_DURATION ? 1440 : s.max,
    airport: (s.airport ?? DEFAULT_AIRPORT).icao, destination: s.destination?.icao, hours: s.hours ?? 12,
  });
}

export function SearchWizard({ surprise }: { surprise: string[] }) {
  const hydrated = useHydrated();
  const [last] = useLocalStorage<SearchSettings | null>(LAST_KEY, null);
  return <SearchForm key={hydrated ? "client" : "server"} initial={hydrated ? last : null} surprise={surprise} />;
}

export function useRecentSearches() {
  return useLocalStorage("sf.searches", EMPTY);
}

export function SearchForm({ initial, submitLabel = "Search flights", onSubmitted, surprise }: {
  initial: SearchSettings | null;
  submitLabel?: string;
  onSubmitted?: () => void;
  surprise?: string[];
}) {
  const router = useRouter();
  const [, saveLast] = useLocalStorage<SearchSettings | null>(LAST_KEY, null);
  const [history, setHistory] = useRecentSearches();
  const [types, setTypes] = useState(initial?.types.length === ALL_TYPES.length ? [] : initial?.types ?? []);
  const [airlines, setAirlines] = useState<string[]>(initial?.airlines ?? []);
  const [min, setMin] = useState(Math.max(MIN_DURATION, Math.min(initial?.min ?? 60, MAX_DURATION - 15)));
  const [max, setMax] = useState(Math.max(min + 15, Math.min(initial?.max ?? 240, MAX_DURATION)));
  const [airport, setAirport] = useState<Airport>(initial?.airport ?? DEFAULT_AIRPORT);
  const [arrival, setArrival] = useState<Airport | null>(initial?.destination ?? null);
  const [hours, setHours] = useState<SearchHours>(
    initial?.hours && SEARCH_HOURS.includes(initial.hours) ? initial.hours : SEARCH_HOURS[0],
  );
  const [picker, setPicker] = useState<"Aircraft" | "Airlines" | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [direct, setDirect] = useState<Flight | null>(null);
  const sameAirport = airport.icao === arrival?.icao;

  function planDirect() {
    if (!arrival || sameAirport) return;
    const typeCode = types.length === 1 ? types[0] : "";
    const icao = airlines.length === 1 ? airlines[0] : undefined;
    // A user-defined route has no published schedule. SimBrief calculates the block time.
    setDirect({
      id: "custom", number: "", airline: { name: icao ?? "", icao },
      aircraft: { typeCode, model: getAircraftType(typeCode)?.name ?? "" },
      dep: { airport, scheduledUtc: "" }, arr: { airport: arrival, scheduledUtc: "" },
      distanceNm: Math.round(distanceNm(airport.lat, airport.lon, arrival.lat, arrival.lon)),
      blockMinutes: 0, blockEstimated: true,
    });
  }

  function search() {
    if (sameAirport) return;
    const settings = { types, airlines, min, max, airport, destination: arrival ?? undefined, hours };
    const link = searchLink(settings);
    saveLast(settings);
    setHistory([settings, ...history.filter((s) => searchLink(s) !== link)].slice(0, 5));
    router.push(link);
    onSubmitted?.();
  }

  return (
    <div className="finder" role="search" aria-label="Flight search">
      <div className="finder-fields">
        <div className="airports">
          <AirportPicker selected={airport} onSelect={(a) => { if (a) setAirport(a); }} />
          <button type="button" className="swap" aria-label="Swap departure and arrival" title={arrival ? 'Swap airports' : 'Choose an arrival to swap airports'}
            disabled={!arrival} onClick={() => { if (arrival) { setAirport(arrival); setArrival(airport); } }}>
            <ArrowLeftRight size={17} />
          </button>
          <AirportPicker selected={arrival} onSelect={setArrival} arrival />
        </div>
        <div className="finder-field">
          <span id="aircraft-label">Aircraft</span>
          <button className="finder-input" aria-labelledby="aircraft-label aircraft-value" aria-haspopup="dialog" type="button" onClick={() => { setDraft(types); setPicker("Aircraft"); }}>
            <Plane size={20} /><span id="aircraft-value">{typesLabel(types)}</span><ChevronDown className="chevron" size={16} />
          </button>
        </div>
        <div className="finder-field">
          <span id="airline-label">Airline</span>
          <button className="finder-input" aria-labelledby="airline-label airline-value" aria-haspopup="dialog" type="button" onClick={() => { setDraft(airlines); setPicker("Airlines"); }}>
            <Building2 size={20} /><span id="airline-value">{airlines.length ? airlines.join(", ") : "Any airline"}</span><ChevronDown className="chevron" size={16} />
          </button>
        </div>
      </div>
      {sameAirport && <p className="error small" role="alert">Departure and arrival airports must differ.</p>}
      <div className="finder-options">
        <DurationSlider min={min} max={max} onChange={(a, b) => { setMin(a); setMax(b); }} />
        <div className="lookback">
          <span>Departed within</span>
          <div className="segmented" role="group" aria-label="Search window">
            {SEARCH_HOURS.map((h) => (
              <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)} title={h === 24 ? "Uses two 12-hour data requests" : undefined}>
                {h}h
              </button>
            ))}
          </div>
        </div>
        <div className="finder-actions">
          {arrival ? (
            <button type="button" className="btn surprise" disabled={sameAirport} title="Plan this route in SimBrief without a flight search" onClick={planDirect}>
              <Send size={18} />Plan directly
            </button>
          ) : surprise && <button type="button" className="btn surprise" title="Search a random featured route" onClick={() => router.push(surprise[Math.floor(Math.random() * surprise.length)])}>
            <Dices size={20} />Surprise me
          </button>}
          <button className="btn primary" type="button" onClick={search} disabled={sameAirport}><Search size={20} />{submitLabel}</button>
        </div>
      </div>
      {direct && <ExportDialog flight={direct} direct onClose={() => setDirect(null)} />}
      {picker && (
        <Modal title={picker} onClose={() => setPicker(null)}>
          {picker === "Aircraft" ? <AircraftPicker selected={draft} onChange={setDraft} /> : <AirlineFilter value={draft} onChange={setDraft} />}
          <div className="picker-actions row between">
            <button type="button" className="btn ghost" onClick={() => setDraft([])}>Clear selection</button>
            <button type="button" className="btn primary" onClick={() => {
              if (picker === "Aircraft") setTypes(draft);
              else setAirlines(draft);
              setPicker(null);
            }}>{draft.length ? 'Apply (' + draft.length + ')' : picker === "Aircraft" ? "Any aircraft" : "Any airline"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
