import { getTypePhoto } from "@/lib/typePhoto";

export async function GET(request: Request) {
  const type = (new URL(request.url).searchParams.get("type") ?? "").toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(type)) return Response.json({ photo: null }, { status: 400 });
  const photo = await getTypePhoto(type);
  return Response.json({ photo }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
