"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkLogin, createUser, deleteUser, endSession, issueToken, limiter, safeNext } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendVerify } from "@/lib/mail";
import { COOKIE, requireUser, signIn } from "@/lib/session";

const Creds = z.object({ email: z.string().trim().max(200).pipe(z.email()), password: z.string().min(8).max(200) });
const tries = limiter(10, 15 * 60_000);
const joins = limiter(100, 3_600_000);

export async function enter(data: FormData) {
  const next = safeNext(data.get("next"));
  const joining = data.get("mode") === "join";
  const back = (error: string): never => redirect(`/signin?${joining ? "mode=join&" : ""}error=${error}&next=${encodeURIComponent(next)}`);
  const c = Creds.safeParse({ email: data.get("email"), password: data.get("password") });
  if (!c.success) return back("invalid");
  const { email, password } = c.data;
  if (joining ? !joins("all") : !tries(email.toLowerCase())) return back("wait");
  const user = await (joining ? createUser : checkLogin)(await db(), email, password);
  if (!user) return back(joining ? "exists" : "wrong");
  await signIn(user.id);
  if (joining) {
    const ok = await sendVerify(user.email, await issueToken(await db(), user.id, "verify"), next);
    redirect(`/verify?${ok ? "" : "error=send&"}next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(await db(), token);
  jar.delete(COOKIE);
  redirect("/");
}

export async function closeAccount(data: FormData) {
  const user = await requireUser("/account");
  if (!tries(user.email)) redirect("/account?error=wait");
  if (!(await checkLogin(await db(), user.email, String(data.get("password") ?? "").slice(0, 200)))) redirect("/account?error=wrong");
  await deleteUser(await db(), user.id);
  (await cookies()).delete(COOKIE);
  redirect("/");
}
