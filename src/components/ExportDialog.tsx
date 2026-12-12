"use client";

import { useState } from "react";
import { formatUtcDate, formatUtcTime } from "@/lib/format";
import { formatDuration } from "@/lib/query";
import { buildSimbriefExport, type DateMode } from "@/lib/simbrief";
import type { Flight } from "@/lib/types";
import { Modal } from "./Modal";
import { SimbriefLinkForm } from "./SimbriefLinkForm";
import { useSimbrief } from "./SimbriefProvider";
import { useLocalStorage } from "./useLocalStorage";

export function ExportDialog({ flight, onClose }: { flight: Flight; onClose: () => void }) {
  const { simbriefId } = useSimbrief();
  const [, setStoredId] = useLocalStorage<string | null>("sf.simbrief.id", null);
  const [dateMode, setDateMode] = useState<DateMode>("upcoming");
  const [opened, setOpened] = useState(false);

  if (!simbriefId) {
    return (
      <Modal title="Link SimBrief to export" onClose={onClose}>
        <SimbriefLinkForm current={null} onSave={setStoredId} onSkip={onClose} skipLabel="Cancel" />
      </Modal>
    );
  }

  const exported = buildSimbriefExport(flight, { dateMode });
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
            {dep.airport.icao} → {arr.airport.icao} · {flight.aircraft.typeCode}
            {flight.aircraft.reg ? ` · ${flight.aircraft.reg}` : ""}
          </div>
          <div className="muted">
            Departs {formatUtcDate(exported.departureUtc.toISOString())} {formatUtcTime(exported.departureUtc.toISOString())}
            {flight.blockEstimated ? "" : ` · scheduled ${formatDuration(flight.blockMinutes)}`}
          </div>
        </div>

        <fieldset className="stack tight">
          <legend className="label">Departure date</legend>
          <label className="radio">
            <input type="radio" name="dateMode" checked={dateMode === "upcoming"} onChange={() => setDateMode("upcoming")} />
            <span>
              Next {formatUtcTime(flight.dep.scheduledUtc)} departure <span className="muted">(recommended — this flight already happened)</span>
            </span>
          </label>
          <label className="radio">
            <input type="radio" name="dateMode" checked={dateMode === "original"} onChange={() => setDateMode("original")} />
            <span>
              Original date, {formatUtcDate(flight.dep.scheduledUtc)} <span className="muted">(SimBrief may not accept past dates)</span>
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
          <a
            className="btn primary"
            href={exported.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpened(true)}
          >
            Open in SimBrief ↗
          </a>
        </div>
        {opened && <p className="notice">Opened SimBrief in a new tab. If nothing happened, allow pop-ups for this site.</p>}
      </div>
    </Modal>
  );
}
