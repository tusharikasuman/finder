import { db } from "@/lib/db";
import { readPhoto } from "@/lib/photos";
import { currentUser } from "@/lib/session";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const size = new URL(req.url).searchParams.get("s") === "thumb" ? "thumb" : "full";
  const data = await readPhoto(await db(), (await params).id, size, (await currentUser())?.id);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "content-type": "image/webp", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
