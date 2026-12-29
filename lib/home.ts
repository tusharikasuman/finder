import { z } from "zod";
import { cleanArea } from "./areas.ts";
import { AMENITIES, CITIES, SHARING, type Room } from "./types.ts";

const money = (min: number) => z.coerce.number().int().min(min).max(10_000_000);
/** What a home needs, however it arrives. */
export const HomeForm = z.object({
  title: z.string().trim().min(5).max(80),
  city: z.enum(CITIES),
  locality: z.string().trim().min(2).max(60),
  hub: z.string().trim().min(2).max(60),
  kind: z.enum(["pg", "flat", "room"]),
  rent: money(1000), deposit: money(0), brokerage: money(0),
  gender: z.enum(["any", "women", "men"]),
  furnishing: z.enum(["full", "semi", "none"]),
  meals: z.string().optional().transform((v) => (v ? 1 : 0)),
  amenities: z.array(z.enum(AMENITIES)).transform((a) => AMENITIES.filter((x) => a.includes(x)).join(",")),
  about: z.string().trim().min(20).max(1000),
  contact: z.string().trim().min(5).max(80),
}).transform((h) => ({ ...h, locality: cleanArea(h.city, h.locality) }));

const Free = z.string().trim().regex(/^\d{1,3}$/).transform(Number);
/** Room types from a PG form: rent1, deposit1, vacant1 and so on. Rows left empty aren't offered; null if one is half filled. */
export function readRooms(data: FormData): Room[] | null {
  const rooms: Room[] = [];
  for (const beds of Object.keys(SHARING).map(Number)) {
    const [rent, deposit, vacant] = ["rent", "deposit", "vacant"].map((k) => String(data.get(k + beds) ?? "").trim());
    if (!rent && !deposit && !vacant) continue;
    if (!deposit) return null;
    const r = z.object({ rent: money(1000), deposit: money(0), vacant: Free }).safeParse({ rent, deposit, vacant });
    if (!r.success) return null;
    rooms.push({ beds, ...r.data });
  }
  return rooms.length ? rooms : null;
}
/** Free beds from the owner's dashboard. Null if any number is missing or wrong. */
export function readVacancies(data: FormData): Pick<Room, "beds" | "vacant">[] | null {
  const free = [];
  for (const beds of Object.keys(SHARING).map(Number)) {
    if (!data.has("vacant" + beds)) continue;
    const v = Free.safeParse(data.get("vacant" + beds));
    if (!v.success) return null;
    free.push({ beds, vacant: v.data });
  }
  return free;
}
