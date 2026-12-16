"use client";

import { Check, Copy, ExternalLink, Plane, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { AIRCRAFT_TYPES, getAircraftType } from "@/lib/aircraft";
import { formatUtcDate, formatUtcTime } from "@/lib/format";
import { formatDuration } from "@/lib/query";
import {
  DEFAULT_LEAD_MINUTES,
  buildSimbriefExport,
  dispatchDetails,
  dispatchErrors,
  parseDepartureUtc,
  resolveDeparture,
  type DateMode,
  type DispatchDetails,
} from "@/lib/simbrief";
import type { Flight } from "@/lib/types";
import { Modal } from "./Modal";
import styles from "./ExportDialog.module.css";

const schedules = [
  ["soon", `In ${DEFAULT_LEAD_MINUTES} min`],
  ["original", "Original"],
  ["custom", "Custom"],
] as const;

const fields = [
  ["airline", "Airline"],
  ["fltnum", "Flight no."],
  ["callsign", "Callsign"],
  ["reg", "Registration"],
] as const;

function timestamp(date: Date | null) {
  if (!date) return "—";
  const iso = date.toISOString();
  return `${formatUtcDate(iso)} · ${formatUtcTime(iso)}`;
}

function DispatchActions({ url }: { url?: string }) {
  const [feedback, setFeedback] = useState<"copied" | "manual" | null>(null);

  useEffect(() => {
    if (feedback !== "copied") return;
    const timer = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return (
    <div>
      <div className={styles.actions}>
        <button type="button" className="btn" onClick={copy} disabled={!url} aria-live="polite">
          {feedback === "copied" ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy link</>}
        </button>
        {url ? (
          <a className="btn primary" href={url} target="_blank" rel="noopener noreferrer">
            Open in SimBrief <ExternalLink size={16} />
          </a>
        ) : (
          <button type="button" className="btn primary" disabled>Open in SimBrief <ExternalLink size={16} /></button>
        )}
      </div>
      {feedback === "manual" && (
        <label className={styles.manual}>
          Select and copy the dispatch link
          <input value={url} readOnly onFocus={(event) => event.target.select()} />
        </label>
      )}
    </div>
  );
}

export function ExportDialog({ flight, onClose, direct = false }: { flight: Flight; onClose: () => void; direct?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [mode, setMode] = useState<DateMode | "custom">("soon");
  const [custom, setCustom] = useState(() => {
    const iso = resolveDeparture(flight.dep.scheduledUtc, "soon", now).toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
  });
  const [typeCode, setTypeCode] = useState(flight.typeCandidates?.length ? "" : flight.aircraft.typeCode);
  const [edits, setEdits] = useState<Partial<DispatchDetails>>({});

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const details = dispatchDetails(flight, edits);
  const errors = dispatchErrors(details);
  const departure = mode === "custom"
    ? parseDepartureUtc(custom.date, custom.time)
    : resolveDeparture(flight.dep.scheduledUtc, mode, now);
  const arrival = departure && new Date(departure.getTime() + flight.blockMinutes * 60_000);
  const validType = /^[A-Z0-9]{2,4}$/.test(typeCode);
  const url = validType && departure && !Object.keys(errors).length
    ? buildSimbriefExport(flight, { departureUtc: departure, typeCode, edits }).url
    : undefined;

  return (
    <Modal title={direct ? "Plan in SimBrief" : "Export to SimBrief"} onClose={onClose}>
      <div className={styles.content}>
        <div className={styles.preview}>
          <div className={styles.route}>
            <div role="group" aria-label="Departure">
              <strong>{flight.dep.airport.icao}</strong>
              <span>{timestamp(departure)}</span>
            </div>
            <div className={styles.track}>
              <div><Plane size={18} aria-hidden="true" /></div>
              <span>{direct ? flight.distanceNm + " nm" : (flight.blockEstimated ? "Est. " : "") + formatDuration(flight.blockMinutes)}</span>
            </div>
            <div role="group" aria-label="Arrival">
              <strong>{flight.arr.airport.icao}</strong>
              <span>{direct ? "Arrival" : timestamp(arrival)}</span>
            </div>
          </div>
          {direct ? <div className={styles.caption}>SimBrief will calculate your route and flight time.</div> : <div className={styles.caption}>
            {details.airline === (flight.airline.icao || flight.airline.iata) ? flight.airline.name : details.airline}
            {details.fltnum && ` ${details.fltnum}`}
            {typeCode && (details.airline || details.fltnum) && " · "}
            {getAircraftType(typeCode)?.name ?? typeCode}
          </div>}
        </div>

        {direct && (
          <label>
            Aircraft ICAO type
            <input list="dispatch-types" required maxLength={4} value={typeCode} placeholder="e.g. A320, B738 or C172"
              onChange={(e) => setTypeCode(e.target.value.toUpperCase())} aria-invalid={!!typeCode && !validType} />
            <datalist id="dispatch-types">
              {AIRCRAFT_TYPES.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
            </datalist>
            {!!typeCode && !validType && <span className={styles.error}>Enter 2–4 letters or digits.</span>}
          </label>
        )}

        {!!flight.typeCandidates?.length && (
          <label>
            Aircraft variant
            <select value={typeCode} required onChange={(e) => setTypeCode(e.target.value)}>
              <option value="" disabled>Variant unverified · Choose a type</option>
              {flight.typeCandidates.map((code) => (
                <option key={code} value={code}>{code} · {getAircraftType(code)?.name ?? code}</option>
              ))}
            </select>
          </label>
        )}

        <fieldset>
          <legend>Departure time (UTC)</legend>
          <div className={styles.switch}>
            {schedules.filter(([value]) => !direct || value !== "original").map(([value, name]) => (
              <label key={value}>
                <input type="radio" name="dateMode" checked={mode === value} onChange={() => setMode(value)} />
                {name}
              </label>
            ))}
          </div>
          {mode === "custom" && (
            <div className={styles.custom}>
              <label>
                Date (UTC)
                <input type="date" min="2000-01-01" max="2099-12-31" required value={custom.date}
                  onChange={(e) => setCustom({ ...custom, date: e.target.value })} />
              </label>
              <label>
                Time (UTC)
                <input type="time" required value={custom.time}
                  onChange={(e) => setCustom({ ...custom, time: e.target.value })} />
              </label>
            </div>
          )}
          {!departure && <p className={styles.error} role="alert">Enter a valid UTC time and a date from 2000 to 2099.</p>}
          {departure && departure < now && (
            <p className={styles.warning}>This departure is in the past. SimBrief may require a later time.</p>
          )}
        </fieldset>

        <div>
          <div className={styles.detailHead}>
            <strong>Flight details</strong>
            <button type="button" onClick={() => setEdits({})} disabled={!Object.keys(edits).length}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
          <div className={styles.fields}>
            {fields.map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  autoComplete="off"
                  inputMode={name === "fltnum" ? "numeric" : "text"}
                  spellCheck={false}
                  value={details[name]}
                  placeholder="Optional"
                  aria-invalid={!!errors[name]}
                  onChange={(e) => setEdits({ ...edits, [name]: e.target.value.toUpperCase() })}
                />
                {errors[name] && <span className={styles.error}>{errors[name]}</span>}
              </label>
            ))}
          </div>
        </div>

        <p className="muted small">SimBrief opens in a new tab using the account signed in there. Review your route, weights and fuel before generating the plan.</p>
        <DispatchActions key={url} url={url} />
      </div>
    </Modal>
  );
}
