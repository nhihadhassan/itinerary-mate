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
  move,
  nudge,
  replan,
  countries,
} from "../src/domain.ts";
import { parseImport, reconciliation } from "../src/transfer.ts";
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
test("catalogue ids are unique and ideas fill every day", () => {
  assert.equal(new Set(routes.map((r) => r.id)).size, routes.length);
  for (const r of routes) {
    assert.ok(countries.includes(r.country), r.id);
    assert.equal(r.ideas.length, days(r), r.id);
  }
  assert.ok(routes.some((r) => days(r) >= 21));
});
test("reordering keeps every stop and never moves a timed one", () => {
  const t = createTrip(routes[1]);
  const [a, b] = ["a", "b"].map((id) => ({
    id,
    day: 1,
    title: id,
    time: "",
    address: "",
  }));
  t.items = [a, b];
  assert.deepEqual(
    nudge(t, "b", -1).map((i) => i.id),
    ["b", "a"],
  );
  assert.equal(nudge(t, "a", -1), t.items);
  assert.equal(move(t.items, "a", 2).find((i) => i.id === "a").day, 2);
  t.items = [{ ...a, time: "09:00" }, b];
  assert.equal(nudge(t, "a", 1), t.items);
});
test("replanning protects bookings and can be reversed", () => {
  const t = createTrip(routes[0]);
  const booked = t.items.find((i) => i.day === 4);
  booked.locked = true;
  const short = replan(t, 11);
  assert.equal(days(short.trip), 11);
  assert.equal(short.trip.stops[0].nights, 4);
  assert.equal(short.trip.items.find((i) => i.id === booked.id).day, 4);
  assert.equal(short.displaced.length, 3);
  assert.equal(short.trip.items.length, t.items.length);
  assert.ok(short.trip.stops.every((s) => !("min" in s)));
  const again = replan(short.trip, 14);
  assert.equal(again.restored.length, 3);
  assert.equal(again.trip.items.filter((i) => !i.day).length, 0);
  assert.equal(replan(t, 5), null);
});
test("pace changes how full each day is", () => {
  const r = routes[0];
  const relaxed = createTrip(r, adjust(r, 14), "", "Relaxed");
  assert.equal(relaxed.items.filter((i) => !i.day).length, 4);
  const packed = createTrip(r, adjust(r, 11), "", "Packed");
  assert.equal(packed.items.filter((i) => !i.day).length, 0);
});
test("import totals are exact per currency and flag a mismatch", () => {
  const expense = (amount, currency) => ({
    amount,
    currency,
    cadEquivalent: amount,
  });
  const [c] = reconciliation(
    JSON.stringify({
      version: 2,
      trips: {
        "portugal-2026": {
          title: "Portugal",
          activities: [{ estimatedCost: 10, currency: "EUR" }],
          hotels: [{}],
          actuals: {
            sourceTotalCad: 5,
            expenses: [
              expense(0.1, "EUR"),
              expense(0.2, "EUR"),
              expense(3, "CAD"),
            ],
          },
        },
      },
    }),
  );
  assert.ok(c.lines.includes("3 expenses: EUR 0.30, CAD 3.00"));
  assert.match(c.warnings[0], /CAD 3\.30 but the old app states CAD 5\.00/);
  assert.match(c.warnings[1], /1 hotels/);
});
