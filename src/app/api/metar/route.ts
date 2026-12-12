import { getMetars } from "@/lib/metar";

export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 300);
  return Response.json({ metars: await getMetars(ids) });
}
