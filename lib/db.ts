import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { LISTINGS, PEOPLE } from "./seed.ts";
import type { Listing, Profile, Room } from "./types.ts";

export const LISTING_COLS = ["id", "city", "locality", "hub", "kind", "title", "rent", "deposit", "brokerage", "gender", "furnishing", "meals", "amenities", "about"] as const;
// `contact`, `owner_id` and `token` are deliberately not here: nothing that lists homes or people may select them.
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
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_tokens (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reports (
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL, PRIMARY KEY (listing_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS photos (
      n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE, full BLOB NOT NULL, thumb BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rooms (
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE, beds INTEGER NOT NULL,
      rent INTEGER NOT NULL, deposit INTEGER NOT NULL, vacant INTEGER NOT NULL, PRIMARY KEY (listing_id, beds)
    );
    CREATE INDEX IF NOT EXISTS photos_by_listing ON photos (listing_id, n);`);
  // Databases made by earlier versions lack these columns.
  const columns = (table: string) => new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
  if (!columns("users").has("verified")) db.exec("ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0");
  const has = columns("listings");
  if (!has.has("owner_id")) db.exec("ALTER TABLE listings ADD COLUMN owner_id TEXT REFERENCES users(id) ON DELETE CASCADE");
  if (!has.has("contact")) db.exec("ALTER TABLE listings ADD COLUMN contact TEXT NOT NULL DEFAULT ''");
  if (!has.has("taken")) db.exec("ALTER TABLE listings ADD COLUMN taken INTEGER NOT NULL DEFAULT 0");
  if (!has.has("confirmed")) db.exec("ALTER TABLE listings ADD COLUMN confirmed INTEGER");
  const seed = (table: string, cols: readonly string[], rows: object[]) => {
    const q = db.prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
    for (const r of rows) q.run(...cols.map((c) => (r as Record<string, SQLInputValue>)[c]));
  };
  seed("listings", LISTING_COLS, LISTINGS);
  seed("profiles", PROFILE_COLS, PEOPLE);
  return db;
}

const g = globalThis as { __appDb?: DatabaseSync };
export const db = () => (g.__appDb ??= openDb(process.env.DB_PATH || "data/app.db"));

/** Homes reported by this many different accounts stop showing until someone looks at them. */
export const REPORTS_TO_HIDE = 3;
const REPORTS = "(SELECT count(*) FROM reports r WHERE r.listing_id = listings.id)";
export const VISIBLE = `taken = 0 AND ${REPORTS} < ${REPORTS_TO_HIDE}`;
const L = `${LISTING_COLS.join(",")}, confirmed, (SELECT sum(vacant) FROM rooms WHERE listing_id = listings.id) AS vacant,
  (SELECT count(*) FROM rooms WHERE listing_id = listings.id AND vacant > 0) AS options`;

export type Filters = { city?: string; kind?: string; max?: number; who?: string; q?: string };
export function findListings(d: DatabaseSync, f: Filters): Listing[] {
  const where: string[] = [VISIBLE];
  const args: SQLInputValue[] = [];
  const add = (sql: string, ...v: SQLInputValue[]) => { where.push(sql); args.push(...v); };
  if (f.city) add("city = ?", f.city);
  if (f.kind) add("kind = ?", f.kind);
  if (f.max) add("rent <= ?", f.max);
  if (f.who) add("gender IN ('any', ?)", f.who);
  if (f.q) add("instr(lower(locality || ' ' || hub || ' ' || title), lower(?)) > 0", f.q);
  const sql = `SELECT ${L}, (SELECT id FROM photos WHERE listing_id = listings.id ORDER BY n LIMIT 1) AS cover FROM listings WHERE ${where.join(" AND ")} ORDER BY rent`;
  return d.prepare(sql).all(...args) as unknown as Listing[];
}

/** A home people can see, or one of the viewer's own whatever its state. */
export const getListing = (d: DatabaseSync, id: string, viewer = "") =>
  d.prepare(`SELECT ${L} FROM listings WHERE id = ? AND ((${VISIBLE}) OR owner_id = ?)`).get(id, viewer) as unknown as Listing | undefined;

export type OwnListing = Listing & { contact: string; taken: number; reports: number };
export const ownListings = (d: DatabaseSync, owner: string) =>
  d.prepare(`SELECT ${L}, contact, taken, ${REPORTS} AS reports, (SELECT id FROM photos WHERE listing_id = listings.id ORDER BY n LIMIT 1) AS cover FROM listings WHERE owner_id = ? ORDER BY title`).all(owner) as unknown as OwnListing[];

/** Call only for signed-in viewers. */
export const ownerContact = (d: DatabaseSync, id: string) =>
  (d.prepare(`SELECT contact FROM listings WHERE id = ? AND ${VISIBLE}`).get(id) as { contact: string } | undefined)?.contact ?? "";

export const MAX_HOMES = 10;
export type NewListing = Omit<Listing, "id" | "cover" | "confirmed" | "vacant" | "options"> & { contact: string };
/** Adds a home, or edits one the owner already has. Null if it isn't theirs or they are at the limit. */
export function saveListing(d: DatabaseSync, owner: string, p: NewListing, id?: string) {
  const cols = [...LISTING_COLS.filter((c) => c !== "id"), "contact"] as (keyof NewListing)[];
  const vals = cols.map((c) => p[c]);
  if (id) {
    const r = d.prepare(`UPDATE listings SET ${cols.map((c) => `${c} = ?`).join(", ")}, confirmed = ? WHERE id = ? AND owner_id = ?`).run(...vals, Date.now(), id, owner);
    return Number(r.changes) ? id : null;
  }
  if (ownListings(d, owner).length >= MAX_HOMES) return null;
  const fresh = crypto.randomUUID();
  d.prepare(`INSERT INTO listings (id, owner_id, confirmed, ${cols.join(",")}) VALUES (?, ?, ?, ${cols.map(() => "?").join(",")})`).run(fresh, owner, Date.now(), ...vals);
  return fresh;
}

function atomic<T>(d: DatabaseSync, work: () => T): T {
  d.exec("BEGIN IMMEDIATE");
  try { const r = work(); d.exec("COMMIT"); return r; } catch (e) { d.exec("ROLLBACK"); throw e; }
}
export const roomsOf = (d: DatabaseSync, id: string) =>
  d.prepare("SELECT beds, rent, deposit, vacant FROM rooms WHERE listing_id = ? ORDER BY beds").all(id) as unknown as Room[];

/** Search uses the listing's own rent, so keep it at the cheapest free option. A PG with no free beds stops showing. */
function syncRooms(d: DatabaseSync, id: string) {
  const [best] = roomsOf(d, id).sort((a, b) => Number(!a.vacant) - Number(!b.vacant) || a.rent - b.rent);
  if (best) d.prepare("UPDATE listings SET rent = ?, deposit = ?, taken = ?, confirmed = ? WHERE id = ?").run(best.rent, best.deposit, best.vacant ? 0 : 1, Date.now(), id);
}
/** Adds or edits a PG with its room types. Null like saveListing. */
export const savePg = (d: DatabaseSync, owner: string, p: NewListing, rooms: Room[], id?: string) => atomic(d, () => {
  if (!rooms.length || (id && !ownListings(d, owner).some((h) => h.id === id && h.kind === "pg"))) return null;
  const saved = saveListing(d, owner, { ...p, kind: "pg" }, id);
  if (!saved) return null;
  d.prepare("DELETE FROM rooms WHERE listing_id = ?").run(saved);
  const add = d.prepare("INSERT INTO rooms (listing_id, beds, rent, deposit, vacant) VALUES (?, ?, ?, ?, ?)");
  for (const r of rooms) add.run(saved, r.beds, r.rent, r.deposit, r.vacant);
  syncRooms(d, saved);
  return saved;
});
export const setVacancies = (d: DatabaseSync, owner: string, id: string, free: Pick<Room, "beds" | "vacant">[]) => atomic(d, () => {
  if (!ownListings(d, owner).some((h) => h.id === id)) return;
  for (const r of free) d.prepare("UPDATE rooms SET vacant = ? WHERE listing_id = ? AND beds = ?").run(r.vacant, id, r.beds);
  syncRooms(d, id);
});
/** Adds homes collected in a spreadsheet, or updates the ones added before. All or nothing. */
export function importHomes(d: DatabaseSync, homes: (NewListing & { id: string; taken: number })[]) {
  const cols = [...LISTING_COLS, "contact", "taken", "confirmed"] as const;
  const exists = d.prepare("SELECT 1 FROM listings WHERE id = ?");
  const put = d.prepare(`INSERT INTO listings (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})
    ON CONFLICT (id) DO UPDATE SET ${cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ")}`);
  let updated = 0;
  atomic(d, () => { for (const h of homes) { if (exists.get(h.id)) updated++; put.run(...cols.map((c) => (c === "confirmed" ? Date.now() : h[c]))); } });
  return { added: homes.length - updated, updated };
}
export const setTaken = (d: DatabaseSync, owner: string, id: string, taken: boolean) =>
  d.prepare("UPDATE listings SET taken = ?, confirmed = ? WHERE id = ? AND owner_id = ? AND id NOT IN (SELECT listing_id FROM rooms)").run(taken ? 1 : 0, Date.now(), id, owner);
export const deleteListing = (d: DatabaseSync, owner: string, id: string) =>
  d.prepare("DELETE FROM listings WHERE id = ? AND owner_id = ?").run(id, owner);

/** One report per person per home; owners can't report their own and samples can't be reported. */
export const reportListing = (d: DatabaseSync, user: string, id: string, reason: string) =>
  d.prepare("INSERT OR IGNORE INTO reports (listing_id, user_id, reason) SELECT id, ?, ? FROM listings WHERE id = ? AND id NOT LIKE 'demo-%' AND owner_id IS NOT ?").run(user, reason, id, user);
export const hasReported = (d: DatabaseSync, user: string, id: string) =>
  !!d.prepare("SELECT 1 FROM reports WHERE user_id = ? AND listing_id = ?").get(user, id);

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
