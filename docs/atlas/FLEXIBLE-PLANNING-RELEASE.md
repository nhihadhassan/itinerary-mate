# Atlas flexible planning · migration and rollback

29 December 2026 · Local review only

## Current scope

The working tree remains on `codex/atlas-discovery-planner`. The starting inspection found eight tracked files with existing discovery-pilot modifications (915 insertions and 68 deletions), along with the untracked guides, photography, calendar, map, ideas migration, tests and handoff documents. The baseline unit suite passed 22 tests. This work extends that tree.

No production deployment, hosted database update, account invitation, personal-library import or paid integration is part of this review.

## Compatibility

- Existing backups remain version 1. New trip fields are optional: stay origin, day-specific origins and preview starts, user-entered directional estimates and travel buffers, activity duration and next timed anchor. Idea bookmark state is optional and day-zero legacy ideas remain saved.
- Dates remain calendar dates in the trip's zone. Estimates and projected arrivals are computed for display and never written into the precise activity time.
- The local IndexedDB schema moves to version 2 without rewriting existing data or ticket records. An old shell opening version 1 after that upgrade receives a version error. If an old connection is still open, the upgrade waits for it to close. The app explains this on its opening screen.
- The existing sync protocol is extended with `planningVersion: 2` on save/write operations. Old writers are rejected by the new SQL migration. Current readers retain optional fields and use existing conflict-copy handling.
- The shared copy continues to use the existing trip projection and excludes local ticket files and archives. The confirmation now includes starting areas and estimates among the shared trip details.

## Later rollout sequence

1. Obtain owner approval after local review. Export the current library and inventory the active trips and offline tickets. Preserve an untouched backup.
2. Rehearse on an isolated Atlas database with the deployed migration history. Apply `20261230020000_atlas_ideas.sql` if it is still pending, then verify the field allowlists and pre-existing snapshots. The latter migration, `20261230030000_atlas_flexible_planning.sql`, validates current snapshots and replaces the Atlas-only save/write procedure.
3. Plan a short write cutover. The new migration combines expanded validators with a writer-version gate, so applying it rejects old library and shared-plan writers. Deploy it before serving new writers, confirm the gate, update the web shell and refresh existing Atlas tabs promptly. Old readers can still retrieve data, but they cannot save through the new procedure. In-flight or failed device saves remain recoverable locally.
4. Verify the current client against an approved synthetic cloud account and shared plan, including stale operations, reconnect, older cached tabs, export, restore, ticket retention and permissions. Check a second device. Confirm the browser shell update with old tabs open and verify that the local upgrade completes when closed.
5. Enable normal use only after the owner checks both creation paths and the mixed trip flow. Monitor rejected writes and usage. Keep the local backup through the review period.

The isolated PGlite test suite exercised the migration chain, validation, permissions, replay, revision conflicts and the writer gate. Playwright exercised old local storage, offline reload, legacy restore and device ticket recovery. Authenticated hosted sync and the actual hosted migration remain verification tasks for an authorized release.

## Rollback

- Pause new cloud writes first if a defect appears after release. Preserve each device's pending and acknowledged changes in an export, including all new optional fields. Do not downgrade IndexedDB or delete its data.
- Roll back the feature UI using a compatible reader that understands the new fields and preserves them on every write. Keep storage version 2 and the writer gate, or disable cloud writes until a compatible writer is available. A version-1 shell on its own cannot open a version-2 local library.
- Keep the expanded database validators in place while any stored snapshot contains new fields. Never restore the former strict validators over populated records.
- Restore an earlier snapshot only when the owner authorizes that recovery and all intervening edits have been retained. Reconcile counts, entry IDs, fixed times, bookmarks and ticket references before resuming normal writes.

## Known local boundaries

The bundled guide catalogue contains reviewed place suggestions and photos for supported stays. Actual opening hours, traffic and public transport conditions are not live-verified. Journey estimates and buffers are user-entered; unknown legs stay unknown. Whole-trip drafts are tentative stay/day groupings, require review, and have no fabricated clock times. The local fixture is synthetic and is exported separately from the app's normal initial state.
