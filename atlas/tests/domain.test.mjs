import test from "node:test";
import assert from "node:assert/strict";
import {
  routes,
  adjust,
  days,
  createTrip,
  current,
  blank,
  dayAt,
} from "../src/domain.ts";
import { parseImport } from "../src/transfer.ts";
test("duration edits preserve all stops, notes and original route", () => {
  const r = routes[0],
    s = adjust(r, 11),
    t = createTrip(r, s);
  assert.deepEqual(
    s.map((v) => v.nights),
    [3, 1, 3, 1, 2],
  );
  assert.equal(days(t), 11);
  assert.equal(days(r), 14);
  assert.equal(t.items.filter((i) => !i.day).length, 3);
  assert.equal(
    adjust({ ...r, stops: s.map((v) => ({ ...v, locked: true })) }, 9),
    null,
  );
  assert.equal(adjust(r, 4), null);
});
test("catalogue coverage, round trip, flexible and local days", () => {
  const trips = routes.map((r) => createTrip(r));
  for (const t of trips) {
    assert.equal(t.ideas.length, days(t));
    assert.equal(current(t), 0);
  }
  assert.deepEqual(
    parseImport(JSON.stringify({ version: 1, trips, saved: [] })).trips,
    trips,
  );
  assert.equal(dayAt("2028-02-28", 1), "2028-02-29");
  assert.equal(
    current(
      blank("Tokyo", 2, "2027-01-02", "Asia/Tokyo"),
      new Date("2027-01-01T16:00Z"),
    ),
    1,
  );
});
test("legacy raw archive stays lossless across conversions", () => {
  const raw = JSON.stringify({
    "itinerary-mate-v2": JSON.stringify({
      version: 2,
      trips: {
        "peru-2026": {
          title: "Peru",
          activities: [{ day: 4, title: "Train", startTime: "16:06" }],
          actuals: { expenses: [{ amount: 1.23 }] },
        },
      },
    }),
  });
  const result = parseImport(raw);
  assert.equal(result.archive, raw);
  assert.equal(result.trips[0].items[0].time, "16:06");
  assert.deepEqual(result, parseImport(raw));
  assert.throws(() => parseImport("{}"));
});
test("v1 only import and malformed backups", () => {
  const t = parseImport(
    JSON.stringify({
      "september-japan-planner-v1": JSON.stringify({
        version: 1,
        activities: [{ title: "Day 1", day: 1 }],
      }),
    }),
  ).trips[0];
  assert.equal(days(t), 30);
  assert.throws(() =>
    parseImport(JSON.stringify({ version: 1, trips: [t, t], saved: [] })),
  );
  assert.throws(() =>
    parseImport(
      JSON.stringify({
        version: 1,
        trips: [{ ...t, zone: "BadZone" }],
        saved: [],
      }),
    ),
  );
});
