"use client";

import { ChevronLeft, ChevronRight, Clock3, CloudSun, History, Plane } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { FeaturedRoute } from "@/lib/featuredRoutes";
import { mulberry32 } from "@/lib/geo";
import { formatDuration, MAX_DURATION } from "@/lib/query";
import type { MetarInfo } from "@/lib/types";
import { weatherHighlight } from "@/lib/weather";
import { useRecentSearches, searchLink } from "./SearchWizard";
import { DEFAULT_AIRPORT } from "./DeparturePicker";
import { useWeather } from "./useWeather";

function orderRoutes(routes: FeaturedRoute[], metars: Record<string, MetarInfo> | null, seed: number, now: number) {
  const random = mulberry32(seed);
  const ranked = routes.map((route) => {
    const highlights = route.stations.flatMap((station) => {
      const condition = weatherHighlight(metars?.[station], now);
      return condition ? [{ ...condition, station }] : [];
    });
    const highlight = highlights.sort((a, b) => b.score - a.score)[0];
    // Weighted sampling without replacement keeps the order varied in both calm and active weather.
    const weight = 1 + (highlight?.score ?? 0) ** 2;
    return { ...route, highlight, priority: -Math.log(1 - random()) / weight };
  }).sort((a, b) => a.priority - b.priority);
  const ordered: typeof ranked = [];
  while (ranked.length) {
    const recent = ordered.slice(-2).map((route) => route.destination);
    const next = ranked.findIndex((route) => !recent.includes(route.destination));
    ordered.push(ranked.splice(Math.max(0, next), 1)[0]);
  }
  return ordered;
}

export function FeaturedRoutes({ routes, seed, now }: { routes: FeaturedRoute[]; seed: number; now: number }) {
  const [offset, setOffset] = useState(0);
  const ids = useMemo(() => [...new Set(routes.flatMap((route) => route.stations))].sort().join(","), [routes]);
  const metars = useWeather(ids);
  const ordered = useMemo(() => orderRoutes(routes, metars, seed, now), [routes, metars, seed, now]);
  const items = [...ordered.slice(offset), ...ordered.slice(0, offset)].slice(0, 3);
  const advance = (n: number) => setOffset((o) => (o + n + ordered.length) % ordered.length);

  return (
    <section className="featured">
      <div className="row between">
        <h2>Featured routes</h2>
        <div className="row">
          <button type="button" className="btn" aria-label="Previous featured routes" onClick={() => advance(-1)}><ChevronLeft size={19} /></button>
          <button type="button" className="btn" aria-label="Next featured routes" onClick={() => advance(1)}><ChevronRight size={19} /></button>
        </div>
      </div>
      <div className="destinations" aria-live="polite">
        {items.map((item) => (
          <Link className="destination" key={item.href} href={item.href} prefetch={false}>
            <div className="dest-route">
              <div><b>{item.airport}</b><span>{item.from}</span></div>
              <div className="dest-track" aria-hidden="true"><Plane size={18} fill="currentColor" /></div>
              <div><b>{item.destination}</b><span>{item.to}</span></div>
            </div>
            <div className="dest-meta">
              <span title="Estimated flight duration"><Clock3 size={14} aria-hidden="true" />{item.duration}</span>
              <span>{item.distance.toLocaleString("en-US")} nm</span>
            </div>
            {item.highlight && (
              <div className="dest-weather" title="Current observed weather from Aviation Weather Center">
                <CloudSun size={15} aria-hidden="true" />
                <span>{item.highlight.label} at {item.highlight.station}</span>
              </div>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function RecentSearches() {
  const [searches, setSearches] = useRecentSearches();
  if (!searches.length) return null;
  return (
    <section className="recent">
      <div className="row between">
        <h2>Recent searches</h2>
        <button type="button" onClick={() => setSearches([])}>Clear history</button>
      </div>
      <div className="row">
        {searches.map((s) => (
          <Link key={searchLink(s)} href={searchLink(s)} prefetch={false}>
            <History size={16} />
            <strong>{s.airport === null ? "Anywhere" : (s.airport ?? DEFAULT_AIRPORT).icao} → {s.destination?.icao || "Anywhere"}</strong>
            <span>{formatDuration(s.min)}–{formatDuration(s.max)}{s.max === MAX_DURATION && "+"}</span>
            {s.types.length > 0 && <span>{s.types.length === 1 ? s.types[0] : s.types.length + " types"}</span>}
            {!!s.airlines?.length && <span>{s.airlines.join(", ")}</span>}
            <span>Last {s.hours}h</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
