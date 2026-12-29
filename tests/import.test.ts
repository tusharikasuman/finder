import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanArea, nearestMetro, suggestAreas } from "../lib/areas.ts";
import { createUser } from "../lib/auth.ts";
import { askContact, findListings, getListing, importHomes, openDb, ownerContact, reportListing } from "../lib/db.ts";
import { COLUMNS, parseCsv, readHomes } from "../lib/import.ts";
import { LISTINGS } from "../lib/seed.ts";

const good: Record<string, string> = { title: "PG, near metro", city: "gurgaon", area: "sec 48", hub: "Sohna Road", type: "PG", rent: "₹16,500", deposit: "16500", brokerage: "0", for: "Women", furnishing: "Full", meals: "Yes", amenities: "wi-fi, Laundry", description: "Private room with\ntwo \"good\" meals.", contact: "+91 98000 00000", permission: "Yes", available: "Yes" };
const sheet = (...rows: Record<string, string>[]) => "\ufeff" + [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => `"${({ ...good, ...r })[c].replaceAll('"', '""')}"`).join(","))].join("\r\n") + "\r\n";

test("csv cells can hold commas, quotes and line breaks", () =>
  assert.deepEqual(parseCsv('a,"b, ""c""\nd"\r\n,e'), [["a", 'b, "c"\nd'], ["", "e"]]));

test("a sheet row becomes a home, and importing again updates it", async () => {
  const d = await openDb();
  const first = readHomes(sheet({}));
  assert.deepEqual(first.errors, []);
  const { id, ...h } = first.homes[0];
  assert.deepEqual([h.city, h.locality, h.rent, h.kind, h.gender, h.meals, h.amenities, h.taken], ["Gurugram", "Sector 48", 16500, "pg", "women", 1, "Wi-Fi,Laundry", 0]);
  assert.deepEqual(await importHomes(d, first.homes), { added: 1, updated: 0 });
  const u = (await createUser(d, "a@x.in", "password1"))!;
  await askContact(d, u.id, id);
  assert.equal(await ownerContact(d, u.id, id), "+91 98000 00000");
  assert.deepEqual(await importHomes(d, readHomes(sheet({ rent: "17000", area: "Sector-48", contact: "+919800000000" })).homes), { added: 0, updated: 1 });
  assert.equal((await getListing(d, id))?.rent, 17000);
  await importHomes(d, readHomes(sheet({ available: "No" })).homes);
  assert.equal(await getListing(d, id), undefined);
  assert.equal((await findListings(d, {})).length, LISTINGS.length);
});

test("bad rows are refused with their row number", () => {
  const errs = (r: Record<string, string>) => readHomes(sheet({ title: "A fine home" }, r)).errors;
  for (const [r, word] of [[{ permission: "" }, "permission"], [{ deposit: "" }, "deposit"], [{ rent: "16k" }, "rent"], [{ city: "Mumbai" }, "city"], [{ type: "villa" }, "type"], [{ amenities: "Pool" }, "amenities"], [{ contact: "9.19E+11" }, "contact"], [{ available: "maybe" }, "available"], [{ title: "a fine  home" }, "same title"]] as const) {
    const e = errs(r);
    assert.equal(e.length, 1, word);
    assert.match(e[0], new RegExp(`^Row 3: ${word}`));
  }
  assert.match(readHomes("title,city\nx,y").errors[0], /^Missing columns/);
  assert.equal(readHomes(readFileSync(new URL("../homes-template.csv", import.meta.url), "utf8")).errors.length, 1);
});

test("three people can hide an imported home", async () => {
  const d = await openDb(), { homes } = readHomes(sheet({}));
  await importHomes(d, homes);
  for (const n of "abc") {
    assert.ok(await getListing(d, homes[0].id));
    await reportListing(d, (await createUser(d, n + "@x.in", "password1"))!.id, homes[0].id, "fake");
  }
  assert.equal(await getListing(d, homes[0].id), undefined);
});

test("areas: one spelling, suggestions, and a believable nearest metro", () => {
  assert.equal(cleanArea("Gurugram", "dlf ph-1"), "DLF Phase 1");
  assert.equal(cleanArea("Pune", "Somewhere new"), "Somewhere new");
  assert.ok(suggestAreas("hsr", "Bangalore").includes("HSR Layout"));
  assert.deepEqual(suggestAreas("h"), []);
  const m = nearestMetro("Delhi", "Laxmi Nagar");
  assert.ok(m && m.name === "Laxmi Nagar" && m.km < 1.5, JSON.stringify(m));
  assert.equal(nearestMetro("Pune", "Somewhere new"), null);
});
