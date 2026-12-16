import { isPlausibleSimbriefId, simbriefLookupParam } from "@/lib/simbrief";

/**
 * Checks that a SimBrief user ID / alias exists using SimBrief's public OFP fetcher.
 * valid: true/false, or null when SimBrief couldn't be reached (the UI then lets the user save anyway).
 */
export async function POST(request: Request) {
  const id = (await request.json().catch(() => null))?.id;
  return validate(id);
}

// Keep existing clients working while new requests send the identifier in the body.
export async function GET(request: Request) {
  return validate(new URL(request.url).searchParams.get("id"));
}

async function validate(id: unknown) {
  if (typeof id !== "string" || !isPlausibleSimbriefId(id)) return Response.json({ valid: false, reason: "That doesn't look like a SimBrief ID or alias." });

  const { key, value } = simbriefLookupParam(id);
  try {
    const res = await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${key}=${encodeURIComponent(value)}&json=1`, {
      headers: { "User-Agent": "SimpleFlights/0.1 (+https://github.com/elliottdeha32-stack/vibe-flight-tracker)" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as { fetch?: { status?: string } } | null;
    const status = body?.fetch?.status ?? "";
    if (/unknown user|invalid user/i.test(status)) return Response.json({ valid: false, reason: "SimBrief doesn't know that ID or alias." });
    if (!/^success|no (?:valid |saved |current )?(?:flight|ofp|plan)/i.test(status)) return Response.json({ valid: null });
    return Response.json({ valid: true });
  } catch {
    return Response.json({ valid: null });
  }
}
