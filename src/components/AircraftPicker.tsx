"use client";

import { ChevronDown, X } from "lucide-react";
import { useId, useState } from "react";
import { AIRCRAFT_GROUPS, AIRCRAFT_TYPES, getAircraftType } from "@/lib/aircraft";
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
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();
  const sel = new Set(selected);

  function setVariants(codes: string[], keep: boolean) {
    const next = new Set(sel);
    for (const c of codes) {
      if (keep) next.add(c);
      else next.delete(c);
    }
    onChange(AIRCRAFT_TYPES.filter((t) => next.has(t.code)).map((t) => t.code));
  }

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
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="stack tight">
        <h3 className="label">Families</h3>
        <div className="aircraft-list">
          {AIRCRAFT_GROUPS.map((group) => {
            const expanded = open === group.id;
            const count = group.codes.filter((code) => sel.has(code)).length;
            const panelId = id + "-" + group.id;
            return (
              <div className="aircraft-family" key={group.id}>
                <button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => {
                  setOpen(expanded ? null : group.id);
                  if (!expanded && count === 0) setVariants(group.codes, true);
                }}>
                  {group.name}
                  <span>{count > 0 && `${count}/${group.codes.length} selected`}</span>
                  <ChevronDown size={17} aria-hidden="true" />
                </button>
                <div id={panelId} className="aircraft-variants" role="group" aria-label={group.name} hidden={!expanded}>
                  {expanded && <>
                    {group.codes.length > 1 && (
                      <button className="aircraft-select-all" type="button" onClick={() => setVariants(group.codes, count !== group.codes.length)}>
                        {count === group.codes.length ? "Deselect family" : "Select entire family"}
                      </button>
                    )}
                    {group.codes.map((code) => (
                      <label key={code}>
                        <input type="checkbox" checked={sel.has(code)} onChange={(e) => setVariants([code], e.target.checked)} />
                        <span>{getAircraftType(code)?.name ?? code}</span>
                        <b>{code}</b>
                      </label>
                    ))}
                  </>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="row preset-save">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), savePreset())}
          placeholder="Preset name"
          aria-label="Preset name"
          maxLength={40}
        />
        <button type="button" className="btn" onClick={savePreset} disabled={!name.trim() || !selected.length}>
          Save preset
        </button>
      </div>
    </div>
  );
}
