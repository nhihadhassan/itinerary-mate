import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import {
  guideFor,
  ideaEntry,
  captureIdeas,
  suggestDays,
} from "../src/guides.ts";
import { parseImport } from "../src/transfer.ts";

test("Brazil planning draft preserves the shortlist and fixed reservations", () => {
  const guide = guideFor("Rio de Janeiro");
  assert.equal(guide.country, "Brazil");
  assert.equal(guideFor("Ontario"), undefined);
  const trip = blank("Brazil", 7, "2027-01-04", guide.zone);
  trip.items = [
    "samba",
    "selaron",
    "christ",
    "sugarloaf",
    "urca",
    "dois",
    "abraao",
  ].map((id) => ideaEntry(guide.experiences.find((e) => e.id === id)));
  trip.items.push({
    id: "booking",
    title: "Hotel booking",
    address: "Rio",
    day: 3,
    time: "15:00",
    locked: true,
  });
  const result = suggestDays(trip);
  assert.equal(result.items.find((i) => i.idea?.guideId === "samba").day, 1);
  assert.equal(result.items.find((i) => i.idea?.guideId === "dois").day, 0);
  assert.equal(result.items.find((i) => i.idea?.guideId === "abraao").day, 0);
  assert.equal(result.items.find((i) => i.id === "booking").day, 3);
  assert.equal(result.items.length, trip.items.length);
  assert.ok(trip.items[0].day === 0);
  assert.equal(suggestDays({ ...trip, date: "" }).items[0].day, 0);
  assert.deepEqual(
    parseImport(JSON.stringify({ version: 1, trips: [trip], saved: [] }))
      .trips[0],
    trip,
  );
});
test("capture preserves original web links and rejects invalid idea metadata", () => {
  const trip = blank("Brazil", 7, "", "America/Toronto");
  trip.items = captureIdeas(
    "Christ the Redeemer\nhttps://www.tiktok.com/example",
  );
  assert.equal(trip.items[1].idea.source, "https://www.tiktok.com/example");
  assert.equal(trip.items[1].day, 0);
  assert.throws(
    () =>
      parseImport(
        JSON.stringify({
          version: 1,
          trips: [
            {
              ...trip,
              items: [
                {
                  ...trip.items[0],
                  idea: { category: "Place", priority: "Invalid" },
                },
              ],
            },
          ],
          saved: [],
        }),
      ),
    /Invalid idea/,
  );
});
