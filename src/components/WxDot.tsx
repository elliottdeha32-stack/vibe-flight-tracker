import type { FlightCategory } from "@/lib/types";
import { categoryColor } from "@/lib/weather";

export function WxDot({ category, icao }: { category: FlightCategory | null | undefined; icao?: string }) {
  const label = category ?? "No METAR";
  return (
    <span
      className="wx-dot"
      style={{ background: categoryColor(category) }}
      title={`${icao ? `${icao}: ` : ""}${label}`}
      role="img"
      aria-label={`${icao ? `${icao} ` : ""}${label}`}
    />
  );
}

export function WxLegend() {
  const items: [FlightCategory, string][] = [
    ["VFR", "VFR"],
    ["MVFR", "MVFR"],
    ["IFR", "IFR"],
    ["LIFR", "LIFR"],
  ];
  return (
    <div className="wx-legend" aria-label="METAR flight category legend">
      {items.map(([cat, label]) => (
        <span key={cat}>
          <WxDot category={cat} /> {label}
        </span>
      ))}
      <span>
        <WxDot category={null} /> No data
      </span>
    </div>
  );
}
