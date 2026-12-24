import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { LISTINGS, PEOPLE } from "./seed.ts";
import type { Listing, Profile } from "./types.ts";

export const LISTING_COLS = ["id", "city", "locality", "hub", "kind", "title", "rent", "deposit", "brokerage", "gender", "furnishing", "meals", "amenities", "about"] as const;
// `contact` and `token` are deliberately not here: nothing that lists people may select them.
export const PROFILE_COLS = ["id", "city", "name", "work", "gender", "wants", "budget", "food", "vegHome", "smoking", "sleep", "tidy", "guests", "about", "demo"] as const;

export function openDb(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY, city TEXT NOT NULL, locality TEXT NOT NULL, hub TEXT NOT NULL, kind TEXT NOT NULL,
      title TEXT NOT NULL, rent INTEGER NOT NULL, deposit INTEGER NOT NULL, brokerage INTEGER NOT NULL,
      gender TEXT NOT NULL, furnishing TEXT NOT NULL, meals INTEGER NOT NULL, amenities TEXT NOT NULL, about TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY, token TEXT UNIQUE, contact TEXT NOT NULL DEFAULT '', city TEXT NOT NULL, name TEXT NOT NULL,
      work TEXT NOT NULL, gender TEXT NOT NULL, wants TEXT NOT NULL, budget INTEGER NOT NULL, food TEXT NOT NULL,
      vegHome INTEGER NOT NULL, smoking TEXT NOT NULL, sleep TEXT NOT NULL, tidy INTEGER NOT NULL,
      guests TEXT NOT NULL, about TEXT NOT NULL, demo INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS interests (
      from_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      to_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      PRIMARY KEY (from_id, to_id)
    );`);
  const seed = (table: string, cols: readonly string[], rows: object[]) => {
    const q = db.prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
    for (const r of rows) q.run(...cols.map((c) => (r as Record<string, SQLInputValue>)[c]));
  };
  seed("listings", LISTING_COLS, LISTINGS);
  seed("profiles", PROFILE_COLS, PEOPLE);
  return db;
}

const g = globalThis as { __basera?: DatabaseSync };
export const db = () => (g.__basera ??= openDb(process.env.DB_PATH || "data/app.db"));

export type Filters = { city?: string; kind?: string; max?: number; who?: string; q?: string };
export function findListings(d: DatabaseSync, f: Filters): Listing[] {
  const where: string[] = [];
  const args: SQLInputValue[] = [];
  const add = (sql: string, ...v: SQLInputValue[]) => { where.push(sql); args.push(...v); };
  if (f.city) add("city = ?", f.city);
  if (f.kind) add("kind = ?", f.kind);
  if (f.max) add("rent <= ?", f.max);
  if (f.who) add("gender IN ('any', ?)", f.who);
  if (f.q) add("instr(lower(locality || ' ' || hub || ' ' || title), lower(?)) > 0", f.q);
  const sql = `SELECT * FROM listings ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY rent`;
  return d.prepare(sql).all(...args) as unknown as Listing[];
}

export const getListing = (d: DatabaseSync, id: string) =>
  d.prepare("SELECT * FROM listings WHERE id = ?").get(id) as unknown as Listing | undefined;

const P = PROFILE_COLS.join(",");
export const profileByToken = (d: DatabaseSync, token: string) =>
  d.prepare(`SELECT ${P}, contact FROM profiles WHERE token = ?`).get(token) as unknown as (Profile & { contact: string }) | undefined;

export const peopleIn = (d: DatabaseSync, city: string, exceptId: string) =>
  d.prepare(`SELECT ${P} FROM profiles WHERE city = ? AND id <> ?`).all(city, exceptId) as unknown as Profile[];

export type NewProfile = Omit<Profile, "id" | "demo"> & { contact: string };
export function saveProfile(d: DatabaseSync, token: string, p: NewProfile) {
  const cols = [...PROFILE_COLS.filter((c) => c !== "id" && c !== "demo"), "contact"] as (keyof NewProfile)[];
  d.prepare(
    `INSERT INTO profiles (id, token, demo, ${cols.join(",")}) VALUES (?, ?, 0, ${cols.map(() => "?").join(",")})
     ON CONFLICT(token) DO UPDATE SET ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}`,
  ).run(crypto.randomUUID(), token, ...cols.map((c) => p[c]));
}

export const deleteProfile = (d: DatabaseSync, token: string) => d.prepare("DELETE FROM profiles WHERE token = ?").run(token);

export const addInterest = (d: DatabaseSync, from: string, to: string) =>
  d.prepare("INSERT OR IGNORE INTO interests (from_id, to_id) VALUES (?, ?)").run(from, to);

/** Who I said hi to; contact is filled in only when they said hi back. */
export function sentInterests(d: DatabaseSync, me: string) {
  const rows = d.prepare(
    `SELECT i.to_id AS id, CASE WHEN b.from_id IS NULL THEN NULL ELSE p.contact END AS contact
     FROM interests i JOIN profiles p ON p.id = i.to_id
     LEFT JOIN interests b ON b.from_id = i.to_id AND b.to_id = i.from_id
     WHERE i.from_id = ?`,
  ).all(me) as { id: string; contact: string | null }[];
  return new Map(rows.map((r) => [r.id, r.contact]));
}
export const receivedInterests = (d: DatabaseSync, me: string) =>
  new Set((d.prepare("SELECT from_id AS id FROM interests WHERE to_id = ?").all(me) as { id: string }[]).map((r) => r.id));
