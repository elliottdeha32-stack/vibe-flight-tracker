"use client";

import { useEffect, useRef, useState } from "react";
import { REGIONS } from "@/lib/regions";
import type { Airport } from "@/lib/types";

export type Departure = { kind: "airport"; airport: Airport } | { kind: "region"; region: string } | null;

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
}: {
  value: Departure;
  onChange: (d: Departure) => void;
  arrival: Airport | null;
  onArrivalChange: (a: Airport | null) => void;
}) {
  const [mode, setMode] = useState<"airport" | "region">(value?.kind === "region" ? "region" : "airport");

  const switchMode = (next: "airport" | "region") => {
    setMode(next);
    if (value && value.kind !== next) onChange(null);
    if (next === "region") onArrivalChange(null);
  };

  return (
    <div className="stack">
      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "airport"} className={mode === "airport" ? "active" : ""} onClick={() => switchMode("airport")}>
          Specific airport
        </button>
        <button type="button" role="tab" aria-selected={mode === "region"} className={mode === "region" ? "active" : ""} onClick={() => switchMode("region")}>
          Region
        </button>
      </div>

      {mode === "airport" ? (
        <>
          <AirportSearch
            label="Departure airport"
            selected={value?.kind === "airport" ? value.airport : null}
            onSelect={(a) => onChange(a ? { kind: "airport", airport: a } : null)}
          />
          <p className="muted">
            Arrival airport <span className="optional">optional</span>: only show flights to this airport.
          </p>
          <AirportSearch label="Arrival airport" selected={arrival} onSelect={onArrivalChange} />
        </>
      ) : (
        <div className="chips">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`chip big ${value?.kind === "region" && value.region === r.id ? "all" : "none"}`}
              aria-pressed={value?.kind === "region" && value.region === r.id}
              onClick={() => onChange({ kind: "region", region: r.id })}
            >
              {r.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
