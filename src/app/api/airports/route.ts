import { searchAirports } from "@/lib/airports";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json({ airports: searchAirports(q) });
}
