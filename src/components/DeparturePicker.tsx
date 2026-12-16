"use client";

import { Check, ChevronDown, Globe2, PlaneLanding, PlaneTakeoff, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Airport } from "@/lib/types";
import { useLocalStorage } from "./useLocalStorage";

// Keep the full airport catalogue on the server.
const hubs: Airport[] = [
  { icao: "EGLL", iata: "LHR", city: "London", name: "London Heathrow Airport", country: "GB", type: "L", lat: 51.4707, lon: -0.4599 },
  { icao: "KJFK", iata: "JFK", city: "New York", name: "John F. Kennedy International Airport", country: "US", type: "L", lat: 40.6394, lon: -73.7793 },
  { icao: "KLAX", iata: "LAX", city: "Los Angeles", name: "Los Angeles International Airport", country: "US", type: "L", lat: 33.9425, lon: -118.408 },
  { icao: "EHAM", iata: "AMS", city: "Amsterdam", name: "Amsterdam Airport Schiphol", country: "NL", type: "L", lat: 52.3086, lon: 4.7639 },
  { icao: "OMDB", iata: "DXB", city: "Dubai", name: "Dubai International Airport", country: "AE", type: "L", lat: 25.2498, lon: 55.371 },
  { icao: "RJTT", iata: "HND", city: "Tokyo", name: "Tokyo Haneda International Airport", country: "JP", type: "L", lat: 35.5497, lon: 139.787 },
];
export const DEFAULT_AIRPORT = hubs[0];
const empty: Airport[] = [];

export function AirportPicker({ selected, onSelect, arrival = false }: {
  selected: Airport | null;
  onSelect: (airport: Airport | null) => void;
  arrival?: boolean;
}) {
  const id = useId();
  const label = arrival ? "Arrival" : "Departure";
  const Icon = arrival ? PlaneLanding : PlaneTakeoff;
  const [recents, setRecents] = useLocalStorage("sf.airports", empty);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [found, setFound] = useState<{ query: string; airports: Airport[]; failed?: boolean }>();
  const [active, setActive] = useState(0);
  const field = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const query = input.trim().toLowerCase();
  const defaults = [...recents, ...hubs.filter((a) => !recents.some((r) => r.icao === a.icao))].slice(0, 6);
  const airports = !query ? defaults : found?.query === query ? found.airports : [];
  const options = arrival && !query ? [null, ...airports] : airports;
  const index = Math.min(active, options.length - 1);

  useEffect(() => {
    if (!open || query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/airports?q=' + encodeURIComponent(query), { signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setFound({ query, airports: data.airports });
      } catch {
        if (!controller.signal.aborted) setFound({ query, airports: [], failed: true });
      }
    }, 140);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!field.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function choose(a: Airport | null) {
    onSelect(a);
    if (a) setRecents([a, ...recents.filter((r) => r.icao !== a.icao)].slice(0, 4));
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className={'finder-field ' + (arrival ? 'arriving' : 'departing')} ref={field}>
      <label htmlFor={id}>{label}</label>
      <button className="finder-input" ref={trigger} id={id} type="button" aria-expanded={open} aria-haspopup="listbox"
        onClick={() => { setInput(""); setActive(0); setOpen(!open); }}>
        <Icon size={21} />
        {selected ? <><b>{selected.icao}</b><span>{selected.icao === "EGLL" ? "Heathrow" : selected.city || selected.name}</span></> : "Anywhere"}
        <ChevronDown className="chevron" size={16} />
      </button>
      {open && (
        <div className="airport-popover">
          <div className="airport-input">
            <Search size={18} />
            <input autoFocus aria-label={label + ' airport'} placeholder="ICAO, IATA, city or airport" role="combobox"
              aria-expanded aria-controls={id + "-list"} aria-autocomplete="list" autoComplete="off"
              aria-activedescendant={index >= 0 ? id + "-" + index : undefined}
              value={input} onChange={(e) => { setInput(e.target.value); setActive(0); }}
              onKeyDown={(e) => {
                if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); }
                if (e.key === "Enter" && index >= 0) { e.preventDefault(); choose(options[index]); }
                if (["ArrowDown", "ArrowUp"].includes(e.key) && options.length) {
                  e.preventDefault();
                  const next = (index + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
                  setActive(next);
                  document.getElementById(id + "-" + next)?.scrollIntoView({ block: "nearest" });
                }
              }} />
            {input && <button className="icon-btn" type="button" onClick={() => { setInput(""); setActive(0); field.current?.querySelector("input")?.focus(); }} aria-label="Clear search"><X size={16} /></button>}
          </div>
          {options.length === 0 && <p className="muted small" role="status">{query.length < 2 ? "Enter at least two characters" :
            found?.query !== query ? "Searching…" : found.failed ? "Airport search unavailable. Try again." : "No airports found"}</p>}
          <div role="listbox" aria-label={label + " airports"} id={id + "-list"}>
            {options.map((a, i) => (
              <button type="button" key={a?.icao ?? 'any'} role="option" aria-selected={a?.icao === selected?.icao}
                id={id + "-" + i} tabIndex={-1} data-active={index === i} onPointerMove={() => setActive(i)} onClick={() => choose(a)}>
                {a ? <><b>{a.icao}</b><span>{a.city || a.name} · {a.country}<small>{a.name}{a.iata && ' (' + a.iata + ')'}</small></span></> : <><Globe2 size={18} /> Anywhere</>}
                {a?.icao === selected?.icao && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
