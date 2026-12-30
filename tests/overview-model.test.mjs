import test from "node:test";
import assert from "node:assert/strict";
import { blank, countries, dayAt } from "../src/domain.ts";
import {
  emptyDetails,
  mergeDetails,
  overnightOffset,
  totals,
  tripStage,
  validateDetails,
} from "../src/overview-model.ts";
import { destinationLanguages, locales } from "../src/phrases.ts";

test("trip stages include timezone midnight and one-day trips", () => {
  const t = blank("Tokyo", 1, "2027-01-05", "Asia/Tokyo");
  assert.equal(tripStage({ ...t, date: "" }), "undated");
  assert.equal(tripStage(t, new Date("2027-01-04T14:59:59Z")), "upcoming");
  assert.equal(tripStage(t, new Date("2027-01-04T15:00:00Z")), "active");
  assert.equal(tripStage(t, new Date("2027-01-05T15:00:00Z")), "past");
  assert.equal(
    tripStage(
      { ...t, stops: [{ name: "Tokyo", nights: 29 }] },
      new Date(dayAt(t.date, 29) + "T00:00Z"),
    ),
    "active",
  );
});
test("every catalogue destination has appropriately assigned useful phrase groups", () => {
  for (const country of countries) {
    assert.ok(destinationLanguages[country]?.length, country);
    for (const id of destinationLanguages[country]) {
      const phrases = locales[id].phrases;
      assert.equal(phrases.length, 25, id);
      assert.deepEqual([...new Set(phrases.map((p) => p.group))], [0, 1, 2, 3]);
      assert.ok(
        phrases.every(
          (p) => p.local && p.english && p.group >= 0 && p.group <= 3,
        ),
      );
    }
  }
  assert.equal(destinationLanguages.Portugal[0], "pt-PT");
  assert.match(locales["pt-BR"].phrases[20].local, /Ilha Grande/);
  assert.ok(
    locales["pt-PT"].phrases.some((p) => p.local.includes("casa de banho")),
  );
  assert.ok(locales["pt-BR"].phrases.some((p) => p.local.includes("banheiro")));
});
test("budget totals exclude foreign currencies, preserve zero and flag missing amounts", () => {
  const d = {
    ...emptyDetails(),
    budget: 100,
    costs: [
      {
        id: "a",
        label: "Airport",
        category: "Flights",
        currency: "CAD",
        paid: true,
        planned: 20,
        actual: 0,
      },
      {
        id: "b",
        label: "Hotel",
        category: "Accommodation",
        currency: "USD",
        paid: false,
        planned: 200,
      },
      {
        id: "c",
        label: "Dinner",
        category: "Food & other",
        currency: "CAD",
        paid: false,
        planned: 12,
      },
    ],
  };
  assert.equal(totals(d, false).total, 32);
  assert.deepEqual(totals(d, true), {
    values: [0, 0, 0, 0],
    total: 0,
    partial: true,
  });
  assert.ok(validateDetails(d));
  assert.equal(validateDetails({ ...d, budget: -1 }), false);
  assert.equal(validateDetails({ ...d, passportNumber: "secret" }), false);
  assert.equal(
    overnightOffset({
      departure: "2027-01-04T22:00",
      arrival: "2027-01-05T07:00",
    }),
    1,
  );
});
test("separate private edits merge while same-field conflicts retain both versions for review", () => {
  const base = emptyDetails();
  const local = { ...base, budget: 50 };
  const remote = {
    ...base,
    packing: [{ id: "a", name: "Shoes", packed: true }],
  };
  assert.deepEqual(mergeDetails(base, local, remote), {
    data: { ...remote, budget: 50 },
    conflict: false,
  });
  assert.equal(
    mergeDetails(base, local, { ...base, budget: 60 }).conflict,
    true,
  );
});
