"use client";

import { useState } from "react";
import { AIRCRAFT_GROUPS, AIRCRAFT_TYPES } from "@/lib/aircraft";
import { useLocalStorage } from "./useLocalStorage";

interface Preset {
  id: string;
  name: string;
  types: string[];
}

const PRESETS_KEY = "sf.presets";
const NO_PRESETS: Preset[] = [];

export function AircraftPicker({ selected, onChange }: { selected: string[]; onChange: (types: string[]) => void }) {
  const [presets, setPresets] = useLocalStorage<Preset[]>(PRESETS_KEY, NO_PRESETS);
  const [name, setName] = useState("");
  const sel = new Set(selected);

  const toggle = (code: string) => onChange(AIRCRAFT_TYPES.map((t) => t.code).filter((c) => (c === code ? !sel.has(c) : sel.has(c))));

  const groupState = (codes: string[]) => (codes.every((c) => sel.has(c)) ? "all" : codes.some((c) => sel.has(c)) ? "some" : "none");

  const toggleGroup = (codes: string[]) => {
    const next = new Set(sel);
    const all = codes.every((c) => next.has(c));
    for (const c of codes) {
      if (all) next.delete(c);
      else next.add(c);
    }
    onChange(AIRCRAFT_TYPES.map((t) => t.code).filter((c) => next.has(c)));
  };

  const savePreset = () => {
    const trimmed = name.trim();
    if (!trimmed || !selected.length) return;
    const existing = presets.find((p) => p.name.toLowerCase() === trimmed.toLowerCase());
    const preset: Preset = { id: existing?.id ?? crypto.randomUUID(), name: trimmed, types: selected };
    setPresets([...presets.filter((p) => p.id !== preset.id), preset]);
    setName("");
  };

  return (
    <div className="stack">
      {presets.length > 0 && (
        <div className="stack tight">
          <h3 className="label">Your presets</h3>
          <div className="chips">
            {presets.map((p) => (
              <span key={p.id} className="chip preset">
                <button type="button" onClick={() => onChange(p.types)} title={p.types.join(", ")}>
                  {p.name}
                </button>
                <button
                  type="button"
                  className="chip-x"
                  aria-label={`Delete preset ${p.name}`}
                  onClick={() => setPresets(presets.filter((x) => x.id !== p.id))}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="stack tight">
        <h3 className="label">Groups</h3>
        <div className="chips">
          {AIRCRAFT_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`chip ${groupState(g.codes)}`}
              aria-pressed={groupState(g.codes) === "all"}
              onClick={() => toggleGroup(g.codes)}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      <div className="stack tight">
        <h3 className="label">Individual types</h3>
        <div className="chips">
          {AIRCRAFT_TYPES.map((t) => (
            <button
              key={t.code}
              type="button"
              className={`chip ${sel.has(t.code) ? "all" : "none"}`}
              aria-pressed={sel.has(t.code)}
              title={t.name}
              onClick={() => toggle(t.code)}
            >
              {t.code}
            </button>
          ))}
        </div>
      </div>

      <div className="row preset-save">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), savePreset())}
          placeholder="Save this selection as a preset…"
          aria-label="Preset name"
          maxLength={40}
        />
        <button type="button" className="btn" onClick={savePreset} disabled={!name.trim() || !selected.length}>
          Save preset
        </button>
        {selected.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => onChange([])}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
