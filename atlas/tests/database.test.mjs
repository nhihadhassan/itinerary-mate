import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("authenticated isolation, grant, replay, stale edits and revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create schema auth;create role authenticated;create function auth.jwt() returns jsonb language sql as $$ select current_setting('test.claims')::jsonb $$;`,
    );
    await db.exec(await readFile("db/atlas.sql", "utf8"));
    await db.exec(
      "insert into atlas.pilot values ('test','a'),('test','b'),('test','c');set role authenticated",
    );
    const actor = (sub, iss = "test") =>
      db.query("select set_config('test.claims',$1,false)", [
        JSON.stringify({ sub, iss }),
      ]);
    const id = crypto.randomUUID(),
      op = crypto.randomUUID();
    const run = async (action, payload = {}, base = 0, operation = op) =>
      (
        await db.query("select public.atlas_command($1,$2,$3,$4,$5) as r", [
          action,
          id,
          base,
          operation,
          JSON.stringify(payload),
        ])
      ).rows[0].r;
    const body = { id, items: [], stops: [] };
    await actor("a", "other");
    await assert.rejects(run("list"), /enrolled/);
    await actor("a");
    await assert.rejects(db.query("select * from atlas.plan"));
    assert.equal((await run("write", body)).revision, 1);
    assert.equal((await run("write", body)).revision, 1);
    await assert.rejects(
      run("write", { ...body, title: "different" }),
      /mismatch/,
    );
    for (const role of ["viewer", "editor"]) {
      const token = await run("invite", { subject: "b", role });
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
      await run("revoke", { subject: "b" });
      await actor("b");
      assert.deepEqual(await run("list"), []);
      await assert.rejects(run("write", body, 2), /denied/);
      await actor("a");
    }
    await db.exec(
      "reset role;insert into atlas.meter values('map',true,10,1,8,now(),now()+interval '1 day')",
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
