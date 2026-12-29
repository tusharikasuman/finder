import Link from "next/link";
import { db, findListings } from "@/lib/db";
import { cleanArea } from "@/lib/areas";
import { CITIES, KINDS, isCity } from "@/lib/types";
import { GENDER, inr } from "@/lib/format";
import AreaInput from "./area-input";
import { CityArt, HomeArt } from "./art";

type Q = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams: Promise<Q> }) {
  const sp = await searchParams;
  const s = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const city = isCity(s("city")) ? s("city") : "";
  const kind = s("kind") in KINDS ? s("kind") : "";
  const who = ["women", "men"].includes(s("who")) ? s("who") : "";
  const max = Math.min(10_000_000, Math.max(0, Math.floor(Number(s("max")) || 0)));
  const q = s("q").slice(0, 80);
  // "DLF Ph 3" should find homes in "DLF Phase 3".
  const searched = (city ? [city] : [...CITIES]).filter(isCity).map((c) => cleanArea(c, q)).find((a) => a !== q) ?? q;
  const everywhere = await findListings(await db(), { kind, who, max, q: searched });
  const homes = city ? everywhere.filter((h) => h.city === city) : everywhere;
  // Changing city keeps the other filters.
  const to = (c: string) => {
    const p = new URLSearchParams(Object.entries({ city: c, kind, who, max: max ? String(max) : "", q }).filter(([, v]) => v));
    return p.size ? `/?${p}` : "/";
  };

  return (
    <>
      <section className="band hero street">
        <h1>New city, new job. Which window is yours?</h1>
        <ul className="skyline" data-picked={city ? "" : undefined}>
          {CITIES.map((c) => {
            const n = everywhere.filter((h) => h.city === c).length;
            return <li key={c}><Link href={to(c === city ? "" : c)} scroll={false} aria-current={c === city ? "true" : undefined}>
              <CityArt city={c} /><span className="sign"><b>{c}</b> <small>{n} {n === 1 ? "home" : "homes"}</small></span></Link></li>;
          })}
        </ul>
      </section>
      <section className="band road">
        <form className="search" key={JSON.stringify([city, kind, who, max, q])}>
          {city && <input type="hidden" name="city" value={city} />}
          <label>Area or tech park<AreaInput name="q" defaultValue={q} placeholder="HSR, HITEC City" /></label>
          <label>Type<select name="kind" defaultValue={kind}><option value="">Any type</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Rent up to<input name="max" type="number" min="0" step="500" defaultValue={max || ""} placeholder="₹ a month" /></label>
          <label>For<select name="who" defaultValue={who}><option value="">Anyone</option><option value="women">A woman</option><option value="men">A man</option></select></label>
          <button>Search</button>
        </form>
      </section>
      <section className="band">
        <div className="results"><h2>{homes.length} {homes.length === 1 ? "home" : "homes"}{city && ` in ${city}`}</h2>
          {city && <Link href={to("")} scroll={false}>Show all cities</Link>}
          <p>Lit windows show what&rsquo;s for rent: a room, a floor or a PG&rsquo;s free beds.</p></div>
        {homes.length === 0 && <p>Nothing fits yet. Try a higher rent or <Link href="/">clear the filters</Link>.</p>}
        <ul className="homes">
          {homes.map((h) => (
            <li key={h.id}>
              <Link href={`/listing/${h.id}`} className="home">
                <div className="pic">{h.cover ? <img src={`/photos/${h.cover}?s=thumb`} alt="" loading="lazy" /> : <HomeArt id={h.id} city={h.city} kind={h.kind} vacant={h.vacant} />}
                  {h.id.startsWith("demo-") && <span className="sample">Sample</span>}</div>
                <p className="price">{(h.options ?? 0) > 1 && <small>from </small>}{inr(h.rent)}<small> a month</small></p>
                <h3>{h.title}</h3>
                <p>{h.locality}, {h.city}<br />Near {h.hub}</p>
                <p className="facts">{[KINDS[h.kind], GENDER[h.gender], h.meals && "Meals", h.vacant && `${h.vacant} ${h.vacant === 1 ? "bed" : "beds"} free`].filter(Boolean).join(" · ")}<br /><b>{inr(h.rent + h.deposit + h.brokerage)}</b> to move in</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
