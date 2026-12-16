import { describe, expect, it } from "vitest";
import { clampView, fitted, placeLabels, projectRoutes, zoomAt } from "./routeMap";
import type { Airport } from "./types";

const airport = (lon: number, lat: number): Airport => ({ lon, lat, name: "Test", icao: "TEST", country: "GB", type: "L" });
const frame = { width: 720, height: 360 };

describe("Route map", () => {
  it("fits transpacific trips across the date line without a seam through the route", () => {
    const { routes, positions } = projectRoutes(airport(139.78, 35.56), [airport(-122.37, 37.62)], frame);
    expect(routes[0].d.match(/M/g)).toHaveLength(1);
    expect(Math.abs(routes[0].heading)).toBeLessThan(10);
    expect(positions[1][0]).toBeGreaterThan(positions[0][0]);
    for (const [x, y] of positions) {
      expect(x).toBeGreaterThan(25);
      expect(x).toBeLessThan(700);
      expect(y).toBeGreaterThan(30);
      expect(y).toBeLessThan(330);
    }
  });

  it("keeps polar and coincident points on the map", () => {
    const north = airport(-42, 87);
    for (const destination of [airport(37, 85), north]) {
      const { positions } = projectRoutes(north, [destination], frame);
      for (const [x, y] of positions) {
        expect(x).toBeGreaterThan(25);
        expect(x).toBeLessThan(700);
        expect(y).toBeGreaterThan(30);
        expect(y).toBeLessThan(330);
      }
    }
  });

  it("zooms around a given point and keeps panning within reach of the network", () => {
    const view = zoomAt(fitted, 2, [100, 50]);
    expect(view).toEqual({ x: -100, y: -50, zoom: 2 });
    expect(zoomAt(view, 0.5, [100, 50])).toEqual(fitted);
    expect(clampView({ ...view, x: -9999 }, frame).x).toBeGreaterThan(-2 * frame.width);
  });

  it("avoids stacking labels in crowded areas", () => {
    const labels = placeLabels([[100, 80], [101, 80], [102, 80]], frame, 2);
    expect(labels.has(0)).toBe(true);
    expect(labels.get(2)).not.toEqual(labels.get(0));
  });
});
