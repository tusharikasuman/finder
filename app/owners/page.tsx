import type { Metadata } from "next";
import Link from "next/link";
import { ASKED_DAYS, db, ownListings, REPORTS_TO_HIDE, roomsOf, type OwnListing } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { ago, inr } from "@/lib/format";
import { SHARING, type Room } from "@/lib/types";
import { removeHome, saveVacancies, toggleTaken } from "@/app/post/actions";
import { HomeArt } from "../art";

export const metadata: Metadata = { title: "List your PG, flat or room free" };

const beds = (n: number) => `${n} free ${n === 1 ? "bed" : "beds"}`;

function Mine({ h, rooms }: { h: OwnListing; rooms: Room[] }) {
  const state = h.reports >= REPORTS_TO_HIDE ? "Hidden after several reports" : !h.taken ? "Showing in search" : rooms.length ? "Full, so hidden from search" : "Marked as taken";
  return (
    <article className="own">
      <div className="pic">{h.cover ? <img src={`/photos/${h.cover}?s=thumb`} alt="" /> : <HomeArt id={h.id} city={h.city} kind={h.kind} vacant={h.vacant} />}</div>
      <div>
        <h2><Link href={`/listing/${h.id}`}>{h.title}</Link></h2>
        <p>{h.locality}, {h.city}{rooms.length ? "" : ` · ${inr(h.rent)} a month`}<br /><b>{state}</b>{h.confirmed ? `, updated ${ago(h.confirmed)}` : ""}</p>
        <p>{h.asked ? <b>{h.asked} {h.asked === 1 ? "person" : "people"} asked for your contact</b> : "Nobody asked for your contact"} in the last {ASKED_DAYS} days</p>
        {rooms.length > 0 && <form action={saveVacancies} className="free" key={rooms.map((r) => r.vacant).join()}>
          <input type="hidden" name="id" value={h.id} />
          {rooms.map((r) => <label key={r.beds}>{SHARING[r.beds]}<input name={`vacant${r.beds}`} type="number" inputMode="numeric" required min={0} max={999} defaultValue={r.vacant} aria-label={`Free beds, ${SHARING[r.beds].toLowerCase()}`} /></label>)}
          <button>Update free beds</button>
        </form>}
        <div className="row">
          {rooms.length === 0 && (h.taken
            ? <form action={toggleTaken}><input type="hidden" name="id" value={h.id} /><button className="plain">Show it again</button></form>
            : <><form action={toggleTaken}><input type="hidden" name="id" value={h.id} /><button className="plain">Still available</button></form>
              <form action={toggleTaken}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="taken" value="1" /><button className="plain">Mark as taken</button></form></>)}
          <Link href={h.kind === "pg" ? `/owners/pg?id=${h.id}` : `/post?id=${h.id}`}>{h.kind === "pg" && !rooms.length ? "Add room types and free beds" : "Edit details"}</Link>
          <Link href={`/post/photos?id=${h.id}`}>Photos</Link>
          <details><summary>Delete</summary><form action={removeHome}><input type="hidden" name="id" value={h.id} /><button>Delete this for good</button></form></details>
        </div>
      </div>
    </article>
  );
}

export default async function Owners({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const user = await currentUser();
  const homes = user ? await ownListings(await db(), user.id) : [];

  if (homes.length === 0) return (
    <>
      <section className="band hero split">
        <div><h1>Empty beds? Put a light in the window</h1>
          <p className="lead">List your PG free and say how many beds you have. People searching near you see them straight away.</p>
          <p><Link className="button" href={user ? "/owners/pg" : "/signin?mode=join&next=/owners/pg"}>List your PG</Link></p>
          <p>Renting out a flat or one room? <Link href="/post">List it here</Link></p></div>
        <HomeArt id="owners" city="Hyderabad" kind="pg" vacant={6} />
      </section>
      <section className="band why">
        <div><h2>One page for your PG</h2><p>Add single, double and triple sharing, each with its own rent and deposit. Photos are optional.</p></div>
        <div><h2>Free beds, up to date</h2><p>Someone moved in or out? Change one number. When you&rsquo;re full, your PG leaves search until you have space again.</p></div>
        <div><h2>Tenants contact you</h2><p>Only people with a confirmed account see your phone or email. They call you directly, and we take no commission.</p></div>
      </section>
    </>
  );

  const free = homes.filter((h) => !h.taken).reduce((n, h) => n + (h.vacant ?? 0), 0);
  const rooms = await Promise.all(homes.map(async (h) => roomsOf(await db(), h.id)));
  const listsBeds = homes.some((h) => h.vacant != null);
  return (
    <>
      <section className="band hero"><h1>{listsBeds ? (free ? `You have ${beds(free)}` : "You\u2019re full") : "Your homes"}</h1>
        <p><Link className="button" href="/owners/pg">List another PG</Link></p><p><Link href="/post">List a flat or room</Link></p></section>
      <section className="band">
        {error && <p role="alert" className="alert">Enter the number of free beds for every room type, or 0 if it&rsquo;s full.</p>}
        {saved && <p role="status"><b>Saved.</b></p>}
        {homes.map((h, i) => <Mine key={h.id} h={h} rooms={rooms[i]} />)}
      </section>
    </>
  );
}
