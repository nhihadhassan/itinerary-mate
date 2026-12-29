# Atlas · Production phone pilot · 2026-12-29

## Personal-use readiness · 2026-12-29

- Restored the actual backup in fresh Chromium and WebKit browser contexts. Both restored all plans and the exact archive; Chromium also reloaded offline. WebKit also reloaded a synthetic trip with its HTTP server stopped, retained ticket availability, saved an offline edit and reloaded it. The automation network-offline toggle failed navigation on WebKit, so physical phone airplane-mode testing is still required.
- Validated imports and server-side private and shared plans, serialized conflicting tab saves with recovery, retained differing copies, added ticket downloads and removal for orphaned stops, and fixed WebKit ticket writes.
- Applied `atlas_plan_integrity` to the designated private schema. The existing library passed the validation guard, its checksum and revision were unchanged, all Atlas tables have RLS, and direct public/authenticated function execution remains denied.
- Production release [deployment](https://vercel.com/nhihadhassan-2432s-projects/atlas/dpl_FcSrXdgBmPsZ8ENZ6VTgaZy3pndc) is READY. Anonymous Chromium and WebKit deep-link and login-form checks passed. The owner’s existing Chrome session loaded the new bundle, completed Sync now and displayed the three migrated trips. The cloud library checksum and revision remained identical.
- Remaining gates: real phone offline use, authenticated production sync across two devices, confirm no unique legacy browser data, and later friend invitation rehearsal. The full CSP remains report-only pending a signed-in flow under the policy.

## Planning update · deployed

- Drag stops to reorder or onto another day, with arrow keys and Move earlier / Move later as alternatives. Timed stops stay in time order.
- Trip settings → Change length previews night changes and displaced stops, with undo. Booked, timed and finished stops keep their place in their city.
- Relaxed leaves every third day free. Packed adds displaced ideas back as a second stop.
- 18 unreviewed sample routes across 10 countries, including a multi-country route and a three-week route.
- Import preview shows activity and currency totals read from the original export.

Remaining gates are in [owner checks](OWNER-CHECKS.md).

[Open Atlas](https://atlas.nhihadhassan.ca) · [Deployment](https://vercel.com/nhihadhassan-2432s-projects/atlas/dpl_FcSrXdgBmPsZ8ENZ6VTgaZy3pndc)

The dedicated Atlas production Clerk instance uses the secondary application setting. Clerk API, account portal and email DNS are scoped to Atlas. The web CNAME points to the Atlas Vercel project. Production access is public for browsing. Cloud sync requires an Atlas session, the production origin and explicit enablement. Only rachel-tracker hosts the private schema and function. Development identities cannot sync here. The migration check found zero cloud libraries at cutover.

Fresh Chromium and mobile WebKit contexts loaded /trips, opened the email login and found signup without Vercel credentials. Google sign-in is enabled with a dedicated Atlas OAuth client in the Google Cloud project `atlas-travel-519215`, and the owner confirmed that it works. The Google app is published (In production), with the home page and the public privacy page at `/privacy` set under Branding.

Rollback to the earlier holding page if needed. Keep the production-only issuer check in place. Do not promote the development build. The user must sign in on their devices for final verification of email delivery and production sync.

## Earlier protected cloud pilot · 2026-12-29

[Open the protected build](https://atlas-o526p1kok-nhihadhassan-2432s-projects.vercel.app/trips) · [Operations](../../README.md) · [Release gates](PLAN.md)

Atlas uses its own Clerk development application. Its only Supabase host is rachel-tracker. Use a private atlas schema there. Never reuse the photography project, application, user directory, credentials or issuer. An empty initial schema and function on the photography project were removed and absence verified before switching. No trip data or devices were registered there.

| Package | Pilot result | Still required before wider release |
|---|---|---|
| A5 | Live Clerk and private sync, bookmarks, offline library revisions, server-authorized invitations and role checks. Tested desktop to phone-sized Chromium with an Atlas test identity on a local build against live services. | Production identity migration and review of pilot membership. Live friend invitation rehearsal. |
| A6 | Production shell reloaded offline. Phone-sized Chromium edited offline and pushed after reconnect. Desktop received that stop. Tickets stay local with 3 MB per file and 25 MB per browser. | Physical airplane-mode tests. Offline plans survive sign-out. Use only trusted devices. No remote ticket grants. |
| A7 | All optional providers off. Limit 20 enrolled subjects, 512,000 bytes per private library. Successful sync commands limited to 10,000 and estimated 800 MB response data per UTC month across Atlas. | Edge invocations, failed calls and organization consumption can exceed application counters. Check real provider headroom before enabling paid features. |
| A8 | Three synthetic legacy plans previewed, imported, soft-deleted with undo and restored. Seven unit/database tests and 18 desktop, compact and WebKit browser tests passed. | Export originals separately, reconcile activities and currency totals, verify on a second device. No personal data migrated. |
| A9 | Protected Vercel deep link verified in Chrome. Sign-in and offline readiness visible. Anonymous requests redirect. Public alias remains a holding notice. | Owner acceptance, production auth, DNS and TLS verification, final-origin install and rollback rehearsal. |

### Rollback

Retain the previous protected build below as a local-only fallback. Export unsynced edits from the current origin first. Remove the affected origin from the Edge allowlist to suspend new sync requests. Preserve all database rows and investigate before enabling again. Keep the legacy app available. Never restore or reset the entire shared database for an Atlas incident. Provider logs and backups follow the host project's retention settings.

## Historical checkpoint



[Open the protected preview](https://atlas-lzah2pvz9-nhihadhassan-2432s-projects.vercel.app/) · [Local instructions](../../README.md) · [Release plan](PLAN.md)

**Status — interactive, local-first preview. Not a production migration.** Vercel authentication protects the deployment URL. Vercel made the initial upload production by default, briefly exposing static demo content at an autogenerated alias. The public alias now returns only a holding notice. No real trip exports, accounts, credentials or database contents were deployed. The old project and custom domain were not changed.

| Package | Delivered | Open checks |
|---|---|---|
| A0 | Separate branch, isolated npm app and build, source allowlist for preview, original board digests and baseline validator | Verify all original browser exports with owner |
| A1–A2 | Explore day/night, illustrated art, independently moving train, petals, motion preferences, route timeline, demo active travel day | Visual sign-off, physical devices and assistive technology checks. Decorative diagrams only |
| A3–A4 | 12 sample routes across five countries, duration and season filters, Surprise Me, bookmarks, night allocations, blank plans, local stop editing, sample library, prompt matcher | Editorial review, more destinations, advanced replanning, drag ordering, full booking constraints. Interests and pace stored as preferences |
| A5 | Clerk-gated manual cloud module and transactional SQL, local role and revision tests | No isolated live instance or configured Atlas Clerk app. No automatic two-device sync, private item controls or durable conflict queue |
| A6 | IndexedDB saves, browser-local ticket attachments, production shell and offline reload | Trusted-device protections, ticket lifecycle, physical airplane-mode and account recovery |
| A7 | Atomic reservation and duplicate suppression in local SQL. No live paid calls | Meter registration, provider adapters and verification. No live AI, R2, geocoding or Mapbox |
| A8 | Legacy export helper, import preview, v1 and v2 synthetic tests, raw archive preservation, local export | Real migration, totals reconciliation, restore rehearsal and friend testing remain outstanding |
| A9 | Protected static Vercel build on separate main-team project, authenticated deep link and Chrome check | No DNS changes. Await owner review and release checks before atlas.nhihadhassan.ca |

Checks completed on the first build include five domain/database tests and fifteen browser cases across Chromium desktop, mobile WebKit and compact Chromium. Offline reload and offline edit were exercised in Chromium. Browser width checks covered all nine routes at 320, 380, 390, 768, 1024, 1200, 1440 and 1920 CSS pixels. No page overflow was observed. Reduced-motion and animated train behavior were exercised. These checks are not accessibility certification. The complete offline shell is about 2.3 MB. Initial network and performance budgets still require measurement.
