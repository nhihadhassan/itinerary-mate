import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { library, reconcile } from "../src/merge.ts";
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
