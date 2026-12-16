import { formatUtcDate, formatUtcTime } from "@/lib/format";
import type { Airport, FlightCategory, MetarInfo } from "@/lib/types";
import { categoryColor } from "@/lib/weather";
import styles from "./Results.module.css";

const descriptions: Record<FlightCategory, string> = {
  VFR: "Visual flight rules",
  MVFR: "Marginal visual flight rules",
  IFR: "Instrument flight rules",
  LIFR: "Low instrument flight rules",
};

export function WxDot({ category, icao }: { category?: FlightCategory | null; icao?: string }) {
  const title = [icao, category ?? "No METAR category"].filter(Boolean).join(" · ");
  return (
    <span
      className={styles.dot}
      style={{ background: categoryColor(category) }}
      role="img"
      aria-label={title}
      title={title}
    />
  );
}

export function WeatherReport({ airport, metars }: { airport: Airport; metars: Record<string, MetarInfo> | null }) {
  const report = metars?.[airport.icao];
  const observed = report?.observedAt;
  return (
    <div className={styles.report}>
      <strong>{airport.icao} · {airport.name}</strong>
      {!metars ? <span>Checking weather…</span> : (
        <>
          {report?.category && (
            <span>
              <WxDot category={report.category} /> {report.category} · {descriptions[report.category]}
            </span>
          )}
          {observed && Number.isFinite(Date.parse(observed)) && (
            <span>Observed {formatUtcDate(observed)} {formatUtcTime(observed)}</span>
          )}
          {report?.raw ? <code>{report.raw}</code> : <span>METAR unavailable</span>}
        </>
      )}
    </div>
  );
}
