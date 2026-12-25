"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, deleteListing, reportListing, saveListing, setTaken } from "@/lib/db";
import { deletePhoto } from "@/lib/photos";
import { requireUser, requireVerified } from "@/lib/session";
import { AMENITIES, CITIES } from "@/lib/types";

const money = (min: number) => z.coerce.number().int().min(min).max(10_000_000);
const Form = z.object({
  title: z.string().trim().min(5).max(80),
  city: z.enum(CITIES),
  locality: z.string().trim().min(2).max(60),
  hub: z.string().trim().min(2).max(60),
  kind: z.enum(["pg", "flat", "room"]),
  rent: money(1000), deposit: money(0), brokerage: money(0),
  gender: z.enum(["any", "women", "men"]),
  furnishing: z.enum(["full", "semi", "none"]),
  meals: z.string().optional().transform((v) => (v ? 1 : 0)),
  about: z.string().trim().min(20).max(1000),
  contact: z.string().trim().min(5).max(80),
});

export async function saveHome(data: FormData) {
  const user = await requireVerified("/post");
  const id = String(data.get("id") ?? "");
  const back = id ? `/post?id=${encodeURIComponent(id)}&` : "/post?";
  const p = Form.safeParse(Object.fromEntries(data));
  if (!p.success) redirect(`${back}error=invalid`);
  const amenities = AMENITIES.filter((a) => data.getAll("amenities").includes(a)).join(",");
  const saved = saveListing(db(), user.id, { ...p.data, amenities }, id || undefined);
  if (!saved) redirect(id ? "/account" : "/post?error=limit");
  redirect(id ? `/listing/${saved}` : `/post/photos?id=${saved}`);
}

export async function toggleTaken(data: FormData) {
  setTaken(db(), (await requireUser("/account")).id, String(data.get("id")), !!data.get("taken"));
  redirect("/account");
}
export async function removeHome(data: FormData) {
  deleteListing(db(), (await requireUser("/account")).id, String(data.get("id")));
  redirect("/account");
}
export async function report(data: FormData) {
  const id = String(data.get("id"));
  const user = await requireVerified(`/listing/${encodeURIComponent(id)}`);
  const reason = z.enum(["fake", "taken", "wrong", "money"]).safeParse(data.get("reason"));
  if (reason.success) reportListing(db(), user.id, id, reason.data);
  redirect(`/listing/${encodeURIComponent(id)}`);
}
export async function removePhoto(data: FormData) {
  deletePhoto(db(), (await requireUser("/account")).id, String(data.get("id")));
  redirect(`/post/photos?id=${encodeURIComponent(String(data.get("listing")))}`);
}
