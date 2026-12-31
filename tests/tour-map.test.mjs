import { test } from "node:test";
import assert from "node:assert/strict";
import { validTourMap, curveTour } from "../src/tour-map-model.ts";
import { parseImport } from "../src/transfer.ts";
import { blank } from "../src/domain.ts";

const model = {
  panels: [
    {
      title: "Main journey",
      width: 900,
      height: 620,
      places: [
        { id: "origin", name: "Origin city", point: [-77, -12], major: true },
        { id: "end", name: "End city", point: [-72, -13] },
      ],
      legs: [{ from: "origin", to: "end", mode: "flight", bow: -0.35 }],
    },
  ],
};

test("tour maps round-trip through private trip backups and validate coordinates and references", () => {
  assert.ok(validTourMap(model));
  const trip = { ...blank("Journey", 3, "", "UTC"), tourMap: model };
  const result = parseImport(
    JSON.stringify({ version: 1, trips: [trip], saved: [] }),
  );
  assert.deepEqual(result.trips[0].tourMap, model);
  for (const mutate of [
    (v) => (v.panels[0].places[0].point = [200, -12]),
    (v) => (v.panels[0].legs[0].to = "missing"),
    (v) => (v.panels[0].legs[0].mode = "unknown"),
    (v) =>
      (v.panels[0].legs[0].via = [
        [1, 2],
        [3, 100],
      ]),
    (v) => (v.panels[0].places[0].label = [0, 0, "invalid"]),
  ]) {
    const v = structuredClone(model);
    mutate(v);
    assert.equal(validTourMap(v), false);
  }
});

test("tour geometry retains both endpoints and permits separate return bows", () => {
  const a = [100, 100],
    b = [300, 200];
  const outbound = curveTour(a, b, 0.35),
    inbound = curveTour(b, a, 0.35);
  assert.deepEqual(outbound[0], a);
  assert.deepEqual(outbound.at(-1), b);
  assert.notDeepEqual(outbound[20], inbound[20]);
});
