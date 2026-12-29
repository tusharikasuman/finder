import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, MAX_HOMES, ownListings, roomsOf } from "@/lib/db";
import { requireVerified } from "@/lib/session";
import { AMENITIES, CITIES } from "@/lib/types";
import { FURNISHING, GENDER } from "@/lib/format";
import { saveHostel } from "@/app/post/actions";
import AreaInput from "@/app/area-input";
import RoomRows from "./rooms";

export const metadata: Metadata = { title: "List your PG" };
const opts = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => <option key={k} value={k}>{v}</option>);

export default async function Pg({ searchParams }: { searchParams: Promise<{ id?: string; error?: string }> }) {
  const { id, error } = await searchParams;
  const user = await requireVerified(id ? `/owners/pg?id=${encodeURIComponent(id)}` : "/owners/pg");
  const h = id ? (await ownListings(await db(), user.id)).find((o) => o.id === id && o.kind === "pg") : undefined;
  if (id && !h) notFound();
  const has = h?.amenities.split(",") ?? [];
  return (
    <>
      <section className="band hero"><h1>{h ? "Edit your PG" : "List your PG"}</h1><p className="lead">It&rsquo;s free. You can add photos next.</p></section>
      <section className="band">
        {error && <p role="alert" className="alert">{error === "limit" ? `You can have up to ${MAX_HOMES} listings. Delete one to add another.` : "Some details were missing or out of range. Please check them and try again."}</p>}
        <form action={saveHostel} className="quiz">
          {h && <input type="hidden" name="id" value={h.id} />}
          <label className="wide">PG name<input name="title" required minLength={5} maxLength={80} defaultValue={h?.title} placeholder="Sri Lakshmi PG for Women" /></label>
          <label>City<select name="city" defaultValue={h?.city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Area<AreaInput name="locality" required minLength={2} maxLength={60} defaultValue={h?.locality} placeholder="HSR Layout" /></label>
          <label>Nearest tech park or hub<input name="hub" required minLength={2} maxLength={60} defaultValue={h?.hub} placeholder="Outer Ring Road" /></label>
          <RoomRows rooms={h ? await roomsOf(await db(), h.id) : []} />
          <label>Who it&rsquo;s for<select name="gender" defaultValue={h?.gender}>{opts(GENDER)}</select></label>
          <label>Furnishing<select name="furnishing" defaultValue={h?.furnishing}>{opts(FURNISHING)}</select></label>
          <label>Brokerage (₹)<input name="brokerage" type="number" required min={0} max={10000000} defaultValue={h?.brokerage ?? 0} /></label>
          <fieldset className="wide"><legend>What it has</legend>
            <label className="check"><input type="checkbox" name="meals" defaultChecked={!!h?.meals} />Meals included</label>
            {AMENITIES.map((a) => <label key={a} className="check"><input type="checkbox" name="amenities" value={a} defaultChecked={has.includes(a)} />{a}</label>)}
          </fieldset>
          <label className="wide">About your PG<textarea name="about" required minLength={20} maxLength={1000} rows={4} defaultValue={h?.about} placeholder="Food timings, house rules, notice period, what's nearby" /></label>
          <label className="wide">Phone or email for tenants<input name="contact" required minLength={5} maxLength={80} defaultValue={h?.contact} /><small>Shown only to people with a confirmed account.</small></label>
          <button>{h ? "Save changes" : "List my PG"}</button>
        </form>
      </section>
    </>
  );
}
