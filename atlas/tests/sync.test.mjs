import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { library, mergeTrip, rebase, reconcile } from "../src/merge.ts";
import { parseImport } from "../src/transfer.ts";
test("local archive and device history never enter the library", () => {
  const a = blank("Lima", 2, "", "America/Lima");
  assert.deepEqual(
    library({ trips: [a], saved: [], archive: "private", recent: ["x"] }),
    { trips: [a], saved: [] },
  );
});
test("offline edits preserve remote changes, competing versions and bookmark removals", () => {
  const t = blank("Lima", 2, "", "America/Lima");
  const b = { saved: ["a"], trips: [t] };
  const mine = { saved: ["b"], trips: [{ ...t, title: "Peru" }] };
  const other = { saved: ["a", "c"], trips: [{ ...t, deleted: 123 }] };
  const r = reconcile(b, mine, other);
  assert.equal(r.conflicts, 1);
  assert.deepEqual(r.snapshot.saved, ["b", "c"]);
  assert.equal(r.snapshot.trips[1].deleted, 123);
  assert.notEqual(r.snapshot.trips[0].id, t.id);
  assert.deepEqual(reconcile(b, b, other).snapshot, other);
  assert.equal(reconcile(b, mine, mine).conflicts, 0);
});
test("edits from two tabs merge stop by stop", () => {
  const t = blank("Lima", 2, "", "America/Lima");
  const stop = (id, title) => ({ id, title, day: 1, time: "", address: "" });
  const state = (...trips) => ({ trips, saved: [], recent: [] });
  const base = state(t);
  const a = state({ ...t, items: [stop("a", "A")] });
  const b = state({ ...t, title: "Peru", items: [stop("b", "B")] });
  const [merged] = rebase(base, b, a).trips;
  assert.equal(merged.title, "Peru");
  assert.deepEqual(merged.items.map((i) => i.id).sort(), ["a", "b"]);
  // Removing a stop holds when the other side left it alone.
  assert.deepEqual(rebase(a, base, a).trips[0].items, []);
  // Undo reverses its own change and keeps the newer one.
  const both = { ...t, items: [stop("a", "A"), stop("b", "B")] };
  assert.deepEqual(
    mergeTrip(a.trips[0], t, both).items.map((i) => i.id),
    ["b"],
  );
});
test("a date the app cannot draw is refused", () => {
  const t = blank("Lima", 2, "", "America/Lima");
  const file = (date) =>
    JSON.stringify({ version: 1, trips: [{ ...t, date }], saved: [] });
  for (const date of ["2026/07/11", "2026-13-01", "2026-02-30", "July 11"])
    assert.throws(() => parseImport(file(date)), undefined, date);
  assert.equal(parseImport(file("2026-07-11")).trips.length, 1);
});
