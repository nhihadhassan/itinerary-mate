# Atlas · Implementation and release plan

[PRD](README.md) · [Visual targets](VISUAL.md) · [Architecture](ARCHITECTURE.md) · [Budget](COSTS.md) · [Review record](REVIEW.md)

**Status — see the [first implementation checkpoint](BUILD.md) for delivered work and outstanding gates.** Deliver small reviewable changes on an isolated branch. Protect the existing app and release path. Use fixture providers through the first five packages. Estimate delivery after measuring the first art and accessibility pass. The main uncertainties are original art production, catalogue verification, mobile offline behavior and available shared capacity.

## Work packages in dependency order

| ID | Depends on | Deliverables and boundaries | Exit test |
|---|---|---|---|
| A0 · Preserve and isolate | None | Inventory legacy origins, routes, service worker and exports. Record legacy build and Portugal validator baseline. Set up isolated Atlas root, synthetic fixtures, private-file exclusion and local-only environment. | Both builds independent. No real trips, PDFs, secrets, personal URLs or legacy service worker in Atlas output. Reference checksums pass. |
| A1 · Prove the art direction | A0 | Bundle licensed fonts and SVG logo. Establish tokens, navigation, image manifests and accessible controls. Build Japan scene with day, night and narrow composition. Render 01 and 05 with real controls. | Compare four panels and compact widths. Dark toggle preserves layout. No external API requests. Stop to correct art and type before expanding. |
| A2 · Prove planning and travel | A1 | Build timeline, route graphic, local station map fixture, two navigation shells and sticky actions. Implement fixture 03 and 09, including missing-ticket and reduced-motion states. | Japan five-stop route works by keyboard. Phone shows the Peru train, time, ticket and directions without reading a dashboard. Review these four panels before generalizing. |
| A3 · Discover | A2 | Define content schema, rights manifest, validator and search index. Add Japan photographic browser, saved list, filter URLs and Surprise Me with Slovenia. Add unpublished or unavailable states. | 02 and 06 desktop and phone pass. Search, back, save and spin work offline for cached content. Filters never force an impossible route. |
| A4 · Make and organize | A3 | Implement local day engine, preview diffs, undo, blank trip, Dreaming and My trips, moves, places, manual edits, dates and IDB repository. Wire AI draft fixture behind a development-only adapter. | 04, 07 and 08 pairs reviewed. Eleven-day scenario works. Test previously unseen country and multi-country trip. Complete all 18 reference panels. No fake live responses in production. |
| A5 · Cloud foundation | A4 and capacity audit | Choose safe isolated database path. Add test environment, Clerk identity adapter, schema migrations, row policies, API validation, revision protocol, idempotent commands, export and private invitations. | Permission matrix passes for two accounts and revoked invite. Confirm no cross-app access. Verify same plan on phone and laptop. No unresolved billing decision. |
| A6 · Resilient travel | A5 | Implement outbox recovery, trusted-device access, offline shell updates, conflict UI, bounded ticket storage, attachment grants and offline availability indicator. | Real airplane-mode reload, edit and reconnect. Validate expiring session, removed member, missing ticket, denied storage and acknowledged edits after device switch. |
| A7 · Optional integrations | A5, provider checks | Add quota ledger and flags first. Connect interactive maps, then Directions and AI separately. Keep manual planning and accessible diagrams. Reconcile usage in controlled tests. | All-off mode passes. Exercise stale usage, race, timeout and disabled states. Every activated meter has an operating record. An unapproved service stays off. |
| A8 · Migration and pilot | A6, A7 fallback checks, content review | Protected export, dry-run, reconciliation, import with undo, restore exercise, final visual regression, pilot feedback and support runbook. | Owner verifies all three legacy trips and export on a second device. No unexplained differences, data leaks, high-severity failures or unapproved spend. |
| A9 · Domain and wider use | Pilot accepted | Optionally connect atlas.nhihadhassan.ca, configure cookies, auth redirects, API origins, map token restrictions and cache scope. Verify TLS and old links. | Test direct deep links and fresh install on the final origin. Rehearse rollback. Commercial release requires its own review. |

**Parallel editorial work** can start once the content schema is drafted. First inventory the art layers and photo rights. Prepare exact fixture copy for all boards. Review the initial ten routes separately from visual acceptance. Track rights, alt text, source, seasonal assumptions, route feasibility and next review date. Do not use a paid image service or fetch a live map on each page view.

## First implementation change

1. Record the working tree and destination build root. Verify the scope of the current Vercel root before introducing any new auto-deployable files. Leave the old entry point unchanged.
2. Build one local Explore page using fixture data and the same fonts, real text and independent art layers across both themes. No auth, live model, map SDK, database or remote analytics in this change.
3. Render desktop and mobile at reference and short-phone sizes. Review the “Where to next?” wrap, search width, train position, thumbnail crop, focus ring and nav inset. Capture day-to-night transition and reduced-motion behavior.
4. Attach comparison evidence to the review record. Fix mismatches in tokens or composition. Do not tune shared styles around one screenshot by hardcoding viewport positions.

## Test inventory

| Suite | Cases that must stay green |
|---|---|
| Domain | Single day, date line, daylight saving, overnight train, same-city return, undated trip, unknown time, locked reservation, impossible duration, move across day, undo, new IDs, no mutation of source |
| Discovery | Duplicate names, accents, zero results, stale deep link, flexible filters, missing assets, no recent repeats, preference constraints, deleted bookmark target |
| Journey | Explore → Japan → Japan by Rail → 11 days → review → save → second device → Today. Blank trip → unscheduled place → day → mark visited → export. AI disabled → curated fallback. |
| Access | Owner/editor/viewer/stranger across reads, changes, imports, file grants and private fields. Wrong issuer, expired token, revoked role, reused invite and member downgrade during download |
| Reliability | Two offline edits to different fields, same-field conflict, delete vs reorder, lost acknowledgement, double tap, duplicate retry, out-of-order changes, stale cursor, IDB quota, SW upgrade and account change |
| Cost | No billable requests from search, previews, bots or spins. Parallel reservations cannot overspend. Unknown meter, stale snapshot, expired cycle, flag off and provider error preserve usable UI. |
| AI | Malformed JSON, bad references, impossible transfers, overlong prompt, excessive output, cancellation, duplicate requests and missing prices. No automatic save or publication. |
| Migration | V1 only, V2 only, both, partial data, multiple devices, malformed values, missing defaults, duplicate batch, precision and per-currency reconciliation, changed source after dry-run, restore |
| Visual | All 18 approved panels, visual exception log, theme coherence, first and last animation pose, keyboard, zoom, reduced motion, realistic iOS and Android heights. See VISUAL.md. |

Proposed tooling for Atlas is TypeScript strict checking, unit tests for pure domain logic, local database integration tests, Playwright Chromium/WebKit/Firefox journeys and screenshot diffs, plus accessibility automation and manual checks. Add test dependencies during implementation. Only the legacy build and validators exist today.

### Performance and review targets

- First Explore visit ≤250 KB compressed application JS and ≤1.5 MB total initially transferred including visible art. Split map, AI and file modules out of discovery. Never prefetch every country. Verify network tab and build report, including fonts.
- Aim for LCP ≤2.5s, CLS ≤0.1 and INP ≤200ms on representative mobile use. Record device and network. Use lab interaction timings until sufficient real samples exist. Avoid claiming field percentiles from a small pilot.
- A local edit must be visibly acknowledged within 150ms on the test phone. Active collaboration goal ≤10 seconds from online acknowledgement to peer update under a healthy connection. Explicit refresh remains available. No polling while hidden.
- CI for each change checks types, domains, route validation, privacy scan, stable visual subset and budget-denial tests. Before release run the complete browser matrix, real device flows, policy suite, performance checks and restore rehearsal. Use synthetic captures only. Rebuild public content solely on approved changes.

## Rollout and recovery

- **Local → test preview** — confirm isolation, provider flags off, test data only and no public indexing of private pages. Protect or restrict any deployment containing unreleased material.
- **Owner pilot → small invitation wave** — test account first, owner data only after a verified backup. Record deployed revision, schema version, snapshot digest, operating record, restore test and known issues. Invite friends only after authorization. No external outreach is part of planning.
- **Stop conditions** — unexpected spend, unauthorized access, lost changes, broken sign-in or unavailable required ticket. Stop affected feature, preserve local changes and receipts, revert to last compatible build, compare records and investigate before expanding.
- **Database changes** — expand, backfill in bounded idempotent batches, verify, switch reads, retain compatibility through rollback window. Remove old structures only after a separate verified backup. Never repair by wiping production.
- **Origin changes** — keep the legacy origin available for export. Cloud sync covers acknowledged records only. Drain queues or export unsent work before changing the domain. Redownload offline tickets and reinstall the PWA on the new origin. Recheck redirects and worker scopes.

## Decision log

| Decision | Starting position | Revisit when |
|---|---|---|
| Product and design | Atlas, Illustrated Atlas boards 01–09 approved | New screen or material departure |
| Technical stack | Retain React/Vite, static discovery and small protected APIs | Isolated build or measured requirements fail |
| Hosting and identity | Existing providers preferred, no assumption of free capacity | Before A5 and A9 |
| Private offline access | Trusted device opt-in and explicit downloads | A6 must settle access window, storage protection and revocation usability |
| AI and map spend | Zero until verified and enabled | A7 after provider, privacy and cap review |
| Production photography | Rights-cleared originals and author credits | Before publishing each route |
| Naming and commercial use | Atlas is the selected product name. No trademark or domain availability clearance implied | Before public promotion or monetization |
