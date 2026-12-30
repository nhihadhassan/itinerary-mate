import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import {
  validateDraft,
  requestedDays,
} from "../supabase/functions/atlas-ai/draft.ts";

test("AI responses are constrained to valid editable travel drafts", () => {
  const valid = {
    title: "Weekend in Portugal",
    country: "Portugal",
    zone: "Europe/Lisbon",
    stops: [{ name: "Lisbon", nights: 2 }],
    activities: [{ day: 3, title: "Visit Alfama", place: "Lisbon" }],
  };
  assert.deepEqual(validateDraft(valid), valid);
  assert.equal(requestedDays("A flexible 3-day city break"), 3);
  assert.equal(requestedDays("3 days in Lisbon, 2 days in Porto"), undefined);
  assert.equal(requestedDays("3-5 days in Lisbon"), undefined);
  assert.deepEqual(
    validateDraft({ ...valid, stops: [{ name: "Lisbon", nights: 3 }] }, 3),
    valid,
  );
  assert.equal(
    validateDraft(
      {
        ...valid,
        stops: [{ name: "Lisbon", nights: 3 }],
        activities: [{ ...valid.activities[0], day: 4 }],
      },
      3,
    ),
    null,
  );
  assert.equal(validateDraft({ ...valid, zone: "Not/AZone" }), null);
  assert.equal(
    validateDraft({
      ...valid,
      activities: [{ ...valid.activities[0], day: 4 }],
    }),
    null,
  );
  assert.equal(
    validateDraft({ ...valid, stops: [{ name: "Lisbon", nights: -1 }] }),
    null,
  );
  assert.equal(validateDraft({ ...valid, activities: [] }), null);
});

test("AI reservations deny unapproved, disabled, repeated and excessive requests", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    for (const file of (await readdir("supabase/migrations")).sort())
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    const reserve = async (subject, op = crypto.randomUUID()) =>
      (
        await db.query("select atlas.reserve_ai($1,$2) as result", [
          subject,
          op,
        ])
      ).rows[0].result;
    await db.exec(
      "insert into atlas.pilot values ('atlas-clerk','user_a'),('atlas-clerk','user_b')",
    );
    assert.equal(await reserve("user_other"), "forbidden");
    assert.equal(await reserve("user_a"), "disabled");
    await db.exec("update atlas.meter set enabled=true where product='ai'");
    const op = crypto.randomUUID();
    assert.equal(await reserve("user_a", op), "reserved");
    assert.equal(await reserve("user_a", op), "duplicate");
    assert.equal(await reserve("user_a"), "reserved");
    assert.equal(await reserve("user_a"), "limited");
    await db.exec(
      "insert into atlas.ai_request select gen_random_uuid(),'synthetic',now() from generate_series(1,28)",
    );
    assert.equal(await reserve("user_b"), "limited");
    await db.exec("set role authenticated");
    await assert.rejects(reserve("user_b"), /permission denied/);
  } finally {
    await db.close();
  }
});
