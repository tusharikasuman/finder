import Link from "next/link";
import { db, findListings } from "@/lib/db";
import { CITIES, KINDS, isCity } from "@/lib/types";
import { GENDER, inr } from "@/lib/format";

type Q = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams: Promise<Q> }) {
  const sp = await searchParams;
  const s = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const city = isCity(s("city")) ? s("city") : "";
  const kind = s("kind") in KINDS ? s("kind") : "";
  const who = ["women", "men"].includes(s("who")) ? s("who") : "";
  const max = Math.max(0, Math.floor(Number(s("max")) || 0));
  const q = s("q").slice(0, 80);
  const homes = findListings(db(), { city, kind, who, max, q });

  return (
    <>
      <section className="band hero">
        <h1>New city, new job. Find the home that goes with it.</h1>
        <form className="search" key={JSON.stringify([city, kind, who, max, q])}>
          <label>City<select name="city" defaultValue={city}><option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Area or tech park<input name="q" defaultValue={q} placeholder="HSR, HITEC City" /></label>
          <label>Type<select name="kind" defaultValue={kind}><option value="">Any type</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Rent up to<input name="max" type="number" min="0" step="500" defaultValue={max || ""} placeholder="₹ a month" /></label>
          <label>For<select name="who" defaultValue={who}><option value="">Anyone</option><option value="women">A woman</option><option value="men">A man</option></select></label>
          <button>Search</button>
        </form>
      </section>
      <section className="band">
        <h2>{homes.length} {homes.length === 1 ? "home" : "homes"}{city && ` in ${city}`}</h2>
        {homes.length === 0 && <p>Nothing fits yet. Try a higher rent or <Link href="/">clear the filters</Link>.</p>}
        <ul className="homes">
          {homes.map((h) => (
            <li key={h.id}>
              <Link href={`/listing/${h.id}`} className="home">
                {h.cover && <img src={`/photos/${h.cover}?s=thumb`} alt="" loading="lazy" />}
                <span className="price">{inr(h.rent)}<small> a month</small></span>
                <h3>{h.title}</h3>
                <p>{h.locality}, {h.city}<br />Near {h.hub}</p>
                <p className="tags"><span>{KINDS[h.kind]}</span><span>{GENDER[h.gender]}</span>{h.meals ? <span>Meals</span> : null}{h.id.startsWith("demo-") && <span className="sample">Sample</span>}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
