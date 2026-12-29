# Atlas · Technical design

**Pilot update, 2026-12-29** — [Current deployment and limits](BUILD.md) take precedence over the original proposals below. Atlas has a dedicated Clerk development app and uses only the private atlas schema and atlas-sync Edge Function on rachel-tracker. The photography project is excluded. No new database instance or optional paid services were provisioned.

[Requirements](README.md) · [Budgets](COSTS.md) · [Delivery](PLAN.md)

## Boundaries

Preserve Itinerary Mate at its current origin. Build a sibling Atlas app on an isolated development branch with its own entry point, package boundary, output, environment and service worker. Use React 19, TypeScript, React Router and Vite as in the current repo. Keep public content static for cheap browsing. Use Vercel functions only for authenticated work and protected integrations. No framework rewrite, live infrastructure or paid dependency is required for mockup parity.

~~~mermaid
flowchart TB
  CDN["Static shell, art and reviewed catalogue"] --> Web["Atlas web app"]
  Web <--> IDB["Account-scoped IndexedDB and outbox"]
  Web <--> Auth["Clerk session"]
  Web --> API["Vercel API · verify identity and access"]
  API --> DB["Supabase Postgres · Atlas data and policies"]
  API --> Guard["Usage reservation and flags"]
  Guard --> R2["Private R2 tickets"]
  Guard --> AI["Optional model"]
  Guard --> Route["Optional directions"]
  Web -->|authorized load, restricted public token| Map["Optional Mapbox GL JS"]
~~~

- **Web** — routes compose feature modules for discovery, drafts, planner, library and travel. Separate ui, scenes, domain, storage and provider adapters. Do not rebuild the current monolithic App.tsx. Use one deterministic itinerary engine for templates, user edits and validated AI output. No dependency on country-specific branches.
- **Static** — build a versioned, allowlisted catalogue and small search manifest. Lazy-load destination details, photos and route documents. Hash public assets, serve responsive sizes and immutable revisions. Limit service-worker caching to explicitly versioned public assets and navigation shell. Never cache API responses, tokens, ticket URLs, provider tiles or error pages via a catch-all handler. Do not copy the legacy public/sw.js, which caches broad GET responses and removes other caches.
- **API** — verify Clerk session, expected issuer and authorized origin for every private request. Scope requests to actor and trip. User operations forward the verified session to Supabase using its Clerk integration and RLS. Use narrowly granted transactional functions to enforce write invariants. No direct unrestricted writes. Server-only internal budget and job operations use a minimal separate role. Preview builds use synthetic local fixtures and no production secrets.
- **Storage** — private metadata in Postgres, account-local working set in IndexedDB, binary objects in private R2. Start with bundled public art, introduce dedicated public media storage only when justified. Do not expose inherited repo documents or trip modules in any Atlas build. Restrict build context and scan bundles, source maps, static search, OG tags and sitemap.

## Data contracts

Use UUIDs for new records. Use issuer and subject as the external identity pair with an internal account ID. Apply timestamps and monotonic revisions on the server. Index membership by account and trip, children by trip and position, changes by trip and sequence. Validate parent and child trip IDs together with composite constraints.

| Entity | Essential fields and invariants |
|---|---|
| destination, route_version, media | Stable slug, country codes, scenes, reviewed itinerary JSON, content hash, author, sources, rights, review date. Published snapshots immutable. Personal copies keep source version and are independent of catalogue changes |
| accounts, preferences, bookmarks | Unique issuer/subject, theme and locale, saved public ID or private place. Owner-only access. Unique save per account and target |
| trips, memberships, invites | Owner, title, date-only range or flexible length, default zone, revision, deletion timestamp. One owner. Unique active membership. Single-use expiring invite digest bound to verified recipient and limited role |
| stays, days, stops, legs | Stable IDs, trip, order, local day, zone, timing precision, pinned status, optional place ID. Stops can have null day. Store leg endpoints, method, source and freshness. Recompute incident legs on reorder |
| places, reservations, files | Title, vetted URL or original text, optional coordinates with source and retention rights. Private booking details and files have explicit viewer grants. Store object key, bytes, type, state and checksum, never a long-lived signed link |
| changes, commands | Per-trip sequence, actor, operation ID, request digest, base revision and minimal result. Unique actor and operation ID. Reject reuse with a different payload. Retain deletion markers and detect expired cursors |
| import_batches, archive | Owner, format, source digest, mapping version, source IDs, record counts, discrepancies and undo map. Isolated private archive preserves unsupported fields |
| usage, reservations, flags | Provider, product, cycle, units reserved/used, limit, account headroom, last observed timestamp, call ID and kill switch. Never store private prompt text in usage logs |

### Permission checks

Use deny-by-default grants and RLS on every exposed relation, including joins, files and changes. Validate current membership on reads and both old and new row ownership on writes. Revoke public execution on privileged functions. Explicitly scope object lookup to the authenticated trip and file grant. Exclude sensitive fields from shared projections, event payloads and logs. Check the issuer as well as subject when multiple apps share a database.

| Capability | Owner | Editor | Viewer | Stranger |
|---|---|---|---|---|
| Shared route and stops | Read/write | Read/write | Read | None |
| Invite, revoke, delete, full export | Yes | No | No | No |
| Others' personal ticket | Only if explicitly granted | Same | Same | No |
| Personal archive or notes | Only their own | Same | Same | No |

An owner export includes only material the owner can see. Test each role through both API and underlying data access. Prevent changing owner, membership or cross-trip links via edit payloads. Reject stale invitations and requests after removal. Account deletion must resolve owned trips and purge private files according to a disclosed retention policy. Proposed undo window for ordinary trip deletions is seven days. Do not conflate it with account erasure.

### Operations

| Request | Rules |
|---|---|
| GET /api/library and GET /api/trips/:id?since=… | Private no-store, bounded pages, consistent revision and cursor. Full authorized snapshot on first open, permission change or expired cursor |
| POST /api/trips | Blank or cloned version plus reviewed changes. Use client operation ID to deduplicate retries |
| POST /api/trips/:id/commands | Operation ID, base revision, entity versions and validated command. Atomic response with new sequence. Conflict returns 409 and only authorized current values |
| POST /api/trips/:id/invites and /api/invites/accept | Owner creates revocable link. Redeem after sign-in and recipient check. Never auto-send mail |
| POST /api/files/start, /finish and /read | Check access, quota and type. Bounded upload, verify actual bytes, release only ready objects. Short-lived download grant, skip logs and public caching |
| POST /api/drafts and /api/directions | Auth, exact input bounds, budget reservation, strict output validation. No private booking data. Never execute arbitrary tools or fetch arbitrary URLs |
| POST /api/imports/validate and /apply | Dry-run returns counts and issues. Explicit owner confirmation binds exact input digest and version. Repeats return original result |

Use 401 for sign-in required, 403 or safe 404 for denied access, 409 for conflicts, 422 for invalid data, 429 with retry time for rate limits, 503 for unavailable integrations. Bound payload sizes, restrict methods and origins, protect cookie-authenticated mutations against cross-site requests and redact request logs. Use server-validated HTTPS links with safe external opening. No third-party scripts on private document views.

## Sync and offline lifecycle

1. A user action writes an optimistic projection and a pending command in one IndexedDB transaction. If persistence fails, keep the draft in memory, show unsaved status and offer export. Do not promise durability.
2. Serialize pending changes per trip with one foreground sender across tabs. Flush on edit, reconnect, focus or manual refresh. Refresh changes on focus and after acknowledgement. During active collaboration allow bounded foreground polling only while another participant is editing. No background heartbeat for ordinary browsing.
3. Server checks current role, deduplicates, locks trip revision, validates affected entity versions, commits the edit, event and receipt together. A lost response retries with the same ID. A fresh read incorporates remote changes before replaying unsent local actions.
4. Rebase disjoint edits only. For simultaneous edits to the same stop, conflicting order, or edit vs delete, pause affected commands and show mine/theirs with explicit keep, copy or discard. Never resurrect a deleted booking silently. Offline beyond change retention requires snapshot reconciliation before replay.
5. Show Synced only when all local edits are acknowledged and latest refresh succeeded. Otherwise show Saving, On this device, Offline with pending count, Reconnecting or Needs attention. Retry transient failures with capped backoff and jitter. Reauthenticate on 401. On revocation stop replay and hide revoked data. Never drop an outbox just because a request failed. Quarantine revoked commands until safe resolution under the original identity.
6. Offer explicit “Available offline on this device” for a trip and separate opt-in for each ticket. Verify locally readable bytes and show last sync, size and remove control. Use a trusted-device policy, scoped storage, short offline access window chosen before launch and clear disclosure of residual risk. Remote revocation cannot claw back already downloaded files while disconnected. If local protection cannot be established, disable private offline tickets and disclose that limitation.
7. Before sign-out with pending work offer sync, export permitted edits or explicit discard. Purge account caches, tickets, handles and in-memory state on completed sign-out. On expired auth lock pending data to the same account. Test browser eviction, low storage and shared devices. No offline map tile promise.

## Planning and AI

Duration changes allocate nights around locked commitments first, then reduce flexible stays down to their minima. Preserve relative order and mandatory stops. If infeasible, offer explicit alternatives with impacted places. Never quietly delete activities. Distinguish estimated transfers from scheduled reservations. A date or stop change invalidates stale travel estimates.

AI receives only the submitted prompt and chosen constraints after user action. Warn against personal data. No raw tickets, background enrichment, model-written HTML or external actions. Require structured days, places, local timing precision, travel method and assumptions. Validate schema, counts, overlaps, route plausibility, repeated stops, locked items and known locations. Flag unknown data for review. A rejected response keeps the original prompt and plan. Publish nothing automatically. Ship the local curated alternative before enabling a model.

## Itinerary Mate migration and rollback

Current sources are [App.tsx](../../src/App.tsx), [trip types](../../src/tripTypes.ts), [route manifest](../../src/routeManifest.ts), [service worker](../../public/sw.js) and [Portugal checks](../../scripts/validate-portugal-actual.mjs). Existing TS data may include sensitive notes. Do not bundle it into Atlas or publish private exports.

1. Inventory each browser, profile and old origin with edits. A different domain cannot directly read this storage. Provide an additive export on the legacy origin or a local user-controlled export tool. Capture raw values **before legacy initialization rewrites defaults**, source version, timestamp, digest and relevant seed version. Keep a protected offline original outside git. Never use query strings to transfer exports.
2. Include `itinerary-mate-v2`, `september-japan-planner-v1`, `itinerary-mate-checklists-v1` and `itinerary-mate-portugal-mode-v1`. Prefer valid v2, use old Japan only for missing state and preserve conflicts. Reconstruct defaults with the matching legacy seed separately from the raw backup. Inventory local edits from more than one device and show differences. Do not trust last-write timestamps alone.
3. Convert dates, currencies, Japan branch, checklists, activities, notes, flights, hotels and attachments. Keep source IDs, raw precision and monetary history. Preserve Portugal plan, actual visits, expenses, evidence links and journal separately. Metadata-only attachments remain missing files. Keep unsupported fields in owner-only archive, with export. Never create public catalogue entries.
4. Dry-run locally before upload. Compare counts, IDs, totals by currency and dates to each source. Reject malformed input, unsupported versions and dangling references. For the unmodified Portugal baseline check 103 expenses and CAD 4,563.76 using the existing validator. Edited exports must reconcile to their own source. Require zero unexplained differences.
5. Verify signed-in target. Import transactionally with stable batch and source identifiers. Test interrupted upload, duplicate replay, stale source and undo. Reconcile on a second device and export back out. Undo may remove untouched imported rows only. Preserve subsequent edits as separate copies. Never erase legacy storage.
6. Before cutover freeze edits briefly, take a final export, reconcile the delta and retain the old site as a fallback. If rollback is needed, disable Atlas writes, export pending and acknowledged deltas, restore the last compatible release and compare counts before resuming. No automatic reverse sync. Do not retire the original until owner verification and a restore rehearsal.

## Technical references

Use [Supabase's Clerk integration](https://supabase.com/docs/guides/auth/third-party/clerk) and [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security). A privileged service role can bypass row policies. Keep those credentials out of browser builds. Treat [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) as reusable bearer access until expiry. Account for that window in revocation tests.
