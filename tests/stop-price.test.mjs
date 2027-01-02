import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { emptyDetails, plannedTotals, totals } from "../src/overview-model.ts";
import { priceRange, validStopPrice } from "../src/stop-price.ts";
import { parseImport } from "../src/transfer.ts";

test("estimate, headcount, conversion, confirmation and linked expenses update planned budget", () => {
  const trip = blank("Brazil", 3, "2027-06-01", "America/Sao_Paulo");
  const price = {
    kind: "estimate",
    currency: "BRL",
    basis: "person",
    people: 3,
    min: 40,
    max: 70,
    conversion: { currency: "CAD", rate: 0.25 },
  };
  const stop = {
    id: "lunch",
    day: 1,
    title: "Lunch",
    address: "Rio",
    time: "",
    price,
    coordinates: [-43.2, -22.9],
  };
  trip.items = [stop];
  const details = emptyDetails();
  assert.ok(validStopPrice(price));
  assert.deepEqual(priceRange(price), [120, 210]);
  assert.deepEqual(
    [plannedTotals(details, trip).total, plannedTotals(details, trip).maximum],
    [30, 52.5],
  );
  assert.equal(totals(details, true).total, 0);
  assert.deepEqual(
    parseImport(JSON.stringify({ version: 1, trips: [trip], saved: [] }))
      .trips[0].items[0],
    stop,
  );
  stop.price = {
    kind: "confirmed",
    currency: "CAD",
    basis: "group",
    people: 3,
    amount: 45,
  };
  assert.equal(plannedTotals(details, trip).total, 45);
  details.costs = [
    {
      id: "expense",
      label: "Lunch",
      category: "Food & other",
      currency: "CAD",
      planned: 45,
      booking: "lunch",
    },
  ];
  assert.equal(plannedTotals(details, trip).total, 45);
  assert.equal(plannedTotals(details, trip).stops.length, 0);
  details.costs = [];
  stop.day = 0;
  assert.equal(plannedTotals(details, trip).total, 0);
  assert.equal(validStopPrice({ ...price, min: 100 }), false);
  assert.equal(
    validStopPrice({ ...price, conversion: { currency: "CAD", rate: 0 } }),
    false,
  );
});
