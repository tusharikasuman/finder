import Link from "next/link";
import { db, peopleIn, profileByToken, receivedInterests, sentInterests } from "@/lib/db";
import { match } from "@/lib/match";
import { currentUser } from "@/lib/session";
import { PEOPLE } from "@/lib/seed";
import { CITIES } from "@/lib/types";
import { inr } from "@/lib/format";
import { PersonArt } from "../art";
import Gate from "../gate";
import { remove, save, sayHi } from "./actions";

const FOOD = { veg: "Vegetarian", egg: "Eats eggs", nonveg: "Eats meat" } as const;

function Pick({ name, label, value, options }: { name: string; label: string; value?: string | number; options: [string, string][] }) {
  return <label>{label}<select name={name} defaultValue={value}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}

export default async function Flatmates({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const me = user && await profileByToken(await db(), user.id);

  if (!me || !user?.verified || sp.edit) {
    return (
      <>
        <section className="band hero"><h1>Live with someone you&rsquo;ll get along with</h1>
          <p className="lead">Tell us how you live. We match on budget, cleanliness, smoking, sleep and guests, and leave out anyone who breaks a firm preference.</p>
          <ul className="faces" aria-hidden="true">{CITIES.map((c) => <li key={c}><PersonArt p={PEOPLE.find((p) => p.city === c)!} /></li>)}</ul></section>
        {!user?.verified ? <Gate user={user} next={"/flatmates" + (sp.city ? `?city=${encodeURIComponent(sp.city)}` : "")} why="You need a confirmed account, so your matches are saved and only you can see who said hi." /> :
        <section className="band">
          {sp.error && <p role="alert" className="alert">Some answers were missing or out of range. Your name, a budget from ₹1,000 and a contact are required.</p>}
          <form action={save} className="quiz">
            <label>First name<input name="name" required maxLength={40} defaultValue={me?.name} autoComplete="given-name" /></label>
            <label>What you do<input name="work" maxLength={60} defaultValue={me?.work} placeholder="Engineer, Cyber City" /></label>
            <Pick name="city" label="City" value={me?.city ?? sp.city} options={CITIES.map((c) => [c, c])} />
            <label>Your share of the rent, up to (₹)<input name="budget" type="number" required min={1000} max={500000} defaultValue={me?.budget ?? 18000} /></label>
            <Pick name="gender" label="You are" value={me?.gender} options={[["woman", "A woman"], ["man", "A man"], ["other", "Another gender"]]} />
            <Pick name="wants" label="You want to live with" value={me?.wants} options={[["any", "Anyone"], ["woman", "Women"], ["man", "Men"], ["other", "People of another gender"]]} />
            <Pick name="food" label="You eat" value={me?.food} options={[["veg", "Vegetarian"], ["egg", "Vegetarian and eggs"], ["nonveg", "Meat too"]]} />
            <Pick name="smoking" label="Smoking" value={me?.smoking} options={[["never", "Never"], ["outside", "Only outside"], ["home", "At home"]]} />
            <Pick name="sleep" label="Sleep" value={me?.sleep} options={[["early", "Early to bed"], ["late", "Up late"]]} />
            <Pick name="tidy" label="Cleanliness" value={me?.tidy ?? 3} options={[["1", "1, very relaxed"], ["2", "2"], ["3", "3, reasonable"], ["4", "4"], ["5", "5, spotless"]]} />
            <Pick name="guests" label="Guests over" value={me?.guests} options={[["rarely", "Rarely"], ["sometimes", "Sometimes"], ["often", "Often"]]} />
            <label>Phone or email<input name="contact" required minLength={5} maxLength={80} defaultValue={me?.contact} /><small>Shown only to someone when you have both said hi.</small></label>
            <label className="wide">One line about you<input name="about" maxLength={200} defaultValue={me?.about} /></label>
            <label className="wide check"><input type="checkbox" name="vegHome" defaultChecked={!!me?.vegHome} />No meat in the house</label>
            <button>{me ? "Save changes" : "See my matches"}</button>
          </form>
        </section>}
      </>
    );
  }

  const sent = await sentInterests(await db(), me.id);
  const received = await receivedInterests(await db(), me.id);
  const matches = (await peopleIn(await db(), me.city, me.id))
    .flatMap((p) => { const m = match(me, p); return m ? [{ p, m }] : []; })
    .sort((a, b) => b.m.score - a.m.score);

  return (
    <>
      <section className="band hero"><h1>{matches.length === 0 ? `No matches in ${me.city} yet` : `${matches.length} possible ${matches.length === 1 ? "flatmate" : "flatmates"} in ${me.city}`}</h1>
        <p className="lead">{me.name}, up to {inr(me.budget)} a month. <Link href="/flatmates?edit=1">Edit your answers</Link></p></section>
      <section className="band">
        {matches.length === 0 && <p>Nobody fits your firm preferences right now. Loosening one of them may help.</p>}
        <ul className="people">
          {matches.map(({ p, m }) => (
            <li key={p.id}>
              <div><PersonArt p={p} /><strong className="score">{m.score}%<small>match</small></strong></div>
              <div>
                <h2>{p.name}</h2>
                <p>{[p.work, `up to ${inr(p.budget)}`, FOOD[p.food]].filter(Boolean).join(" · ")}</p>
                {p.about && <p>{p.about}</p>}
                {m.good.length > 0 && <p><b>In common:</b> {m.good.join(", ").toLowerCase()}</p>}
                {m.talk.length > 0 && <p><b>Talk about:</b> {m.talk.join("; ").toLowerCase()}</p>}
              <div className="act">
                {sent.get(p.id) ? <p><b>You both said hi</b><br />{sent.get(p.id)}</p>
                  : sent.has(p.id) ? <p>You said hi. If {p.name} does too, you&rsquo;ll see each other&rsquo;s contact.</p>
                  : <form action={sayHi}><input type="hidden" name="id" value={p.id} />{received.has(p.id) && <p><b>{p.name} said hi</b></p>}<button aria-label={`Say hi to ${p.name}`}>Say hi</button></form>}
                {p.demo ? <p><span className="sample">Sample</span></p> : null}
              </div></div>
            </li>
          ))}
        </ul>
        <form action={remove}><button className="plain">Delete my profile</button></form>
      </section>
    </>
  );
}
