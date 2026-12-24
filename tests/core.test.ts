import test from "node:test";
import assert from "node:assert/strict";
import { match } from "../lib/match.ts";
import { PEOPLE, LISTINGS } from "../lib/seed.ts";
import { addInterest, findListings, openDb, peopleIn, profileByToken, receivedInterests, saveProfile, sentInterests, deleteProfile } from "../lib/db.ts";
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
