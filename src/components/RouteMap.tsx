"use client";

import dynamic from "next/dynamic";
import type { Airport } from "@/lib/types";
import styles from "./RouteMap.module.css";

export interface RouteMapProps {
  origin: Airport;
  destinations: Airport[];
  onSelect?: (airport: Airport) => void;
}

// Keep the atlas and projection libraries off the initial results page.
const MapView = dynamic(() => import("./RouteMapView"), {
  ssr: false,
  loading: () => <div className={styles.loading} role="status">Loading route map…</div>,
});

export function RouteMap(props: RouteMapProps) {
  if (!props.destinations.length) return null;
  const key = [props.origin, ...props.destinations].map((a) => a.icao).join("-");
  return <MapView key={key} {...props} />;
}
