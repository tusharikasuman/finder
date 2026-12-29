"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { issueToken, limiter, resetPassword, safeNext, userByEmail, verifyEmail } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendReset, sendVerify } from "@/lib/mail";
import { requireUser, signIn } from "@/lib/session";

const resends = limiter(5, 3_600_000);
const resets = limiter(3, 3_600_000);
const allResets = limiter(200, 3_600_000);

export async function resend(data: FormData) {
  const next = safeNext(data.get("next"));
  const user = await requireUser(next);
  const to = `/verify?next=${encodeURIComponent(next)}`;
  if (user.verified) redirect(next);
  if (!resends(user.id)) redirect(`${to}&error=wait`);
  const ok = await sendVerify(user.email, await issueToken(await db(), user.id, "verify"), next);
  redirect(ok ? `${to}&sent=1` : `${to}&error=send`);
}

// A button press, not the link itself, confirms: mail scanners open links on their own.
export async function confirm(data: FormData) {
  const next = safeNext(data.get("next"));
  const token = String(data.get("token") ?? "");
  // Must be signed in to the same account, so someone who joined with your address can't get you to confirm it for them.
  const user = await requireUser(`/verify?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`);
  if (!user.verified && !await verifyEmail(await db(), user.id, token)) redirect(`/verify?error=link&next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function forgot(data: FormData) {
  const email = z.email().max(200).safeParse(String(data.get("email") ?? "").trim().toLowerCase());
  if (!email.success) redirect("/forgot?error=1");
  if (resets(email.data) && allResets("all")) {
    const user = await userByEmail(await db(), email.data);
    // Sent after the reply, so neither the page nor its speed shows whether the account exists.
    if (user) after(async () => sendReset(user.email, await issueToken(await db(), user.id, "reset")));
  }
  redirect("/forgot?sent=1");
}

export async function reset(data: FormData) {
  const token = String(data.get("token") ?? "");
  const password = z.string().min(8).max(200).safeParse(data.get("password"));
  if (!password.success) redirect(`/reset?error=short&token=${encodeURIComponent(token)}`);
  const id = await resetPassword(await db(), token, password.data);
  if (!id) redirect("/reset?error=link");
  await signIn(id);
  redirect("/account");
}
