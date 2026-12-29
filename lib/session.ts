import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_DAYS, sessionUser, startSession } from "./auth";

export const COOKIE = "session";

/** Asked once per page view, however many parts of the page need it. */
export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? sessionUser(await db(), token) : undefined;
});
export async function requireUser(next: string) {
  return (await currentUser()) ?? redirect(`/signin?next=${encodeURIComponent(next)}`);
}
/** For anything other people see or that costs money. */
export async function requireVerified(next: string) {
  const user = await requireUser(next);
  if (!user.verified) redirect(`/verify?next=${encodeURIComponent(next)}`);
  return user;
}
export async function signIn(userId: string) {
  (await cookies()).set(COOKIE, await startSession(await db(), userId), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: SESSION_DAYS * 86_400, path: "/",
  });
}
