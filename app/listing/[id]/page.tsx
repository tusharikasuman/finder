import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getListing, hasReported, ownerContact, ownListings, roomsOf } from "@/lib/db";
import { nearestMetro } from "@/lib/areas";
import { photoIds } from "@/lib/photos";
import { currentUser } from "@/lib/session";
import { report, showContact } from "@/app/post/actions";
import { KINDS, SHARING } from "@/lib/types";
import { HomeArt } from "@/app/art";
import { FURNISHING, ago, GENDER, inr } from "@/lib/format";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const h = await getListing(await db(), (await params).id, user?.id);
  if (!h) notFound();
  const sample = h.id.startsWith("demo-");
  const mine = !!user && (await ownListings(await db(), user.id)).some((o) => o.id === h.id);
  const photos = await photoIds(await db(), h.id);
  const metro = nearestMetro(h.city, h.locality);
  const rooms = await roomsOf(await db(), h.id);
  const cheapest = rooms.find((r) => r.rent === h.rent && r.deposit === h.deposit && (r.vacant || !h.vacant));
  const contact = user?.verified && !mine && !sample ? await ownerContact(await db(), user.id, h.id) : "";
  const months = h.deposit / h.rent;
  return (
    <>
      <section className={photos.length ? "band hero" : "band hero split"}>
        <div><p><Link href={`/?city=${h.city}`}>All homes in {h.city}</Link>{sample && <> <span className="sample">Sample</span></>}</p>
        <h1>{h.title}</h1>
        <p className="lead">{h.locality}, {h.city}. Near {h.hub}.</p></div>
        {photos.length === 0 && <HomeArt id={h.id} city={h.city} kind={h.kind} vacant={h.vacant} />}
      </section>
      {photos.length > 0 && <section className="band gallery" aria-label="Photos">
        {photos.map((p, i) => <a key={p} href={`/photos/${p}`}><img src={`/photos/${p}${i ? "?s=thumb" : ""}`} alt={`Photo ${i + 1} of ${h.title}`} /></a>)}
      </section>}
      <section className="band two">
        <div>
          <p className="lead">{h.about}</p>
          <ul className="has">{[KINDS[h.kind], GENDER[h.gender], FURNISHING[h.furnishing], h.meals ? "Meals included" : "", ...h.amenities.split(",")].filter(Boolean).map((a) => <li key={a}>{a}</li>)}</ul>
          {rooms.length > 0 && <><h2>Rooms</h2>
            <table className="rooms"><thead><tr><th>Type</th><th>Rent a month</th><th>Deposit</th><th>Free beds</th></tr></thead>
              <tbody>{rooms.map((r) => <tr key={r.beds}><td>{SHARING[r.beds]}</td><td>{inr(r.rent)}</td><td>{inr(r.deposit)}</td><td>{r.vacant || "Full"}</td></tr>)}</tbody></table></>}
          {h.confirmed && <p>The owner confirmed this {ago(h.confirmed)}.</p>}
          {metro && <><h2>Nearest metro</h2>
            <p><b>{metro.name}</b>, about {metro.km < 1 ? `${Math.max(1, Math.round(metro.km * 10)) * 100} m` : `${metro.km.toFixed(1)} km`} from the middle of {h.locality} in a straight line. Ask how far it is from the home itself.</p></>}
          <h2 id="contact">Contact</h2>
          {sample ? <p>This is a sample home, so there&rsquo;s nobody to contact.</p>
            : mine ? <p>This is your home. <Link href="/owners">Manage it</Link></p>
            : user && !user.verified ? <p><Link href={`/verify?next=/listing/${h.id}`}>Confirm your email to see the owner&rsquo;s contact</Link></p>
            : contact ? <><p className="lead"><b>{contact}</b></p><p>Visit before you pay. Never send a token amount or deposit for a home you haven&rsquo;t seen.</p></>
            : user ? <form action={showContact}><input type="hidden" name="id" value={h.id} /><button>Show the owner&rsquo;s contact</button>
              <p>It&rsquo;s free. We keep a record that you asked. The owner sees how many people asked, not who.</p></form>
            : <p><Link href={`/signin?next=/listing/${h.id}`}>Sign in to see the owner&rsquo;s contact</Link></p>}
          {h.kind === "flat" && <p><Link href={`/flatmates?city=${h.city}`}>Find someone to split it with</Link></p>}
          {user?.verified && !mine && !sample && (await hasReported(await db(), user.id, h.id) ? <p>You reported this home. Thank you.</p> :
            <details><summary>Report this home</summary><form action={report} className="quiz"><input type="hidden" name="id" value={h.id} />
              <label>What&rsquo;s wrong<select name="reason"><option value="fake">It looks fake</option><option value="taken">Already taken</option><option value="wrong">Details are wrong</option><option value="money">Asked for money before a visit</option></select></label>
              <button>Send report</button></form></details>)}
        </div>
        <div className="bill">
          <h2>Cash you need to move in</h2>
          {rooms.length > 1 && cheapest && <p>For the cheapest free option: {SHARING[cheapest.beds].toLowerCase()}.</p>}
          <table><tbody>
            <tr><td>First month&rsquo;s rent</td><td>{inr(h.rent)}</td></tr>
            <tr><td>Deposit ({Number(months.toFixed(1))} {months === 1 ? "month" : "months"})</td><td>{inr(h.deposit)}</td></tr>
            <tr><td>Brokerage</td><td>{h.brokerage ? inr(h.brokerage) : "None"}</td></tr>
            <tr className="sum"><td>Total</td><td>{inr(h.rent + h.deposit + h.brokerage)}</td></tr>
          </tbody></table>
        </div>
      </section>
    </>
  );
}
