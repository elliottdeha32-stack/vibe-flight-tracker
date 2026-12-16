import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { geoGraticule10 } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-50m.json";
import { ArrowDown, ArrowRight, ChevronDown, Minus, Plane, Plus, Scan } from "lucide-react";
import { distanceNm } from "@/lib/geo";
import { clampView, fitted, placeLabels, projectRoutes, zoomAt, type Point, type Size } from "@/lib/routeMap";
import type { RouteMapProps } from "./RouteMap";
import styles from "./RouteMap.module.css";

const atlas = world as unknown as Topology<{ land: GeometryCollection; countries: GeometryCollection<{ name: string }> }>;
const land = feature(atlas, atlas.objects.land);
const borders = mesh(atlas, atlas.objects.countries, (a, b) => a !== b);

export default function RouteMapView(props: RouteMapProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>();
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const width = Math.round(contentRect.width);
      const height = Math.round(contentRect.height);
      if (width > 130) setSize({ width, height });
    });
    observer.observe(panel.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.map} aria-label="Route map">
      <div className={styles.panel} ref={panel}>
        {size && <Chart key={size.width + "x" + size.height} size={size} {...props} />}
      </div>
    </section>
  );
}

function Chart({ size, origin, destinations, onSelect }: RouteMapProps & { size: Size }) {
  // Remounted on route or size changes. Reuse paths across all interactions.
  const [chart] = useState(() => {
    const { path, positions, routes } = projectRoutes(origin, destinations, size);
    return { positions, routes, land: path(land), borders: path(borders), grid: path(geoGraticule10()) };
  });
  const [view, setView] = useState(fitted);
  const [active, setActive] = useState(0);
  const destination = destinations[active];
  const distance = Math.round(distanceNm(origin.lat, origin.lon, destination.lat, destination.lon));
  const { width, height } = size;
  const points = chart.positions.map<Point>(([x, y]) => [x * view.zoom + view.x, y * view.zoom + view.y]);
  const labels = placeLabels(points, size, active + 1);
  const route = chart.routes[active];
  const cx = route.x * view.zoom + view.x;
  const cy = route.y * view.zoom + view.y;
  const showPlane = points.every(([x, y], i) => {
    const [dx, dy] = labels.get(i) ?? [0, 0];
    return Math.hypot(x - cx, y - cy) > 32 &&
      (Math.abs(x + dx - cx) > 40 || Math.abs(y + dy - cy) > 26);
  });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button")) return;
    drag.current = { id: e.pointerId, x: e.clientX - view.x, y: e.clientY - view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pan(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return;
    setView(clampView({ ...view, x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }, size));
  }
  function zoom(factor: number) {
    setView(clampView(zoomAt(view, factor, [width / 2, height / 2]), size));
  }
  function handleKey(e: KeyboardEvent) {
    const moves: Record<string, Point> = {
      ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60],
    };
    if (moves[e.key]) {
      const [dx, dy] = moves[e.key];
      setView(clampView({ ...view, x: view.x + dx, y: view.y + dy }, size));
    } else if (e.key === "+" || e.key === "=") zoom(1.5);
    else if (e.key === "-") zoom(1 / 1.5);
    else if (e.key === "Home") setView(fitted);
    else return;
    e.preventDefault();
  }

  return (
    <>
      <div
        className={styles.viewport}
        role="group"
        tabIndex={0}
        aria-label="Great-circle routes. Drag or use arrow keys to pan, plus and minus to zoom and Home to fit."
        onKeyDown={handleKey}
        onPointerDown={startDrag}
        onPointerMove={pan}
        onLostPointerCapture={() => { drag.current = null; }}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          const box = e.currentTarget.getBoundingClientRect();
          setView(clampView(zoomAt(view, 1.5, [e.clientX - box.left, e.clientY - box.top]), size));
        }}
      >
        <svg width={width} height={height} aria-hidden="true">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`} strokeLinejoin="round" fill="none">
            <path d={chart.land ?? ""} fill="#f3f6f7" stroke="#afc7d6" vectorEffect="non-scaling-stroke" />
            <path d={chart.borders ?? ""} stroke="#c6d3de" vectorEffect="non-scaling-stroke" />
            <path d={chart.grid ?? ""} stroke="#90b0ca" opacity=".38" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
            {chart.routes.map(({ d }, i) => (
              <path key={i} d={d} stroke="#447ce4" strokeWidth="1.7" opacity=".53" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={route.d} stroke="#195be5" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </g>
          {showPlane && (
            <g transform={`translate(${cx} ${cy}) rotate(${route.heading + 45})`}>
              <Plane x={-14} y={-14} size={28} fill="#195be5" color="white" strokeWidth={1.4} />
            </g>
          )}
        </svg>
        {[origin, ...destinations].map((airport, i) => {
          const [left, top] = points[i];
          if (left < 0 || top < 0 || left > width || top > height) return null;
          const offset = labels.get(i);
          const title = airport.icao + " · " + airport.name;
          const label = offset && <span className={styles.code} style={{ left: 13 + offset[0], top: 13 + offset[1] }}>{airport.icao}</span>;
          if (!i) return <span className={styles.origin} title={title} key={airport.icao} style={{ left, top }}>{label}</span>;
          return (
            <button
              type="button" className={styles.marker} key={airport.icao} style={{ left, top }}
              title={title} aria-label={title} aria-pressed={i === active + 1}
              onClick={() => setActive(i - 1)}
            >
              {label}
            </button>
          );
        })}
        <span className={styles.credit}>Natural Earth</span>
      </div>
      <div className={styles.controls}>
        <button type="button" aria-label="Zoom in" disabled={view.zoom >= 12} onClick={() => zoom(1.5)}><Plus size={18}/></button>
        <button type="button" aria-label="Zoom out" disabled={view.zoom <= 0.75} onClick={() => zoom(1 / 1.5)}><Minus size={18}/></button>
        <button type="button" aria-label="Fit all routes" title="Fit all routes" onClick={() => setView(fitted)}><Scan size={18}/></button>
      </div>
      <div className={styles.details}>
        <div className={styles.summary}>
          <div className={styles.route}>
            {origin.icao} <ArrowRight size={15}/> {destination.icao} <ChevronDown size={15}/>
            <select
              aria-label="Map destination" value={active}
              onChange={(e) => { setActive(Number(e.target.value)); setView(fitted); }}
            >
              {destinations.map((a, i) => <option value={i} key={a.icao}>{a.icao} · {a.name}</option>)}
            </select>
          </div>
          <div className={styles.subtitle} aria-live="polite">
            <span title={destination.name}>{destination.city || destination.name}, {destination.country}</span>
            <span>· {distance.toLocaleString("en-US")} nm</span>
          </div>
        </div>
        {onSelect && (
          <button type="button" className={styles.link} onClick={() => onSelect(destination)}>
            Show route <ArrowDown size={15}/>
          </button>
        )}
      </div>
    </>
  );
}
