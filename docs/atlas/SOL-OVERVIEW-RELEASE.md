# Atlas Trip Overview · Local review

30 December 2026 · Feature branch `codex/sol-overview`

## Review

From the isolated Atlas worktree, run:

```sh
npm run build
node --experimental-strip-types scripts/overview-review.mjs
npm exec vite preview -- --host 127.0.0.1 --port 5321
```

Open [local review trips](http://127.0.0.1:5321/api/sol-review.html). The separate review fixture is generated only by the explicit local command after building. It adds four synthetic trips to the preview origin and preserves any existing records on that origin. It is not part of the production build or a live-data migration.

The overview uses the real trip dates, stops, ordered entries, completion flags, credited catalogue photos, and the current Atlas map including approximate pins and sourced/illustrative path distinctions. Unknown locations retain the itinerary and route summary. The overview avoids automatic address lookup and displays a route list if the interactive map is unavailable or the browser is offline. Map expansion retains the full Atlas map and its controls.

## Personal details and persistence

Budget, expenses, flight metadata, packing, visa review records, and phrase preferences are stored separately from the shared trip body in the existing IndexedDB data store. Records are scoped to the signed-in account and trip ID. Anonymous records belong to that browser's local profile. Account-specific records are not adopted silently on sign-in. Use the personal overview export/restore actions to transfer them intentionally. Existing version-1 trip exports, ticket storage and legacy archives keep their original schemas. Personal details have their own version-1 backup file and clear action. Where the original legacy archive belongs to an imported trip, an opt-in cost preview can import valid planned and recorded amounts without duplicate source IDs. Original currency and explicitly recorded CAD equivalents are preserved and labelled. Flights or completion fields that exist only in the raw legacy archive remain available through its original export and may be entered or reviewed through the new editors.

When the existing approved cloud sync session is enabled, the personal record is exchanged through the same authenticated Atlas endpoint using separate `overview_read` and revision-checked `overview_save` commands. Disjoint changes reconcile, including independently added cost and packing records. Competing edits preserve both versions and offer explicit resolution and export. Pending records remain local during failure or offline use, and retry on opening or resuming the overview or reconnecting while it is open.

Read-only collaborators can edit their own private travel records. They cannot read or alter another member's records. The shared-plan body, existing snapshots, and tickets are unchanged by these writes. The private account table also follows the existing account library deletion process via its foreign key.

Visa records contain passport country, country or transit country, a guidance link, check date, user status and notes. There is no automatic clearance or stored passport number. The [Government of Canada advisory index](https://travel.gc.ca/travelling/advisories) and destination-specific advisories are intended for Canadian travellers. [Visit Canada](https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html) is the official inbound guidance. Travellers must confirm conditions with the destination or transit authority for their own passport.

## Language catalogue

Every current built-in destination resolves to 25 bilingual phrases across the four groups. The Brazilian Portuguese set follows the approved prototype, including the Ilha Grande boat example. Portugal uses European Portuguese. Morocco offers Moroccan Arabic and French, and Canada offers English and Canadian French. Spain, Peru, Mexico and Colombia have Spanish locale options. Japan, Vietnam, Slovenia, Italy, Iceland, Thailand, Greece, South Korea and Indonesia have dedicated local language sets. Destination switching supports multi-country trips, with choice based on the stop and explicit override. Custom places can select another catalogue language or create a personal bilingual sheet.

There are 20 selectable locale sets, including regional Spanish options and Canadian French. Reading aids are bundled for Japanese, Korean and some Moroccan Arabic phrases. Native-speaker review remains necessary, particularly for Darija, Thai, Vietnamese and romanization. No AI, paid translation, or external phrase lookup runs during practice. The sheet and practice are part of the offline shell.

The print view is ink-friendly and hides the navigation and artwork. The responsive sheet uses two topic columns on desktop and one on phones. The printed Brazil sheet uses one topic column.

## Migration and release

The additive migration is `supabase/migrations/20261230060000_atlas_overview_private.sql`, ordered after the current map path migration. It creates `atlas.overview_private` with RLS and no direct public/anonymous/authenticated/service-role grants, validates bounded record payloads, and wraps the current `atlas.sync` function, delegating all existing commands to its prior implementation. The subject is defined by the already-verified Atlas Edge Function token. Writes serialize per account and use a monotonic revision. Existing planning version 3 checks are retained. Old clients continue to read/write their original snapshots without touching the private table.

Before a later approved release, verify the deployed migration chain and back up the Atlas schema and existing library. Apply the new migration to an isolated environment first, verify direct access denial and the previous command set, then apply only to the designated Atlas schema. Verify the deployed wrapper, refresh the client and rehearse approved test-user sync, disconnect/reconnect, conflict handling and account switching. Do not use production personal trips as fixtures.

Rollback the UI first if necessary. Keep the additive table and compatible sync wrapper available so older clients can continue their original flows and saved personal records remain recoverable. Export private records and pending device edits before disabling new personal writers. If retiring the wrapper is necessary after checking dependent migrations, rename it and restore the delegated prior `atlas.sync` function name in a transaction. Retain `atlas.overview_private` and its records until an authorized deletion or verified recovery. Do not revert the map/planning validators or downgrade browser storage.

## Verification and limits

Local unit/database and browser tests exercise stages, timezone boundaries, costs and currencies, day and map links, private account isolation with actual editor/viewer shared-role fixtures, stale revisions, backup validation, forms, locale coverage, phrase selection and hidden answers, and offline shell access. The live hosted migration, authenticated browser sync on real accounts, and physical phone airplane-mode/assistive-technology checks remain release checks. No production migration, deployment, push, merge into main, invitation, personal-data edit, or paid service was performed.

### Final local results

- `npm test`: 40 passed, including the complete migration chain and private editor/viewer isolation.
- `npm run build`: passed. Existing large-bundle warnings remain.
- `npm run e2e`: 87 passed across desktop Chromium, 390px mobile WebKit and 320px Chromium.
- Offline reload of the phrase sheet was verified in Chromium. Mobile WebKit practiced offline from an already loaded shell; the physical cold-reload and reconnect checks remain open.
- The review URL was verified with an active service worker. Manual review also verified photo keyboard-focus captions and credit preview, whole-map expansion, the undated Set dates editor, active Today entry from My trips, and exact day navigation.
- Screenshots were captured at 1440px desktop and 375px phone in light and night themes. The Brazilian Portuguese PDF was rendered and confirmed as a single A4 page with all 25 bilingual rows.
- Main's map-path and illustrative connection updates (#26 and #27) were incorporated into this isolated branch. The pre-existing primary checkout and working changes were left alone.

## Production release review

30 December 2026 · PR #28

- Review hardened personal sync retries, bounded payload validation, recovery exports for malformed records, and map loading stability.
- The database migration was applied to the designated Atlas schema after the isolated migration-chain tests passed. The existing library checksum and prior sync function body checksum matched their pre-migration values. RLS is enabled and direct anonymous, authenticated and service-role reads are denied.
- A live database smoke test used temporary synthetic subjects in a rolled-back transaction. Save, read, cross-account isolation, stale revision rejection and delegated library reads passed. No synthetic or real overview records were left in production by that check.
- Release checks: 40 unit/database tests and the production build passed. The full 90-browser-test run passed 89 cases, with one WebKit map-loading/layout timeout passing on retry. After reserving the map loading area, all 12 Overview-specific tests passed across desktop, phone and compact projects.
- The Atlas-specific Vercel preview built successfully. Native-speaker review, real authenticated device sync and physical phone cold-offline reload remain owner checks.
