import { geoBounds, geoEqualEarth, geoInterpolate, geoMercator, geoPath } from "d3-geo";
import type { Airport } from "./types";

export type Point = [number, number];
export type Size = { width: number; height: number };
export type View = { x: number; y: number; zoom: number };
export const fitted: View = { x: 0, y: 0, zoom: 1 };

const coords = (airport: Airport): Point => [airport.lon, airport.lat];

export function projectRoutes(origin: Airport, destinations: Airport[], { width, height }: Size) {
  const routes = destinations.map((airport) => [coords(origin), coords(airport)]);
  const network = { type: "MultiLineString" as const, coordinates: routes };
  const [[west, south], [east, north]] = geoBounds(network);
  // Rotate the seam out of the route network, including for transpacific trips.
  const meridian = (west + east + (east < west ? 360 : 0)) / 2;
  // Mercator cuts off the poles. Use a finite projection for high-latitude routes.
  const projection = (north > 80 || south < -80 ? geoEqualEarth() : geoMercator())
    .rotate([-meridian, 0])
    .precision(0.25);

  // Coincident coordinates can occur when multiple airport codes serve one field.
  const samePosition = destinations.every((a) => a.lat === origin.lat && a.lon === origin.lon);
  if (samePosition) {
    projection.rotate([-origin.lon, 0]).center([0, origin.lat]).scale(2400).translate([width / 2, height / 2]);
  } else {
    projection.fitExtent([[38, 48], [width - 72, height - 48]], network);
  }

  // Project once with room for dragging. Panning and zooming then only transform the SVG.
  projection.clipExtent([[-width, -height], [width * 2, height * 2]]);
  const path = geoPath(projection).digits(2);
  return {
    path,
    positions: [origin, ...destinations].map((airport) => projection(coords(airport))!),
    routes: routes.map((coordinates) => {
      // Use the projected tangent, since the screen heading changes along a great circle.
      const along = geoInterpolate(coordinates[0], coordinates[1]);
      const [x, y] = projection(along(0.5))!;
      const [nx, ny] = projection(along(0.501))!;
      const heading = Math.atan2(ny - y, nx - x) * 180 / Math.PI;
      return { d: path({ type: "LineString", coordinates }) ?? "", x, y, heading };
    }),
  };
}

export function zoomAt(view: View, factor: number, [x, y]: Point): View {
  const zoom = Math.max(0.75, Math.min(12, view.zoom * factor));
  return {
    zoom,
    x: x - (x - view.x) * (zoom / view.zoom),
    y: y - (y - view.y) * (zoom / view.zoom),
  };
}

export function clampView({ x, y, zoom }: View, { width, height }: Size): View {
  const limit = (v: number, size: number) => Math.min(size * 0.7, Math.max((0.3 - zoom) * size, v));
  return { zoom, x: limit(x, width), y: limit(y, height) };
}

// Reserve space for markers, controls and each label in turn. Dense clusters
// keep all their dots, with a second way to pick any airport in the route menu.
export function placeLabels(positions: Point[], { width, height }: Size, priority: number) {
  const occupied = positions.map(([x, y]) => ({ x, y, w: 9, h: 9 }));
  occupied.push({ x: width - 28, y: 68, w: 28, h: 68 });
  const labels = new Map<number, Point>();
  const offsets: Point[] = [[0, -23], [0, 23], [40, 0], [-40, 0], [32, -22], [-32, -22], [32, 22], [-32, 22]];
  for (const index of new Set([0, priority, ...positions.keys()])) {
    const [px, py] = positions[index];
    for (const [dx, dy] of offsets) {
      const x = px + dx;
      const y = py + dy;
      if (x < 30 || y < 16 || x > width - 30 || y > height - 16) continue;
      if (occupied.some((b) => Math.abs(x - b.x) < 27 + b.w && Math.abs(y - b.y) < 12 + b.h)) continue;
      labels.set(index, [dx, dy]);
      occupied.push({ x, y, w: 27, h: 12 });
      break;
    }
  }
  return labels;
}
