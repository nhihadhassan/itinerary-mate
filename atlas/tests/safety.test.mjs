import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, cleanDate, dayAt, dateLabel, isDate } from "../src/domain.ts";
import { parseImport } from "../src/transfer.ts";
import { rebase } from "../src/merge.ts";

const trip = (id, title = id) => ({ ...blank(title, 3, "", "UTC"), id });
const state = (...trips) => ({ trips, saved: [] });

test("only real YYYY-MM-DD dates are accepted", () => {
  for (const bad of [
    "March 5, 2030",
    "2026-9-1",
    "20266-09-01",
    "2026-02-30",
  ]) {
    assert.equal(isDate(bad), false, bad);
    assert.equal(dayAt(bad, 1), "");
    assert.equal(dateLabel(bad), "");
    const raw = { version: 1, saved: [], trips: [{ ...trip("a"), date: bad }] };
    assert.throws(() => parseImport(JSON.stringify(raw)), bad);
  }
  assert.equal(cleanDate("2026-09-01T10:00:00Z"), "2026-09-01");
  assert.equal(cleanDate("2026-9-1"), "");
});

test("a stale tab does not erase another tab's work", () => {
  const base = state(trip("a"));
  const disk = { ...state(trip("b"), trip("a")), saved: ["japan"] };
  const next = { ...state(trip("c"), trip("a", "renamed")), saved: ["peru"] };
  const merged = rebase(base, next, disk);
  assert.deepEqual(merged.trips.map((t) => t.id).sort(), ["a", "b", "c"]);
  assert.equal(merged.trips.find((t) => t.id === "a").title, "renamed");
  assert.deepEqual(merged.saved.sort(), ["japan", "peru"]);
});

test("an unchanged trip keeps the newer stored version", () => {
  const base = state(trip("a"));
  const disk = state(trip("a", "edited elsewhere"));
  const next = { ...base, saved: ["japan"] };
  assert.equal(rebase(base, next, disk).trips[0].title, "edited elsewhere");
});
