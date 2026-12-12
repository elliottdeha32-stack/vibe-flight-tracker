"use client";

import { formatAgo, formatLocalTime, formatUtcDate, formatUtcTime } from "@/lib/format";
import { formatDuration } from "@/lib/query";
import type { Flight, MetarInfo } from "@/lib/types";
import { AircraftPhoto } from "./AircraftPhoto";
import { WxDot } from "./WxDot";

export function FlightCard({
  flight,
  metars,
  selected,
  onSelect,
  onExport,
  photo = true,
}: {
  flight: Flight;
  metars: Record<string, MetarInfo>;
  selected?: boolean;
  onSelect?: () => void;
  onExport: () => void;
  photo?: boolean;
}) {
  const { dep, arr, aircraft, airline } = flight;
  const localDep = formatLocalTime(dep.scheduledLocal);
  const gate = [dep.terminal && `T${dep.terminal}`, dep.gate && `Gate ${dep.gate}`].filter(Boolean).join(" · ");

  return (
    <article className={`flight-card ${selected ? "selected" : ""}`} onClick={onSelect}>
      {photo && <AircraftPhoto reg={aircraft.reg} hex={aircraft.modeS} />}
      <div className="flight-body">
        <div className="flight-top">
          <strong>{airline.name}</strong>
          <span className="muted">{flight.number}</span>
        </div>
        <div className="route">
          <span className="airport-code">
            <WxDot category={metars[dep.airport.icao]?.category} icao={dep.airport.icao} /> {dep.airport.icao}
          </span>
          <span className="arrow" aria-hidden>
            →
          </span>
          <span className="airport-code">
            <WxDot category={metars[arr.airport.icao]?.category} icao={arr.airport.icao} /> {arr.airport.icao}
          </span>
        </div>
        <div className="muted small">
          {dep.airport.city ?? dep.airport.name} → {arr.airport.city ?? arr.airport.name}
        </div>
        <div className="meta">
          <span>
            {aircraft.typeCode}
            {aircraft.reg ? ` · ${aircraft.reg}` : ""}
          </span>
          <span>
            {formatUtcDate(dep.scheduledUtc)} {formatUtcTime(dep.scheduledUtc)}
            {localDep ? ` (${localDep} local)` : ""}
          </span>
          <span>
            {formatDuration(flight.blockMinutes)}
            {flight.blockEstimated ? " (est.)" : ""} · {flight.distanceNm} nm
          </span>
          {gate && <span>{gate}</span>}
          <span className="muted">{formatAgo(dep.scheduledUtc)}</span>
        </div>
      </div>
      <button
        className="btn primary"
        onClick={(e) => {
          e.stopPropagation();
          onExport();
        }}
      >
        Export to SimBrief
      </button>
    </article>
  );
}
