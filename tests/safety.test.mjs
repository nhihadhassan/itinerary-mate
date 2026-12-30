import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  cleanDate,
  dayAt,
  dateLabel,
  isDate,
  parseDateLabel,
} from "../src/domain.ts";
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

test("long date labels parse strictly without a timezone shift", () => {
  assert.equal(dateLabel("2027-01-03"), "January 3, 2027");
  assert.equal(parseDateLabel("January 3, 2027"), "2027-01-03");
  assert.equal(parseDateLabel(" February 29, 2028 "), "2028-02-29");
  assert.equal(parseDateLabel("February 29, 2027"), undefined);
  assert.equal(parseDateLabel("January 32, 2027"), undefined);
  assert.equal(parseDateLabel("2027-01-03"), undefined);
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

test("same-trip tab edits with different fields merge, conflicting fields keep both versions", () => {
  const t = trip("a");
  const base = state(t);
  const disk = state({ ...t, title: "Other tab" });
  const next = state({ ...t, pace: "Relaxed" });
  assert.deepEqual(rebase(base, next, disk).trips, [
    { ...t, title: "Other tab", pace: "Relaxed" },
  ]);
  const conflict = rebase(base, state({ ...t, title: "My tab" }), disk).trips;
  assert.equal(conflict.length, 2);
  assert.equal(conflict.find((t) => t.id === "a").title, "My tab");
  assert.equal(conflict[1].title, "Other tab (other tab copy)");
});

test("malformed or duplicate stops cannot enter the library through an Atlas backup", () => {
  const t = trip("a");
  const entry = {
    id: "stop",
    title: "Train",
    time: "09:00",
    day: 1,
    address: "Station",
  };
  const parse = (changes) =>
    parseImport(
      JSON.stringify({
        version: 1,
        saved: [],
        trips: [{ ...t, items: [entry], ...changes }],
      }),
    );
  assert.equal(parse({}).trips[0].items.length, 1);
  for (const changes of [
    { ideas: null },
    { zone: "Mars/Olympus" },
    { stops: [] },
    { items: [entry, entry] },
    { items: [{ ...entry, time: "25:90" }] },
    { items: [{ ...entry, day: 50 }] },
    { items: [{ ...entry, hidden: "private" }] },
    { privateNotes: "private" },
  ])
    assert.throws(() => parse(changes));
});
