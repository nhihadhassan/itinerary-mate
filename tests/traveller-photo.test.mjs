import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { blank } from "../src/domain.ts";
import { reusableTravellers } from "../src/saved-traveller-model.ts";
import {
  reconcilePhotos,
  validPhoto,
  photoId,
} from "../src/traveller-photo-model.ts";

import {
  cropSquare,
  initialPhotoCrop,
  moveCrop,
  zoomCrop,
} from "../src/traveller-photo-crop-model.ts";

test("avatar crop stays inside landscape and portrait images at all zoom levels", () => {
  const landscape = { width: 320, height: 200 };
  const portrait = { width: 200, height: 320 };
  assert.deepEqual(cropSquare(landscape, initialPhotoCrop), {
    x: 60,
    y: 0,
    size: 200,
  });
  assert.deepEqual(cropSquare(portrait, initialPhotoCrop), {
    x: 0,
    y: 60,
    size: 200,
  });
  const zoomed = zoomCrop(landscape, initialPhotoCrop, 2);
  assert.deepEqual(cropSquare(landscape, zoomed), { x: 110, y: 50, size: 100 });
  const left = moveCrop(landscape, zoomed, 1000, 1000, 200);
  assert.deepEqual(cropSquare(landscape, left), { x: 0, y: 0, size: 100 });
  const right = moveCrop(landscape, zoomed, -1000, -1000, 200);
  assert.deepEqual(cropSquare(landscape, right), { x: 220, y: 100, size: 100 });
  const zoomedOut = zoomCrop(
    portrait,
    moveCrop(
      portrait,
      zoomCrop(portrait, initialPhotoCrop, 4),
      1000,
      1000,
      200,
    ),
    0.25,
  );
  assert.deepEqual(cropSquare(portrait, zoomedOut), { x: 0, y: 0, size: 200 });
  const anchored = zoomCrop(landscape, initialPhotoCrop, 2, {
    x: 0.25,
    y: 0.75,
  });
  assert.deepEqual(cropSquare(landscape, anchored), {
    x: 85,
    y: 75,
    size: 100,
  });
});

const photo =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDjqKKK+tPmz//Z";

test("name-only saved profiles remain pending and reusable identities do not merge by name", () => {
  const entry = {
    id: "alex",
    name: "Alex",
    photo: null,
    photoSet: false,
    revision: 0,
    pending: true,
  };
  assert.deepEqual(reconcilePhotos([entry], []), [entry]);
  const migrated = {
    ...entry,
    photo,
    photoSet: true,
    revision: 1,
    pending: undefined,
  };
  assert.deepEqual(reconcilePhotos([entry], [migrated]), [migrated]);
  const trip = {
    ...blank("Trip", 3, "", "UTC"),
    travellers: [
      { id: "other-alex", name: "Alex" },
      { id: "duplicate", name: "Maya", subject: "user_maya" },
    ],
  };
  const result = reusableTravellers(
    [
      migrated,
      {
        id: "maya",
        name: "Maya",
        subject: "user_maya",
        photo: null,
        photoSet: false,
        revision: 1,
      },
    ],
    [trip],
    [],
    "user_owner",
  );
  assert.deepEqual(result.map((p) => p.id).sort(), [
    "alex",
    "maya",
    "other-alex",
  ]);
  assert.deepEqual(
    reusableTravellers(
      [migrated],
      [trip],
      [
        { id: "alex", name: "Alex" },
        { id: "maya", name: "Maya", subject: "user_maya" },
      ],
      "user_owner",
    ).map((p) => p.id),
    ["other-alex"],
  );
});

test("photo changes reconcile independently and preserve a conflicting local edit", () => {
  assert.ok(validPhoto(photo));
  assert.equal(validPhoto("data:image/svg+xml;base64,AAAA"), false);
  const local = [{ id: "self", photo, revision: 1, pending: true }];
  const remote = [
    { id: "self", photo: null, revision: 2 },
    { id: "friend", photo, revision: 1 },
  ];
  const merged = reconcilePhotos(local, remote);
  assert.equal(merged[0].photo, photo);
  assert.deepEqual(merged[0].conflict, remote[0]);
  assert.deepEqual(merged[1], remote[1]);
  assert.deepEqual(
    reconcilePhotos(local, [{ id: "self", photo, revision: 2 }]),
    [{ id: "self", photo, revision: 2 }],
  );
  assert.equal(photoId({ id: "atlas:user_test", self: true }), "self");
});

test("private profile photo sync, revision checks, removal and sharing isolation", async () => {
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
          JSON.stringify({ planningVersion: 5, ...args }),
        ])
      ).rows[0].r;
    const owner = "user_photoowner",
      viewer = "user_photoviewer";
    for (const actor of [owner, viewer]) {
      await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [
        actor,
      ]);
      await sync(actor, "connect");
    }
    const tripId = crypto.randomUUID();
    const args = { tripId, personId: "self", base: 0, photo };
    assert.deepEqual(await sync(owner, "photo_read", { tripId }), { rows: [] });
    assert.deepEqual(await sync(owner, "photo_save", args), {
      accepted: true,
      revision: 1,
      photo,
    });
    assert.deepEqual(await sync(owner, "photo_read", { tripId }), {
      rows: [{ id: "self", revision: 1, photo }],
    });
    assert.deepEqual(await sync(viewer, "photo_read", { tripId }), {
      rows: [],
    });
    await assert.rejects(
      sync("user_unenrolled", "photo_read", { tripId }),
      /enrolled/,
    );
    assert.deepEqual(
      await sync(owner, "photo_save", { ...args, base: 0, photo: null }),
      { accepted: false, revision: 1, photo },
    );
    await assert.rejects(
      sync(owner, "photo_save", {
        ...args,
        base: 1,
        photo: "data:image/svg+xml;base64,AAAA",
      }),
      /Invalid photo/,
    );
    await assert.rejects(
      sync(owner, "photo_save", {
        ...args,
        base: 1,
        photo: "data:image/jpeg;base64,AAAA",
      }),
      /Invalid photo/,
    );
    const body = { ...blank("Photo trip", 2, "", "UTC"), id: tripId };
    await sync(owner, "write", {
      pid: tripId,
      base: 0,
      op: crypto.randomUUID(),
      payload: body,
    });
    const code = await sync(owner, "invite", {
      pid: tripId,
      payload: { subject: viewer, role: "viewer" },
    });
    await sync(viewer, "accept", { op: code });
    assert.deepEqual((await sync(viewer, "list"))[0].body, body);
    assert.deepEqual(await sync(viewer, "photo_read", { tripId }), {
      rows: [],
    });
    assert.deepEqual(
      await sync(owner, "photo_save", { ...args, base: 1, photo: null }),
      { accepted: true, revision: 2, photo: null },
    );
    assert.deepEqual(await sync(owner, "photo_read", { tripId }), {
      rows: [{ id: "self", revision: 2, photo: null }],
    });
    await db.exec("set role authenticated");
    await assert.rejects(
      sync(owner, "photo_read", { tripId }),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select * from atlas.traveller_photo"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("saved traveller migration preserves existing names and private pictures across trips", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role authenticated;create role anon;create role service_role",
    );
    const migrations = (await readdir("supabase/migrations")).sort();
    const directoryMigration = migrations.find((name) =>
      name.includes("atlas_reusable_travellers"),
    );
    assert.ok(directoryMigration);
    for (const name of migrations.filter((name) => name !== directoryMigration))
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    const sync = async (actor, cmd, args = {}) =>
      (
        await db.query("select atlas.sync($1,$2,$3) as r", [
          actor,
          cmd,
          JSON.stringify({ planningVersion: 5, ...args }),
        ])
      ).rows[0].r;
    const owner = "user_directoryowner",
      other = "user_directoryother";
    for (const actor of [owner, other]) {
      await db.query("insert into atlas.pilot values('atlas-clerk',$1)", [
        actor,
      ]);
      await sync(actor, "connect");
    }
    const tripId = crypto.randomUUID();
    const trip = {
      ...blank("Brazil", 3, "", "UTC"),
      id: tripId,
      travellers: [
        { id: "alex", name: "Alex Chen" },
        { id: "maya", name: "Maya Patel", subject: other },
      ],
    };
    await sync(owner, "save", {
      base: 0,
      snapshot: { trips: [trip], saved: [] },
    });
    await sync(owner, "photo_save", {
      tripId,
      personId: "alex",
      base: 0,
      photo,
    });
    await sync(owner, "photo_save", {
      tripId,
      personId: "self",
      base: 0,
      photo,
    });
    await db.exec(
      await readFile("supabase/migrations/" + directoryMigration, "utf8"),
    );
    const initial = (await sync(owner, "directory_read")).rows;
    assert.deepEqual(
      initial.find((p) => p.id === "alex"),
      { id: "alex", name: "Alex Chen", photo, photoSet: true, revision: 1 },
    );
    assert.deepEqual(
      initial.find((p) => p.id === "maya"),
      {
        id: "maya",
        name: "Maya Patel",
        subject: other,
        photo: null,
        photoSet: false,
        revision: 1,
      },
    );
    assert.equal(initial.find((p) => p.id === "self").photo, photo);
    assert.deepEqual(await sync(other, "directory_read"), { rows: [] });
    assert.deepEqual(
      (await sync(owner, "photo_read", { tripId })).rows.find(
        (p) => p.id === "alex",
      ).photo,
      photo,
    );
    const named = await sync(owner, "directory_save", {
      personId: "jordan",
      name: "Jordan Lee",
      base: 0,
      photo: null,
      photoSet: false,
    });
    assert.equal(named.accepted, true);
    assert.equal(named.record.revision, 1);
    const edited = await sync(owner, "directory_save", {
      personId: "jordan",
      name: "Jordan",
      base: 1,
      photo,
      photoSet: true,
    });
    assert.equal(edited.record.photo, photo);
    assert.equal(edited.record.name, "Jordan");
    assert.equal(
      (
        await sync(owner, "directory_save", {
          personId: "jordan",
          name: "Stale",
          base: 1,
          photo: null,
          photoSet: true,
        })
      ).accepted,
      false,
    );
    await assert.rejects(
      sync(owner, "directory_save", {
        personId: "self",
        name: "You",
        subject: other,
        base: 1,
        photo,
        photoSet: true,
      }),
      /Invalid saved traveller/,
    );
    await assert.rejects(
      sync(owner, "directory_save", {
        personId: "jordan",
        name: "Jordan",
        base: 2,
        photo,
        photoSet: false,
      }),
      /Invalid photo/,
    );
    const plan = { ...trip, travellers: [] };
    await sync(owner, "write", {
      pid: tripId,
      base: 0,
      op: crypto.randomUUID(),
      payload: plan,
    });
    const code = await sync(owner, "invite", {
      pid: tripId,
      payload: { subject: other, role: "viewer" },
    });
    await sync(other, "accept", { op: code });
    assert.deepEqual((await sync(other, "list"))[0].body, plan);
    assert.deepEqual(await sync(other, "directory_read"), { rows: [] });
    await sync(owner, "save", { base: 1, snapshot: { trips: [], saved: [] } });
    assert.equal((await sync(owner, "directory_read")).rows.length, 4);
    await db.exec("set role authenticated");
    await assert.rejects(sync(owner, "directory_read"), /permission denied/);
    await assert.rejects(
      db.query("select * from atlas.saved_traveller"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
