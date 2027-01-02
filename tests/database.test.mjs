import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.ts";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
test("authenticated isolation, grant, replay, stale edits and revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    for (const name of (await readdir("supabase/migrations")).sort())
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    const key = (x) => "user_" + x;
    const sync = async (x, action, args = {}) =>
      (
        await db.query("select atlas.sync($1,$2,$3) as r", [
          key(x),
          action,
          JSON.stringify({ planningVersion: 6, ...args }),
        ])
      ).rows[0].r;
    // An account that has not been approved is refused.
    await assert.rejects(sync("stranger", "connect"), /Not enrolled/);
    for (const x of ["a", "b", "c"]) {
      await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [
        key(x),
      ]);
      await sync(x, "connect");
    }
    await db.exec("set role authenticated");
    await assert.rejects(sync("a", "read"), /permission denied/);
    await assert.rejects(db.query("select * from atlas.plan"));
    await db.exec("reset role");
    await assert.rejects(sync("e", "read"), /enrolled/);
    const snapshot = { saved: ["japan"], trips: [] };
    assert.ok((await sync("a", "save", { base: 0, snapshot })).accepted);
    assert.deepEqual(
      (await sync("a", "save", { base: 0, snapshot: {} })).snapshot,
      snapshot,
    );
    assert.deepEqual((await sync("b", "read")).snapshot.saved, []);
    const recipient = (await sync("b", "read")).subject;
    let user = "a";
    const actor = (x) => (user = x);
    const id = crypto.randomUUID(),
      op = crypto.randomUUID();
    const run = (action, payload = {}, base = 0, operation = op) =>
      sync(user, action, { pid: id, base, op: operation, payload });
    const body = { ...blank("Test trip", 3, "", "UTC"), id };
    const idea = {
      id: "local-idea",
      day: 0,
      title: "Rio",
      address: "Rio",
      time: "",
      idea: {
        category: "Photography",
        priority: "Must do",
        source: "https://example.com",
      },
    };
    await assert.rejects(
      sync("a", "save", { base: 1, snapshot, planningVersion: 1 }),
      /Update Atlas/,
    );
    await db.query("select atlas.validate_trip($1)", [
      JSON.stringify({ ...body, items: [idea] }),
    ]);
    await assert.rejects(
      db.query("select atlas.validate_trip($1)", [
        JSON.stringify({
          ...body,
          items: [{ ...idea, idea: { ...idea.idea, priority: "invalid" } }],
        }),
      ]),
      /Invalid idea details/,
    );

    const priced = { ...idea, day: 1, coordinates: [-43.2, -22.9], incomingMode: "walk",
      price: { kind: "estimate", currency: "BRL", basis: "person", people: 3, min: 40, max: 70, conversion: { currency: "CAD", rate: 0.25 } } };
    await db.query("select atlas.validate_trip($1)", [JSON.stringify({ ...body, items: [priced] })]);
    await assert.rejects(db.query("select atlas.validate_trip($1)", [JSON.stringify({ ...body, items: [{ ...priced, price: { ...priced.price, max: 20 } }] })]), /Invalid price range/);
    await assert.rejects(sync("a", "save", { base: 1, snapshot, planningVersion: 5 }), /Update Atlas/);
    const traced = {
      ...body,
      items: [{ ...idea, locationPrecision: "approximate" }],
      mapPaths: [
        {
          fromId: "a",
          toId: "b",
          mode: "cable",
          source: "Public map",
          points: [
            [-43.1669, -22.9557],
            [-43.165, -22.9517],
          ],
        },
      ],
    };
    await db.query("select atlas.validate_trip($1)", [JSON.stringify(traced)]);
    await assert.rejects(
      db.query("select atlas.validate_trip($1)", [
        JSON.stringify({
          ...traced,
          mapPaths: [
            {
              ...traced.mapPaths[0],
              points: [
                [181, 0],
                [0, 0],
              ],
            },
          ],
        }),
      ]),
      /Invalid path point/,
    );
    await assert.rejects(
      sync("a", "save", { base: 1, snapshot, planningVersion: 2 }),
      /Update Atlas/,
    );

    const tourMap = {
      panels: [
        {
          title: "Main journey",
          width: 900,
          height: 620,
          places: [
            { id: "a", name: "Town A", point: [-77, -12], major: true },
            { id: "b", name: "Town B", point: [-72, -13] },
          ],
          legs: [{ from: "a", to: "b", mode: "flight", bow: -0.3 }],
        },
      ],
    };
    await db.query("select atlas.validate_trip($1)", [
      JSON.stringify({ ...body, tourMap }),
    ]);
    const badTour = structuredClone(tourMap);
    badTour.panels[0].legs[0].to = "missing";
    await assert.rejects(
      db.query("select atlas.validate_trip($1)", [
        JSON.stringify({ ...body, tourMap: badTour }),
      ]),
      /Invalid tour leg/,
    );
    await assert.rejects(
      sync("a", "save", { base: 1, snapshot, planningVersion: 3 }),
      /Update Atlas/,
    );

    const flexible = {
      ...body,
      stops: [{ name: "Rio", nights: 2, origin: "Ipanema" }],
      dayOrigins: { 2: "Urca" },
      dayStarts: { 2: "11:00" },
      items: [
        {
          ...idea,
          day: 2,
          anchorId: "booking",
          durationMinutes: 90,
          idea: { ...idea.idea, bookmarked: true },
        },
        {
          id: "booking",
          day: 2,
          title: "Cable car",
          address: "Urca",
          time: "16:00",
          locked: true,
          durationMinutes: 60,
        },
      ],
      journeyEstimates: [
        {
          from: "Ipanema",
          to: "Rio",
          estimate: { minutes: 15, mode: "drive", source: "User estimate" },
        },
      ],
    };
    await db.query("select atlas.validate_trip($1)", [
      JSON.stringify(flexible),
    ]);
    for (const invalid of [
      { ...flexible, dayStarts: { 2: "24:00" } },
      { ...flexible, dayOrigins: { 4: "Out of range" } },
      {
        ...flexible,
        items: [
          { ...flexible.items[0], anchorId: "missing" },
          flexible.items[1],
        ],
      },
      {
        ...flexible,
        items: [
          { ...flexible.items[0], durationMinutes: -1 },
          flexible.items[1],
        ],
      },
      {
        ...flexible,
        journeyEstimates: [
          {
            from: "A",
            to: "B",
            estimate: { minutes: -1, mode: "drive", source: "User" },
          },
        ],
      },
    ])
      await assert.rejects(
        db.query("select atlas.validate_trip($1)", [JSON.stringify(invalid)]),
        /Invalid/,
      );

    await assert.rejects(run("write", { ...body, stops: [] }), /Invalid stops/);
    await assert.rejects(
      run("write", { ...body, zone: "invalid" }),
      /Invalid timezone/,
    );
    await assert.rejects(
      sync("a", "save", {
        base: 1,
        snapshot: { trips: [body, body], saved: [] },
      }),
      /Duplicate trip IDs/,
    );
    await assert.rejects(
      sync("a", "save", { base: 1, snapshot: { trips: [], saved: [42] } }),
      /Invalid bookmarks/,
    );
    assert.equal((await run("write", body)).revision, 1);
    assert.equal((await run("write", body)).revision, 1);
    await assert.rejects(
      run("write", { ...body, title: "different" }),
      /mismatch/,
    );
    for (const role of ["viewer", "editor"]) {
      const token = await run("invite", { subject: recipient, role });
      await actor("c");
      await assert.rejects(run("accept", {}, 0, token), /unavailable/);
      await actor("b");
      assert.deepEqual(await run("list"), []);
      await run("accept", {}, 0, token);
      await assert.rejects(run("accept", {}, 0, token), /unavailable/);
      assert.equal((await run("list"))[0].permission, role);
      if (role === "viewer")
        await assert.rejects(run("write", body, 1), /denied/);
      else {
        await assert.rejects(
          run("write", { ...body, deleted: 12 }, 1),
          /Owner/,
        );
        assert.equal((await run("write", body, 1)).revision, 2);
        assert.ok((await run("write", body, 1, crypto.randomUUID())).conflict);
      }
      await actor("a");
      await run("revoke", { subject: recipient });
      await actor("b");
      assert.deepEqual(await run("list"), []);
      await assert.rejects(run("write", body, 2), /denied/);
      await actor("a");
    }
    await actor("a");
    const invite = await run("invite", { subject: recipient, role: "editor" });
    await actor("b");
    await run("accept", {}, 0, invite);
    await assert.rejects(run("delete_shared"), /Invalid command/);
    await actor("a");
    assert.equal(await run("delete_shared"), true);
    await actor("b");
    assert.deepEqual(await run("list"), []);
    await db.exec(
      "delete from atlas.meter where product='map';insert into atlas.meter values('map',true,10,1,8,now(),now()+interval '1 day')",
    );
    const reserve = async () =>
      (await db.query("select atlas.reserve('map',gen_random_uuid(),1) as ok"))
        .rows[0].ok;
    assert.equal(
      (await Promise.all(Array.from({ length: 20 }, reserve))).filter(Boolean)
        .length,
      1,
    );
    await db.exec(
      "update atlas.meter set used=0, headroom=10,observed=now()-interval '25 hours'",
    );
    assert.equal(await reserve(), false);
  } finally {
    await db.close();
  }
});

test("personal overview records are account scoped, revision checked and excluded from shared plans", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    for (const name of (await readdir("supabase/migrations")).sort())
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    const call = async (actor, cmd, args = {}) =>
      (
        await db.query("select atlas.sync($1,$2,$3) as r", [
          actor,
          cmd,
          JSON.stringify({ planningVersion: 6, ...args }),
        ])
      ).rows[0].r;
    for (const actor of ["user_owner", "user_editor", "user_viewer"]) {
      await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [
        actor,
      ]);
      await call(actor, "connect");
    }
    const tripId = crypto.randomUUID();
    const details = {
      currency: "CAD",
      scope: "Personal",
      budget: 200,
      costs: [
        {
          id: "archive-expense-0",
          label: "Lunch",
          category: "Food & other",
          currency: "EUR",
          actual: 10,
          recordedCad: 16.25,
        },
      ],
      flights: [],
      packing: [{ id: "a", name: "Shoes", packed: true }],
      visas: [],
      phrases: [],
    };
    assert.deepEqual(
      await call("user_owner", "overview_save", { tripId, base: 0, details }),
      { accepted: true, revision: 1 },
    );
    assert.deepEqual(await call("user_owner", "overview_read", { tripId }), {
      revision: 1,
      details,
    });
    const body = {
      ...blank("Private details fixture", 3, "", "UTC"),
      id: tripId,
    };
    await call("user_owner", "write", {
      pid: tripId,
      base: 0,
      op: crypto.randomUUID(),
      payload: body,
    });
    for (const role of ["editor", "viewer"]) {
      const actor = "user_" + role;
      const invite = await call("user_owner", "invite", {
        pid: tripId,
        payload: { subject: actor, role },
      });
      await call(actor, "accept", { pid: tripId, op: invite });
      const shared = await call(actor, "list");
      assert.equal(shared[0].permission, role);
      assert.deepEqual(shared[0].body, body);
      assert.deepEqual(await call(actor, "overview_read", { tripId }), {
        revision: 0,
        details: null,
      });
      await call(actor, "overview_save", {
        tripId,
        base: 0,
        details: { ...details, budget: 20 },
      });
      assert.deepEqual(await call("user_owner", "overview_read", { tripId }), {
        revision: 1,
        details,
      });
    }
    assert.deepEqual(
      await call("user_owner", "overview_save", { tripId, base: 0, details }),
      { accepted: false, revision: 1 },
    );
    await assert.rejects(
      call("user_owner", "overview_save", {
        tripId,
        base: 1,
        details: { ...details, budget: -1 },
      }),
      /Invalid amount/,
    );
    const invalidPayloads = [
      {
        ...details,
        phrases: [{ local: "Bonjour", english: "Hello", group: "1" }],
      },
      {
        ...details,
        flights: [
          {
            id: "bad",
            carrier: "Fixture",
            from: "YUL",
            to: "LIS",
            departure: "2027-02-31T08:00",
            arrival: "",
            departureZone: "",
            arrivalZone: "",
            leg: "Outbound",
          },
        ],
      },
      {
        ...details,
        visas: [
          {
            id: "bad",
            country: "Portugal",
            passport: "",
            source: "",
            checked: "",
            status: "Reviewed",
            note: "",
          },
        ],
      },
    ];
    for (const invalid of invalidPayloads) {
      await assert.rejects(
        call("user_owner", "overview_save", {
          tripId,
          base: 1,
          details: invalid,
        }),
        /Invalid/,
      );
    }
    assert.deepEqual(await call("user_owner", "overview_read", { tripId }), {
      revision: 1,
      details,
    });
    await assert.rejects(
      call("user_unknown", "overview_read", { tripId }),
      /Not enrolled/,
    );
    assert.deepEqual((await call("user_owner", "read")).snapshot, {
      trips: [],
      saved: [],
    });
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select * from atlas.overview_private"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("group roster, invitations and role controls preserve other plan content and isolate access", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    for (const name of (await readdir("supabase/migrations")).sort())
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    const sync = async (actor, cmd, args = {}) =>
      (
        await db.query("select atlas.sync($1,$2,$3) as r", [
          actor,
          cmd,
          JSON.stringify({ planningVersion: 6, ...args }),
        ])
      ).rows[0].r;
    const owner = "user_own",
      editor = "user_edit",
      viewer = "user_view",
      stranger = "user_other";
    for (const actor of [owner, editor, viewer, stranger]) {
      await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [
        actor,
      ]);
      await sync(actor, "connect");
    }
    const pid = crypto.randomUUID();
    const trip = {
      ...blank("Trip", 3, "", "UTC"),
      id: pid,
      travellers: [
        { id: "alex", name: "Alex", subject: editor },
        { id: "friend", name: "Friend" },
      ],
    };
    assert.deepEqual(await sync(owner, "group_read", { pid }), {
      shared: false,
    });
    await sync(owner, "write", {
      pid,
      base: 0,
      op: crypto.randomUUID(),
      payload: trip,
    });
    assert.equal((await sync(owner, "group_read", { pid })).role, "owner");
    await assert.rejects(sync(stranger, "group_read", { pid }), /denied/);
    let group = await sync(owner, "group_read", { pid });
    const eCode = await sync(owner, "invite", {
      pid,
      payload: { subject: editor, role: "editor" },
    });
    group = await sync(owner, "group_read", { pid });
    assert.deepEqual(group.pending, [{ subject: editor, role: "editor" }]);
    assert.ok(!JSON.stringify(group).includes(eCode));
    await sync(editor, "accept", { op: eCode });
    const vCode = await sync(owner, "invite", {
      pid,
      payload: { subject: viewer, role: "viewer" },
    });
    assert.deepEqual((await sync(editor, "group_read", { pid })).pending, []);
    await sync(viewer, "accept", { op: vCode });
    assert.equal((await sync(viewer, "group_read", { pid })).role, "viewer");
    await assert.rejects(
      sync(viewer, "group_roster", {
        pid,
        base: trip.travellers,
        travellers: [],
      }),
      /denied/,
    );
    await assert.rejects(
      sync(editor, "group_role", { pid, subject: viewer, role: "editor" }),
      /denied/,
    );
    // A separate itinerary revision is preserved by the roster-specific command.
    const changed = { ...trip, title: "New itinerary title" };
    await sync(editor, "write", {
      pid,
      base: 1,
      op: crypto.randomUUID(),
      payload: changed,
    });
    const newRoster = [...trip.travellers, { id: "new", name: "Jordan" }];
    const updated = await sync(owner, "group_roster", {
      pid,
      base: trip.travellers,
      travellers: newRoster,
    });
    assert.equal(updated.previousRevision, 2);
    assert.equal(updated.revision, 3);
    assert.deepEqual(updated.travellers, newRoster);
    assert.equal((await sync(owner, "list"))[0].body.title, changed.title);
    await assert.rejects(
      sync(owner, "group_roster", {
        pid,
        base: trip.travellers,
        travellers: [],
      }),
      /Group changed/,
    );
    await assert.rejects(
      sync(owner, "group_roster", {
        pid,
        base: newRoster,
        travellers: [{ id: "a", name: "Fake", role: "owner" }],
      }),
      /Invalid traveller/,
    );
    await assert.rejects(
      sync(owner, "save", {
        base: 0,
        snapshot: {
          trips: [{ ...trip, travellers: [{ id: "a", name: "" }] }],
          saved: [],
        },
      }),
      /Invalid traveller/,
    );
    const permissions = await sync(owner, "group_role", {
      pid,
      subject: editor,
      role: "viewer",
    });
    assert.deepEqual(
      permissions.members.find((m) => m.subject === editor),
      { subject: editor, role: "viewer" },
    );
    await assert.rejects(
      sync(editor, "group_roster", { pid, base: newRoster, travellers: [] }),
      /denied/,
    );
    await sync(owner, "revoke", { pid, payload: { subject: viewer } });
    await assert.rejects(sync(viewer, "group_read", { pid }), /denied/);
    await db.exec("set role authenticated");
    await assert.rejects(
      sync(owner, "group_read", { pid }),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
