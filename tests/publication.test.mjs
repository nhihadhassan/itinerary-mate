import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { blank } from "../src/domain.ts";

test("publication defaults, guest isolation, live updates, friend links and account revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    for (const file of (await readdir("supabase/migrations")).sort())
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    const query = async (str, args) =>
      (await db.query(str, args)).rows[0]?.result;
    const collaborate = (cmd, args, actor) =>
      query("select atlas.publication_collaborate($1,$2,$3) result", [
        actor,
        cmd,
        JSON.stringify(args),
      ]);
    const owner = "user_owner",
      friend = "user_friend",
      stranger = "user_stranger";
    const sync = (cmd, args = {}) =>
      query("select atlas.sync($1,$2,$3) result", [
        owner,
        cmd,
        JSON.stringify({ planningVersion: 6, ...args }),
      ]);
    const manage = (cmd, args, actor = owner) =>
      query("select atlas.publication_manage($1,$2,$3) result", [
        actor,
        cmd,
        JSON.stringify(args),
      ]);
    const read = (cmd, args = {}, actor = null) =>
      query("select atlas.publication_read($1,$2,$3) result", [
        actor,
        cmd,
        JSON.stringify(args),
      ]);
    await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [owner]);
    await sync("connect");
    await db.query("insert into atlas.publication_default values($1,true)", [
      owner,
    ]);
    const past = {
      ...blank("Japan", 2, "2020-03-01", "Asia/Tokyo"),
      id: "japan-past",
      country: "Japan",
      travellers: [{ id: "person", name: "Friend", subject: friend }, { id: "organiser", name: "Owner", subject: owner }],
      items: [
        {
          id: "hotel",
          day: 1,
          title: "Hotel",
          time: "",
          address: "Hotel address",
          note: "Itinerary note",
        },
      ],
    };
    const future = {
      ...blank("Brazil", 2, "2098-03-01", "America/Sao_Paulo"),
      id: "brazil-future",
      country: "Brazil",
    };
    const undated = { ...blank("Peru", 2, "", "UTC"), id: "peru-dream" };
    const snapshot = { trips: [past, future, undated], saved: [] };
    assert.ok((await sync("save", { base: 0, snapshot })).accepted);
    assert.deepEqual(
      (await read("public_list")).map((x) => x.id),
      [past.id],
    );
    const published = await read("trip", { key: "japan2020" });
    assert.equal(published.items[0].address, "Hotel address");
    assert.equal(published.travellers[0].name, "Friend");
    assert.equal(published.travellers[0].subject, undefined);
    assert.deepEqual(published.travellers[1], { id: "guest-2", name: "Owner" });
    assert.equal(await read("trip", { key: future.id }), null);
    assert.equal(await read("trip", { key: undated.id }), null);
    assert.equal(
      (await manage("settings", { tripId: past.id })).visibility,
      "public",
    );
    await assert.rejects(
      manage("visibility", { tripId: past.id, visibility: "public" }, stranger),
      /synced/,
    );
    const access = await manage("visibility", {
      tripId: future.id,
      visibility: "friends",
    });
    assert.ok(access.secret);
    assert.equal((await read("trip", { key: access.secret })).id, future.id);
    assert.equal(await read("trip", { key: future.id }), null);
    assert.equal((await read("public_list")).length, 1);
    assert.ok(access.joinCode);
    assert.equal(await read("trip", { key: access.joinCode }), null);
    await assert.rejects(
      collaborate("join", { key: access.joinCode }, null),
      /Sign in/,
    );
    assert.equal(
      (
        await collaborate(
          "join",
          { key: access.joinCode, name: "Friend" },
          friend,
        )
      ).tripId,
      future.id,
    );
    assert.equal(await collaborate("member", { key: future.id }, friend), true);
    assert.equal((await collaborate("joined", {}, friend)).length, 1);
    const entry = {
      day: 1,
      title: "New activity",
      time: "12:00",
      address: "Rio",
      note: "Lunch",
    };
    assert.equal(
      (
        await collaborate(
          "edit",
          { key: future.id, entryId: "lunch", before: null, entry },
          friend,
        )
      ).accepted,
      true,
    );
    assert.equal(
      (await read("trip", { key: access.secret })).items[0].title,
      entry.title,
    );
    await assert.rejects(
      collaborate(
        "edit",
        { key: future.id, entryId: "lunch", before: null, entry },
        stranger,
      ),
      /Not a trip member/,
    );
    assert.equal(
      (
        await collaborate(
          "edit",
          { key: future.id, entryId: "lunch", before: null, entry },
          friend,
        )
      ).accepted,
      false,
    );
    const log = await manage("activity", { tripId: future.id });
    assert.equal(log[0].display_name, "Friend");
    assert.equal(log[0].after_entry.title, entry.title);
    const oldLunch = (await read("trip", { key: future.id }, friend)).items[0];
    const { id: lunchId, ...lunchFields } = oldLunch;
    const full = { ...lunchFields, coordinates: [-43.2, -22.9], price: {kind:"estimate",currency:"BRL",basis:"person",people:2,min:40,max:70} };
    assert.ok((await collaborate("edit", {key:future.id,entryId:lunchId,before:oldLunch,editorVersion:2,entry:full},friend)).accepted);
    assert.deepEqual((await read("trip",{key:future.id},friend)).items[0].price,full.price);
    const replacement = await manage("rotate_join", { tripId: future.id });
    const before = (await read("trip", { key: future.id }, friend)).items[0];
    const moved = { ...entry, title: "Lunch in Rio", day: 2 };
    assert.equal(
      (
        await collaborate(
          "edit",
          { key: future.id, entryId: "lunch", before, entry: moved },
          friend,
        )
      ).accepted,
      true,
    );
    const newEntry = (await read("trip", { key: future.id }, friend)).items[0];
    assert.equal(newEntry.day, 2);
    assert.equal(
      (
        await collaborate(
          "edit",
          { key: future.id, entryId: "lunch", before: newEntry, entry: null },
          friend,
        )
      ).accepted,
      true,
    );
    assert.deepEqual(
      (await read("trip", { key: future.id }, friend)).items,
      [],
    );
    const fullLog = await manage("activity", { tripId: future.id });
    assert.equal(fullLog.length, 4);
    assert.equal(fullLog[0].before_entry.title, moved.title);
    assert.equal(fullLog[0].after_entry, null);
    assert.equal(fullLog[1].after_entry.day, 2);
    assert.deepEqual(fullLog[1].after_entry.price, full.price);
    await assert.rejects(
      collaborate("join", { key: access.joinCode }, stranger),
      /Invitation unavailable/,
    );
    assert.equal(
      (await read("trip", { key: future.id }, friend)).id,
      future.id,
    );
    assert.equal(await read("trip", { key: future.id }, stranger), null);
    const newAccess = await manage("rotate", { tripId: future.id });
    assert.notEqual(newAccess.secret, access.secret);
    assert.equal(await read("trip", { key: access.secret }), null);
    assert.equal((await read("trip", { key: newAccess.secret })).id, future.id);
    await manage("disable_link", { tripId: future.id });
    assert.equal(await read("trip", { key: newAccess.secret }), null);
    assert.equal(
      (await read("trip", { key: future.id }, friend)).id,
      future.id,
    );
    const revoked = await manage("revoke", {
      tripId: future.id,
      subject: friend,
    });
    assert.notEqual(revoked.joinCode, replacement.joinCode);
    await assert.rejects(
      collaborate("join", { key: replacement.joinCode }, friend),
      /Invitation unavailable/,
    );
    assert.equal(await read("trip", { key: future.id }, friend), null);
    await manage("visibility", { tripId: future.id, visibility: "public" });
    assert.equal((await read("trip", { key: "brazil2098" })).id, future.id);
    const updated = { ...future, title: "Updated Brazil" };
    assert.ok(
      (
        await sync("save", {
          base: 5,
          snapshot: { ...snapshot, trips: [past, updated, undated] },
        })
      ).accepted,
    );
    assert.equal((await read("trip", { key: future.id })).title, updated.title);
    await manage("visibility", { tripId: future.id, visibility: "private" });
    assert.equal(await read("trip", { key: future.id }), null);
    assert.equal((await read("public_list")).length, 1);
    assert.ok(
      (
        await sync("save", {
          base: 6,
          snapshot: {
            ...snapshot,
            trips: [{ ...past, deleted: 1 }, future, undated],
          },
        })
      ).accepted,
    );
    assert.equal(await read("trip", { key: past.id }), null);
    assert.deepEqual(await read("public_list"), []);
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select atlas.publication_read(null,'public_list','{}')"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select * from atlas.publication"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
