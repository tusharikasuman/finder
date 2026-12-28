import { createHash } from "node:crypto";
import { areaKey } from "./areas.ts";
import type { NewListing } from "./db.ts";
import { HomeForm } from "./home.ts";
import { AMENITIES } from "./types.ts";

export const COLUMNS = ["title", "city", "area", "hub", "type", "rent", "deposit", "brokerage", "for", "furnishing", "meals", "amenities", "description", "contact", "permission", "available"] as const;
export type ImportedHome = NewListing & { id: string; taken: number };

/** Splits CSV text into rows of cells, following quotes, so a cell can hold commas and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  const s = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") { rows.at(-1)!.push(cell); cell = ""; if (c === "\n") rows.push([]); }
    else cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

const TYPES: Record<string, string> = { pg: "pg", flat: "flat", "whole flat": "flat", room: "room", "room in a flat": "room" };
const FOR: Record<string, string> = { any: "any", anyone: "any", women: "women", men: "men" };
const FURNISHED: Record<string, string> = { full: "full", semi: "semi", none: "none" };
const CITY: Record<string, string> = { gurugram: "Gurugram", gurgaon: "Gurugram", delhi: "Delhi", "new delhi": "Delhi", bangalore: "Bangalore", bengaluru: "Bangalore", hyderabad: "Hyderabad", pune: "Pune" };
const HELP: Record<string, string> = {
  title: "title needs 5 to 80 characters", city: "city must be Gurugram, Delhi, Bangalore, Hyderabad or Pune", locality: "area needs 2 to 60 characters",
  hub: "hub (nearest tech park) needs 2 to 60 characters", kind: "type must be PG, Flat or Room", rent: "rent must be a whole number from 1000",
  deposit: "deposit must be a whole number; write 0 if there is none", brokerage: "brokerage must be a whole number; write 0 if there is none",
  gender: "for must be Anyone, Women or Men", furnishing: "furnishing must be Full, Semi or None", about: "description needs 20 to 1000 characters",
  contact: "contact needs a phone number or email", amenities: `amenities can only be: ${AMENITIES.join(", ")}`,
};

/** Reads a sheet of homes. Every problem is reported with its row number as the spreadsheet shows it. */
export function readHomes(text: string): { homes: ImportedHome[]; errors: string[] } {
  const [head, ...rows] = parseCsv(text);
  const names = head.map((h) => h.trim().toLowerCase());
  const missing = COLUMNS.filter((c) => !names.includes(c));
  if (missing.length) return { homes: [], errors: [`Missing columns: ${missing.join(", ")}`] };
  const homes: ImportedHome[] = [], errors: string[] = [], seen = new Map<string, number>();
  rows.forEach((cells, i) => {
    if (cells.every((c) => !c.trim())) return;
    const row = i + 2;
    const get = (c: (typeof COLUMNS)[number]) => (cells[names.indexOf(c)] ?? "").trim();
    const low = (c: (typeof COLUMNS)[number]) => get(c).toLowerCase();
    // Empty stays invalid: a missing deposit must not quietly become "no deposit".
    const money = (c: "rent" | "deposit" | "brokerage") => get(c).replace(/[₹,\s]/g, "") || "missing";
    const bad: string[] = [];
    for (const c of ["meals", "available"] as const) if (!["yes", "no"].includes(low(c))) bad.push(`${c} must be Yes or No`);
    if (low("permission") !== "yes") bad.push("permission must be Yes: only add homes whose owner agreed to be listed");
    if (/^\d(\.\d+)?e\+\d+$/i.test(get("contact"))) bad.push("contact was shortened by the spreadsheet; format that column as plain text and type the number again");
    const p = HomeForm.safeParse({
      title: get("title"), city: CITY[low("city")], locality: get("area"), hub: get("hub"), kind: TYPES[low("type")],
      rent: money("rent"), deposit: money("deposit"), brokerage: money("brokerage"), gender: FOR[low("for")], furnishing: FURNISHED[low("furnishing")],
      meals: low("meals") === "yes" ? "1" : "", about: get("description"), contact: get("contact"),
      amenities: get("amenities").split(",").map((a) => a.trim()).filter(Boolean).map((a) => AMENITIES.find((x) => x.toLowerCase() === a.toLowerCase()) ?? a),
    });
    if (!p.success) bad.push(...new Set(p.error.issues.map((e) => HELP[String(e.path[0])] ?? e.message)));
    if (bad.length || !p.success) { errors.push(...bad.map((b) => `Row ${row}: ${b}`)); return; }
    // The same home keeps its id, so importing an updated sheet changes it instead of adding a copy.
    const same = [p.data.city, areaKey(p.data.locality), areaKey(p.data.title), p.data.contact.toLowerCase().replace(/[\s()-]/g, "")].join("|");
    const id = "sheet-" + createHash("sha256").update(same).digest("hex").slice(0, 20);
    if (seen.has(id)) { errors.push(`Row ${row}: same title, area and contact as row ${seen.get(id)}`); return; }
    seen.set(id, row);
    homes.push({ ...p.data, id, taken: low("available") === "yes" ? 0 : 1 });
  });
  if (!homes.length && !errors.length) errors.push("There are no homes in this file.");
  return { homes, errors };
}
