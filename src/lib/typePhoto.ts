import { getWikiPage } from "./aircraft";

const API = "https://en.wikipedia.org/api/rest_v1/page/summary";
const OK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const FAIL_TTL_MS = 10 * 60 * 1000;
const USER_AGENT = "SimpleFlights/0.1 (+https://github.com/elliottdeha32-stack/vibe-flight-tracker)";

export interface TypePhoto {
  src: string;
  link: string;
  title: string;
}

const g = globalThis as unknown as { __typePhotoCache?: Map<string, { at: number; ttl: number; photo: TypePhoto | null }> };
const cache = (g.__typePhotoCache ??= new Map());

/** A representative (not airframe-specific) photo of the aircraft type, from the type's Wikipedia article. */
export async function getTypePhoto(typeCode: string): Promise<TypePhoto | null> {
  const page = getWikiPage(typeCode);
  if (!page) return null;

  const hit = cache.get(page);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.photo;

  let photo: TypePhoto | null = null;
  let ttl = FAIL_TTL_MS;
  try {
    const res = await fetch(`${API}/${encodeURIComponent(page)}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        thumbnail?: { source: string };
        content_urls?: { desktop?: { page?: string } };
      };
      if (data.thumbnail?.source) {
        photo = {
          src: data.thumbnail.source,
          link: data.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${page}`,
          title: data.title ?? page.replace(/_/g, " "),
        };
        ttl = OK_TTL_MS;
      }
    }
  } catch {
    // Fall through: the UI shows a plain placeholder and we retry after FAIL_TTL_MS.
  }
  cache.set(page, { at: Date.now(), ttl, photo });
  return photo;
}
