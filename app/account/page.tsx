import Link from "next/link";
import { requireUser } from "@/lib/session";
import { closeAccount, signOut } from "./actions";

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/account");
  const { error } = await searchParams;
  return (
    <>
      <section className="band hero"><h1>Your account</h1><p className="lead">{user.email}</p></section>
      <section className="band">
        {error && <p role="alert" className="alert">{error === "wait" ? "Too many tries. Wait a while and try again." : "That password isn't right, so your account wasn't deleted."}</p>}
        {!user.verified && <p className="alert">Your email isn&rsquo;t confirmed yet. <Link href="/verify">Confirm it</Link> to post homes and see contacts.</p>}
        <p><Link href="/owners">Homes you&rsquo;ve listed</Link><br /><Link href="/flatmates">Your flatmate matches</Link></p>
        <form action={signOut}><button className="plain">Sign out</button></form>
        <details><summary>Delete my account</summary>
          <form action={closeAccount} className="quiz"><p className="wide">This removes your homes, your flatmate profile and your account. It can&rsquo;t be undone.</p>
            <label>Your password<input name="password" type="password" required autoComplete="current-password" /></label><button className="wide">Delete my account</button></form></details>
      </section>
    </>
  );
}
