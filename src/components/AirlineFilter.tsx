"use client";

import { useState } from "react";
import { parseAirlineCodes } from "@/lib/query";

export function AirlineFilter({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function commit(text = draft) {
    const tokens = text.split(/[\s,]+/).filter(Boolean);
    if (!tokens.length) return;
    const bad = tokens.filter((t) => !/^[A-Za-z]{3}$/.test(t));
    if (bad.length) {
      setError(`"${bad[0]}" isn't a 3-letter ICAO airline code (e.g. BAW, DLH, UAL).`);
      return;
    }
    setError(null);
    onChange([...new Set([...value, ...parseAirlineCodes(text)])]);
    setDraft("");
  }

  return (
    <div className="stack tight">
      {value.length > 0 && (
        <div className="chips">
          {value.map((code) => (
            <span key={code} className="chip preset">
              <span className="chip-label">{code}</span>
              <button type="button" className="chip-x" aria-label={`Remove ${code}`} onClick={() => onChange(value.filter((c) => c !== code))}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="row preset-save">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value.toUpperCase());
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            }
          }}
          placeholder="ICAO code, e.g. BAW — add several if you like"
          aria-label="Airline ICAO code"
          autoComplete="off"
          maxLength={60}
        />
        <button type="button" className="btn" onClick={() => commit()} disabled={!draft.trim()}>
          Add
        </button>
        {value.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => onChange([])}>
            Clear
          </button>
        )}
      </div>
      {error && <p className="error small" role="alert">{error}</p>}
    </div>
  );
}
