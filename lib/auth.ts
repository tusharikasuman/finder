import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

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
export async function createUser(d: DatabaseSync, email: string, password: string): Promise<User | null> {
  const u = { id: randomUUID(), email: norm(email), verified: 0 };
  const r = d.prepare("INSERT OR IGNORE INTO users (id, email, pass) VALUES (?, ?, ?)").run(u.id, u.email, await hash(password));
  return Number(r.changes) ? u : null;
}

// Checked when the email is unknown, so response time doesn't reveal who has an account.
const decoy = `${"00".repeat(16)}:${"00".repeat(64)}`;
export async function checkLogin(d: DatabaseSync, email: string, password: string): Promise<User | null> {
  const row = d.prepare("SELECT id, email, verified, pass FROM users WHERE email = ?").get(norm(email)) as (User & { pass: string }) | undefined;
  const ok = await verify(password, row?.pass ?? decoy);
  return ok && row ? { id: row.id, email: row.email, verified: row.verified } : null;
}

// Only a hash of the session token is stored, so a leaked database can't be used to sign in.
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export function startSession(d: DatabaseSync, userId: string, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  d.prepare("DELETE FROM sessions WHERE expires < ?").run(now);
  d.prepare("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)").run(digest(token), userId, now + SESSION_DAYS * 86_400_000);
  return token;
}
export const sessionUser = (d: DatabaseSync, token: string, now = Date.now()) =>
  d.prepare("SELECT u.id, u.email, u.verified FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?").get(digest(token), now) as User | undefined;
export const endSession = (d: DatabaseSync, token: string) => d.prepare("DELETE FROM sessions WHERE token = ?").run(digest(token));

export const userByEmail = (d: DatabaseSync, email: string) =>
  d.prepare("SELECT id, email, verified FROM users WHERE email = ?").get(norm(email)) as User | undefined;

type Kind = "verify" | "reset";
const LIFE: Record<Kind, number> = { verify: 24 * 3_600_000, reset: 3_600_000 };
/** A single-use token for an email link. Replaces any earlier one of the same kind; only its hash is stored. */
export function issueToken(d: DatabaseSync, userId: string, kind: Kind, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  d.prepare("DELETE FROM email_tokens WHERE (user_id = ? AND kind = ?) OR expires < ?").run(userId, kind, now);
  d.prepare("INSERT INTO email_tokens (token, user_id, kind, expires) VALUES (?, ?, ?, ?)").run(digest(token), userId, kind, now + LIFE[kind]);
  return token;
}
export function verifyEmail(d: DatabaseSync, userId: string, token: string, now = Date.now()) {
  const r = d.prepare("DELETE FROM email_tokens WHERE token = ? AND user_id = ? AND kind = 'verify' AND expires > ?").run(digest(token), userId, now);
  if (!Number(r.changes)) return false;
  d.prepare("UPDATE users SET verified = 1 WHERE id = ?").run(userId);
  return true;
}
/** Sets the password and signs out every session. Returns the user's id, or null for a bad link. */
export async function resetPassword(d: DatabaseSync, token: string, password: string, now = Date.now()) {
  const row = d.prepare("DELETE FROM email_tokens WHERE token = ? AND kind = 'reset' AND expires > ? RETURNING user_id AS id").get(digest(token), now) as { id: string } | undefined;
  if (!row) return null;
  // Following the link proves they own the address, so it counts as confirming it.
  d.prepare("UPDATE users SET pass = ?, verified = 1 WHERE id = ?").run(await hash(password), row.id);
  d.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.id);
  d.prepare("DELETE FROM email_tokens WHERE user_id = ?").run(row.id);
  return row.id;
}

export function deleteUser(d: DatabaseSync, id: string) {
  d.prepare("DELETE FROM profiles WHERE token = ?").run(id);
  d.prepare("DELETE FROM users WHERE id = ?").run(id); // homes, sessions and reports go with it
}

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
