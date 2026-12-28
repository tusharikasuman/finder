import { z } from "zod";
import { cleanArea } from "./areas.ts";
import { AMENITIES, CITIES } from "./types.ts";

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
