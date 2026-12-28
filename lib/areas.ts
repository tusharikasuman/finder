import data from "./places.json" with { type: "json" };
import type { City } from "./types.ts";

// Built by scripts/places.ts from OpenStreetMap. An area without a position is a name shared by places far apart.
type Area = [name: string, lat?: number, lng?: number];
const { areas, metro } = data as unknown as { areas: Record<City, Area[]>; metro: [string, number, number][] };

/** One spelling for comparing area names: "DLF Ph-3" and "dlf phase 3" are the same. */
export const areaKey = (s: string) => s.toLowerCase().replace(/([a-z])(\d)/g, "$1 $2").replace(/[^a-z0-9]+/g, " ").trim()
  .replace(/\bph\b/g, "phase").replace(/\bsec\b/g, "sector").replace(/\b(extn|ext)\b/g, "extension");

const byKey = Object.fromEntries(Object.entries(areas).map(([c, list]) => [c, new Map(list.map((a) => [areaKey(a[0]), a]))])) as Record<City, Map<string, Area>>;

/** The usual spelling of an area if we know it, otherwise what was typed. */
export const cleanArea = (city: City, typed: string) => byKey[city].get(areaKey(typed))?.[0] ?? typed;

export function suggestAreas(q: string, city?: City, limit = 8): string[] {
  const k = areaKey(q);
  if (k.length < 2) return [];
  const names = (city ? [city] : Object.keys(byKey) as City[]).flatMap((c) => [...byKey[c]]).filter(([key]) => ` ${key}`.includes(` ${k}`));
  names.sort(([a], [b]) => Number(b.startsWith(k)) - Number(a.startsWith(k)) || a.length - b.length);
  return [...new Set(names.map(([, a]) => a[0]))].slice(0, limit);
}

/** Straight-line distance in km. */
export function distance(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r;
  return Math.hypot(x, y) * 6371;
}

/** The metro station closest to the middle of an area, or null if we can't place the area or none is within 10 km. */
export function nearestMetro(city: City, area: string): { name: string; km: number } | null {
  const [, lat, lng] = byKey[city].get(areaKey(area)) ?? [];
  if (lat === undefined || lng === undefined) return null;
  let best: { name: string; km: number } | null = null;
  for (const [name, a, b] of metro) {
    const km = distance([lat, lng], [a, b]);
    if (km <= 10 && (!best || km < best.km)) best = { name, km };
  }
  return best;
}
