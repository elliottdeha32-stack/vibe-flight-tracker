"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUpDown, Check, ChevronLeft, ChevronRight, Copy, Map as MapIcon,
  PlaneTakeoff, RefreshCw, Search, Shuffle, SlidersHorizontal, X,
} from "lucide-react";
import { formatUtcTime } from "@/lib/format";
import { groupByRoute } from "@/lib/group";
import { ALL_TYPES, formatDuration, parseQuery } from "@/lib/query";
import { browseRoutes, cityLabel, ROUTE_ORDER, type RouteOrder } from "@/lib/routeBrowser";
import { pickAnotherFlight, surpriseFlights } from "@/lib/surprise";
import type { Airport, Flight, FlightSearchResult } from "@/lib/types";
import { ExportDialog } from "./ExportDialog";
import { RouteCard } from "./RouteCard";
import { RouteMap } from "./RouteMap";
import { SearchForm } from "./SearchWizard";
import { useWeather } from "./useWeather";
import styles from "./Results.module.css";

const PAGE_SIZE = 10;

function ShareSearch() {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState("");
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setFallback("");
    } catch {
      setFallback(window.location.href);
    }
  }

  return (
    <>
      <button className="btn" onClick={copy} aria-live="polite">
        {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy search"}
      </button>
      {fallback && (
        <input aria-label="Select and copy search link" readOnly value={fallback} onFocus={(event) => event.target.select()} />
      )}
    </>
  );
}

function RouteBrowser({ data }: { data: FlightSearchResult }) {
  const [filter, setFilter] = useState("");
  const [order, setOrder] = useState<RouteOrder>("mostFlights");
  const [seed, setSeed] = useState(0);
  const [page, setPage] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [exporting, setExporting] = useState<Flight | null>(null);
  const toolbar = useRef<HTMLDivElement>(null);

  const routes = useMemo(() => browseRoutes(data.flights, filter, order, seed), [data.flights, filter, order, seed]);
  const pages = Math.ceil(routes.length / PAGE_SIZE);
  const count = routes.reduce((sum, route) => sum + route.options.length, 0);
  const sample = useMemo(() => routes.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [page, routes]);
  const destinations = useMemo(() => sample.map((route) => route.arr), [sample]);
  const ids = sample.length ? [data.origin.icao, ...destinations.map((a) => a.icao)].sort().join(",") : "";
  const metars = useWeather(ids);

  function changePage(next: number) {
    setPage(next);
    toolbar.current?.focus({ preventScroll: true });
    toolbar.current?.scrollIntoView({ block: "start" });
  }

  function showRoute(airport: Airport) {
    const card = document.getElementById(`route-${data.origin.icao}-${airport.icao}`);
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "center" });
  }

  function changeOrder(value: RouteOrder) {
    setOrder(value);
    if (value === "shuffle") setSeed(Math.floor(Math.random() * 2 ** 31));
    setPage(0);
  }

  return (
    <>
      <section ref={toolbar} tabIndex={-1} aria-label="Browse results" className={styles.browser}>
        <div className={styles.toolbar}>
          <div className={styles.field}>
            <Search size={17} />
            <input
              type="search"
              placeholder="City, airline, aircraft or flight"
              aria-label="Filter results by destination, airline, aircraft, registration or flight"
              value={filter}
              onChange={(e) => { setFilter(e.target.value); setPage(0); }}
            />
          </div>
          <div className={styles.order}>
            <ArrowUpDown size={16} />
            <select aria-label="Sort routes" value={order} onChange={(e) => changeOrder(e.target.value as RouteOrder)}>
              {Object.entries(ROUTE_ORDER).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <button
            className="btn"
            aria-label="Shuffle routes"
            title="Shuffle routes"
            onClick={() => changeOrder("shuffle")}
            disabled={routes.length < 2}
          >
            <Shuffle size={17} />
          </button>
          <button
            className="btn"
            aria-pressed={showMap}
            onClick={() => setShowMap(!showMap)}
            disabled={!routes.length}
          >
            <MapIcon size={17} /> Map
          </button>
        </div>
        <div className={styles.summary}>
          <span role="status">
            <strong>{routes.length} {routes.length === 1 ? "route" : "routes"}</strong>
            {" · "}{count} {count === 1 ? "flight" : "flights"}
          </span>
          {pages > 1 && <span>Page {page + 1} of {pages}</span>}
        </div>
      </section>

      {showMap && sample.length > 0 && (
        <RouteMap origin={data.origin} destinations={destinations} onSelect={showRoute} />
      )}
      {!routes.length && (
        <div className={styles.empty}>
          <h2>No matches for this filter</h2>
          <button className="btn" onClick={() => { setFilter(""); setPage(0); }}>Clear filter</button>
        </div>
      )}
      {sample.map((group) => (
        <RouteCard
          key={group.id}
          group={group}
          direct={!!data.destination}
          metars={metars}
          onExport={setExporting}
          demo={data.source === "demo"}
        />
      ))}
      {pages > 1 && (
        <nav className={styles.pagination} aria-label="Results pages">
          <button className="btn" disabled={!page} onClick={() => changePage(page - 1)}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span>{page + 1} / {pages}</span>
          <button className="btn" disabled={page === pages - 1} onClick={() => changePage(page + 1)}>
            Next <ChevronRight size={16} />
          </button>
        </nav>
      )}
      {exporting && <ExportDialog flight={exporting} onClose={() => setExporting(null)} />}
    </>
  );
}

function SurpriseFlight({ data, onEdit }: { data: FlightSearchResult; onEdit: () => void }) {
  const [pool] = useState(() => surpriseFlights(data.flights));
  const [seen, setSeen] = useState<Flight[]>(() => {
    const initial = pickAnotherFlight(pool, []);
    return initial ? [initial] : [];
  });
  const [exporting, setExporting] = useState<Flight | null>(null);
  const flight = seen.at(-1);
  const metars = useWeather(flight ? [flight.dep.airport.icao, flight.arr.airport.icao].sort().join(",") : "");

  function reroll() {
    const next = pickAnotherFlight(pool, seen);
    if (!next) return;
    setSeen(seen.some(({ id }) => id === next.id) ? [next] : [...seen, next]);
  }

  if (!flight) {
    return (
      <div className={styles.empty}>
        <h2>No matching flights with a confirmed aircraft type</h2>
        <p>Try a wider duration range, more aircraft types or another airport.</p>
        <button className="btn primary" onClick={onEdit}>Edit search</button>
      </div>
    );
  }

  return (
    <>
      <div className={styles.surpriseControls}>
        <div role="status">
          <strong>{flight.dep.airport.icao} → {flight.arr.airport.icao}</strong>
          {" · "}{flight.number} · {flight.aircraft.typeCode}
          {pool.length === 1 && <p className="muted small">Only one flight matches for this aircraft.</p>}
        </div>
        <button type="button" className="btn primary" onClick={reroll} disabled={pool.length < 2}>
          <Shuffle size={17} /> Another flight
        </button>
      </div>
      <RouteCard
        key={flight.id}
        group={groupByRoute([flight])[0]}
        direct
        metars={metars}
        onExport={setExporting}
        demo={data.source === "demo"}
      />
      {exporting && <ExportDialog flight={exporting} onClose={() => setExporting(null)} />}
    </>
  );
}

export function ResultsView() {
  const params = useSearchParams();
  const query = params.toString();
  return <div className={`container ${styles.results}`}><SearchResults key={query} query={query} /></div>;
}

function SearchResults({ query }: { query: string }) {
  const search = useMemo(() => new URLSearchParams(query), [query]);
  const parsed = useMemo(() => parseQuery(search), [search]);
  const surprise = search.get("surprise") === "1";
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState<{ data?: FlightSearchResult; error?: string } | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if ("error" in parsed) return;
    const controller = new AbortController();
    const requestQuery = new URLSearchParams(query);
    requestQuery.set("limit", "all");
    fetch(`/api/flights?${requestQuery}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Flight search failed.");
        setLoaded({ data: body });
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setLoaded({ error: err.message });
      });
    return () => controller.abort();
  }, [query, parsed, retry]);

  function refresh() {
    setLoaded(null);
    setRetry((n) => n + 1);
  }

  const error = "error" in parsed ? parsed.error : loaded?.error;
  if (error || "error" in parsed) {
    return (
      <div className={styles.empty}>
        <h1>Couldn’t load flights</h1>
        <p className="error" role="alert">{error}</p>
        <div className="row">
          <Link href="/" className="btn">New search</Link>
          {loaded?.error && <button className="btn primary" onClick={refresh}>Try again</button>}
        </div>
      </div>
    );
  }

  const { params } = parsed;
  const data = loaded?.data;
  const { origin, destination } = data ?? {};
  const aircraft = params.types.length === ALL_TYPES.length ? "All aircraft"
    : params.types.length > 3 ? `${params.types.length} aircraft types` : params.types.join(", ");

  return (
    <>
      <Link href="/" className={styles.back}><ArrowLeft size={16} /> New search</Link>
      <header className={styles.heading}>
        <div>
          <h1>
            {surprise ? "Surprise flight" : destination && origin ? `${cityLabel(origin)} → ${cityLabel(destination)}`
              : `Flights from ${origin ? cityLabel(origin) : params.airport}`}
          </h1>
          <p>
            {params.airport}{params.destination && ` → ${params.destination}`} · {aircraft}
            {params.airlines.length > 0 && ` · ${params.airlines.join(", ")}`}
            {" · "}{formatDuration(params.minMinutes)}–{formatDuration(params.maxMinutes)} · Last {params.hours}h
          </p>
        </div>
        <div className={styles.actions}>
          <ShareSearch />
          {!surprise && <button className="btn" onClick={refresh} disabled={!data || editing} title="Refresh flights" aria-label="Refresh flights">
            <RefreshCw size={16} />
          </button>}
          <button className="btn primary" onClick={() => setEditing(!editing)} disabled={!data} aria-expanded={editing}>
            {editing ? <X size={17} /> : <SlidersHorizontal size={17} />}
            {editing ? "Cancel" : "Edit search"}
          </button>
        </div>
      </header>
      {editing && data && (
        <SearchForm
          initial={{
            types: params.types, airlines: params.airlines, min: params.minMinutes, max: params.maxMinutes,
            airport: origin, destination, hours: params.hours,
          }}
          submitLabel="Update results"
          onSubmitted={() => setEditing(false)}
          allowSurprise={surprise}
        />
      )}
      {!data ? (
        <div className={styles.empty} role="status">
          <PlaneTakeoff size={28} color="#2161ed" />
          <strong>Looking up departures from {params.airport}…</strong>
        </div>
      ) : (
        <>
          <div className={styles.source}>
            {data.source === "demo" ? (
              <><strong className={styles.demo}>Demo data</strong> Flights and registrations are simulated.</>
            ) : (
              <><strong>AeroDataBox</strong> Recent departures · Checked at {formatUtcTime(data.generatedAt)}</>
            )}
          </div>
          {data.warnings.map((w) => <p key={w} className="notice">{w}</p>)}
          {surprise ? (
            <SurpriseFlight data={data} onEdit={() => setEditing(true)} />
          ) : data.flights.length ? (
            <RouteBrowser data={data} />
          ) : (
            <div className={styles.empty}>
              <h2>No matching flights</h2>
              <p>Try a wider duration range, more aircraft types or another airport.</p>
              {!editing && <button className="btn primary" onClick={() => setEditing(true)}>Edit search</button>}
            </div>
          )}
        </>
      )}
    </>
  );
}
