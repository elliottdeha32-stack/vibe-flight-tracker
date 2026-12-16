"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { AIRLINES } from "@/lib/airlines";
import { parseAirlineCodes } from "@/lib/query";

export function AirlineFilter({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const [input, setInput] = useState("");
  const q = input.trim().toUpperCase();
  const matches = AIRLINES.filter((a) => a.icao !== "DMO" &&
    (a.icao.includes(q) || a.iata === q || a.name.toUpperCase().includes(q)));
  const codes = parseAirlineCodes(q);
  const allowCustom = codes.length > 0 && q.split(/[\s,]+/).every((c) => c.length === 3 && codes.includes(c))
    && !matches.some((a) => a.icao === q);
  function toggle(code: string) {
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);
    setInput("");
  }
  function add() {
    onChange([...new Set([...value, ...codes])]);
    setInput("");
  }
  return (
    <div className="stack">
      <input className="picker-query" type="search" value={input} placeholder="Airline name or ICAO codes, e.g. BAW, KLM"
        aria-label="Airline name or ICAO code" autoComplete="off" maxLength={100}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (allowCustom) add();
            else if (matches.length) toggle(matches[0].icao);
          }
        }} />
      {!!value.length && <div className="chips">{value.map((code) => (
        <button type="button" key={code} className="chip all" onClick={() => toggle(code)}>{code} <X size={14} /></button>
      ))}</div>}
      <div className="choice-list">
        {allowCustom && <button type="button" onClick={add}>Add {codes.join(", ")}</button>}
        {matches.map((a) => (
          <button type="button" key={a.icao} aria-pressed={value.includes(a.icao)} onClick={() => toggle(a.icao)}>
            <b>{a.icao}</b> {a.name}{value.includes(a.icao) && <Check size={17} />}
          </button>
        ))}
        {!matches.length && !allowCustom && <p className="muted small">No matches. Enter three-letter ICAO codes to add other airlines.</p>}
      </div>
    </div>
  );
}
