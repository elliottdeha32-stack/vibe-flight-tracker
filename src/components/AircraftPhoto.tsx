"use client";

import { useEffect, useReducer, useState } from "react";
import { Plane } from "lucide-react";
import styles from "./Results.module.css";

interface AirframePhoto {
  src: string;
  link: string;
  photographer: string;
}

interface TypePhoto {
  src: string;
  link: string;
  title: string;
}

// Module-level caches: shared between cards and surviving list refreshes, so photos are fetched once.
const airframeCache = new Map<string, AirframePhoto | null>();
const typeCache = new Map<string, TypePhoto | null>();
const pending = new Map<string, Promise<void>>();

function useCached<T>(cache: Map<string, T | null>, key: string, url: string | null, pick: (body: never) => T | null) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!key || !url || cache.has(key)) return;
    let cancelled = false;
    const id = `${url}`;
    let p = pending.get(id);
    if (!p) {
      p = fetch(url)
        .then((r) => r.json())
        .then((body) => void cache.set(key, pick(body as never)))
        .catch(() => void cache.set(key, null))
        .finally(() => void pending.delete(id));
      pending.set(id, p);
    }
    p.then(() => !cancelled && rerender());
    return () => {
      cancelled = true;
    };
    // pick is a stable module-level function at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cache, key, url]);

  return cache.has(key) ? (cache.get(key) ?? null) : undefined;
}

const pickAirframe = (b: { photo: AirframePhoto | null }) => b.photo;
const pickType = (b: { photo: TypePhoto | null }) => b.photo;

export function AircraftPhoto({ reg, hex, typeCode = "" }: { reg?: string; hex?: string; typeCode?: string }) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [failedType, setFailedType] = useState<string | null>(null);
  const airframeKey = reg ?? hex ?? "";
  const airframeUrl = airframeKey ? `/api/photo?${new URLSearchParams(reg ? { reg } : { hex: hex ?? "" })}` : null;
  const airframe = useCached(airframeCache, airframeKey, airframeUrl, pickAirframe);

  // Only look up a representative type photo once we know there is no airframe photo.
  const needType = !airframeKey || airframe === null || airframe?.src === failedPhoto;
  const type = useCached(typeCache, typeCode, needType && typeCode ? `/api/type-photo?type=${typeCode}` : null, pickType);

  if (airframe && !needType) {
    return (
      <a className={styles.photo} href={airframe.link} target="_blank" rel="noopener noreferrer" title={`Photo: ${airframe.photographer} / Planespotters.net`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnails from a third-party CDN */}
        <img src={airframe.src} onError={() => setFailedPhoto(airframe.src)} alt={`Aircraft ${reg ?? ""}`} loading="lazy" />
        <span className={styles.credit}>© {airframe.photographer}</span>
      </a>
    );
  }

  if (needType && type && type.src !== failedType) {
    return (
      <a className={styles.photo} href={type.link} target="_blank" rel="noopener noreferrer" title={`${type.title} (Wikipedia)`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnails from a third-party CDN */}
        <img src={type.src} onError={() => setFailedType(type.src)} alt={type.title} loading="lazy" />
        <span className={styles.credit}>Reference image</span>
      </a>
    );
  }

  return (
    <div className={styles.photo} aria-hidden>
      <Plane size={32} strokeWidth={1.4} />
    </div>
  );
}
