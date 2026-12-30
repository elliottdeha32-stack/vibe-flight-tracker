"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronDown, Clock3, CloudSun, Plane } from "lucide-react";
import { getAircraftType } from "@/lib/aircraft";
import { formatLocalTime, formatUtcDate, formatUtcTime } from "@/lib/format";
import type { RouteGroup } from "@/lib/group";
import { formatDuration } from "@/lib/query";
import { cityLabel } from "@/lib/routeBrowser";
import type { Flight, MetarInfo } from "@/lib/types";
import { AircraftPhoto } from "./AircraftPhoto";
import { LogFlight, SaveFlight } from "./FlightLibrary";
import { Modal } from "./Modal";
import { WeatherReport, WxDot } from "./WxDot";
import styles from "./Results.module.css";

interface FlightActions {
  demo: boolean;
  onExport: (flight: Flight) => void;
}

function FlightRow({ flight, demo, onExport }: FlightActions & { flight: Flight }) {
  const { dep, aircraft, airline, typeCandidates } = flight;
  const type = typeCandidates ? undefined : getAircraftType(aircraft.typeCode);
  const localDep = formatLocalTime(dep.scheduledLocal);
  const gate = [dep.terminal && `T${dep.terminal}`, dep.gate && `Gate ${dep.gate}`].filter(Boolean).join(" · ");

  return (
    <div className={styles.option}>
      <AircraftPhoto reg={demo ? undefined : aircraft.reg} hex={demo ? undefined : aircraft.modeS} typeCode={type?.code} />
      <div className={styles.airline}>
        <strong>{flight.number} <span>{airline.icao}</span></strong>
        <span>{airline.name}</span>
        <span title={typeCandidates ? "Exact variant unverified" : type?.name ?? aircraft.model}>
          {typeCandidates?.join(" / ") ?? aircraft.typeCode} · {aircraft.reg || "No registration"}
        </span>
        {typeCandidates && <span className={styles.warning}>Variant unverified</span>}
      </div>
      <div className={styles.time}>
        <strong><Clock3 size={15} />{formatDuration(flight.blockMinutes)}</strong>
        {flight.blockEstimated && <span>Estimated</span>}
        <span>{formatUtcDate(dep.scheduledUtc)} {formatUtcTime(dep.scheduledUtc)}</span>
        {localDep && <span>{localDep} local</span>}
        {gate && <span>{gate}</span>}
      </div>
      <div className={styles.flightActions}>
        <SaveFlight flight={flight} demo={demo} />
        <LogFlight flight={flight} demo={demo} iconOnly />
        <button className="btn primary" onClick={() => onExport(flight)} aria-label={`Export ${flight.number} to SimBrief`}>
          SimBrief <ArrowUpRight size={16} />
        </button>
      </div>
    </div>
  );
}

export function RouteCard({ group, metars, onExport, demo, direct }: FlightActions & {
  group: RouteGroup;
  direct: boolean;
  metars: Record<string, MetarInfo> | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const [weather, setWeather] = useState(false);
  const { dep, arr, options } = group;
  const initialCount = direct ? 3 : 1;
  const shown = expanded ? options : options.slice(0, initialCount);
  const remaining = options.length - initialCount;

  return (
    <article
      id={`route-${group.id}`}
      tabIndex={-1}
      aria-label={`${dep.icao} to ${arr.icao}`}
      className={styles.card}
    >
      <div className={styles.ticket}>
        <div className={styles.route}>
          <div className={styles.airports}>
            <div title={dep.name}>
              <strong>{dep.icao}</strong>
              <span>{cityLabel(dep)}</span>
            </div>
            <div className={styles.path}>
              <div><Plane size={18} fill="currentColor" strokeWidth={1.2} /></div>
              <span>{group.distanceNm.toLocaleString("en-US")} nm</span>
              <span>{options.length.toLocaleString("en-US")} {options.length === 1 ? "flight" : "flights"}</span>
            </div>
            <div title={arr.name}>
              <strong>{arr.icao}</strong>
              <span>{cityLabel(arr)}</span>
            </div>
          </div>
          <button
            className={styles.weatherButton}
            aria-haspopup="dialog"
            aria-label={`METAR weather for ${dep.icao} and ${arr.icao}`}
            onClick={() => setWeather(true)}
          >
            <CloudSun size={15} /> METAR
            <WxDot icao={dep.icao} category={metars?.[dep.icao]?.category} />
            <WxDot icao={arr.icao} category={metars?.[arr.icao]?.category} />
          </button>
          {weather && (
            <Modal title="Airport weather" onClose={() => setWeather(false)}>
              <div className={styles.reports}>
                <WeatherReport airport={dep} metars={metars} />
                <WeatherReport airport={arr} metars={metars} />
                <span>METAR reports from Aviation Weather Center · Times in UTC</span>
              </div>
            </Modal>
          )}
        </div>
        <div>
          {shown.map((f) => <FlightRow key={f.id} flight={f} onExport={onExport} demo={demo} />)}
          {remaining > 0 && (
            <button className={styles.more} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              {expanded ? "Show fewer" : `Show ${remaining} more ${remaining === 1 ? "departure" : "departures"}`}
              <ChevronDown size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
