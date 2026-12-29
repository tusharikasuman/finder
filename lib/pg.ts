import { mkdirSync } from "node:fs";
import postgres from "postgres";

type Arg = string | number | null | Uint8Array;
/** Queries use ? for values, which are always sent apart from the SQL. */
export type Db = {
  all<T>(sql: string, ...args: Arg[]): Promise<T[]>;
  get<T>(sql: string, ...args: Arg[]): Promise<T | undefined>;
  /** How many rows changed. */
  run(sql: string, ...args: Arg[]): Promise<number>;
  /** All or nothing. Use only the database handed to `work`. */
  tx<T>(work: (d: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

type Send = (sql: string, args: Arg[]) => Promise<{ rows: unknown[]; changed: number }>;
function wrap(send: Send, tx: Db["tx"], close: Db["close"]): Db {
  const ask = (sql: string, args: Arg[]) => {
    let n = 0;
    // Postgres text can't hold NUL characters.
    return send(sql.replace(/\?/g, () => `$${++n}`), args.map((a) => (typeof a === "string" ? a.replaceAll("\0", "") : a)));
  };
  return {
    all: async <T>(sql: string, ...args: Arg[]) => (await ask(sql, args)).rows as T[],
    get: async <T>(sql: string, ...args: Arg[]) => (await ask(sql, args)).rows[0] as T | undefined,
    run: async (sql, ...args) => (await ask(sql, args)).changed,
    tx, close,
  };
}
/** Inside a transaction, a further `tx` joins it. */
function joined(send: Send): Db {
  const d: Db = wrap(send, (work) => work(d), async () => {});
  return d;
}

/** Supabase, or any other Postgres server. */
export function connect(url: string): Db {
  const pool = postgres(url, {
    max: 5, idle_timeout: 60, connect_timeout: 15,
    prepare: false, // so every kind of Supabase address works
    ssl: ["localhost", "127.0.0.1"].includes(new URL(url).hostname) ? false : "require",
    types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } }, // times and counts, well within a number
    onnotice: () => {},
  });
  const on = (s: Pick<typeof pool, "unsafe">): Send => async (sql, args) => {
    const r = await s.unsafe(sql, args as never[]);
    return { rows: [...r], changed: r.count ?? 0 };
  };
  return wrap(on(pool), async <T>(work: (d: Db) => Promise<T>) => (await pool.begin((s) => work(joined(on(s as never))))) as T, () => pool.end({ timeout: 5 }));
}

/** Postgres inside this process, for development and tests. No folder means it is forgotten when closed. */
export async function local(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir);
  const on = (s: Pick<typeof lite, "query">): Send => async (sql, args) => {
    const r = await s.query(sql, args);
    return { rows: r.rows, changed: r.affectedRows ?? 0 };
  };
  return wrap(on(lite), async <T>(work: (d: Db) => Promise<T>) => (await lite.transaction((s) => work(joined(on(s as never))))) as T, () => lite.close());
}
