// The app talking to Postgres over the network, as it does with Supabase.
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createUser, resetPassword, issueToken, sessionUser, startSession } from "../lib/auth.ts";
import { askContact, findListings, ownerContact, getListing, openDb, ownListings, reportListing, saveListing, savePg, saveProfile, profileByToken, setVacancies } from "../lib/db.ts";
import { addPhoto, readPhoto } from "../lib/photos.ts";
import { LISTINGS, PEOPLE } from "../lib/seed.ts";

test("everything works through a server, and its public API roles see nothing", async () => {
  const lite = await PGlite.create();
  const server = new PGLiteSocketServer({ db: lite, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  const url = `postgres://postgres:postgres@${server.getServerConn()}/postgres`;
  const d = await openDb({ url });
  try {
    const u = (await createUser(d, "a@x.in", "password1"))!;
    assert.equal(await createUser(d, "a@x.in", "password1"), null);
    const s = await startSession(d, u.id);
    assert.equal((await sessionUser(d, s))?.email, "a@x.in");
    const { id: _, ...home } = LISTINGS[0];
    const id = (await savePg(d, u.id, { ...home, title: "Net PG\0", contact: "12345" }, [{ beds: 2, rent: 9000, deposit: 0, vacant: 3 }]))!;
    const h = (await getListing(d, id))!;
    assert.deepEqual([h.title, h.rent, h.vacant, h.options, typeof h.confirmed], ["Net PG", 9000, 3, 1, "number"]);
    const pic = { full: Buffer.from([0, 255, 1]), thumb: Buffer.from([7]) };
    const photo = (await addPhoto(d, u.id, id, pic))!;
    assert.deepEqual(Buffer.from((await readPhoto(d, photo, "full"))!), pic.full);
    assert.equal((await findListings(d, { q: "net pg", max: 9000, who: "women", kind: "pg" })).length, home.gender === "men" ? 0 : 1);
    const other = (await createUser(d, "b@x.in", "password1"))!;
    assert.equal(await askContact(d, other.id, id), 1);
    assert.equal(await askContact(d, other.id, id), 0);
    assert.equal(await ownerContact(d, other.id, id), "12345");
    assert.equal((await ownListings(d, u.id))[0].asked, 1);
    await setVacancies(d, u.id, id, [{ beds: 2, vacant: 0 }]);
    assert.equal(await getListing(d, id), undefined);
    assert.equal(await reportListing(d, other.id, id, "fake"), 1);
    assert.equal(await reportListing(d, other.id, id, "fake"), 0);
    await saveProfile(d, u.id, { ...PEOPLE[0], contact: "12345" });
    assert.equal((await profileByToken(d, u.id))?.vegHome, PEOPLE[0].vegHome);
    assert.equal(await resetPassword(d, await issueToken(d, u.id, "reset"), "password2"), u.id);
    await assert.rejects(d.tx(async (t) => { await t.run("DELETE FROM users"); throw new Error("stop"); }), /stop/);
    await saveListing(d, u.id, { ...home, contact: "12345" });
    assert.equal((await ownListings(d, u.id)).length, 2);

    // Supabase gives its public API roles rights to every table, so only row level security keeps them out.
    const tables = await d.all<{ t: string; safe: boolean }>("SELECT c.relname AS t, c.relrowsecurity AS safe FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace");
    assert.equal(tables.length, 10);
    for (const { t, safe } of tables) assert.ok(safe, t);
    await d.run("CREATE ROLE anon");
    await d.run("GRANT ALL ON ALL TABLES IN SCHEMA public TO anon");
    await d.tx(async (t) => {
      await t.run("SET LOCAL ROLE anon");
      for (const table of ["users", "listings", "profiles", "sessions", "enquiries"]) assert.equal((await t.all(`SELECT * FROM ${table}`)).length, 0, table);
      assert.equal(await t.run("DELETE FROM listings"), 0);
    });
    assert.ok((await findListings(d, {})).length > 0);
  } finally {
    await d.close();
    await server.stop();
    await lite.close();
  }
});
