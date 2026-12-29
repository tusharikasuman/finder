import type { Db } from "./pg.ts";

const TABLES = [
  `users (id text PRIMARY KEY, email text NOT NULL UNIQUE, pass text NOT NULL, verified integer NOT NULL DEFAULT 0)`,
  `sessions (token text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires bigint NOT NULL)`,
  `email_tokens (token text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind text NOT NULL, expires bigint NOT NULL)`,
  `listings (
    id text PRIMARY KEY, owner_id text REFERENCES users(id) ON DELETE CASCADE, contact text NOT NULL DEFAULT '',
    city text NOT NULL, locality text NOT NULL, hub text NOT NULL, kind text NOT NULL, title text NOT NULL,
    rent integer NOT NULL, deposit integer NOT NULL, brokerage integer NOT NULL, gender text NOT NULL, furnishing text NOT NULL,
    meals integer NOT NULL, amenities text NOT NULL, about text NOT NULL, taken integer NOT NULL DEFAULT 0, confirmed bigint)`,
  `rooms (listing_id text NOT NULL REFERENCES listings(id) ON DELETE CASCADE, beds integer NOT NULL,
    rent integer NOT NULL, deposit integer NOT NULL, vacant integer NOT NULL, PRIMARY KEY (listing_id, beds))`,
  `photos (n bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, id text NOT NULL UNIQUE,
    listing_id text NOT NULL REFERENCES listings(id) ON DELETE CASCADE, "full" bytea NOT NULL, thumb bytea NOT NULL)`,
  `reports (listing_id text NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, reason text NOT NULL, PRIMARY KEY (listing_id, user_id))`,
  `profiles (
    id text PRIMARY KEY, token text UNIQUE, contact text NOT NULL DEFAULT '', city text NOT NULL, name text NOT NULL,
    work text NOT NULL, gender text NOT NULL, wants text NOT NULL, budget integer NOT NULL, food text NOT NULL,
    "vegHome" integer NOT NULL, smoking text NOT NULL, sleep text NOT NULL, tidy integer NOT NULL,
    guests text NOT NULL, about text NOT NULL, demo integer NOT NULL)`,
  `interests (from_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    to_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, PRIMARY KEY (from_id, to_id))`,
];
const INDEXES = ["sessions (user_id)", "email_tokens (user_id)", "listings (owner_id)", "photos (listing_id, n)", "reports (user_id)", "interests (to_id)"];

const ready = async (d: Db) => !!(await d.get<{ t: string | null }>("SELECT to_regclass('public.listings')::text AS t"))?.t;

/** Creates the tables in an empty database, then calls `fill` once. Does nothing if they are already there. */
export async function setUp(db: Db, fill: (d: Db) => Promise<void>) {
  if (await ready(db)) return;
  await db.tx(async (d) => {
    await d.run("SELECT pg_advisory_xact_lock(727401)"); // two copies of the app starting together take turns
    if (await ready(d)) return;
    for (const t of TABLES) {
      await d.run(`CREATE TABLE public.${t}`);
      // Supabase can also serve tables over a public web API. With this on and no policies, that API can't read or change them.
      await d.run(`ALTER TABLE public.${t.split(" ")[0]} ENABLE ROW LEVEL SECURITY`);
    }
    for (const i of INDEXES) await d.run(`CREATE INDEX ON public.${i}`);
    await fill(d);
  });
}
