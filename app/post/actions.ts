"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, deleteListing, reportListing, saveListing, setTaken } from "@/lib/db";
import { HomeForm } from "@/lib/home";
import { deletePhoto } from "@/lib/photos";
import { requireUser, requireVerified } from "@/lib/session";


export async function saveHome(data: FormData) {
  const user = await requireVerified("/post");
  const id = String(data.get("id") ?? "");
  const back = id ? `/post?id=${encodeURIComponent(id)}&` : "/post?";
  const p = HomeForm.safeParse({ ...Object.fromEntries(data), amenities: data.getAll("amenities") });
  if (!p.success) redirect(`${back}error=invalid`);
  const saved = saveListing(db(), user.id, p.data, id || undefined);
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
