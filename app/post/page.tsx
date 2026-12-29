import { notFound, redirect } from "next/navigation";
import { db, MAX_HOMES, ownListings } from "@/lib/db";
import { requireVerified } from "@/lib/session";
import { AMENITIES, CITIES, KINDS } from "@/lib/types";
import { FURNISHING, GENDER } from "@/lib/format";
import Link from "next/link";
import AreaInput from "../area-input";
import { saveHome } from "./actions";

const opts = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => <option key={k} value={k}>{v}</option>);

export default async function Post({ searchParams }: { searchParams: Promise<{ id?: string; error?: string }> }) {
  const { id, error } = await searchParams;
  const user = await requireVerified(id ? `/post?id=${encodeURIComponent(id)}` : "/post");
  const h = id ? (await ownListings(await db(), user.id)).find((o) => o.id === id) : undefined;
  if (id && !h) notFound();
  if (h?.kind === "pg") redirect(`/owners/pg?id=${h.id}`);
  const { pg: _, ...kinds } = KINDS;
  const has = h?.amenities.split(",") ?? [];
  return (
    <>
      <section className="band hero"><h1>{h ? "Edit your home" : "List a flat or room"}</h1><p className="lead">It&rsquo;s free and shows up in search straight away. Have a PG? <Link href="/owners/pg">List it here</Link>.</p></section>
      <section className="band">
        {error && <p role="alert" className="alert">{error === "limit" ? `You can have up to ${MAX_HOMES} homes. Delete one to post another.` : "Some details were missing or out of range. Please check them and try again."}</p>}
        <form action={saveHome} className="quiz">
          {h && <input type="hidden" name="id" value={h.id} />}
          <label className="wide">Title<input name="title" required minLength={5} maxLength={80} defaultValue={h?.title} placeholder="2BHK near the metro" /></label>
          <label>City<select name="city" defaultValue={h?.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Area<AreaInput name="locality" required minLength={2} maxLength={60} defaultValue={h?.locality} placeholder="HSR Layout" /></label>
          <label>Nearest tech park or hub<input name="hub" required minLength={2} maxLength={60} defaultValue={h?.hub} placeholder="Outer Ring Road" /></label>
          <label>Type<select name="kind" defaultValue={h?.kind}>{opts(kinds)}</select></label>
          <label>Rent a month (₹)<input name="rent" type="number" required min={1000} max={10000000} defaultValue={h?.rent} /></label>
          <label>Deposit (₹)<input name="deposit" type="number" required min={0} max={10000000} defaultValue={h?.deposit} /></label>
          <label>Brokerage (₹)<input name="brokerage" type="number" required min={0} max={10000000} defaultValue={h?.brokerage ?? 0} /></label>
          <label>Who it&rsquo;s for<select name="gender" defaultValue={h?.gender}>{opts(GENDER)}</select></label>
          <label>Furnishing<select name="furnishing" defaultValue={h?.furnishing}>{opts(FURNISHING)}</select></label>
          <fieldset className="wide"><legend>What it has</legend>
            <label className="check"><input type="checkbox" name="meals" defaultChecked={!!h?.meals} />Meals included</label>
            {AMENITIES.map((a) => <label key={a} className="check"><input type="checkbox" name="amenities" value={a} defaultChecked={has.includes(a)} />{a}</label>)}
          </fieldset>
          <label className="wide">Description<textarea name="about" required minLength={20} maxLength={1000} rows={5} defaultValue={h?.about} /></label>
          <label className="wide">Phone or email for enquiries<input name="contact" required minLength={5} maxLength={80} defaultValue={h?.contact} /><small>Shown to anyone who is signed in.</small></label>
          <button>{h ? "Save changes" : "Post home"}</button>
        </form>
      </section>
    </>
  );
}
