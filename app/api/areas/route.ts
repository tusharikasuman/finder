import { suggestAreas } from "@/lib/areas";
import { isCity } from "@/lib/types";

/** Area names that match what someone is typing. */
export function GET(req: Request) {
  const p = new URL(req.url).searchParams, city = p.get("city");
  return Response.json(suggestAreas((p.get("q") ?? "").slice(0, 60), isCity(city) ? city : undefined), { headers: { "cache-control": "public, max-age=86400" } });
}
