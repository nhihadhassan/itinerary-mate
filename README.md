# Atlas · Personal preview

This repository is Atlas, an independent React/Vite application. Live site: [atlas.nhihadhassan.ca](https://atlas.nhihadhassan.ca). [Product and design](docs/atlas/README.md) · [Pilot status](docs/atlas/BUILD.md) · [Record of the retired Itinerary Mate app](docs/legacy/ITINERARY-MATE.md)

## Run locally

Use Node 24 and npm from the repository root. Install with `npm ci`, then `npm run dev -- --host 127.0.0.1 --port 5317`. Run `npm run build` and `npx vite preview` to check offline support. The service worker is production-only. Use a dedicated origin. Do not serve this app alongside the legacy service worker.

- `npm test` exercises calendar logic, planning, imports and the private database migration in an ephemeral PGlite instance.
- `npm run build && npm run e2e` runs production journeys in Chromium and WebKit. Install the matching Playwright browser binaries if unavailable.
- With the local dev server running on port 5317, run `node scripts/capture.mjs && node scripts/review.mjs`. Open playwright-report/compare/index.html to compare all paired references with the browser captures. This uses clean test contexts only.

## Data and deployment

The current preview stores data on this browser origin. Each new preview URL has separate storage. Profile → Export my plans before moving to another URL. Exports are private plaintext and omit ticket binaries. Only use a trusted device. No service accepts these files by default. Profile → Import plans validates and merges missing IDs. The sample library at /trips?preview=1 is separate until explicitly added. The travel-day demo is disposable.

For the legacy origin, scripts/legacy-export.js is a read-only browser-side export helper for a future controlled migration. Capture each original browser separately before retiring the legacy app. Do not publish exports or store them in git. The importer converts activities and preserves the raw source locally for review. It does not reconcile competing backups, map all historical records to new UI, restore an absent legacy seed or migrate personal data automatically.

Deploy the repository root as a source build. Vercel runs `npm run build` and uploads only the generated dist folder, plus headers and SPA rewrites from vercel.json. `.vercelignore` keeps docs, supabase, tests, reports, env files, .claude, CLAUDE.md, README.md and LICENSE out of the upload. Always check the team, preview protection, target and assigned aliases immediately after deployment. The first deployment of a new project can acquire production aliases. The public Vercel alias redirects in the browser to the canonical Atlas domain. Keep previews protected and deploy production only to the Atlas project.

## Production phone pilot

The backend is bound exclusively to the rachel-tracker Supabase project, private atlas schema, and dedicated Atlas Clerk production instance for atlas.nhihadhassan.ca. Never deploy to or share sign-in with the photography site. The browser uses only the publishable Clerk configuration and Edge URL. No Supabase browser API or service key is needed.

Open Profile, sign in, then enable sync on each trusted device. One browser profile supports one offline library. Signing out stops cloud access but leaves local plans and tickets accessible. Use a separate browser profile per traveller. Export before clearing site data. The export does not include tickets. Use Profile → Offline tickets to download each local file, including tickets attached to removed stops. The offline cache holds only static assets. The client saves IndexedDB changes before syncing, compares them with the last acknowledged snapshot, and checks again on foreground, reconnect or Sync now. Same-trip conflicts keep both copies. Shared copies are a separate, explicit publish and download flow. Revoking access cannot recall downloaded copies.

The schema source is supabase/migrations/20261229143956_atlas_private_sync.sql. Already applied via SQL to the designated project. Do not replay the initial migration or push unrelated project migrations. The atlas-sync Edge Function checks the Clerk signature, issuer, expiry, session and exact authorized origin. Supabase gateway JWT checking is disabled for this function only. Keep its internal verification mandatory. It uses the built-in server database connection with a fixed, parameterized call. Direct API roles have no grants. RLS with no policies is intentional.

Sync is limited to approved accounts by `supabase/migrations/20261230000000_atlas_closed_enrolment.sql`, already applied to production. The production `atlas_plan_integrity` migration validates incoming libraries and shared plans, and allows owners to remove their shared cloud copies. To approve a friend, ask for the Atlas ID shown under Profile after they sign in, then run `insert into atlas.pilot values ('atlas-clerk', 'user_...');`.

Production is [atlas.nhihadhassan.ca](https://atlas.nhihadhassan.ca). Its only accepted token issuer is https://clerk.atlas.nhihadhassan.ca. Local development uses the test publishable key and cannot sync against production. Never add localhost or preview origins to this endpoint. Browser storage is origin-specific. Export plans from the old preview and import on the new domain if needed.

Run node scripts/production-smoke.mjs with Playwright installed to check the anonymous HTTPS trip route, Clerk email form and signup link in fresh desktop Chromium and phone WebKit contexts. It does not sign in or send mail.

Trip Map uses Leaflet with a custom MapLibre/OpenFreeMap illustrated day and night basemap, Mapzen elevation shading and locally generated contours. OpenStreetMap street tiles and an offline Natural Earth overview provide alternative layers. The street layer requests tiles only while the map is open. The offline overview requires no tile requests. The map automatically looks up saved addresses using Photon (OpenStreetMap data); matches are cached locally, and uncertain results remain available through the external map search. The map has a local switch to disable new automatic searches. Road and walking lines use FOSSGIS OSRM and train lines trace the available OpenStreetMap rail network. Route geometry is cached on the device; the map marks unresolved legs and lets travelers choose transport modes. No Mapbox, R2 or model key is required. The DB reservation function is deployed with all optional meters disabled. Do not enable paid endpoints without the [cost checks](docs/atlas/COSTS.md).

## Assets

Onest and Unbounded are bundled with their respective OFL files. The poster, map and travel image sheets are generated from the approved design references for this preview. They are not geographic survey data or actual photographs. The train and route indicators are separate SVG elements. No approved UI board is shipped as a page. Replace the destination photo stand-ins and verify routes before any editorial release.

## Gemini itinerary pilot

Atlas uses the dedicated, unbilled **Atlas Travel AI** Google project and the `gemini-3.1-flash-lite` model. The `ATLAS_GEMINI_API_KEY` secret is stored in the designated Supabase project and is never part of the website build. Do not enable billing on that Google project under this pilot. No search grounding tools or automatic retries are used. The `atlas-ai` function verifies Atlas Clerk sessions and checks closed pilot enrolment before reserving a generation. The private `atlas.ai_request` table counts all attempts, including provider failures, with a UTC limit of two per account per day and 30 across Atlas per calendar month. The existing `atlas.meter` AI enabled flag is the independent server-side switch. Actual request counts are in `atlas.ai_request`; the generic meter reservation function is not used for this unbilled project. Disable via `update atlas.meter set enabled=false where product='ai';`. Do not share the key, attach billing, or enable other provider functions. The user supplies only a general travel idea, confirms the Gemini data-use notice and reviews the generated itinerary before saving it. Dates remain flexible and generated places and activities are unverified suggestions.
