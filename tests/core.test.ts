import test from "node:test";
import assert from "node:assert/strict";
import { match } from "../lib/match.ts";
import { PEOPLE, LISTINGS } from "../lib/seed.ts";
import { addInterest, findListings, openDb, peopleIn, profileByToken, receivedInterests, saveProfile, sentInterests, deleteProfile, saveListing, getListing, ownerContact, ownListings, setTaken, deleteListing, reportListing, MAX_HOMES } from "../lib/db.ts";
import { issueToken, resetPassword, userByEmail, verifyEmail, checkLogin, createUser, deleteUser, endSession, limiter, safeNext, sessionUser, startSession } from "../lib/auth.ts";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { addPhoto, deletePhoto, MAX_PHOTOS, photoIds, preparePhoto, readPhoto } from "../lib/photos.ts";
import { quoteFound } from "../lib/quote.ts";
import type { Habits } from "../lib/types.ts";

const base: Habits = { city: "Pune", gender: "woman", wants: "any", budget: 20000, food: "veg", vegHome: 0, smoking: "never", sleep: "early", tidy: 4, guests: "rarely" };

test("identical habits score 100", () => assert.equal(match(base, base)?.score, 100));
test("dealbreakers rule people out in both directions", () => {
  for (const [a, b] of [
    [base, { ...base, city: "Delhi" }],
    [{ ...base, wants: "woman" }, { ...base, gender: "man" }],
    [{ ...base, vegHome: 1 }, { ...base, food: "nonveg" }],
  ] as [Habits, Habits][]) {
    assert.equal(match(a, b), null);
    assert.equal(match(b, a), null);
  }
});
test("opposites score low and say why", () => {
  const m = match(base, { ...base, budget: 60000, smoking: "home", sleep: "late", tidy: 1, guests: "often" })!;
  assert.ok(m.score < 10, String(m.score));
  assert.equal(m.talk.length, 5);
});
test("score is symmetric and within 0-100 for all demo people", () => {
  for (const a of PEOPLE) for (const b of PEOPLE) {
    const x = match(a, b), y = match(b, a);
    assert.deepEqual(x, y);
    if (x) assert.ok(x.score >= 0 && x.score <= 100);
  }
});
test("listing filters combine and treat input as text", () => {
  const d = openDb(":memory:");
  assert.equal(findListings(d, {}).length, LISTINGS.length);
  const r = findListings(d, { city: "Bangalore", max: 20000, who: "women" });
  assert.ok(r.length > 0 && r.every((l) => l.city === "Bangalore" && l.rent <= 20000 && l.gender !== "men"));
  assert.equal(findListings(d, { q: "hitec" }).length, 3);
  assert.equal(findListings(d, { q: "' OR 1=1 --" }).length, 0);
  assert.equal(findListings(d, { q: "%" }).length, 0);
});
test("contact is revealed only when both people say hi", () => {
  const d = openDb(":memory:");
  const mk = (t: string) => { saveProfile(d, t, { ...base, name: t, work: "", about: "", contact: `${t}@example.com` }); return profileByToken(d, t)!; };
  const a = mk("a"), b = mk("b");
  assert.ok(peopleIn(d, "Pune", a.id).every((p) => !("contact" in p) && !("token" in p)));
  addInterest(d, a.id, b.id);
  assert.equal(sentInterests(d, a.id).get(b.id), null);
  assert.ok(receivedInterests(d, b.id).has(a.id));
  addInterest(d, b.id, a.id);
  assert.equal(sentInterests(d, a.id).get(b.id), "b@example.com");
  saveProfile(d, "a", { ...base, name: "renamed", work: "", about: "", contact: "x" });
  assert.equal(profileByToken(d, "a")!.id, a.id);
  deleteProfile(d, "a");
  assert.equal(sentInterests(d, b.id).size, 0);
});
test("quotes match despite whitespace, case and curly quotes, but not when invented", () => {
  const text = "The Licensee shall  pay\nRs. 20,000 and the Licensor\u2019s decision is final.";
  assert.ok(quoteFound(text, "licensee shall pay Rs. 20,000"));
  assert.ok(quoteFound(text, "Licensor's decision ... is final"));
  assert.ok(!quoteFound(text, "deposit is non-refundable"));
  assert.ok(!quoteFound(text, "..."));
});

test("accounts: login, sessions, expiry and one account per email", async () => {
  const d = openDb(":memory:");
  const u = (await createUser(d, " Me@Example.com ", "correct horse"))!;
  assert.equal(await createUser(d, "me@example.com", "another one"), null);
  assert.equal((await checkLogin(d, "ME@example.com", "correct horse"))?.id, u.id);
  assert.equal(await checkLogin(d, "me@example.com", "wrong horse"), null);
  assert.equal(await checkLogin(d, "nobody@example.com", "correct horse"), null);
  const t = startSession(d, u.id);
  assert.equal(sessionUser(d, t)?.id, u.id);
  assert.equal(sessionUser(d, t, Date.now() + 31 * 86_400_000), undefined);
  assert.ok(!JSON.stringify(d.prepare("SELECT * FROM sessions").all()).includes(t));
  endSession(d, t);
  assert.equal(sessionUser(d, t), undefined);
});
test("homes: only the owner can change them, and contact stays out of listings", async () => {
  const d = openDb(":memory:");
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const { id: _, ...home } = LISTINGS[0];
  const p = { ...home, title: "Mine", contact: "98 secret" };
  const id = saveListing(d, a.id, p)!;
  assert.ok(!JSON.stringify([findListings(d, {}), getListing(d, id)]).includes("secret"));
  assert.equal(ownerContact(d, id), "98 secret");
  assert.equal(saveListing(d, b.id, { ...p, title: "Stolen" }, id), null);
  assert.equal(saveListing(d, b.id, { ...p, title: "Stolen" }, "demo-1"), null);
  setTaken(d, b.id, id, true); deleteListing(d, b.id, id);
  assert.equal(getListing(d, id)?.title, "Mine");
  setTaken(d, a.id, id, true);
  assert.equal(getListing(d, id), undefined);
  assert.equal(ownerContact(d, id), "");
  assert.equal(getListing(d, id, a.id)?.title, "Mine");
  for (let i = 1; i < MAX_HOMES; i++) assert.ok(saveListing(d, a.id, p));
  assert.equal(saveListing(d, a.id, p), null);
  deleteUser(d, a.id);
  assert.equal(ownListings(d, a.id).length, 0);
  assert.equal(findListings(d, {}).length, LISTINGS.length);
});
test("three different people hide a home; one person or the owner cannot", async () => {
  const d = openDb(":memory:");
  const users = [];
  for (const n of "abcd") users.push((await createUser(d, n + "@x.in", "password1"))!);
  const { id: _, ...home } = LISTINGS[0];
  const id = saveListing(d, users[0].id, { ...home, contact: "12345" })!;
  reportListing(d, users[0].id, id, "fake");
  for (let i = 0; i < 5; i++) reportListing(d, users[1].id, id, "fake");
  reportListing(d, users[2].id, id, "fake");
  assert.ok(getListing(d, id));
  reportListing(d, users[3].id, id, "fake");
  assert.equal(getListing(d, id), undefined);
  assert.equal(ownListings(d, users[0].id)[0].reports, 3);
  for (const u of users) reportListing(d, u.id, "demo-1", "fake");
  assert.ok(getListing(d, "demo-1"));
});
test("a database from the first version is upgraded in place", () => {
  const dir = mkdtempSync(join(tmpdir(), "basera-"));
  const file = join(dir, "old.db");
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE listings (id TEXT PRIMARY KEY, city TEXT NOT NULL, locality TEXT NOT NULL, hub TEXT NOT NULL, kind TEXT NOT NULL,
    title TEXT NOT NULL, rent INTEGER NOT NULL, deposit INTEGER NOT NULL, brokerage INTEGER NOT NULL, gender TEXT NOT NULL,
    furnishing TEXT NOT NULL, meals INTEGER NOT NULL, amenities TEXT NOT NULL, about TEXT NOT NULL);
    CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
    INSERT INTO users VALUES ('u','old@x.in','x');
    INSERT INTO listings VALUES ('kept','Pune','x','y','pg','Kept',1,1,0,'any','full',0,'','');`);
  old.close();
  openDb(file).close();
  const d = openDb(file);
  assert.equal(getListing(d, "kept")?.title, "Kept");
  assert.equal(userByEmail(d, "old@x.in")?.verified, 0);
  d.close();
  rmSync(dir, { recursive: true });
});
test("limits reset after the window, and sign-in only returns to this site", () => {
  const hit = limiter(2, 1000);
  assert.deepEqual([hit("a", 0), hit("a", 1), hit("a", 2), hit("b", 2), hit("a", 1001)], [true, true, false, true, true]);
  assert.equal(safeNext("/listing/1?x=2"), "/listing/1?x=2");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "/\tevil", "", undefined]) assert.equal(safeNext(bad), "/account");
});

test("photos lose their location, are turned upright and shrunk; other files are refused", async () => {
  const jpg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#c84" } }).jpeg()
    .withExif({ IFD0: { Orientation: "6", Make: "PhoneCo" }, IFD3: { GPSLatitude: "18/1 31/1 0/1" } }).withMetadata({ orientation: 6 }).toBuffer();
  assert.ok((await sharp(jpg).metadata()).exif);
  const p = (await preparePhoto(jpg))!;
  for (const [b, w, h] of [[p.full, 1067, 1600], [p.thumb, 427, 640]] as const) {
    const m = await sharp(b).metadata();
    assert.deepEqual([m.format, m.width, m.height, m.exif, m.xmp], ["webp", w, h, undefined, undefined]);
  }
  assert.equal(await preparePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')), null);
  assert.equal(await preparePhoto(Buffer.from("not a photo")), null);
  assert.equal(await preparePhoto(jpg.subarray(0, 300)), null);
});
test("photos follow the home: owner only to change, hidden when it is", async () => {
  const d = openDb(":memory:");
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const { id: _, ...home } = LISTINGS[0];
  const id = saveListing(d, a.id, { ...home, contact: "12345" })!;
  const pic = { full: Buffer.from("full"), thumb: Buffer.from("thumb") };
  assert.equal(addPhoto(d, b.id, id, pic), null);
  assert.equal(addPhoto(d, b.id, "demo-1", pic), null);
  const first = addPhoto(d, a.id, id, pic)!;
  for (let i = 1; i < MAX_PHOTOS; i++) assert.ok(addPhoto(d, a.id, id, pic));
  assert.equal(addPhoto(d, a.id, id, pic), null);
  assert.equal(findListings(d, {}).find((l) => l.id === id)?.cover, first);
  assert.equal(Buffer.from(readPhoto(d, first, "thumb")!).toString(), "thumb");
  setTaken(d, a.id, id, true);
  assert.equal(readPhoto(d, first, "full"), undefined);
  assert.ok(readPhoto(d, first, "full", a.id));
  deletePhoto(d, b.id, first);
  assert.equal(photoIds(d, id).length, MAX_PHOTOS);
  deletePhoto(d, a.id, first);
  assert.equal(photoIds(d, id).length, MAX_PHOTOS - 1);
  deleteListing(d, a.id, id);
  assert.equal((d.prepare("SELECT count(*) AS n FROM photos").get() as { n: number }).n, 0);
});

test("confirming an email: right account only, once, newest link, within a day", async () => {
  const d = openDb(":memory:");
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const old = issueToken(d, a.id, "verify"), t = issueToken(d, a.id, "verify");
  assert.ok(!JSON.stringify(d.prepare("SELECT * FROM email_tokens").all()).includes(t));
  assert.equal(verifyEmail(d, a.id, old), false);
  assert.equal(verifyEmail(d, b.id, t), false);
  assert.equal(verifyEmail(d, a.id, t, Date.now() + 25 * 3_600_000), false);
  assert.equal(await resetPassword(d, t, "password2"), null);
  assert.equal(verifyEmail(d, a.id, t), true);
  assert.equal(userByEmail(d, "A@x.in")?.verified, 1);
  assert.equal(userByEmail(d, "b@x.in")?.verified, 0);
  assert.equal(verifyEmail(d, a.id, t), false);
});
test("resetting a password works once within an hour and signs out other sessions", async () => {
  const d = openDb(":memory:");
  const u = (await createUser(d, "a@x.in", "password1"))!;
  const s = startSession(d, u.id), t = issueToken(d, u.id, "reset");
  assert.equal(verifyEmail(d, u.id, t), false);
  assert.equal(await resetPassword(d, t, "password2", Date.now() + 2 * 3_600_000), null);
  assert.ok(sessionUser(d, s));
  assert.equal(await resetPassword(d, t, "password2"), u.id);
  assert.equal(sessionUser(d, s), undefined);
  assert.equal(await checkLogin(d, "a@x.in", "password1"), null);
  assert.equal((await checkLogin(d, "a@x.in", "password2"))?.verified, 1);
  assert.equal(await resetPassword(d, t, "password3"), null);
});
