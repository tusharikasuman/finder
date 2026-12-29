"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { askContact, db, deleteListing, reportListing, saveListing, savePg, setTaken, setVacancies } from "@/lib/db";
import { HomeForm, readRooms, readVacancies } from "@/lib/home";
import { deletePhoto } from "@/lib/photos";
import { requireUser, requireVerified } from "@/lib/session";


export async function saveHome(data: FormData) {
  const user = await requireVerified("/post");
  const id = String(data.get("id") ?? "");
  const back = id ? `/post?id=${encodeURIComponent(id)}&` : "/post?";
  const p = HomeForm.safeParse({ ...Object.fromEntries(data), amenities: data.getAll("amenities") });
  if (!p.success || p.data.kind === "pg") redirect(`${back}error=invalid`);
  const saved = await saveListing(await db(), user.id, p.data, id || undefined);
  if (!saved) redirect(id ? "/owners" : "/post?error=limit");
  redirect(id ? `/listing/${saved}` : `/post/photos?id=${saved}`);
}

export async function saveHostel(data: FormData) {
  const user = await requireVerified("/owners/pg");
  const id = String(data.get("id") ?? "");
  const back = id ? `/owners/pg?id=${encodeURIComponent(id)}&` : "/owners/pg?";
  const rooms = readRooms(data);
  const p = HomeForm.safeParse({ ...Object.fromEntries(data), kind: "pg", rent: rooms?.[0].rent, deposit: rooms?.[0].deposit, amenities: data.getAll("amenities") });
  if (!p.success || !rooms) redirect(`${back}error=invalid`);
  const saved = await savePg(await db(), user.id, p.data, rooms, id || undefined);
  if (!saved) redirect(id ? "/owners" : "/owners/pg?error=limit");
  redirect(id ? "/owners?saved=1" : `/post/photos?id=${saved}`);
}
export async function saveVacancies(data: FormData) {
  const user = await requireUser("/owners"), free = readVacancies(data);
  if (!free) redirect("/owners?error=1");
  await setVacancies(await db(), user.id, String(data.get("id")), free);
  redirect("/owners?saved=1");
}

export async function toggleTaken(data: FormData) {
  await setTaken(await db(), (await requireUser("/owners")).id, String(data.get("id")), !!data.get("taken"));
  redirect("/owners");
}
export async function removeHome(data: FormData) {
  await deleteListing(await db(), (await requireUser("/owners")).id, String(data.get("id")));
  redirect("/owners");
}
export async function showContact(data: FormData) {
  const to = `/listing/${encodeURIComponent(String(data.get("id")))}`;
  const user = await requireVerified(to);
  await askContact(await db(), user.id, String(data.get("id")));
  redirect(`${to}#contact`);
}
export async function report(data: FormData) {
  const id = String(data.get("id"));
  const user = await requireVerified(`/listing/${encodeURIComponent(id)}`);
  const reason = z.enum(["fake", "taken", "wrong", "money"]).safeParse(data.get("reason"));
  if (reason.success) await reportListing(await db(), user.id, id, reason.data);
  redirect(`/listing/${encodeURIComponent(id)}`);
}
export async function removePhoto(data: FormData) {
  await deletePhoto(await db(), (await requireUser("/owners")).id, String(data.get("id")));
  redirect(`/post/photos?id=${encodeURIComponent(String(data.get("listing")))}`);
}
