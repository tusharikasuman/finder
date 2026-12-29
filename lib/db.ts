import { connect, local, type Db } from "./pg.ts";
import { setUp } from "./schema.ts";
import { LISTINGS, PEOPLE } from "./seed.ts";
import type { Listing, Profile, Room } from "./types.ts";

export const LISTING_COLS = ["id", "city", "locality", "hub", "kind", "title", "rent", "deposit", "brokerage", "gender", "furnishing", "meals", "amenities", "about"] as const;
// `contact`, `owner_id` and `token` are deliberately not here: nothing that lists homes or people may select them.
export const PROFILE_COLS = ["id", "city", "name", "work", "gender", "wants", "budget", "food", "vegHome", "smoking", "sleep", "tidy", "guests", "about", "demo"] as const;

// Quoted, because Postgres lowercases names like vegHome otherwise.
const names = (cols: readonly string[]) => cols.map((c) => `"${c}"`).join(", ");
const marks = (cols: readonly string[]) => cols.map(() => "?").join(", ");
const replaced = (cols: readonly string[]) => cols.map((c) => `"${c}" = excluded."${c}"`).join(", ");

/** With a `url`, that Postgres server. Otherwise one inside this process: kept in `dir`, or forgotten when closed. */
export async function openDb({ url, dir }: { url?: string; dir?: string } = {}) {
  const d = url ? connect(url) : await local(dir);
  const samples = async (t: Db, table: string, cols: readonly string[], rows: object[]) => {
    for (const r of rows) await t.run(`INSERT INTO ${table} (${names(cols)}) VALUES (${marks(cols)})`, ...cols.map((c) => (r as Record<string, string | number>)[c]));
  };
  try {
    await setUp(d, async (t) => {
      await samples(t, "listings", LISTING_COLS, LISTINGS);
      await samples(t, "profiles", PROFILE_COLS, PEOPLE);
    });
  } catch (e) {
    await d.close().catch(() => {});
    throw e;
  }
  return d;
}

/** Supabase when DATABASE_URL is set. Without it, development uses a Postgres of its own in data/local. */
export async function openAppDb() {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set");
  return openDb(url ? { url } : { dir: process.env.LOCAL_DB || "data/local" });
}
const g = globalThis as { __appPg?: Promise<Db> };
// A failed start is forgotten, so the next request tries again.
export const db = () => (g.__appPg ??= openAppDb().catch((e) => { g.__appPg = undefined; throw e; }));

/** Homes reported by this many different accounts stop showing until someone looks at them. */
export const REPORTS_TO_HIDE = 3;
const REPORTS = "(SELECT count(*) FROM reports r WHERE r.listing_id = listings.id)";
export const VISIBLE = `taken = 0 AND ${REPORTS} < ${REPORTS_TO_HIDE}`;
const L = `${names(LISTING_COLS)}, confirmed, (SELECT sum(vacant) FROM rooms WHERE listing_id = listings.id) AS vacant,
  (SELECT count(*) FROM rooms WHERE listing_id = listings.id AND vacant > 0) AS options`;
const COVER = "(SELECT p.id FROM photos p WHERE p.listing_id = listings.id ORDER BY p.n LIMIT 1) AS cover";

export type Filters = { city?: string; kind?: string; max?: number; who?: string; q?: string };
export function findListings(d: Db, f: Filters) {
  const where: string[] = [VISIBLE];
  const args: (string | number)[] = [];
  const add = (sql: string, v: string | number) => { where.push(sql); args.push(v); };
  if (f.city) add("city = ?", f.city);
  if (f.kind) add("kind = ?", f.kind);
  if (f.max) add("rent <= ?", f.max);
  if (f.who) add("gender IN ('any', ?)", f.who);
  if (f.q) add("strpos(lower(locality || ' ' || hub || ' ' || title), lower(?)) > 0", f.q);
  return d.all<Listing>(`SELECT ${L}, ${COVER} FROM listings WHERE ${where.join(" AND ")} ORDER BY rent, id`, ...args);
}

/** A home people can see, or one of the viewer's own whatever its state. */
export const getListing = (d: Db, id: string, viewer = "") =>
  d.get<Listing>(`SELECT ${L} FROM listings WHERE id = ? AND ((${VISIBLE}) OR owner_id = ?)`, id, viewer);

export type OwnListing = Listing & { contact: string; taken: number; reports: number; asked: number };
/** `asked` counts the people who asked for the contact in this many days. */
export const ASKED_DAYS = 30;
export const ownListings = (d: Db, owner: string, now = Date.now()) =>
  d.all<OwnListing>(`SELECT ${L}, contact, taken, ${REPORTS} AS reports, ${COVER},
    (SELECT count(*) FROM enquiries e WHERE e.listing_id = listings.id AND e.at > ?) AS asked
    FROM listings WHERE owner_id = ? ORDER BY title, id`, now - ASKED_DAYS * 86_400_000, owner);

/** Records that someone wants the owner's contact. Once per person per home; not for their own homes or samples. */
export const askContact = (d: Db, user: string, id: string, now = Date.now()) =>
  d.run(`INSERT INTO enquiries (listing_id, user_id, at) SELECT id, ?::text, ?::bigint FROM listings
    WHERE id = ? AND ${VISIBLE} AND id NOT LIKE 'demo-%' AND owner_id IS DISTINCT FROM ? ON CONFLICT DO NOTHING`, user, now, id, user);
/** The contact, only for someone who has asked for it, so none is ever shown without being counted. */
export const ownerContact = async (d: Db, user: string, id: string) =>
  (await d.get<{ contact: string }>(`SELECT contact FROM listings WHERE id = ? AND ${VISIBLE}
    AND EXISTS (SELECT 1 FROM enquiries e WHERE e.listing_id = listings.id AND e.user_id = ?)`, id, user))?.contact ?? "";

export const MAX_HOMES = 10;
export type NewListing = Omit<Listing, "id" | "cover" | "confirmed" | "vacant" | "options"> & { contact: string };
/** Adds a home, or edits one the owner already has. Null if it isn't theirs or they are at the limit. */
export const saveListing = (db: Db, owner: string, p: NewListing, id?: string) => db.tx(async (d) => {
  const cols = [...LISTING_COLS.filter((c) => c !== "id"), "contact"] as (keyof NewListing)[];
  const vals = cols.map((c) => p[c]);
  if (id) {
    const n = await d.run(`UPDATE listings SET ${cols.map((c) => `"${c}" = ?`).join(", ")}, confirmed = ? WHERE id = ? AND owner_id = ?`, ...vals, Date.now(), id, owner);
    return n ? id : null;
  }
  await d.get("SELECT 1 FROM users WHERE id = ? FOR UPDATE", owner); // two saves at once can't both take the last place
  if ((await ownListings(d, owner)).length >= MAX_HOMES) return null;
  const fresh = crypto.randomUUID();
  await d.run(`INSERT INTO listings (id, owner_id, confirmed, ${names(cols)}) VALUES (?, ?, ?, ${marks(cols)})`, fresh, owner, Date.now(), ...vals);
  return fresh;
});

export const roomsOf = (d: Db, id: string) =>
  d.all<Room>("SELECT beds, rent, deposit, vacant FROM rooms WHERE listing_id = ? ORDER BY beds", id);

/** Search uses the listing's own rent, so keep it at the cheapest free option. A PG with no free beds stops showing. */
async function syncRooms(d: Db, id: string) {
  const [best] = (await roomsOf(d, id)).sort((a, b) => Number(!a.vacant) - Number(!b.vacant) || a.rent - b.rent);
  if (best) await d.run("UPDATE listings SET rent = ?, deposit = ?, taken = ?, confirmed = ? WHERE id = ?", best.rent, best.deposit, best.vacant ? 0 : 1, Date.now(), id);
}
/** Whether it's theirs. Holds the home until the transaction ends, so changes to its rooms take turns. */
const holdOwn = async (d: Db, owner: string, id: string) =>
  d.get<{ kind: string }>("SELECT kind FROM listings WHERE id = ? AND owner_id = ? FOR UPDATE", id, owner);

/** Adds or edits a PG with its room types. Null like saveListing. */
export const savePg = (db: Db, owner: string, p: NewListing, rooms: Room[], id?: string) => db.tx(async (d) => {
  if (!rooms.length || (id && (await holdOwn(d, owner, id))?.kind !== "pg")) return null;
  const saved = await saveListing(d, owner, { ...p, kind: "pg" }, id);
  if (!saved) return null;
  await d.run("DELETE FROM rooms WHERE listing_id = ?", saved);
  for (const r of rooms) await d.run("INSERT INTO rooms (listing_id, beds, rent, deposit, vacant) VALUES (?, ?, ?, ?, ?)", saved, r.beds, r.rent, r.deposit, r.vacant);
  await syncRooms(d, saved);
  return saved;
});
export const setVacancies = (db: Db, owner: string, id: string, free: Pick<Room, "beds" | "vacant">[]) => db.tx(async (d) => {
  if (!(await holdOwn(d, owner, id))) return;
  for (const r of free) await d.run("UPDATE rooms SET vacant = ? WHERE listing_id = ? AND beds = ?", r.vacant, id, r.beds);
  await syncRooms(d, id);
});
/** Adds homes collected in a spreadsheet, or updates the ones added before. All or nothing. */
export const importHomes = (db: Db, homes: (NewListing & { id: string; taken: number })[]) => db.tx(async (d) => {
  const cols = [...LISTING_COLS, "contact", "taken", "confirmed"] as const;
  let updated = 0;
  for (const h of homes) {
    if (await d.get("SELECT 1 FROM listings WHERE id = ?", h.id)) updated++;
    await d.run(`INSERT INTO listings (${names(cols)}) VALUES (${marks(cols)}) ON CONFLICT (id) DO UPDATE SET ${replaced(cols.filter((c) => c !== "id"))}`,
      ...cols.map((c) => (c === "confirmed" ? Date.now() : h[c])));
  }
  return { added: homes.length - updated, updated };
});
export const setTaken = (d: Db, owner: string, id: string, taken: boolean) =>
  d.run("UPDATE listings SET taken = ?, confirmed = ? WHERE id = ? AND owner_id = ? AND id NOT IN (SELECT listing_id FROM rooms)", taken ? 1 : 0, Date.now(), id, owner);
export const deleteListing = (d: Db, owner: string, id: string) =>
  d.run("DELETE FROM listings WHERE id = ? AND owner_id = ?", id, owner);

/** One report per person per home; owners can't report their own and samples can't be reported. */
export const reportListing = (d: Db, user: string, id: string, reason: string) =>
  d.run(`INSERT INTO reports (listing_id, user_id, reason) SELECT id, ?::text, ?::text FROM listings
    WHERE id = ? AND id NOT LIKE 'demo-%' AND owner_id IS DISTINCT FROM ? ON CONFLICT DO NOTHING`, user, reason, id, user);
export const hasReported = async (d: Db, user: string, id: string) =>
  !!(await d.get("SELECT 1 FROM reports WHERE user_id = ? AND listing_id = ?", user, id));

const P = names(PROFILE_COLS);
export const profileByToken = (d: Db, token: string) =>
  d.get<Profile & { contact: string }>(`SELECT ${P}, contact FROM profiles WHERE token = ?`, token);

export const peopleIn = (d: Db, city: string, exceptId: string) =>
  d.all<Profile>(`SELECT ${P} FROM profiles WHERE city = ? AND id <> ? ORDER BY id`, city, exceptId);

export type NewProfile = Omit<Profile, "id" | "demo"> & { contact: string };
export function saveProfile(d: Db, token: string, p: NewProfile) {
  const cols = [...PROFILE_COLS.filter((c) => c !== "id" && c !== "demo"), "contact"] as (keyof NewProfile)[];
  return d.run(
    `INSERT INTO profiles (id, token, demo, ${names(cols)}) VALUES (?, ?, 0, ${marks(cols)}) ON CONFLICT (token) DO UPDATE SET ${replaced(cols)}`,
    crypto.randomUUID(), token, ...cols.map((c) => p[c]));
}

export const deleteProfile = (d: Db, token: string) => d.run("DELETE FROM profiles WHERE token = ?", token);

export const addInterest = (d: Db, from: string, to: string) =>
  d.run("INSERT INTO interests (from_id, to_id) VALUES (?, ?) ON CONFLICT DO NOTHING", from, to);

/** Who I said hi to; contact is filled in only when they said hi back. */
export async function sentInterests(d: Db, me: string) {
  const rows = await d.all<{ id: string; contact: string | null }>(
    `SELECT i.to_id AS id, CASE WHEN b.from_id IS NULL THEN NULL ELSE p.contact END AS contact
     FROM interests i JOIN profiles p ON p.id = i.to_id
     LEFT JOIN interests b ON b.from_id = i.to_id AND b.to_id = i.from_id
     WHERE i.from_id = ?`, me);
  return new Map(rows.map((r) => [r.id, r.contact]));
}
export const receivedInterests = async (d: Db, me: string) =>
  new Set((await d.all<{ id: string }>("SELECT from_id AS id FROM interests WHERE to_id = ?", me)).map((r) => r.id));
