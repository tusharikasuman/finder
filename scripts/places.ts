// Rebuilds lib/places.json from OpenStreetMap: node --experimental-strip-types scripts/places.ts
import { writeFileSync } from "node:fs";
import type { City } from "../lib/types.ts";

const BOX: Record<City, string> = {
  Gurugram: "(28.34,76.88,28.54,77.13)", Delhi: "(area.dl)", Bangalore: "(12.80,77.42,13.15,77.80)",
  Hyderabad: "(17.22,78.23,17.60,78.65)", Pune: "(18.40,73.65,18.70,74.02)",
};
type El = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> };
type Spot = { name: string; at: [number, number]; rank: number };

async function query(body: string): Promise<El[]> {
  for (let i = 0; ; i++) {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "user-agent": "city-areas-script/1.0" }, body: new URLSearchParams({ data: `[out:json][timeout:120];${body}out tags center;` }) });
    if (res.ok) {
      const j = await res.json() as { elements: El[]; remark?: string };
      if (!j.remark) return j.elements;
    }
    if (i === 3) throw new Error(`OpenStreetMap answered ${res.status}`);
    await new Promise((r) => setTimeout(r, 10_000 * (i + 1)));
  }
}
const { areaKey, distance } = await import("../lib/areas.ts").catch(() => { throw new Error("lib/places.json must exist; start with {\"areas\":{},\"metro\":[]}"); });
const round = (n: number) => Math.round(n * 1e4) / 1e4;
const spot = (e: El, rank: number): Spot[] => {
  const name = (e.tags["name:en"] || e.tags.name || "").replace(/\s+/g, " ").trim();
  const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  return lat && lng && /^[\x20-\x7e]{3,60}$/.test(name) && /[a-z]{2}/i.test(name) ? [{ name, at: [round(lat), round(lng)], rank }] : [];
};

/** Mapped as Pune Metro stations with nothing to say they are unopened, but not known to be in service. Remove once they open. */
const NOT_OPEN = ["Hadapsar", "Kothrud"];
/** Many stations are mapped before they open, or after they close. */
const isOpen = (t: Record<string, string>) => !t.construction && !t["construction:railway"] && !t.opening_date && t.disused !== "yes" && !t["disused:railway"]
  && !/\(u\/c\)/i.test(t.name) && !(/^\d{4}/.test(t.start_date ?? "") && t.start_date > new Date().toISOString().slice(0, 10));

const areas: Record<string, unknown[]> = {};
const metro: [string, number, number][] = [];
for (const [city, box] of Object.entries(BOX)) {
  const pre = city === "Delhi" ? `area["ISO3166-2"="IN-DL"]->.dl;` : "";
  const found = await query(`${pre}(nwr[place~"^(suburb|neighbourhood|quarter|village|town)$"][name]${box};way[landuse=residential][name]${box};nwr[railway=station][name]${box};);`);
  const groups = new Map<string, Spot[]>();
  for (const e of found) {
    if (e.tags.railway === "station") {
      if (!isOpen(e.tags) || (city === "Pune" && NOT_OPEN.includes(e.tags.name))) continue;
      if (e.tags.station !== "subway" && e.tags.subway !== "yes" && !/metro/i.test(e.tags.network ?? "")) continue;
      for (const s of spot(e, 0)) if (!metro.some((m) => areaKey(m[0]) === areaKey(s.name) && distance([m[1], m[2]], s.at) < 1)) metro.push([s.name.replace(/ (metro )?station$/i, ""), ...s.at]);
    } else for (const s of spot(e, ["suburb", "town"].includes(e.tags.place) ? 0 : e.tags.place ? 1 : 2)) groups.set(areaKey(s.name), [...(groups.get(areaKey(s.name)) ?? []), s]);
  }
  areas[city] = [...groups.values()].map((g) => {
    // The most important kind of place wins; if several of that kind are far apart, we can't tell which is meant.
    const top = g.filter((s) => s.rank === Math.min(...g.map((x) => x.rank)));
    return top.every((s) => distance(s.at, top[0].at) < 1.5) ? [top[0].name, ...top[0].at] : [top[0].name];
  }).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  console.log(city, areas[city].length, "areas,", metro.length, "metro stations so far");
}
writeFileSync(new URL("../lib/places.json", import.meta.url), JSON.stringify({ areas, metro }).replace(/\],\[/g, "],\n[") + "\n");
