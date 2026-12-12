"use client";

import { estimateDistanceNm } from "@/lib/geo";
import { MAX_DURATION, MIN_DURATION, formatDuration } from "@/lib/query";

const STEP = 15;

export function DurationSlider({
  min,
  max,
  onChange,
}: {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}) {
  const pct = (v: number) => ((v - MIN_DURATION) / (MAX_DURATION - MIN_DURATION)) * 100;

  return (
    <div className="stack">
      <div className="duration-readout">
        <strong>
          {formatDuration(min)} – {max >= MAX_DURATION ? `${formatDuration(MAX_DURATION)}+` : formatDuration(max)}
        </strong>
        <span className="muted">
          ≈ {Math.round(estimateDistanceNm(min) / 10) * 10}–{Math.round(estimateDistanceNm(max) / 10) * 10} nm
        </span>
      </div>
      <div className="dual-range">
        <div className="track" />
        <div className="track-fill" style={{ left: `${pct(min)}%`, right: `${100 - pct(max)}%` }} />
        <input
          type="range"
          min={MIN_DURATION}
          max={MAX_DURATION}
          step={STEP}
          value={min}
          aria-label="Minimum flight duration"
          onChange={(e) => onChange(Math.min(Number(e.target.value), max - STEP), max)}
        />
        <input
          type="range"
          min={MIN_DURATION}
          max={MAX_DURATION}
          step={STEP}
          value={max}
          aria-label="Maximum flight duration"
          onChange={(e) => onChange(min, Math.max(Number(e.target.value), min + STEP))}
        />
      </div>
      <div className="duration-scale muted">
        <span>30m</span>
        <span>3h</span>
        <span>6h</span>
        <span>10h</span>
        <span>14h</span>
      </div>
    </div>
  );
}
