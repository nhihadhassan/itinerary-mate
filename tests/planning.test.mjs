import test from "node:test";
import assert from "node:assert/strict";
import { blank, ordered, days, dayList } from "../src/domain.ts";
import {
  fitRoute,
  moveFlexible,
  startTrip,
  areaFor,
  clearInvalidAnchors,
} from "../src/planning.ts";
import { parseImport } from "../src/transfer.ts";

const entry = (id, title, durationMinutes, time = "", day = 2) => ({
  id,
  title,
  durationMinutes,
  time,
  day,
  address: title,
});
test("Brazil reference interval leaves 105 minutes including onward travel", () => {
  const park = entry("park", "Parque Lage", 90),
    bar = entry("bar", "Bar Urca", 60),
    anchor = entry("sugar", "Sugarloaf", 45, "16:00");
  const matrix = {
    "Ipanema/Parque Lage": 15,
    "Parque Lage/Bar Urca": 25,
    "Bar Urca/Sugarloaf": 5,
  };
  const estimate = (from, to) =>
    matrix[from + "/" + to] === undefined
      ? undefined
      : {
          minutes: matrix[from + "/" + to],
          mode: "drive",
          source: "Synthetic fixture",
        };
  assert.equal(
    fitRoute("Ipanema", 660, [park, bar], anchor, estimate).remaining,
    105,
  );
  assert.equal(
    fitRoute("Ipanema", 765, [park, bar], anchor, estimate).remaining,
    0,
  );
  assert.equal(
    fitRoute("Ipanema", 766, [park, bar], anchor, estimate).status,
    "conflict",
  );
  assert.equal(
    fitRoute("Other", 660, [park, bar], anchor, estimate).status,
    "unknown",
  );
  assert.equal(
    fitRoute(
      "Ipanema",
      660,
      [{ ...park, durationMinutes: 210 }, bar],
      anchor,
      estimate,
    ).status,
    "conflict",
  );
});
test("one trip supports both starting choices, identity, day order and return to saved", () => {
  let t = blank("Brazil", 7, "2027-01-04", "America/Sao_Paulo");
  t.stops = [
    { name: "Rio de Janeiro", nights: 4, origin: "Ipanema" },
    { name: "Ilha Grande", nights: 2 },
  ];
  const park = {
    ...entry("park", "Parque Lage", 90),
    idea: { priority: "Must do", category: "Photography", bookmarked: true },
    note: "Visit courtyard",
  };
  const anchor = entry("sugar", "Sugarloaf", 45, "16:00");
  t.items = [anchor, park];
  assert.equal(days(t), 7);
  assert.equal(dayList(t)[4], "Ilha Grande");
  assert.equal(areaFor(t, 2), "Ipanema");
  assert.equal(startTrip(t, "planned"), t);
  const flexible = startTrip(t, "flexible");
  assert.equal(flexible.items[0].day, 2);
  assert.equal(flexible.items[1].day, 0);
  const assigned = moveFlexible(flexible, park.id, 2, anchor.id);
  assert.deepEqual(
    ordered(assigned, 2).map((i) => i.id),
    ["park", "sugar"],
  );
  const back = moveFlexible(assigned, park.id, 0);
  assert.equal(back.items[1].note, park.note);
  assert.equal(back.items[1].idea.priority, "Must do");
  assert.equal(
    clearInvalidAnchors({ ...assigned, items: [assigned.items[1]] }).items[0]
      .anchorId,
    undefined,
  );
  assert.deepEqual(
    parseImport(JSON.stringify({ version: 1, trips: [assigned], saved: [] }))
      .trips[0],
    assigned,
  );
});

test("interval timing respects previous commitments, completed stops and local midnight", async () => {
  const { intervalFit, previewStart } = await import("../src/planning.ts");
  const t = blank("Rio", 2, "2027-01-04", "America/Sao_Paulo");
  t.stops[0].origin = "Hotel";
  t.dayStarts = { 2: "11:00" };
  const first = entry("first", "First booking", 60, "12:00"),
    second = entry("second", "Second booking", 60, "16:00");
  const park = { ...entry("park", "Park", 90), anchorId: "second" };
  t.items = [first, park, second];
  t.journeyEstimates = [
    {
      from: "First booking",
      to: "Park",
      estimate: { minutes: 15, mode: "walk", source: "Fixture" },
    },
    {
      from: "Park",
      to: "Second booking",
      estimate: { minutes: 15, mode: "walk", source: "Fixture" },
    },
    {
      from: "First booking",
      to: "Second booking",
      estimate: { minutes: 30, mode: "drive", source: "Fixture" },
    },
  ];
  assert.equal(
    intervalFit(t, 2, "second", undefined, new Date("2027-01-03T10:00Z"))
      .remaining,
    60,
  );
  assert.equal(previewStart(t, 2, new Date("2027-01-05T02:30Z")), 660); // still Jan 4 in Rio
  assert.equal(previewStart(t, 2, new Date("2027-01-05T15:00Z")), 720);
  assert.equal(
    intervalFit(
      { ...t, items: [{ ...first, durationMinutes: undefined }, park, second] },
      2,
      "second",
      undefined,
      new Date("2027-01-03T10:00Z"),
    ),
    undefined,
  );
  const completed = { ...park, done: true };
  const done = clearInvalidAnchors({ ...t, items: [first, completed, second] });
  assert.equal(done.items[1].anchorId, "second");
  assert.deepEqual(
    ordered(done, 2).map((i) => i.id),
    ["first", "park", "second"],
  );
  assert.equal(
    fitRoute(
      "Hotel",
      900,
      [entry("long", "Long visit", 120)],
      second,
      () => undefined,
    ).status,
    "conflict",
  );
});
