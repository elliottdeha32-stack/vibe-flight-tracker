"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bookmark, BookOpenCheck, BookPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { AIRCRAFT_TYPES } from "@/lib/aircraft";
import type { Briefing } from "@/lib/briefing";
import type { Airport, Flight } from "@/lib/types";
import { Modal } from "./Modal";
import { useLocalStorage } from "./useLocalStorage";
import { createLogEntry, type LibraryEntry } from "./FlightLibraryModel";
import styles from "./FlightLibrary.module.css";

const empty: LibraryEntry[] = [];
const types = [...AIRCRAFT_TYPES].sort((a, b) => a.name.localeCompare(b.name, "en"));

export function useLibrary(logbook: boolean) {
  return useLocalStorage(logbook ? "sf.logbook" : "sf.savedFlights", empty);
}

interface FlightActionProps {
  flight: Flight;
  demo?: boolean;
  className?: string;
}

export function SaveFlight({ flight, demo = false, className = "" }: FlightActionProps) {
  const [bookmarks, update] = useLibrary(false);
  const saved = bookmarks.some(item => item.flight.id === flight.id);
  const label = saved ? "Remove from saved flights" : "Save flight";
  return (
    <button
      type="button" className={`${styles.icon} ${className}`} aria-pressed={saved}
      aria-label={`${label} · ${flight.number}`} title={label}
      onClick={() => update(saved
        ? bookmarks.filter(item => item.flight.id !== flight.id)
        : [{ flight, demo }, ...bookmarks])}
    >
      <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function LogFlight({ flight, demo = false, className = "", iconOnly }: FlightActionProps & { iconOnly?: boolean }) {
  return <LogAction entry={{ flight, demo }} className={className} iconOnly={iconOnly} />;
}

export function LogBriefing({ plan, className }: { plan: Briefing; className?: string }) {
  return <LogAction plan={plan} className={className} />;
}

function LogAction({ entry, plan, className = "", iconOnly }: {
  entry?: LibraryEntry;
  plan?: Briefing;
  className?: string;
  iconOnly?: boolean;
}) {
  const [logs] = useLibrary(true);
  const [open, setOpen] = useState(false);
  const id = plan ? `manual-plan-${plan.key}` : entry?.flight.id;
  const existing = logs.find(item => item.flight.id === id);
  const label = existing ? "Edit log entry" : "Log flight";
  const Icon = existing ? BookOpenCheck : BookPlus;
  return (
    <>
      <button
        type="button" className={`${iconOnly ? styles.icon : "btn"} ${className}`}
        aria-label={`${label} · ${entry?.flight.number ?? plan?.callsign ?? "SimBrief"}`} title={label}
        onClick={() => setOpen(true)}
      >
        <Icon size={17} />{!iconOnly && (existing ? "Logged" : label)}
      </button>
      {open && <LogDialog entry={existing ?? entry} plan={plan} editing={!!existing} onClose={() => setOpen(false)} />}
    </>
  );
}

async function resolveAirport(code: string, signal: AbortSignal) {
  const response = await fetch(`/api/airports?q=${encodeURIComponent(code)}`, { signal });
  if (!response.ok) throw new Error("Airport lookup failed. Try again.");
  const { airports }: { airports: Airport[] } = await response.json();
  const match = airports.find(a => a.icao === code) ?? airports.find(a => a.iata === code);
  if (!match) throw new Error(`Unknown airport “${code}”. Enter an ICAO or IATA code.`);
  return match;
}

export function LogDialog({ entry, plan, editing = false, onClose, onSaved }: {
  entry?: LibraryEntry;
  plan?: Briefing;
  editing?: boolean;
  onSaved?: () => void;
  onClose: () => void;
}) {
  const [logs, update] = useLibrary(true);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const flight = entry?.flight;
  const manual = !flight || flight.id.startsWith("manual-");
  const duration = flight?.blockMinutes ?? plan?.blockMinutes ?? 60;
  const preset = flight?.typeCandidates ? "" : flight?.aircraft.typeCode ?? plan?.type ?? "A320";
  const [type, setType] = useState(types.some(item => item.code === preset) || !preset ? preset : "other");
  const [departure] = useState(() => editing && flight
    ? flight.dep.scheduledUtc.slice(0, 16)
    : (plan?.departure ?? new Date(Date.now() - duration * 60_000).toISOString()).slice(0, 16));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    setBusy(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const details = {
        departure: field("departure"),
        minutes: Number(field("hours")) * 60 + Number(field("minutes")),
        registration: field("registration"),
        type: type === "other" ? field("otherType").toUpperCase() : type,
        notes: field("notes"),
      };
      let result: LibraryEntry;
      if (entry && !manual) {
        result = createLogEntry({ entry }, details);
      } else {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        const [from, to] = await Promise.all(["from", "to"].map(name => resolveAirport(field(name).toUpperCase(), signal)));
        if (controller.signal.aborted) return;
        result = createLogEntry({
          id: flight?.id ?? (plan ? `manual-plan-${plan.key}` : `manual-${Date.now()}`),
          from, to, callsign: field("callsign").toUpperCase(),
        }, details);
      }
      update([result, ...logs.filter(item => item.flight.id !== result.flight.id)]);
      onSaved?.();
      onClose();
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(reason instanceof Error && reason.name === "Error" ? reason.message : "Could not look up airports. Try again.");
      setBusy(false);
    }
  }

  if (removing && flight) {
    return (
      <Modal title="Delete log entry?" onClose={onClose}>
        <div className="stack">
          <p>Remove {flight.number} from {flight.dep.airport.icao} to {flight.arr.airport.icao} and its notes from this logbook?</p>
          <div className="row end">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className={`btn ${styles.remove}`} onClick={() => {
              update(logs.filter(item => item.flight.id !== flight.id));
              onClose();
            }}>Delete entry</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={editing ? "Edit log entry" : "Log a flight"} onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        {manual ? (
          <>
            {["from", "to"].map((name, i) => (
              <label key={name}>
                {i ? "Arrival" : "Departure"}
                <input name={name} defaultValue={(i ? flight?.arr : flight?.dep)?.airport.icao ?? (i ? plan?.destination : plan?.origin)?.icao}
                  placeholder="ICAO or IATA" pattern="[A-Za-z0-9]{3,4}" title="Enter an ICAO or IATA code" maxLength={4} required />
              </label>
            ))}
            <label>
              Callsign
              <input name="callsign" defaultValue={flight?.callsign ?? plan?.callsign} placeholder="BAW301"
                pattern="[A-Za-z0-9]{1,8}" title="Use up to eight letters or digits" maxLength={8} required />
            </label>
          </>
        ) : (
          <strong className={styles.full}>
            {flight.number} · {flight.dep.airport.icao} → {flight.arr.airport.icao}{entry?.demo && " · Demo"}
          </strong>
        )}
        <label>
          Registration
          <input name="registration" defaultValue={flight?.aircraft.reg ?? plan?.registration} placeholder="Optional" maxLength={10}
            pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)?" title="Use letters, digits and at most one hyphen" />
        </label>
        <label className={manual ? styles.full : ""}>
          Aircraft
          <select name="type" value={type} onChange={event => setType(event.target.value)} required>
            <option value="" disabled>Choose variant</option>
            <option value="other">Other aircraft…</option>
            {types.map(type => <option key={type.code} value={type.code}>{type.code} · {type.name}</option>)}
          </select>
        </label>
        {type === "other" && <label className={styles.full}>Aircraft type (ICAO)
          <input name="otherType" defaultValue={types.some(item => item.code === preset) ? "" : preset} placeholder="C172"
            pattern="[A-Za-z0-9]{2,4}" title="Use two to four letters or digits" maxLength={4} required />
        </label>}
        <label className={styles.full}>Departure (UTC)
          <input type="datetime-local" name="departure" defaultValue={departure} required />
        </label>
        <label>Block hours<input type="number" name="hours" defaultValue={Math.floor(duration / 60)} min={0} max={24} required /></label>
        <label>Minutes<input type="number" name="minutes" defaultValue={duration % 60} min={0} max={59} required /></label>
        <label className={styles.full}>Notes
          <textarea name="notes" defaultValue={entry?.notes} placeholder="Weather, approach, landing…" maxLength={1200} rows={3} />
        </label>
        {error && <div role="alert" className={`error ${styles.full}`}>{error}</div>}
        <div className={`row end ${styles.full}`}>
          {editing && <button type="button" className={`btn ${styles.remove}`} onClick={() => setRemoving(true)} disabled={busy}>
            <Trash2 size={16}/> Delete
          </button>}
          <button type="submit" className="btn primary" disabled={busy}>
            {editing ? <Pencil size={16}/> : <Plus size={16}/>}
            {busy ? "Saving…" : editing ? "Save changes" : "Add to logbook"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
