"use client";

import { DURATION_STEP, MAX_DURATION } from "@/lib/query";

export function DurationSlider({ min, max, onChange }: {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}) {
  const pct = (v: number) => v / MAX_DURATION;
  const position = (v: number) => 'calc(' + pct(v) * 100 + '% + ' + (0.5 - pct(v)) * 18 + 'px)';
  const display = (v: number) => (v / DURATION_STEP) + 'h' + (v === MAX_DURATION ? '+' : '');
  const changeMin = (v: number) => onChange(Math.min(v, max - DURATION_STEP), max);
  const changeMax = (v: number) => onChange(min, Math.max(v, min + DURATION_STEP));
  return (
    <div className="duration">
      <div className="duration-label">
        Flight duration <strong>{display(min)} – {display(max)}</strong>
      </div>
      <div className="dual-range" onPointerDown={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const fraction = Math.min(1, Math.max(0, (event.clientX - left - 9) / (width - 18)));
        const value = DURATION_STEP * Math.round(fraction * MAX_DURATION / DURATION_STEP);
        if (value < (min + max) / 2) changeMin(value);
        else changeMax(value);
      }}>
        <div className="track" />
        <div className="track-fill" style={{ left: position(min), width: 'calc(' + (pct(max) - pct(min)) + ' * (100% - 18px))' }} />
        {(["Minimum", "Maximum"] as const).map((label, i) => (
          <input key={label} type="range" min={0} max={MAX_DURATION} step={DURATION_STEP} value={i ? max : min}
            aria-label={label + " flight duration"} aria-valuetext={display(i ? max : min)}
            onChange={(e) => (i ? changeMax : changeMin)(Number(e.target.value))} />
        ))}
      </div>
      <div className="duration-scale"><span>{display(0)}</span><span>{display(MAX_DURATION)}</span></div>
    </div>
  );
}
