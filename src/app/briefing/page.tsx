"use client";

import { useState } from "react";
import {
  ArrowUpRight, Check, ClipboardList, Copy, Download, FileText, Fuel, NotebookPen, Plane,
  RefreshCw, RotateCcw, Route, UserRoundPlus,
} from "lucide-react";
import { LogBriefing } from "@/components/FlightLibrary";
import { useSimbrief } from "@/components/SimbriefProvider";
import { useLocalStorage } from "@/components/useLocalStorage";
import type { Briefing } from "@/lib/briefing";
import { formatUtcDate, formatUtcTime } from "@/lib/format";
import { formatDuration } from "@/lib/query";
import styles from "./briefing.module.css";

const tasks = [
  "Select aircraft and departure stand",
  "Check weather and active runways",
  "Review route and alternate",
  "Set fuel and payload",
  "Load and verify the flight plan",
  "Review departure and taxi charts",
];

function Checklist({ storageKey, plan }: { storageKey: string; plan: Briefing | null }) {
  const [checked, setChecked] = useLocalStorage(storageKey, 0);
  const completed = tasks.filter((_, i) => checked & (1 << i)).length;
  return (
    <section className={styles.card}>
      <div className={styles.line}>
        <h2><ClipboardList size={20} />Preflight checklist</h2>
        <span aria-live="polite" className={styles.count}>{completed} / {tasks.length}</span>
      </div>
      <progress aria-label="Preflight progress" max={tasks.length} value={completed} />
      <div className={styles.items}>
        {tasks.map((task, i) => (
          <label key={task}>
            <input type="checkbox" checked={Boolean(checked & (1 << i))} onChange={() => setChecked(checked ^ (1 << i))} />
            <span>{task}</span>
          </label>
        ))}
      </div>
      <div className={styles.line}>
        <small aria-live="polite">
          {completed === tasks.length ? "Checklist complete" : plan ? `${plan.origin.icao} → ${plan.destination.icao}` : "General checklist"}
        </small>
        <button className={styles.textButton} onClick={() => setChecked(0)} disabled={completed === 0}>
          <RotateCcw size={14} />Reset
        </button>
      </div>
    </section>
  );
}

function Scratchpad({ storageKey }: { storageKey: string }) {
  const [notes, setNotes] = useLocalStorage(storageKey, "");
  return (
    <section className={`${styles.card} ${styles.notes}`}>
      <div className={styles.line}>
        <h2><NotebookPen size={19} /><label htmlFor="scratchpad">Scratchpad</label></h2>
        <small>Saved on this device</small>
      </div>
      <textarea id="scratchpad" placeholder="ATIS, clearance, frequencies, taxi instructions…" rows={4} maxLength={4000}
        value={notes} onChange={(e) => setNotes(e.target.value)} />
    </section>
  );
}

function RouteCopy({ route }: { route: string }) {
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(route);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the route below to copy it manually.");
    }
  }
  return (
    <>
      <div className={styles.line}>
        <h2><Route size={19} />Route</h2>
        <button className={styles.textButton} onClick={copy} onBlur={() => setFeedback("")}>
          {feedback === "Copied" ? <><Check size={16} />Copied</> : <><Copy size={16} />Copy route</>}
        </button>
      </div>
      {feedback && feedback !== "Copied" && <small role="alert">{feedback}</small>}
      <code className={styles.route}>{route}</code>
    </>
  );
}

function formatNumber(amount: number | null, unit: string) {
  return amount === null ? "—" : `${amount.toLocaleString("en-US")} ${unit}`.trim();
}

function stamp(iso: string) {
  return `${formatUtcDate(iso)} ${iso.slice(0, 4)} · ${formatUtcTime(iso)}`;
}

function Endpoint({ airport, time }: { airport: Briefing["origin"]; time: string | null }) {
  return (
    <div>
      <strong>{airport.icao}</strong>
      {airport.name && <span>{airport.name}</span>}
      {airport.runway && <span>RWY {airport.runway}</span>}
      {time && <time dateTime={time}>{formatUtcDate(time)} · {formatUtcTime(time)}</time>}
    </div>
  );
}

function FlightPlan({ plan }: { plan: Briefing }) {
  return (
    <>
      <article className={styles.card}>
        <div className={styles.line}>
          <b>{[plan.callsign, plan.type, plan.registration].filter(Boolean).join(" · ") || "SimBrief flight plan"}</b>
          {plan.pdf && (
            <a href={plan.pdf} rel="noopener noreferrer" target="_blank" className={styles.textButton}>
              <FileText size={16} />OFP PDF <ArrowUpRight size={14} />
            </a>
          )}
        </div>
        <div className={styles.airports}>
          <Endpoint airport={plan.origin} time={plan.departure} />
          <div className={styles.track}>
            {plan.blockMinutes !== null && <span>{formatDuration(plan.blockMinutes)}</span>}
            <div><Plane size={22} fill="currentColor" /></div>
            {plan.distance !== null && <small>{formatNumber(plan.distance, "nm")}</small>}
          </div>
          <Endpoint airport={plan.destination} time={plan.arrival} />
        </div>
        {plan.route && <RouteCopy route={plan.route} />}
        <dl className={styles.numbers}>
          <div><dt>Initial altitude</dt><dd>{formatNumber(plan.altitude, "ft")}</dd></div>
          <div><dt>Cost index</dt><dd>{plan.costIndex ?? "—"}</dd></div>
          <div><dt>Alternate</dt><dd>{plan.alternate || "—"}</dd></div>
        </dl>
      </article>
      <section className={styles.card}>
        <h2><Fuel size={19} />Fuel and load</h2>
        <dl className={styles.numbers}>
          <div><dt>Block fuel</dt><dd>{formatNumber(plan.blockFuel, plan.unit)}</dd></div>
          <div><dt>Trip fuel</dt><dd>{formatNumber(plan.tripFuel, plan.unit)}</dd></div>
          <div><dt>Final reserve</dt><dd>{formatNumber(plan.reserve, plan.unit)}</dd></div>
          <div><dt>Zero fuel weight</dt><dd>{formatNumber(plan.zfw, plan.unit)}</dd></div>
          <div><dt>Takeoff weight</dt><dd>{formatNumber(plan.tow, plan.unit)}</dd></div>
          <div><dt>Passengers</dt><dd>{plan.passengers ?? "—"}</dd></div>
        </dl>
        {!plan.unit && <small>Weight units unavailable. Check your SimBrief flight plan.</small>}
      </section>
      {plan.metars.length > 0 && (
        <details className={styles.card}>
          <summary>Weather at dispatch</summary>
          {plan.metars.map((report, index) => <code key={index} className={styles.route}>{report}</code>)}
        </details>
      )}
    </>
  );
}

function BriefingView({ pilot, openAccount }: { pilot: string | null; openAccount: () => void }) {
  const [plan, setPlan] = useState<Briefing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const storageKey = `sf.briefing.${plan?.key ?? "general"}`;

  async function load() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/simbrief/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pilot }),
      });
      const result = await response.json();
      if (response.ok && result.plan) setPlan(result.plan);
      else setError(result.error || "Couldn’t load your flight plan. Please try again.");
    } catch {
      setError("Couldn’t reach the briefing service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.line}>
        <div>
          <h1>Flight briefing</h1>
          <p>{plan
            ? plan.generated ? `Generated by SimBrief on ${stamp(plan.generated)}` : "Imported from SimBrief"
            : "Review your SimBrief plan and get ready for departure."}</p>
        </div>
        {plan && (
          <div className={styles.line}>
            <button className="btn" onClick={load} disabled={busy}>
              <RefreshCw size={16} />{busy ? "Importing…" : "Refresh plan"}
            </button>
            <LogBriefing key={plan.key} plan={plan} />
          </div>
        )}
      </header>
      <div className={styles.columns}>
        <div className={styles.stack}>
          {error && <div role="alert" className={styles.alert}>
            {error} {plan && "You’re viewing the previous import."}
            <button className={styles.textButton} onClick={openAccount}>Account settings</button>
          </div>}
          {plan ? <FlightPlan key={plan.key} plan={plan} /> : (
            <section className={`${styles.card} ${styles.welcome}`}>
              <div className={styles.art} aria-hidden="true">
                <svg viewBox="0 0 300 68" width="300" height="68" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 51 Q150 -23 278 51" strokeDasharray="5 6" />
                  <circle cx="18" cy="53" r="5" /><circle cx="282" cy="53" r="5" />
                </svg>
                <Plane size={40} fill="currentColor" strokeWidth={1.3} />
              </div>
              <h2>{pilot ? "Import your latest plan" : "Bring your flight plan here"}</h2>
              <p>{pilot
                ? <>Load the latest flight generated for <strong>{pilot}</strong> to see your route, schedule, fuel and payload.</>
                : "Link your SimBrief Pilot ID or alias to import your route, schedule, fuel and payload."}</p>
              <div className={styles.actions}>
                {pilot ? (
                  <button className="btn primary" disabled={busy} onClick={load}>
                    <Download size={17} />{busy ? "Importing…" : "Import latest plan"}
                  </button>
                ) : (
                  <button className="btn primary" onClick={openAccount}><UserRoundPlus size={17} />Link SimBrief</button>
                )}
                <a className="btn" href="https://dispatch.simbrief.com/home" target="_blank" rel="noopener noreferrer">
                  Open SimBrief <ArrowUpRight size={16} />
                </a>
              </div>
              <small>Each imported flight gets its own checklist and scratchpad.</small>
            </section>
          )}
          {!plan && <Scratchpad storageKey={`${storageKey}.notes`} />}
        </div>
        <div className={styles.stack}>
          <Checklist storageKey={`${storageKey}.checks`} plan={plan} />
          {plan && <Scratchpad storageKey={`${storageKey}.notes`} />}
        </div>
      </div>
    </div>
  );
}

export default function BriefingPage() {
  const { simbriefId, openAccount } = useSimbrief();
  // Switching or unlinking accounts discards the old plan and any pending request's state.
  return <BriefingView key={simbriefId} pilot={simbriefId} openAccount={openAccount} />;
}
