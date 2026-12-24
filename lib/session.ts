import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_DAYS, sessionUser, startSession } from "./auth";

export const COOKIE = "basera_session";

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? sessionUser(db(), token) : undefined;
}
export async function requireUser(next: string) {
  return (await currentUser()) ?? redirect(`/signin?next=${encodeURIComponent(next)}`);
}
export async function signIn(userId: string) {
  (await cookies()).set(COOKIE, startSession(db(), userId), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: SESSION_DAYS * 86_400, path: "/",
  });
}
