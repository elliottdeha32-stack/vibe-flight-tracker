"use client";

import { useEffect, useState } from "react";

interface Photo {
  src: string;
  link: string;
  photographer: string;
}

// Shared across cards so refreshing/reshuffling the list doesn't refetch photos we already have.
const photoCache = new Map<string, Photo | null>();

export function AircraftPhoto({ reg, hex }: { reg?: string; hex?: string }) {
  const key = reg ?? hex ?? "";
  const [state, setState] = useState<{ key: string; photo: Photo | null } | null>(
    photoCache.has(key) ? { key, photo: photoCache.get(key) ?? null } : null,
  );

  useEffect(() => {
    if (!key || photoCache.has(key)) return;
    let cancelled = false;
    const params = new URLSearchParams(reg ? { reg } : { hex: hex ?? "" });
    fetch(`/api/photo?${params}`)
      .then((r) => r.json() as Promise<{ photo: Photo | null }>)
      .then(({ photo }) => {
        photoCache.set(key, photo);
        if (!cancelled) setState({ key, photo });
      })
      .catch(() => {
        if (!cancelled) setState({ key, photo: null });
      });
    return () => {
      cancelled = true;
    };
  }, [key, reg, hex]);

  const photo = state?.key === key ? state.photo : null;
  if (!photo) {
    return (
      <div className="photo placeholder" aria-hidden>
        ✈
      </div>
    );
  }
  return (
    <a className="photo" href={photo.link} target="_blank" rel="noopener noreferrer" title={`Photo: ${photo.photographer} / Planespotters.net`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote thumbnails from a third-party CDN */}
      <img src={photo.src} alt={`Aircraft ${reg ?? ""}`} loading="lazy" />
      <span className="photo-credit">© {photo.photographer}</span>
    </a>
  );
}
