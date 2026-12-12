import { getAircraftPhoto } from "@/lib/photos";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const photo = await getAircraftPhoto({ reg: sp.get("reg") ?? undefined, hex: sp.get("hex") ?? undefined });
  return Response.json({ photo }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
