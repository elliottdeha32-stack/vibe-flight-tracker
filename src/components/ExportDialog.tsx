"use client";

import { useEffect, useState } from "react";
import { formatUtcDate, formatUtcTime } from "@/lib/format";
import { formatDuration } from "@/lib/query";
import { getAircraftType } from "@/lib/aircraft";
import { DEFAULT_LEAD_MINUTES, buildSimbriefExport, type DateMode } from "@/lib/simbrief";
import type { Flight } from "@/lib/types";
import { Modal } from "./Modal";
import { SimbriefLinkForm } from "./SimbriefLinkForm";
import { useSimbrief } from "./SimbriefProvider";
import { useLocalStorage } from "./useLocalStorage";

export function ExportDialog({ flight, onClose }: { flight: Flight; onClose: () => void }) {
  const { simbriefId } = useSimbrief();
  const [, setStoredId] = useLocalStorage<string | null>("sf.simbrief.id", null);
  const [dateMode, setDateMode] = useState<DateMode>("soon");
  const [opened, setOpened] = useState(false);
  const [chosenType, setChosenType] = useState(flight.typeCandidates?.[0] ?? flight.aircraft.typeCode);
  // Ticks so "now + 45 min" stays correct if the dialog is left open before clicking.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  if (!simbriefId) {
    return (
      <Modal title="Link SimBrief to export" onClose={onClose}>
        <SimbriefLinkForm current={null} onSave={setStoredId} onSkip={onClose} skipLabel="Cancel" />
      </Modal>
    );
  }

  const exported = buildSimbriefExport(flight, { dateMode, now, typeCode: chosenType });
  const depIso = exported.departureUtc.toISOString();
  const { dep, arr } = flight;

  return (
    <Modal title="Export to SimBrief" onClose={onClose}>
      <div className="stack">
        <div className="summary">
          <div>
            <strong>
              {flight.airline.name} {flight.number}
            </strong>
          </div>
          <div>
            {dep.airport.icao} → {arr.airport.icao} · {chosenType}
            {flight.aircraft.reg ? ` · ${flight.aircraft.reg}` : ""}
          </div>
          <div className="muted">
            Departs {formatUtcDate(depIso)} {formatUtcTime(depIso)}
            {flight.blockEstimated ? "" : ` · scheduled ${formatDuration(flight.blockMinutes)}`}
          </div>
        </div>

        {flight.typeCandidates && (
          <fieldset className="stack tight">
            <legend className="label">Aircraft variant</legend>
            <p className="notice">We couldn&apos;t verify which variant this airframe is. Choose the one you want to plan with.</p>
            {flight.typeCandidates.map((code) => (
              <label key={code} className="radio">
                <input type="radio" name="typeCode" checked={chosenType === code} onChange={() => setChosenType(code)} />
                <span>
                  {code} <span className="muted">({getAircraftType(code)?.name ?? code})</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="stack tight">
          <legend className="label">Departure time sent to SimBrief</legend>
          <label className="radio">
            <input type="radio" name="dateMode" checked={dateMode === "soon"} onChange={() => setDateMode("soon")} />
            <span>
              In {DEFAULT_LEAD_MINUTES} minutes <span className="muted">(time to start your sim and preflight)</span>
            </span>
          </label>
          <label className="radio">
            <input type="radio" name="dateMode" checked={dateMode === "original"} onChange={() => setDateMode("original")} />
            <span>
              Original schedule, {formatUtcDate(flight.dep.scheduledUtc)} {formatUtcTime(flight.dep.scheduledUtc)}{" "}
              <span className="muted">(SimBrief may not accept past dates)</span>
            </span>
          </label>
        </fieldset>

        <p className="muted small">
          This opens SimBrief&apos;s dispatch page in a new tab, using whichever SimBrief account you&apos;re logged into there. Linked account:{" "}
          <strong>{simbriefId}</strong>. Route, weights and fuel are chosen in SimBrief as usual.
        </p>

        <div className="row end">
          <button className="btn ghost" onClick={onClose}>
            Close
          </button>
          <a className="btn primary" href={exported.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
            Open in SimBrief ↗
          </a>
        </div>
        {opened && <p className="notice">Opened SimBrief in a new tab. If nothing happened, allow pop-ups for this site.</p>}
      </div>
    </Modal>
  );
}
