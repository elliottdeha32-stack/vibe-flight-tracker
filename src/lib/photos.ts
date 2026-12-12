const API = "https://api.planespotters.net/pub/photos";
const TTL_MS = 24 * 60 * 60 * 1000;
const USER_AGENT = "SimpleFlights/0.1 (+https://github.com/elliottdeha32-stack/vibe-flight-tracker)";

export interface AircraftPhoto {
  src: string;
  link: string;
  photographer: string;
}

const g = globalThis as unknown as { __photoCache?: Map<string, { at: number; photo: AircraftPhoto | null }> };
const cache = (g.__photoCache ??= new Map());

interface PlanespottersResponse {
  photos?: {
    thumbnail_large?: { src: string };
    thumbnail?: { src: string };
    link: string;
    photographer: string;
  }[];
}

/** Photos come from Planespotters.net's public API; always link back to the photographer. */
export async function getAircraftPhoto(opts: { reg?: string; hex?: string }): Promise<AircraftPhoto | null> {
  const reg = opts.reg?.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const hex = opts.hex?.toUpperCase().replace(/[^A-F0-9]/g, "");
  const path = reg ? `reg/${reg}` : hex ? `hex/${hex}` : null;
  if (!path) return null;

  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.photo;

  try {
    const res = await fetch(`${API}/${path}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as PlanespottersResponse;
    const p = data.photos?.[0];
    const src = p?.thumbnail_large?.src ?? p?.thumbnail?.src;
    const photo = p && src ? { src, link: p.link, photographer: p.photographer } : null;
    cache.set(path, { at: Date.now(), photo });
    return photo;
  } catch {
    return null;
  }
}
