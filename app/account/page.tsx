import Link from "next/link";
import { db, ownListings, REPORTS_TO_HIDE } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { inr } from "@/lib/format";
import { removeHome, toggleTaken } from "@/app/post/actions";
import { closeAccount, signOut } from "./actions";

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/account");
  const { error } = await searchParams;
  const homes = ownListings(db(), user.id);
  return (
    <>
      <section className="band hero"><h1>Your homes</h1><p className="lead">{user.email}</p><Link className="button" href="/post">Post a home</Link></section>
      <section className="band">
        {error && <p role="alert" className="alert">{error === "wait" ? "Too many tries. Wait a while and try again." : "That password isn't right, so your account wasn't deleted."}</p>}
        {!user.verified && <p className="alert">Your email isn&rsquo;t confirmed yet. <Link href="/verify">Confirm it</Link> to post homes and see contacts.</p>}
        {homes.length === 0 && <p>You haven&rsquo;t posted a home yet.</p>}
        {homes.map((h) => (
          <div key={h.id} className="own">
            <h2><Link href={`/listing/${h.id}`}>{h.title}</Link></h2>
            <p>{h.locality}, {h.city} · {inr(h.rent)} a month · <b>{h.reports >= REPORTS_TO_HIDE ? "Hidden after several reports" : h.taken ? "Marked as taken" : "Showing in search"}</b></p>
            <div className="row">
              <Link href={`/post?id=${h.id}`}>Edit</Link>
              <Link href={`/post/photos?id=${h.id}`}>Photos</Link>
              <form action={toggleTaken}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="taken" value={h.taken ? "" : "1"} /><button className="plain">{h.taken ? "Show it again" : "Mark as taken"}</button></form>
              <details><summary>Delete</summary><form action={removeHome}><input type="hidden" name="id" value={h.id} /><button>Delete this home for good</button></form></details>
            </div>
          </div>
        ))}
        <form action={signOut}><button className="plain">Sign out</button></form>
        <details><summary>Delete my account</summary>
          <form action={closeAccount} className="quiz"><p className="wide">This removes your homes, your flatmate profile and your account. It can&rsquo;t be undone.</p>
            <label>Your password<input name="password" type="password" required autoComplete="current-password" /></label><button className="wide">Delete my account</button></form></details>
      </section>
    </>
  );
}
