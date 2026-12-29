# Atlas · Personal preview

This directory is an independent React/Vite application. The repository root still builds Itinerary Mate. [Product and design](../docs/atlas/README.md) · [Pilot status](../docs/atlas/BUILD.md)

## Run locally

Use Node 24 and npm from this directory. Install with `npm ci`, then `npm run dev -- --host 127.0.0.1 --port 5317`. Run `npm run build` and `npx vite preview` to check offline support. The service worker is production-only. Use a dedicated origin. Do not serve this app alongside the legacy service worker.

- `npm test` exercises calendar logic, planning, imports and the private database migration in an ephemeral PGlite instance.
- `npm run build && npm run e2e` runs production journeys in Chromium and WebKit. Install the matching Playwright browser binaries if unavailable.
- With the local dev server running on port 5317, run `node scripts/capture.mjs && node scripts/review.mjs`. Open playwright-report/compare/index.html to compare all paired references with the browser captures. This uses clean test contexts only.

## Data and deployment

The current preview stores data on this browser origin. Each new preview URL has separate storage. Profile → Export my plans before moving to another URL. Exports are private plaintext and omit ticket binaries. Only use a trusted device. No service accepts these files by default. Profile → Import plans validates and merges missing IDs. The sample library at /trips?preview=1 is separate until explicitly added. The travel-day demo is disposable.

For the legacy origin, scripts/legacy-export.js is a read-only browser-side export helper for a future controlled migration. Capture each original browser separately before retiring the legacy app. Do not publish exports or store them in git. The importer converts activities and preserves the raw source locally for review. It does not reconcile competing backups, map all historical records to new UI, restore an absent legacy seed or migrate personal data automatically.

Deploy only the atlas directory for a source build. The existing protected snapshot used the contents of dist, plus headers and SPA rewrites from vercel.json. Do not use root deploy settings. Always check the team, preview protection, target and assigned aliases immediately after deployment. The first deployment of a new project can acquire production aliases. Keep a harmless holding page at the public alias. No production promotion until the owner pilot and privacy checks pass.

## Cloud integration under development

No secrets or live environment variables are required for the local pilot. Leave VITE_ATLAS_CLERK_KEY, VITE_ATLAS_SUPABASE_URL and VITE_ATLAS_SUPABASE_KEY unset until the dedicated project passes isolation review. These variables are strictly for publishable browser values. Do not use a server key. The feature is a manual sync experiment in Profile. It is not an automatic outbox.

For a future isolated environment, review db/atlas.sql in a disposable clone first. Use a single verified Clerk issuer, third-party JWT configuration, and explicit issuer/subject enrollments in atlas.pilot. Review RLS, function grants and payload validation with two independent accounts. The definer RPC controls access to shared plan JSON. Local ticket files and the archive are not sent by the supplied UI. All notes inside an uploaded plan can be read by its members. No sensitive information should be added to pilot plans. Saving a cloud copy intentionally creates a persistent personal copy, even after sign-out. Do not enable this prototype on a shared browser. No live migration has been executed.

The disabled provider path uses local routes, a text matcher and external map links. No Mapbox, R2 or model key is required. The DB reservation function is a tested primitive, not a deployed provider gateway. Do not enable paid endpoints without the [cost checks](../docs/atlas/COSTS.md).

## Assets

Onest and Unbounded are bundled with their respective OFL files. The poster, map and travel image sheets are generated from the approved design references for this preview. They are not geographic survey data or actual photographs. The train and route indicators are separate SVG elements. No approved UI board is shipped as a page. Replace the destination photo stand-ins and verify routes before any editorial release.
