import test from "node:test";
import assert from "node:assert/strict";
import { resolveTrip, tripPath, tripSegment } from "../src/trip-url.ts";

const brazil = { id: "5ba87232-21c7-4696-ae4f-dd226e843b48", title: "Brazil · Rio & Ilha Grande", country: "Brazil", date: "2027-02-10" };

test("dated trips use a readable destination and year, with legacy IDs still resolving", () => {
  assert.equal(tripPath(brazil, [brazil]), "/trips/brazil2027");
  assert.equal(resolveTrip("brazil2027", [brazil]), brazil);
  assert.equal(resolveTrip(brazil.id, [brazil]), brazil);
  const portugal = { id: "portugal-id", title: "Portugal", country: "Portugal", date: "2028-05-01" };
  assert.equal(tripPath(portugal, [portugal]), "/trips/portugal2028");
});

test("same destination and year get independent URLs even for deleted trips", () => {
  const second = { ...brazil, id: "second", deleted: 1 };
  const trips = [brazil, second];
  assert.notEqual(tripSegment(brazil, trips), tripSegment(second, trips));
  assert.equal(resolveTrip(tripSegment(brazil, trips), trips), brazil);
  assert.equal(resolveTrip(tripSegment(second, trips), trips), second);
  assert.equal(resolveTrip("brazil2027", trips), undefined);
  assert.equal(tripSegment(brazil, [...trips].reverse()), tripSegment(brazil, trips));
});

test("undated and reserved-name trips have valid paths", () => {
  const dream = { ...brazil, id: "dream", title: "São Paulo Weekend", date: "" };
  const reserved = { ...dream, id: "reserved", title: "New" };
  assert.equal(tripSegment(dream, [dream]), "saopauloweekend");
  assert.equal(tripSegment(reserved, [reserved]), "new-reserved");
  assert.equal(tripSegment({ ...dream, id: "sample" }, []), "sample");
});
