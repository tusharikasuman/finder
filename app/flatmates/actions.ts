"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addInterest, db, deleteProfile, peopleIn, profileByToken, saveProfile } from "@/lib/db";
import { match } from "@/lib/match";
import { CITIES } from "@/lib/types";

const COOKIE = "basera_id";
const Form = z.object({
  name: z.string().trim().min(1).max(40),
  work: z.string().trim().max(60),
  about: z.string().trim().max(200),
  contact: z.string().trim().min(5).max(80),
  city: z.enum(CITIES),
  gender: z.enum(["woman", "man", "other"]),
  wants: z.enum(["any", "woman", "man", "other"]),
  budget: z.coerce.number().int().min(1000).max(500000),
  food: z.enum(["veg", "egg", "nonveg"]),
  vegHome: z.string().optional().transform((v) => (v ? 1 : 0)),
  smoking: z.enum(["never", "outside", "home"]),
  sleep: z.enum(["early", "late"]),
  tidy: z.coerce.number().int().min(1).max(5),
  guests: z.enum(["rarely", "sometimes", "often"]),
});

export async function save(data: FormData) {
  const p = Form.safeParse(Object.fromEntries(data));
  if (!p.success) redirect("/flatmates?edit=1&error=1");
  const jar = await cookies();
  // The token acts as the login until there are real accounts: random, and unreadable to page scripts.
  let token = jar.get(COOKIE)?.value;
  if (!token || !profileByToken(db(), token)) token = crypto.randomUUID();
  saveProfile(db(), token, p.data);
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 180, path: "/" });
  redirect("/flatmates");
}

async function current() {
  const token = (await cookies()).get(COOKIE)?.value;
  const me = token && profileByToken(db(), token);
  if (!token || !me) redirect("/flatmates");
  return { token, me };
}

export async function sayHi(data: FormData) {
  const { me } = await current();
  const other = peopleIn(db(), me.city, me.id).find((p) => p.id === data.get("id"));
  if (other && match(me, other)) addInterest(db(), me.id, other.id);
  redirect("/flatmates");
}

export async function remove() {
  const { token } = await current();
  deleteProfile(db(), token);
  (await cookies()).delete(COOKIE);
  redirect("/flatmates");
}
