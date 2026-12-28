import Link from "next/link";
import { redirect } from "next/navigation";
import { NAME } from "@/lib/brand";
import { safeNext } from "@/lib/auth";
import { currentUser } from "@/lib/session";
import { enter } from "@/app/account/actions";

const ERRORS: Record<string, string> = {
  invalid: "Enter a valid email and a password of at least 8 characters.",
  wrong: "That email and password don't match.",
  exists: "There's already an account with that email. Sign in instead.",
  wait: "Too many tries. Wait a while and try again.",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentUser()) redirect(next);
  const join = sp.mode === "join";
  const other = `/signin?${join ? "" : "mode=join&"}next=${encodeURIComponent(next)}`;
  return (
    <>
      <section className="band hero"><h1>{join ? `Join ${NAME}` : "Sign in"}</h1>
        <p className="lead">{join ? "Already have an account?" : "New here?"} <Link href={other}>{join ? "Sign in" : "Create an account"}</Link></p></section>
      <section className="band">
        {sp.error && ERRORS[sp.error] && <p role="alert" className="alert">{ERRORS[sp.error]}</p>}
        <form action={enter} className="quiz" key={join ? "join" : "in"}>
          <input type="hidden" name="next" value={next} /><input type="hidden" name="mode" value={join ? "join" : "in"} />
          <label className="wide">Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
          <label className="wide">Password<input name="password" type="password" required minLength={8} maxLength={200} autoComplete={join ? "new-password" : "current-password"} />{join && <small>At least 8 characters.</small>}</label>
          <button>{join ? "Create account" : "Sign in"}</button>
        </form>
        {!join && <p><Link href="/forgot">Forgot your password?</Link></p>}
      </section>
    </>
  );
}
