import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { parseImport } from "../src/transfer.ts";
import { groupPeople, sameRoster } from "../src/traveller-model.ts";

test("traveller roster round trips without assigning permissions to listed people", () => {
  const trip = {
    ...blank("Group", 3, "", "UTC"),
    travellers: [
      { id: "one", name: "Alex Chen", subject: "user_alex" },
      { id: "two", name: "Maya Patel" },
    ],
  };
  const roundTrip = parseImport(
    JSON.stringify({ version: 1, trips: [trip], saved: [] }),
  );
  assert.deepEqual(roundTrip.trips[0].travellers, trip.travellers);
  assert.equal(groupPeople(trip.travellers, "user_owner").length, 3);
  const group = {
    shared: true,
    role: "owner",
    owner: "user_owner",
    revision: 1,
    previousRevision: 1,
    travellers: trip.travellers,
    members: [{ subject: "user_alex", role: "viewer" }],
    pending: [{ subject: "user_pending", role: "editor" }],
  };
  const people = groupPeople(trip.travellers, "user_owner", group);
  assert.equal(people.length, 4);
  assert.equal(people.find((p) => p.name === "Alex Chen").access, "viewer");
  assert.equal(people.find((p) => p.name === "Maya Patel").access, undefined);
  assert.equal(people.find((p) => p.subject === "user_pending").pending, true);
  assert.ok(sameRoster(roundTrip.trips[0].travellers, trip.travellers));
  for (const travellers of [
    [{ id: "bad", name: "" }],
    [
      ...trip.travellers,
      { id: "other", name: "Duplicate", subject: "user_alex" },
    ],
    [{ id: "a", name: "Fake", role: "owner" }],
  ]) {
    assert.throws(
      () =>
        parseImport(
          JSON.stringify({
            version: 1,
            trips: [{ ...trip, travellers }],
            saved: [],
          }),
        ),
      /Invalid travellers/,
    );
  }
});
