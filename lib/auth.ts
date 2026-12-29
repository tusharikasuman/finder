import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { Db } from "./pg.ts";

export type User = { id: string; email: string; verified: number };
export const SESSION_DAYS = 30;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

async function hash(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}
async function verify(password: string, stored: string) {
  const [salt, key] = stored.split(":").map((h) => Buffer.from(h, "hex"));
  return timingSafeEqual(await derive(password, salt), key);
}
const norm = (email: string) => email.trim().toLowerCase();

/** Null when the email is already registered. */
export async function createUser(d: Db, email: string, password: string): Promise<User | null> {
  const u = { id: randomUUID(), email: norm(email), verified: 0 };
  return (await d.run("INSERT INTO users (id, email, pass) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", u.id, u.email, await hash(password))) ? u : null;
}

// Checked when the email is unknown, so response time doesn't reveal who has an account.
const decoy = `${"00".repeat(16)}:${"00".repeat(64)}`;
export async function checkLogin(d: Db, email: string, password: string): Promise<User | null> {
  const row = await d.get<User & { pass: string }>("SELECT id, email, verified, pass FROM users WHERE email = ?", norm(email));
  const ok = await verify(password, row?.pass ?? decoy);
  return ok && row ? { id: row.id, email: row.email, verified: row.verified } : null;
}

// Only a hash of the session token is stored, so a leaked database can't be used to sign in.
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export async function startSession(d: Db, userId: string, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  await d.run("DELETE FROM sessions WHERE expires < ?", now);
  await d.run("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)", digest(token), userId, now + SESSION_DAYS * 86_400_000);
  return token;
}
export const sessionUser = (d: Db, token: string, now = Date.now()) =>
  d.get<User>("SELECT u.id, u.email, u.verified FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?", digest(token), now);
export const endSession = (d: Db, token: string) => d.run("DELETE FROM sessions WHERE token = ?", digest(token));

export const userByEmail = (d: Db, email: string) =>
  d.get<User>("SELECT id, email, verified FROM users WHERE email = ?", norm(email));

type Kind = "verify" | "reset";
const LIFE: Record<Kind, number> = { verify: 24 * 3_600_000, reset: 3_600_000 };
/** A single-use token for an email link. Replaces any earlier one of the same kind; only its hash is stored. */
export async function issueToken(d: Db, userId: string, kind: Kind, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  await d.run("DELETE FROM email_tokens WHERE (user_id = ? AND kind = ?) OR expires < ?", userId, kind, now);
  await d.run("INSERT INTO email_tokens (token, user_id, kind, expires) VALUES (?, ?, ?, ?)", digest(token), userId, kind, now + LIFE[kind]);
  return token;
}
export const verifyEmail = (db: Db, userId: string, token: string, now = Date.now()) => db.tx(async (d) => {
  if (!(await d.run("DELETE FROM email_tokens WHERE token = ? AND user_id = ? AND kind = 'verify' AND expires > ?", digest(token), userId, now))) return false;
  await d.run("UPDATE users SET verified = 1 WHERE id = ?", userId);
  return true;
});
/** Sets the password and signs out every session. Returns the user's id, or null for a bad link. */
export const resetPassword = (db: Db, token: string, password: string, now = Date.now()) => db.tx(async (d) => {
  const row = await d.get<{ id: string }>("DELETE FROM email_tokens WHERE token = ? AND kind = 'reset' AND expires > ? RETURNING user_id AS id", digest(token), now);
  if (!row) return null;
  // Following the link proves they own the address, so it counts as confirming it.
  await d.run("UPDATE users SET pass = ?, verified = 1 WHERE id = ?", await hash(password), row.id);
  await d.run("DELETE FROM sessions WHERE user_id = ?", row.id);
  await d.run("DELETE FROM email_tokens WHERE user_id = ?", row.id);
  return row.id;
});

export const deleteUser = (db: Db, id: string) => db.tx(async (d) => {
  await d.run("DELETE FROM profiles WHERE token = ?", id);
  await d.run("DELETE FROM users WHERE id = ?", id); // homes, sessions and reports go with it
});

/** Allows `max` hits per key in each window. In memory, so it covers one server process. */
export function limiter(max: number, windowMs: number) {
  const seen = new Map<string, { n: number; until: number }>();
  return (key: string, now = Date.now()) => {
    if (seen.size > 10_000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
    let e = seen.get(key);
    if (!e || e.until <= now) seen.set(key, (e = { n: 0, until: now + windowMs }));
    return ++e.n <= max;
  };
}

/** Only paths on this site, so a sign-in link can't bounce someone elsewhere. */
export const safeNext = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])[^\\\s]*$/.test(v) ? v : "/account");
