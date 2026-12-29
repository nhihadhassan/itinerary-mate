import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { exchange } from "../src/exchange.ts";
// One cloud library with revisions, and devices that keep their own copy.
function cloud() {
  let revision = 0,
    snapshot = { trips: [], saved: [] };
  const copy = (v) => JSON.parse(JSON.stringify(v));
  return {
    titles: () => snapshot.trips.map((t) => [t.title, t.pace]),
    call: async (cmd, args) => {
      if (cmd === "save") {
        if (args.base !== revision) return { accepted: false };
        snapshot = copy(args.snapshot);
        return { accepted: true, revision: ++revision };
      }
      const unchanged = cmd === "read" && args.base === revision;
      return {
        subject: "user_a",
        revision,
        snapshot: unchanged ? null : copy(snapshot),
      };
    },
  };
}
function device(...trips) {
  let session;
  const d = {
    local: { trips, saved: [] },
    edit: (change) =>
      (d.local = {
        ...d.local,
        trips: d.local.trips.map((t) => ({ ...t, ...change })),
      }),
    store: {
      session: async () => session,
      merge: async (change) => {
        const step = change(d.local);
        d.local = step.local;
        session = step.session;
        return step.result;
      },
      keep: async (s) => (session = s),
    },
  };
  return d;
}
const trip = () => blank("Lima", 2, "", "America/Lima");
test("editing while a save is in flight does not fork the trip", async () => {
  const server = cloud(),
    a = device(trip());
  await exchange("user_a", a.store, server.call);
  a.edit({ pace: "first" });
  await exchange("user_a", a.store, async (cmd, args) => {
    const reply = await server.call(cmd, args);
    if (cmd === "save") a.edit({ pace: "second" });
    return reply;
  });
  await exchange("user_a", a.store, server.call);
  assert.deepEqual(server.titles(), [["Lima", "second"]]);
  assert.equal(a.local.trips.length, 1);
});
test("a lost save reply does not fork the trip", async () => {
  const server = cloud(),
    a = device(trip());
  await exchange("user_a", a.store, server.call);
  a.edit({ pace: "first" });
  await assert.rejects(
    exchange("user_a", a.store, async (cmd, args) => {
      const reply = await server.call(cmd, args);
      if (cmd === "save") throw Error("connection lost");
      return reply;
    }),
  );
  a.edit({ pace: "second" });
  await exchange("user_a", a.store, server.call);
  assert.deepEqual(server.titles(), [["Lima", "second"]]);
  assert.equal(a.local.trips.length, 1);
});
test("two devices that really disagree keep both versions once", async () => {
  const server = cloud(),
    t = trip(),
    a = device(t),
    b = device();
  await exchange("user_a", a.store, server.call);
  await exchange("user_a", b.store, server.call);
  a.edit({ pace: "from a" });
  b.edit({ pace: "from b" });
  await exchange("user_a", a.store, server.call);
  let conflicts = 0;
  for (let i = 0; i < 3; i++)
    await exchange("user_a", b.store, server.call, (n) => (conflicts += n));
  assert.equal(conflicts, 1);
  assert.equal(server.titles().length, 2);
});
