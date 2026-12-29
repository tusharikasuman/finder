import test from "node:test";
import assert from "node:assert/strict";
import { createUser } from "../lib/auth.ts";
import { deleteListing, findListings, getListing, openDb, roomsOf, savePg, setTaken, setVacancies } from "../lib/db.ts";
import { ago } from "../lib/format.ts";
import { readRooms, readVacancies } from "../lib/home.ts";
import { LISTINGS } from "../lib/seed.ts";

const { id: _, ...home } = LISTINGS[0];
const pg = { ...home, title: "Test PG", contact: "12345" };
const rooms = [{ beds: 1, rent: 18000, deposit: 18000, vacant: 1 }, { beds: 3, rent: 9000, deposit: 5000, vacant: 4 }];
const form = (o: Record<string, string>) => { const f = new FormData(); for (const k in o) f.set(k, o[k]); return f; };

test("a PG shows its cheapest free option and leaves search when full", async () => {
  const d = await openDb(), a = (await createUser(d, "a@x.in", "password1"))!, b = (await createUser(d, "b@x.in", "password1"))!;
  const id = (await savePg(d, a.id, pg, rooms))!;
  const seen = async () => { const h = (await findListings(d, {})).find((x) => x.id === id); return h && [h.rent, h.deposit, h.vacant, h.options]; };
  assert.deepEqual(await seen(), [9000, 5000, 5, 2]);
  await setVacancies(d, a.id, id, [{ beds: 3, vacant: 0 }]);
  assert.deepEqual(await seen(), [18000, 18000, 1, 1]);
  await setVacancies(d, b.id, id, [{ beds: 3, vacant: 9 }]);
  assert.deepEqual(await seen(), [18000, 18000, 1, 1]);
  await setVacancies(d, a.id, id, [{ beds: 1, vacant: 0 }]);
  assert.equal(await seen(), undefined);
  await setTaken(d, a.id, id, false);
  assert.equal(await seen(), undefined, "a full PG can't be shown without free beds");
  await setVacancies(d, a.id, id, [{ beds: 1, vacant: 2 }]);
  assert.ok(await seen());
  assert.equal(await savePg(d, b.id, pg, rooms, id), null);
  assert.equal(await savePg(d, a.id, { ...pg, title: "Renamed" }, [rooms[1]], id), id);
  assert.equal((await getListing(d, id))?.title, "Renamed");
  assert.deepEqual((await roomsOf(d, id)).map((r) => r.beds), [3]);
  await deleteListing(d, a.id, id);
  assert.equal((await roomsOf(d, id)).length, 0);
});
test("room rows: empty ones are skipped, half filled ones are refused", () => {
  assert.deepEqual(readRooms(form({ rent1: "", rent2: "9000", deposit2: "0", vacant2: "3" })), [{ beds: 2, rent: 9000, deposit: 0, vacant: 3 }]);
  assert.equal(readRooms(form({})), null);
  for (const bad of [{ rent2: "9000", vacant2: "1" }, { rent2: "9000", deposit2: "1" }, { deposit2: "1", vacant2: "1" }, { rent2: "9000", deposit2: "1", vacant2: "-1" }]) assert.equal(readRooms(form(bad as Record<string, string>)), null);
  assert.deepEqual(readVacancies(form({ vacant1: "0" })), [{ beds: 1, vacant: 0 }]);
  assert.equal(readVacancies(form({ vacant1: "" })), null);
});
test("dates read naturally", () => assert.deepEqual([0, 1, 5].map((n) => ago(1e12, 1e12 + n * 86_400_000)), ["today", "yesterday", "5 days ago"]));
