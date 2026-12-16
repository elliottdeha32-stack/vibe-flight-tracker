import { parseBriefing } from "@/lib/briefing";
import { isPlausibleSimbriefId, simbriefLookupParam } from "@/lib/simbrief";

const headers = { "Cache-Control": "private, no-store" };

function failure(error: "account" | "missing" | "unavailable") {
  const messages = {
    account: "Check your SimBrief Pilot ID or alias in account settings, then try again.",
    missing: "SimBrief has no flight plan for this pilot. Generate a flight in SimBrief first, then import it here.",
    unavailable: "Couldn’t load your flight plan from SimBrief. Please try again in a moment.",
  };
  return Response.json({ error: messages[error] }, { headers, status: { account: 400, missing: 404, unavailable: 502 }[error] });
}

export async function POST(request: Request) {
  const id = (await request.json().catch(() => null))?.id;
  if (typeof id !== "string" || !isPlausibleSimbriefId(id)) return failure("account");

  const { key, value } = simbriefLookupParam(id);
  const query = new URLSearchParams({ [key]: value, json: "1" });
  try {
    const response = await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${query}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    // The fetcher returns status 400 for both unknown pilots and pilots without a generated plan.
    if (!response.ok && response.status !== 400) return failure("unavailable");
    const result = parseBriefing(await response.json());
    if (result.error) return failure(result.error);
    if (!response.ok) return failure("unavailable");
    return Response.json(result, { headers });
  } catch {
    return failure("unavailable");
  }
}
