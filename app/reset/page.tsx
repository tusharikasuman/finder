import type { Metadata } from "next";
import Link from "next/link";
import { reset } from "@/app/account/email-actions";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  return (
    <>
      <section className="band hero"><h1>Choose a new password</h1><p className="lead">This signs you out everywhere else.</p></section>
      <section className="band">
        {error === "short" && <p role="alert" className="alert">Use at least 8 characters.</p>}
        {!token ? <p role="alert" className="alert">That link has expired or was already used. <Link href="/forgot">Get a new one</Link></p>
          : <form action={reset} className="quiz"><input type="hidden" name="token" value={token} />
            <label className="wide">New password<input name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></label><button>Save password</button></form>}
      </section>
    </>
  );
}
