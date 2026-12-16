"use client";

import { MAX_DURATION, MIN_DURATION, formatDuration } from "@/lib/query";

const STEP = 15;

export function DurationSlider({ min, max, onChange }: {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}) {
  const pct = (v: number) => (v - MIN_DURATION) / (MAX_DURATION - MIN_DURATION);
  const position = (v: number) => 'calc(' + pct(v) * 100 + '% + ' + (0.5 - pct(v)) * 18 + 'px)';
  const display = (v: number) => formatDuration(v) + (v === MAX_DURATION ? '+' : '');
  return (
    <div className="duration">
      <div className="duration-label">
        Flight duration <strong>{display(min)} – {display(max)}</strong>
      </div>
      <div className="dual-range" onPointerDown={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const fraction = Math.min(1, Math.max(0, (event.clientX - left - 9) / (width - 18)));
        const value = MIN_DURATION + STEP * Math.round(fraction * (MAX_DURATION - MIN_DURATION) / STEP);
        if (value < (min + max) / 2) onChange(value, max);
        else onChange(min, value);
      }}>
        <div className="track" />
        <div className="track-fill" style={{ left: position(min), width: 'calc(' + (pct(max) - pct(min)) + ' * (100% - 18px))' }} />
        {(["Minimum", "Maximum"] as const).map((label, i) => (
          <input key={label} type="range" min={MIN_DURATION} max={MAX_DURATION} step={STEP} value={i ? max : min}
            aria-label={label + " flight duration"} aria-valuetext={display(i ? max : min)}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (i) onChange(min, Math.max(next, min + STEP));
              else onChange(Math.min(next, max - STEP), max);
            }} />
        ))}
      </div>
      <div className="duration-scale"><span>30m</span><span>14h+</span></div>
    </div>
  );
}
