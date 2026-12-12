"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { estimateDistanceNm, mulberry32, shuffle } from "@/lib/geo";
import { formatDuration, parseQuery } from "@/lib/query";
import { getRegion } from "@/lib/regions";
import type { Flight, FlightSearchResult, MetarInfo } from "@/lib/types";
import { ExportDialog } from "./ExportDialog";
import { FlightCard } from "./FlightCard";
import { WxLegend } from "./WxDot";

const FlightMap = dynamic(() => import("./FlightMap"), {
  ssr: false,
  loading: () => <div className="flight-map map-loading">Loading map…</div>,
});

const LIST_SIZE = 10;
const NO_METARS: Record<string, MetarInfo> = {};

type Loaded = { key: string; data?: FlightSearchResult; error?: string };

export function ResultsView() {
  const sp = useSearchParams();
  const parsed = useMemo(() => parseQuery(sp), [sp]);
  const queryString = sp.toString();

  const [nonce, setNonce] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [metarState, setMetarState] = useState<{ key: string; metars: Record<string, MetarInfo> } | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [exporting, setExporting] = useState<Flight | null>(null);

  const requestKey = `${queryString}#${nonce}`;

  useEffect(() => {
    if ("error" in parsed) return;
    let cancelled = false;
    fetch(`/api/flights?${queryString}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Flight search failed.");
        return body as FlightSearchResult;
      })
      .then((data) => !cancelled && setLoaded({ key: requestKey, data }))
      .catch((err: Error) => !cancelled && setLoaded({ key: requestKey, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [parsed, queryString, requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const data = current?.data;
  const flights = useMemo(() => data?.flights ?? [], [data]);

  const icaoKey = useMemo(() => {
    const ids = new Set<string>();
    for (const f of flights) {
      ids.add(f.dep.airport.icao);
      ids.add(f.arr.airport.icao);
    }
    return [...ids].sort().join(",");
  }, [flights]);

  useEffect(() => {
    if (!icaoKey) return;
    let cancelled = false;
    fetch(`/api/metar?ids=${icaoKey}`)
      .then((r) => r.json() as Promise<{ metars: Record<string, MetarInfo> }>)
      .then(({ metars }) => !cancelled && setMetarState({ key: icaoKey, metars }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [icaoKey]);

  const metars = metarState?.key === icaoKey ? metarState.metars : NO_METARS;

  const sample = useMemo(() => shuffle(flights, mulberry32(seed)).slice(0, LIST_SIZE), [flights, seed]);

  const selectedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  if ("error" in parsed) {
    return (
      <div className="container">
        <p className="error">{parsed.error}</p>
        <Link href="/" className="btn">
          Start a new search
        </Link>
      </div>
    );
  }

  const { params } = parsed;
  const origin = data?.origin;
  const regionName = params.region ? getRegion(params.region)?.name : undefined;
  const rangeNm = origin
    ? { min: estimateDistanceNm(params.minMinutes), max: Math.min(estimateDistanceNm(params.maxMinutes), 6500) }
    : undefined;

  const refresh = () => {
    if (flights.length > LIST_SIZE) setSeed(Math.floor(Math.random() * 2 ** 31));
    else setNonce((n) => n + 1);
  };

  return (
    <div className="results">
      <div className="results-bar">
        <div>
          <h1 className="results-title">
            {origin ? `${origin.city ?? origin.name} (${origin.icao})` : (regionName ?? "Flights")}
          </h1>
          <div className="muted small">
            {params.types.join(", ")} · {formatDuration(params.minMinutes)}–{formatDuration(params.maxMinutes)}
            {data && ` · ${flights.length} flight${flights.length === 1 ? "" : "s"}`}
          </div>
        </div>
        <div className="row">
          <div className="segmented" role="tablist">
            <button role="tab" aria-selected={view === "map"} className={view === "map" ? "active" : ""} onClick={() => setView("map")}>
              Map
            </button>
            <button role="tab" aria-selected={view === "list"} className={view === "list" ? "active" : ""} onClick={() => setView("list")}>
              Random 10
            </button>
          </div>
          <Link href="/" className="btn">
            Edit search
          </Link>
        </div>
      </div>

      {data?.source === "demo" && (
        <p className="notice banner">
          Showing <strong>demo data</strong>: these flights are generated, not real. Set <code>RAPIDAPI_KEY</code> to use live AeroDataBox data.
        </p>
      )}
      {data?.warnings.map((w) => (
        <p key={w} className="notice banner">
          {w}
        </p>
      ))}

      {!current && <p className="status">Searching flights…</p>}
      {current?.error && (
        <div className="container">
          <p className="error">{current.error}</p>
          <button className="btn" onClick={() => setNonce((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {data && flights.length === 0 && (
        <div className="container">
          <p className="status">No flights matched. Try a wider duration range, more aircraft types, or another departure.</p>
          <button className="btn" onClick={() => setNonce((n) => n + 1)}>
            Search again
          </button>
        </div>
      )}

      {data && flights.length > 0 && view === "map" && (
        <div className="map-layout">
          <div className="map-wrap">
            <FlightMap
              flights={flights}
              origin={origin}
              region={params.region}
              metars={metars}
              selectedId={selectedId}
              onSelect={setSelectedId}
              rangeNm={rangeNm}
              fitSignal={fitSignal}
            />
            <div className="map-overlay">
              <WxLegend />
              <button className="btn small" onClick={() => { setSelectedId(null); setFitSignal((n) => n + 1); }}>
                Show all
              </button>
            </div>
          </div>
          <aside className="side-list">
            {flights.map((f) => (
              <div key={f.id} ref={f.id === selectedId ? selectedRef : undefined}>
                <FlightCard
                  flight={f}
                  metars={metars}
                  selected={f.id === selectedId}
                  onSelect={() => setSelectedId(f.id)}
                  onExport={() => setExporting(f)}
                  photo={false}
                />
              </div>
            ))}
          </aside>
        </div>
      )}

      {data && flights.length > 0 && view === "list" && (
        <div className="container list-view">
          <div className="row between">
            <WxLegend />
            <button className="btn primary" onClick={refresh}>
              ↻ Refresh
            </button>
          </div>
          <div className="stack">
            {sample.map((f) => (
              <FlightCard key={f.id} flight={f} metars={metars} onExport={() => setExporting(f)} />
            ))}
          </div>
        </div>
      )}

      {exporting && <ExportDialog flight={exporting} onClose={() => setExporting(null)} />}
    </div>
  );
}
