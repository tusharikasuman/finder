import Link from "next/link";
import type { User } from "@/lib/auth";

/** Shown in place of a feature that needs a confirmed account. */
export default function Gate({ user, next, why }: { user?: User; next: string; why: string }) {
  const to = `${user ? "/verify" : "/signin"}?next=${encodeURIComponent(next)}`;
  return <section className="band"><p className="lead">{why}</p><Link className="button" href={to}>{user ? "Confirm your email" : "Sign in or join"}</Link></section>;
}
