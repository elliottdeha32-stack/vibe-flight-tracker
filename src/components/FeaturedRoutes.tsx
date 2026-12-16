"use client";

import { ChevronLeft, ChevronRight, Clock3, History, Plane } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatDuration, MAX_DURATION } from "@/lib/query";
import { useRecentSearches, searchLink } from "./SearchWizard";

interface FeaturedRoute {
  airport: string;
  destination: string;
  from: string;
  to: string;
  photo: number;
  distance: number;
  duration: string;
  href: string;
}

export function FeaturedRoutes({ routes }: { routes: FeaturedRoute[] }) {
  const [offset, setOffset] = useState(0);
  const items = [...routes.slice(offset), ...routes.slice(0, offset)].slice(0, 3);
  const advance = (n: number) => setOffset((o) => (o + n + routes.length) % routes.length);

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
            <div className="dest-image">
              <div style={{ backgroundPosition: ((item.photo % 3) * 50) + "% " + (Math.floor(item.photo / 3) * 50) + "%" }} />
              <span title="Estimated flight duration"><Clock3 size={14} />{item.duration}</span>
            </div>
            <div className="dest-route">
              <div><b>{item.airport}</b><span>{item.from}</span></div>
              <div className="dest-distance"><div><Plane size={18} fill="currentColor" /></div>{item.distance.toLocaleString("en-US")} nm</div>
              <div><b>{item.destination}</b><span>{item.to}</span></div>
            </div>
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
            <strong>{s.airport?.icao} → {s.destination?.icao || "Anywhere"}</strong>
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
