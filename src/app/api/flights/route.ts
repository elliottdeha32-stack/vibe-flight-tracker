import { parseQuery } from "@/lib/query";
import { SearchInputError, searchFlights } from "@/lib/search";
import { ProviderError } from "@/lib/providers/types";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const parsed = parseQuery(sp);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

  const rawLimit = sp.get("limit");
  const limit = rawLimit === "all" ? rawLimit : Number(rawLimit) || undefined;
  try {
    return Response.json(await searchFlights(parsed.params, { limit }));
  } catch (err) {
    if (err instanceof SearchInputError) return Response.json({ error: err.message }, { status: 400 });
    if (err instanceof ProviderError) {
      const status = err.kind === "rate-limit" ? 429 : 502;
      return Response.json({ error: err.message }, { status });
    }
    console.error(err);
    return Response.json({ error: "Flight search failed." }, { status: 500 });
  }
}
