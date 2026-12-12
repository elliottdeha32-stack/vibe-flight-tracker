"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { mulberry32, shuffle } from "@/lib/geo";
import { groupByRoute } from "@/lib/group";
import { formatDuration, parseQuery } from "@/lib/query";
import { getRegion } from "@/lib/regions";
import type { Flight, FlightSearchResult, MetarInfo } from "@/lib/types";
import { ExportDialog } from "./ExportDialog";
import { RouteCard } from "./RouteCard";
import { SearchForm } from "./SearchWizard";
import { WxLegend } from "./WxDot";

const LIST_SIZE = 10; // routes per page
const NO_METARS: Record<string, MetarInfo> = {};

type Loaded = { key: string; data?: FlightSearchResult; error?: string };

export function ResultsView() {
  const sp = useSearchParams();
  const parsed = useMemo(() => parseQuery(sp), [sp]);
  const queryString = sp.toString();

  const [nonce, setNonce] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [metarState, setMetarState] = useState<{ key: string; metars: Record<string, MetarInfo> } | null>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [exporting, setExporting] = useState<Flight | null>(null);
  const [editing, setEditing] = useState(false);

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
  const routes = useMemo(() => groupByRoute(flights), [flights]);
  const sample = useMemo(() => shuffle(routes, mulberry32(seed)).slice(0, LIST_SIZE), [routes, seed]);

  // Weather is only needed for the airports actually on screen.
  const icaoKey = useMemo(() => {
    const ids = new Set<string>();
    for (const f of sample) {
      ids.add(f.dep.icao);
      ids.add(f.arr.icao);
    }
    return [...ids].sort().join(",");
  }, [sample]);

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
  const destination = data?.destination;
  const regionName = params.region ? getRegion(params.region)?.name : undefined;

  // With more routes than fit on screen, Refresh reshuffles; otherwise it re-queries for newer flights.
  const refresh = () => {
    if (routes.length > LIST_SIZE) setSeed(Math.floor(Math.random() * 2 ** 31));
    else setNonce((n) => n + 1);
  };

  return (
    <div className="container list-view">
      <div className="results-bar">
        <div>
          <h1 className="results-title">
            {origin
              ? `${origin.city ?? origin.name} (${origin.icao})${destination ? ` → ${destination.city ?? destination.name} (${destination.icao})` : ""}`
              : (regionName ?? "Flights")}
          </h1>
          <div className="muted small">
            {params.types.join(", ")} · {formatDuration(params.minMinutes)}–{formatDuration(params.maxMinutes)}
            {params.airlines.length > 0 && ` · ${params.airlines.join(", ")}`}
            {data && ` · ${routes.length} route${routes.length === 1 ? "" : "s"}, ${flights.length} flight${flights.length === 1 ? "" : "s"}`}
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setEditing((e) => !e)} aria-expanded={editing} disabled={!data}>
            Edit search {editing ? "▴" : "▾"}
          </button>
          <button className="btn primary" onClick={refresh} disabled={!data}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {editing && data && (
        <section className="edit-panel" aria-label="Edit search">
          <SearchForm
            initial={{
              types: params.types,
              airlines: params.airlines,
              min: params.minMinutes,
              max: params.maxMinutes,
              airport: origin,
              destination,
              region: params.region,
            }}
            submitLabel="Update results"
            onSubmitted={() => setEditing(false)}
          />
        </section>
      )}

      {data?.source === "demo" && (
        <p className="notice">
          Showing <strong>demo data</strong>: these flights are generated, not real. Set <code>RAPIDAPI_KEY</code> to use live AeroDataBox data.
        </p>
      )}
      {data?.warnings.map((w) => (
        <p key={w} className="notice">
          {w}
        </p>
      ))}

      {!current && <p className="status">Searching flights…</p>}
      {current?.error && (
        <div className="stack">
          <p className="error">{current.error}</p>
          <div>
            <button className="btn" onClick={() => setNonce((n) => n + 1)}>
              Try again
            </button>
          </div>
        </div>
      )}
      {data && flights.length === 0 && (
        <div className="stack">
          <p className="status">No flights matched. Try a wider duration range, more aircraft types, or another departure.</p>
          <div className="row center">
            <button className="btn" onClick={() => setNonce((n) => n + 1)}>
              Search again
            </button>
          </div>
        </div>
      )}

      {sample.length > 0 && (
        <>
          <WxLegend />
          <div className="stack">
            {sample.map((g) => (
              <RouteCard key={g.id} group={g} metars={metars} onExport={setExporting} />
            ))}
          </div>
        </>
      )}

      {exporting && <ExportDialog flight={exporting} onClose={() => setExporting(null)} />}
    </div>
  );
}
