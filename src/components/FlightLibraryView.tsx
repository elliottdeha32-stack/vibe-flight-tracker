"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, ArrowUpDown, Bookmark, BookOpen, Clock3, Download, MapPin, Pencil,
  Plane, PlaneTakeoff, Plus, Route, Search,
} from "lucide-react";
import { formatDuration } from "@/lib/query";
import { formatUtcDate, formatUtcTime } from "@/lib/format";
import type { Flight } from "@/lib/types";
import { ExportDialog } from "./ExportDialog";
import { LogDialog, LogFlight, SaveFlight, useLibrary } from "./FlightLibrary";
import { filterLibrary, libraryStats, logbookCsv, type LibraryEntry } from "./FlightLibraryModel";
import { useHydrated } from "./useLocalStorage";
import styles from "./FlightLibrary.module.css";

const PAGE_SIZE = 12;

function downloadCsv(entries: LibraryEntry[]) {
  const blob = new Blob(["\ufeff", logbookCsv(entries)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `logbook-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Stats({ entries }: { entries: LibraryEntry[] }) {
  const { flights, minutes, nm, airports } = libraryStats(entries);
  const items = [
    { icon: PlaneTakeoff, title: "Flights", value: flights },
    { icon: Clock3, title: "Block time", value: formatDuration(minutes) },
    { icon: Route, title: "Distance", value: nm.toLocaleString("en-US") + " NM" },
    { icon: MapPin, title: "Airports visited", value: airports },
  ];
  return (
    <dl className={styles.stats}>
      {items.map(({ icon: Icon, title, value }) => (
        <div key={title}>
          <dt><Icon size={16} />{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function FlightSummary({ entry }: { entry: LibraryEntry }) {
  const { flight: { dep, arr, number, airline, distanceNm, blockMinutes, blockEstimated, aircraft, typeCandidates }, demo } = entry;
  const utc = dep.scheduledUtc;
  return (
    <>
      <div className={styles.route}>
        <h2>{dep.airport.icao} <span><Plane size={17} /></span> {arr.airport.icao}</h2>
        <p>{dep.airport.city || dep.airport.name} → {arr.airport.city || arr.airport.name}</p>
      </div>
      <div>
        <strong>{number}{demo && <span className={styles.demo}>Demo</span>}</strong>
        <p>{airline.name}</p>
      </div>
      <div>
        <strong>{typeCandidates?.join(" / ") ?? aircraft.typeCode}</strong>
        <p>{aircraft.reg || "No registration"}</p>
      </div>
      <div>
        <strong>{formatDuration(blockMinutes)}{blockEstimated && " est."} · {distanceNm.toLocaleString("en-US")} NM</strong>
        <p><time dateTime={utc}>{formatUtcDate(utc)} {utc.slice(0, 4)} · {formatUtcTime(utc)}</time></p>
      </div>
    </>
  );
}

export function FlightLibraryView({ logbook }: { logbook: boolean }) {
  const hydrated = useHydrated();
  const [entries] = useLibrary(logbook);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const [sort, setSort] = useState(logbook ? "date" : "saved");
  const [exporting, setExporting] = useState<Flight | null>(null);
  const [editor, setEditor] = useState<LibraryEntry | "new" | null>(null);
  const visible = filterLibrary(entries, query, sort);
  const pages = Math.ceil(visible.length / PAGE_SIZE);
  const current = Math.min(page, pages);
  const changePage = (next: number) => {
    setPage(next);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  };
  const Icon = logbook ? BookOpen : Bookmark;
  const action = logbook ? (
    <button className="btn primary" onClick={() => setEditor("new")}><Plus size={17} /> Log a flight</button>
  ) : (
    <Link href="/" className="btn primary">Find flights <ArrowRight size={17} /></Link>
  );

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.heading}>
        <div>
          <h1>{logbook ? "Logbook" : "Saved flights"}</h1>
          <p className="muted">{logbook ? "Your simulated flights" : "Your bookmarks"} are stored in this browser.</p>
        </div>
        {entries.length > 0 && <div className="row">
          {logbook && (
            <button className="btn" disabled={!visible.length} onClick={() => downloadCsv(visible)}>
              <Download size={16} /> {query.trim() ? "Export filtered CSV" : "Export CSV"}
            </button>
          )}
          {action}
        </div>}
      </header>
      {!hydrated ? <p className="muted" role="status">Loading flights…</p> : !entries.length ? (
        <section className={styles.empty}>
          <div className={styles.art}><Icon size={36} strokeWidth={1.6} /><Plane size={26} /></div>
          <h2>{logbook ? "Record your first flight" : "Save a flight for later"}</h2>
          <p>{logbook
            ? "Add a flight here or log one from search results to track your hours, distance and airports."
            : "Select the bookmark on a search result to keep its schedule and aircraft details ready for SimBrief."}</p>
          {action}
        </section>
      ) : (
        <>
          {logbook && <Stats entries={visible} />}
          <div ref={top} className={styles.toolbar} tabIndex={-1}>
            <label>
              <Search size={17} />
              <input type="search" aria-label="Filter flights" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }}
                placeholder="City, airline, aircraft or flight" />
            </label>
            <label>
              <ArrowUpDown size={16} />
              <select aria-label="Sort flights" value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}>
                <option value="saved">{logbook ? "Recently updated" : "Recently saved"}</option>
                <option value="date">Latest departure</option>
                <option value="short">Shortest first</option>
                <option value="long">Longest first</option>
                <option value="distance">Farthest first</option>
              </select>
            </label>
          </div>
          {!visible.length && (
            <div className={styles.empty}>
              <h2>No matching flights</h2>
              <button className="btn" onClick={() => setQuery("")}>Clear filter</button>
            </div>
          )}
          <div className={styles.list}>
            {visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map(entry => (
              <article className={styles.card} key={entry.flight.id}>
                <FlightSummary entry={entry} />
                <div className={styles.actions}>
                  {logbook ? (
                    <button className="btn" onClick={() => setEditor(entry)}><Pencil size={15} /> Edit</button>
                  ) : (
                    <>
                      <SaveFlight flight={entry.flight} demo={entry.demo} />
                      <LogFlight flight={entry.flight} demo={entry.demo} />
                    </>
                  )}
                  <button className="btn primary" onClick={() => setExporting(entry.flight)}>SimBrief <ArrowUpRight size={16} /></button>
                </div>
                {entry.notes && <p className={styles.notes}>{entry.notes}</p>}
              </article>
            ))}
          </div>
          {pages > 1 && <nav aria-label="Flight pages" className={`row center ${styles.paging}`}>
            <button className="btn" disabled={current === 1} onClick={() => changePage(current - 1)}>Previous</button>
            <span>{current} / {pages}</span>
            <button className="btn" disabled={current === pages} onClick={() => changePage(current + 1)}>Next</button>
          </nav>}
        </>
      )}
      {editor && (
        <LogDialog
          entry={editor === "new" ? undefined : editor}
          editing={editor !== "new"}
          onSaved={() => {
            if (editor === "new") {
              setQuery("");
              setPage(1);
              setSort("saved");
            }
          }}
          onClose={() => setEditor(null)}
        />
      )}
      {exporting && <ExportDialog flight={exporting} onClose={() => setExporting(null)} />}
    </div>
  );
}
