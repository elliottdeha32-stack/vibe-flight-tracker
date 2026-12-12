"use client";

import { useState } from "react";
import { formatAgo, formatLocalTime, formatUtcDate, formatUtcTime } from "@/lib/format";
import type { RouteGroup } from "@/lib/group";
import { formatDuration } from "@/lib/query";
import type { Flight, MetarInfo } from "@/lib/types";
import { AircraftPhoto } from "./AircraftPhoto";
import { WxDot } from "./WxDot";

const INITIAL_OPTIONS = 3;

function OptionRow({ flight, onExport }: { flight: Flight; onExport: () => void }) {
  const { dep, aircraft, airline } = flight;
  const localDep = formatLocalTime(dep.scheduledLocal);
  const gate = [dep.terminal && `T${dep.terminal}`, dep.gate && `Gate ${dep.gate}`].filter(Boolean).join(" · ");

  return (
    <div className="option">
      <AircraftPhoto reg={aircraft.reg} hex={aircraft.modeS} typeCode={aircraft.typeCode} />
      <div className="option-body">
        <div className="flight-top">
          <strong>{airline.name}</strong>
          <span className="muted">{flight.number}</span>
          {airline.icao && <span className="tag">{airline.icao}</span>}
        </div>
        <div className="reg">
          {aircraft.reg ?? <span className="muted">Registration unknown</span>}
          <span className="muted"> · {flight.typeCandidates ? flight.typeCandidates.join(" / ") : aircraft.typeCode}</span>
          {flight.typeCandidates && <span className="tag warn" title="The exact variant of this airframe couldn't be verified">variant unverified</span>}
        </div>
        <div className="meta">
          <span>
            {formatUtcDate(dep.scheduledUtc)} {formatUtcTime(dep.scheduledUtc)}
            {localDep ? ` (${localDep} local)` : ""}
          </span>
          <span>
            {formatDuration(flight.blockMinutes)}
            {flight.blockEstimated ? " (est.)" : ""}
          </span>
          {gate && <span>{gate}</span>}
          <span className="muted">{formatAgo(dep.scheduledUtc)}</span>
        </div>
      </div>
      <button className="btn primary" onClick={onExport}>
        Export to SimBrief
      </button>
    </div>
  );
}

export function RouteCard({
  group,
  metars,
  onExport,
}: {
  group: RouteGroup;
  metars: Record<string, MetarInfo>;
  onExport: (flight: Flight) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { dep, arr, options } = group;
  const shown = expanded ? options : options.slice(0, INITIAL_OPTIONS);
  const hidden = options.length - shown.length;

  return (
    <article className="route-card">
      <header className="route-head">
        <div className="route">
          <span className="airport-code">
            <WxDot category={metars[dep.icao]?.category} icao={dep.icao} /> {dep.icao}
          </span>
          <span className="arrow" aria-hidden>
            →
          </span>
          <span className="airport-code">
            <WxDot category={metars[arr.icao]?.category} icao={arr.icao} /> {arr.icao}
          </span>
        </div>
        <div className="muted small">
          {dep.city ?? dep.name} → {arr.city ?? arr.name} · {group.distanceNm} nm
          {options.length > 1 && ` · ${options.length} flights to choose from`}
        </div>
      </header>
      <div className="options">
        {shown.map((f) => (
          <OptionRow key={f.id} flight={f} onExport={() => onExport(f)} />
        ))}
      </div>
      {(hidden > 0 || expanded) && options.length > INITIAL_OPTIONS && (
        <button className="btn ghost small more" onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Show fewer" : `Show ${hidden} more`}
        </button>
      )}
    </article>
  );
}
