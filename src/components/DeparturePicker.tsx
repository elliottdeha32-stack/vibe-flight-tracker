"use client";

import { useEffect, useRef, useState } from "react";
import type { Airport } from "@/lib/types";

import { SEARCH_HOURS, type SearchHours } from "@/lib/types";

function AirportSearch({
  selected,
  onSelect,
  label,
}: {
  selected: Airport | null;
  onSelect: (a: Airport | null) => void;
  label: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Airport[]>([]);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/airports?q=${encodeURIComponent(q)}`);
        const data = (await res.json()) as { airports: Airport[] };
        if (id === seq.current) setResults(data.airports);
      } catch {
        if (id === seq.current) setResults([]);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const visible = query.trim().length >= 2 ? results : [];

  return (
        <div className="stack tight">
          {selected && (
            <div className="selected-airport">
              <strong>{selected.icao}</strong>
              {selected.iata && <span className="muted"> / {selected.iata}</span>} — {selected.name}
              <button type="button" className="chip-x" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onSelect(null)}>
                ✕
              </button>
            </div>
          )}
          <div className="autocomplete">
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              placeholder="Search by ICAO, IATA, city or name (e.g. EGLL, Heathrow)"
              aria-label={label}
              autoComplete="off"
            />
            {open && visible.length > 0 && (
              <ul className="suggestions" role="listbox">
                {visible.map((a) => (
                  <li key={a.icao} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelect(a);
                        setQuery("");
                        setOpen(false);
                      }}
                    >
                      <strong>{a.icao}</strong>
                      {a.iata && <span className="muted"> {a.iata}</span>} <span>{a.name}</span>
                      <span className="muted">
                        {" "}
                        · {a.city ? `${a.city}, ` : ""}
                        {a.country}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
  );
}

export function DeparturePicker({
  value,
  onChange,
  arrival,
  onArrivalChange,
  hours,
  onHoursChange,
}: {
  value: Airport | null;
  onChange: (a: Airport | null) => void;
  arrival: Airport | null;
  onArrivalChange: (a: Airport | null) => void;
  hours: SearchHours;
  onHoursChange: (h: SearchHours) => void;
}) {
  return (
    <div className="stack">
      <AirportSearch label="Departure airport" selected={value} onSelect={onChange} />
      <p className="muted">
        Arrival airport <span className="optional">optional</span>: only show flights to this airport.
      </p>
      <AirportSearch label="Arrival airport" selected={arrival} onSelect={onArrivalChange} />
      <p className="muted">Show flights that departed in the last:</p>
      <div className="segmented" role="radiogroup" aria-label="Search window">
        {SEARCH_HOURS.map((h) => (
          <button
            key={h}
            type="button"
            role="radio"
            aria-checked={hours === h}
            className={hours === h ? "active" : ""}
            onClick={() => onHoursChange(h)}
          >
            {h} hours
          </button>
        ))}
      </div>
      {hours > 12 && <p className="muted small">Looking back 24 hours uses twice the API calls of a 12-hour search.</p>}
    </div>
  );
}
