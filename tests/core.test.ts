import test from "node:test";
import assert from "node:assert/strict";
import { match } from "../lib/match.ts";
import { PEOPLE, LISTINGS } from "../lib/seed.ts";
import { addInterest, findListings, openDb, peopleIn, profileByToken, receivedInterests, saveProfile, sentInterests, deleteProfile, saveListing, getListing, askContact, ownerContact, ownListings, setTaken, deleteListing, reportListing, MAX_HOMES } from "../lib/db.ts";
import { issueToken, resetPassword, userByEmail, verifyEmail, checkLogin, createUser, deleteUser, endSession, limiter, safeNext, sessionUser, startSession } from "../lib/auth.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { addPhoto, deletePhoto, MAX_PHOTOS, photoIds, preparePhoto, readPhoto } from "../lib/photos.ts";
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
test("listing filters combine and treat input as text", async () => {
  const d = await openDb();
  assert.equal((await findListings(d, {})).length, LISTINGS.length);
  const r = await findListings(d, { city: "Bangalore", max: 20000, who: "women" });
  assert.ok(r.length > 0 && r.every((l) => l.city === "Bangalore" && l.rent <= 20000 && l.gender !== "men"));
  assert.equal((await findListings(d, { q: "hitec" })).length, 3);
  assert.equal((await findListings(d, { q: "' OR 1=1 --" })).length, 0);
  assert.equal((await findListings(d, { q: "%" })).length, 0);
});
test("contact is revealed only when both people say hi", async () => {
  const d = await openDb();
  const mk = async (t: string) => { await saveProfile(d, t, { ...base, name: t, work: "", about: "", contact: `${t}@example.com` }); return (await profileByToken(d, t))!; };
  const a = await mk("a"), b = await mk("b");
  assert.ok((await peopleIn(d, "Pune", a.id)).every((p) => !("contact" in p) && !("token" in p)));
  await addInterest(d, a.id, b.id);
  assert.equal((await sentInterests(d, a.id)).get(b.id), null);
  assert.ok((await receivedInterests(d, b.id)).has(a.id));
  await addInterest(d, b.id, a.id);
  assert.equal((await sentInterests(d, a.id)).get(b.id), "b@example.com");
  await saveProfile(d, "a", { ...base, name: "renamed", work: "", about: "", contact: "x" });
  assert.equal((await profileByToken(d, "a"))!.id, a.id);
  await deleteProfile(d, "a");
  assert.equal((await sentInterests(d, b.id)).size, 0);
});
test("accounts: login, sessions, expiry and one account per email", async () => {
  const d = await openDb();
  const u = (await createUser(d, " Me@Example.com ", "correct horse"))!;
  assert.equal(await createUser(d, "me@example.com", "another one"), null);
  assert.equal((await checkLogin(d, "ME@example.com", "correct horse"))?.id, u.id);
  assert.equal(await checkLogin(d, "me@example.com", "wrong horse"), null);
  assert.equal(await checkLogin(d, "nobody@example.com", "correct horse"), null);
  const t = await startSession(d, u.id);
  assert.equal((await sessionUser(d, t))?.id, u.id);
  assert.equal(await sessionUser(d, t, Date.now() + 31 * 86_400_000), undefined);
  assert.ok(!JSON.stringify(await d.all("SELECT * FROM sessions")).includes(t));
  await endSession(d, t);
  assert.equal(await sessionUser(d, t), undefined);
});
test("homes: only the owner can change them, and contact stays out of listings", async () => {
  const d = await openDb();
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const { id: _, ...home } = LISTINGS[0];
  const p = { ...home, title: "Mine", contact: "98 secret" };
  const id = (await saveListing(d, a.id, p))!;
  assert.ok(!JSON.stringify([await findListings(d, {}), await getListing(d, id)]).includes("secret"));
  await askContact(d, b.id, id);
  assert.equal(await ownerContact(d, b.id, id), "98 secret");
  assert.equal(await saveListing(d, b.id, { ...p, title: "Stolen" }, id), null);
  assert.equal(await saveListing(d, b.id, { ...p, title: "Stolen" }, "demo-1"), null);
  await setTaken(d, b.id, id, true); await deleteListing(d, b.id, id);
  assert.equal((await getListing(d, id))?.title, "Mine");
  await setTaken(d, a.id, id, true);
  assert.equal(await getListing(d, id), undefined);
  assert.equal(await ownerContact(d, b.id, id), "");
  assert.equal((await getListing(d, id, a.id))?.title, "Mine");
  for (let i = 1; i < MAX_HOMES; i++) assert.ok(await saveListing(d, a.id, p));
  assert.equal(await saveListing(d, a.id, p), null);
  await deleteUser(d, a.id);
  assert.equal((await ownListings(d, a.id)).length, 0);
  assert.equal((await findListings(d, {})).length, LISTINGS.length);
});
test("a contact is shown only after asking, and each person counts once", async () => {
  const d = await openDb(), day = 86_400_000, now = Date.now();
  const [a, b, c] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!, (await createUser(d, "c@x.in", "password1"))!];
  const { id: _, ...home } = LISTINGS[0];
  const id = (await saveListing(d, a.id, { ...home, contact: "98 secret" }))!;
  const asked = async () => (await ownListings(d, a.id, now))[0].asked;
  assert.equal(await ownerContact(d, b.id, id), "");
  assert.equal(await asked(), 0);
  for (let i = 0; i < 3; i++) await askContact(d, b.id, id, now);
  assert.equal(await ownerContact(d, b.id, id), "98 secret");
  assert.equal(await ownerContact(d, c.id, id), "");
  assert.equal(await askContact(d, a.id, id, now), 0, "owners don't count");
  assert.equal(await askContact(d, b.id, "demo-1", now), 0, "samples don't count");
  await askContact(d, c.id, id, now - 40 * day);
  assert.equal(await asked(), 1, "older ones drop out of the count");
  assert.equal(await ownerContact(d, c.id, id), "98 secret");
  await setTaken(d, a.id, id, true);
  assert.equal(await askContact(d, (await createUser(d, "e@x.in", "password1"))!.id, id), 0, "hidden homes can't be asked about");
});
test("a database from before enquiries gains the table and keeps its data", async () => {
  const dir = mkdtempSync(join(tmpdir(), "homes-"));
  let d = await openDb({ dir });
  await createUser(d, "kept@x.in", "password1");
  await d.run("DELETE FROM listings");
  await d.run("DROP TABLE enquiries");
  await d.close();
  d = await openDb({ dir });
  assert.equal((await d.all("SELECT * FROM enquiries")).length, 0);
  assert.ok(await userByEmail(d, "kept@x.in"));
  assert.equal((await findListings(d, {})).length, 0);
  await d.close();
  rmSync(dir, { recursive: true });
});
test("three different people hide a home; one person or the owner cannot", async () => {
  const d = await openDb();
  const users = [];
  for (const n of "abcd") users.push((await createUser(d, n + "@x.in", "password1"))!);
  const { id: _, ...home } = LISTINGS[0];
  const id = (await saveListing(d, users[0].id, { ...home, contact: "12345" }))!;
  await reportListing(d, users[0].id, id, "fake");
  for (let i = 0; i < 5; i++) await reportListing(d, users[1].id, id, "fake");
  await reportListing(d, users[2].id, id, "fake");
  assert.ok(await getListing(d, id));
  await reportListing(d, users[3].id, id, "fake");
  assert.equal(await getListing(d, id), undefined);
  assert.equal((await ownListings(d, users[0].id))[0].reports, 3);
  for (const u of users) await reportListing(d, u.id, "demo-1", "fake");
  assert.ok(await getListing(d, "demo-1"));
});
test("data survives a restart, and deleted samples stay deleted", async () => {
  const dir = mkdtempSync(join(tmpdir(), "homes-"));
  let d = await openDb({ dir });
  await createUser(d, "kept@x.in", "password1");
  await d.run("DELETE FROM listings");
  await d.close();
  d = await openDb({ dir });
  assert.equal((await userByEmail(d, "kept@x.in"))?.verified, 0);
  assert.equal((await findListings(d, {})).length, 0);
  await d.close();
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
  const d = await openDb();
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const { id: _, ...home } = LISTINGS[0];
  const id = (await saveListing(d, a.id, { ...home, contact: "12345" }))!;
  const pic = { full: Buffer.from("full"), thumb: Buffer.from("thumb") };
  assert.equal(await addPhoto(d, b.id, id, pic), null);
  assert.equal(await addPhoto(d, b.id, "demo-1", pic), null);
  const first = (await addPhoto(d, a.id, id, pic))!;
  for (let i = 1; i < MAX_PHOTOS; i++) assert.ok(await addPhoto(d, a.id, id, pic));
  assert.equal(await addPhoto(d, a.id, id, pic), null);
  assert.equal((await findListings(d, {})).find((l) => l.id === id)?.cover, first);
  assert.equal(Buffer.from((await readPhoto(d, first, "thumb"))!).toString(), "thumb");
  await setTaken(d, a.id, id, true);
  assert.equal(await readPhoto(d, first, "full"), undefined);
  assert.ok(await readPhoto(d, first, "full", a.id));
  await deletePhoto(d, b.id, first);
  assert.equal((await photoIds(d, id)).length, MAX_PHOTOS);
  await deletePhoto(d, a.id, first);
  assert.equal((await photoIds(d, id)).length, MAX_PHOTOS - 1);
  await deleteListing(d, a.id, id);
  assert.equal((await d.get<{ n: number }>("SELECT count(*) AS n FROM photos"))!.n, 0);
});

test("confirming an email: right account only, once, newest link, within a day", async () => {
  const d = await openDb();
  const [a, b] = [(await createUser(d, "a@x.in", "password1"))!, (await createUser(d, "b@x.in", "password1"))!];
  const old = await issueToken(d, a.id, "verify"), t = await issueToken(d, a.id, "verify");
  assert.ok(!JSON.stringify(await d.all("SELECT * FROM email_tokens")).includes(t));
  assert.equal(await verifyEmail(d, a.id, old), false);
  assert.equal(await verifyEmail(d, b.id, t), false);
  assert.equal(await verifyEmail(d, a.id, t, Date.now() + 25 * 3_600_000), false);
  assert.equal(await resetPassword(d, t, "password2"), null);
  assert.equal(await verifyEmail(d, a.id, t), true);
  assert.equal((await userByEmail(d, "A@x.in"))?.verified, 1);
  assert.equal((await userByEmail(d, "b@x.in"))?.verified, 0);
  assert.equal(await verifyEmail(d, a.id, t), false);
});
test("resetting a password works once within an hour and signs out other sessions", async () => {
  const d = await openDb();
  const u = (await createUser(d, "a@x.in", "password1"))!;
  const s = await startSession(d, u.id), t = await issueToken(d, u.id, "reset");
  assert.equal(await verifyEmail(d, u.id, t), false);
  assert.equal(await resetPassword(d, t, "password2", Date.now() + 2 * 3_600_000), null);
  assert.ok(await sessionUser(d, s));
  assert.equal(await resetPassword(d, t, "password2"), u.id);
  assert.equal(await sessionUser(d, s), undefined);
  assert.equal(await checkLogin(d, "a@x.in", "password1"), null);
  assert.equal((await checkLogin(d, "a@x.in", "password2"))?.verified, 1);
  assert.equal(await resetPassword(d, t, "password3"), null);
});
