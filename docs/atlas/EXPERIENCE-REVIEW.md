# Atlas experience and production review

January 1, 2027. Reviewed the current main branch, including the public sharing and reusable traveller releases, using ECC production-audit and Impeccable product, technical audit and motion guidance.

## Priority findings

| Priority | Finding | Evidence and action |
| --- | --- | --- |
| High | Owner and guest itineraries diverge visually. | The owner overview and GuestTrip were independent renderers. The release shares the hero, date and day labels and uses the same split-map composition, daily details and destination highlights. The guest-view preview link makes the actual shared result inspectable. Guest section jumps also previously inherited the fixed mobile navigation style; they now use scoped in-page navigation. |
| High | Shared content can lag an owner's local edits. | Publication reads the last synced library snapshot. Offline or pending sync can explain an itinerary content mismatch. The privacy sheet identifies the synced source. Verify sync and refresh the guest URL when comparing real trips. |
| High | Updates require a manual reload. | The service worker intentionally waited to activate to protect offline edits. The new client activates automatically after a safe interval, checks again when foregrounded, and protects editing and local writes. Keep the manual banner as a fallback. Existing clients only learn this behavior after first loading the new bundle. |
| Medium | Social links have no image metadata. | Initial HTML previously contained only the page title. Add a branded 1200×630 illustrated card and Open Graph/Twitter metadata in the HTML served to crawlers. The card contains no trip-specific private content. |
| Medium | Missing routes have inconsistent states. | Wildcard, catalogue and inaccessible trip routes now use a branded recovery screen. The build emits a static 404 fallback for unrecognized paths. |
| Medium | Initial bundle and offline installation are large. | Production build reports a ~1.32 MB main JavaScript chunk, ~1.08 MB illustrated-map chunk and ~702 KB street-map chunk. Maps are already lazy-loaded, but the service worker precaches all matching assets. Split the main entry by route and separate optional photo/map caches in a dedicated performance pass. |
| Medium | Guest loading and offline behavior differ. | Guest access requires a current publication response and handles unavailable links without leaking existence. Shared guest data is deliberately not persisted in the offline library. Owner plans can continue offline. |
| Medium | Accessibility needs a full assistive-technology pass. | Visible focus, native dialogs, labelled editing controls, reduced-motion media queries and list map alternatives exist. Verify screen-reader navigation, contrast across scenic backdrops, zoom and touch targets on actual devices. |
| Low | Some global UI remains inconsistent. | The hardcoded header avatar has been replaced with an account icon. Various screens still use their own CSS sizing/colour treatments. A future design-system extraction would reduce drift. |

## Quality assessment

The existing illustrated destination identity is distinctive and matches the approved design references. The shared itinerary was much more utilitarian than the original overview. Keep its read-only/editor permission model while aligning shared presentation.

| Dimension | Score (out of 4) | Basis |
| --- | --- | --- |
| Accessibility | 2 | Native semantics and focus affordances; manual assistive-technology review outstanding. |
| Performance | 2 | Lazy maps but large entry and shell download. |
| Responsiveness | 3 | Existing phone and desktop layouts, plus guest two-column and mobile itinerary-first reflow. |
| Theming | 3 | Central light/dark tokens coexist with surface-specific colors. |
| Visual anti-patterns | 3 | Distinct scenic artwork and strong typography; guest presentation had inconsistent hierarchy. |
| Total | 13/20 | Targeted improvements and further device/performance verification needed. |

## Privacy and architecture

The publication Edge Function checks the canonical origin, signed Clerk token claims for authenticated operations, limits request size, and uses parameterized SQL. Public and secret-link reads have intentionally different grants from private personal records. Guest output includes itinerary notes and addresses when the owner explicitly publishes it. Budget, personal booking records, ticket files and traveller profile photos retain private storage. No schema, permissions, provider billing or stored trip data changes are required for this release.

## Motion

Keep the existing illustrated train and theme artwork. Add short overview entrances, drawer and backdrop transitions, activity expansion and map-selection feedback. Honor reduced-motion preferences and avoid continuous motion for routine controls.

## Remaining verification

Real owner and friend comparison requires the exact shared URL and a signed-in owner session. Social apps may retain earlier previews in their caches. The static branded preview is global, so it can be fetched without granting trip access. A personalized public-only preview can be a later enhancement.

## Follow-up implementation · January 1, 2027

The next release addresses the open action items from this review.

- **Shared presentation:** Owner and guest now render the same `TripHero`, adaptive `ItineraryGrid`, `OverviewMap`, and `TripHighlights`. Guests have itinerary navigation, day detail selection, map expansion and places/ideas, with the same typography, responsive treatment and traveller strip. Guest initials take the place of private account photos. Booking and budget panels remain owner-private.
- **Freshness:** Sharing settings compare the local trip with the acknowledged cloud snapshot and allow syncing directly. Guests refresh on foreground, reconnect, every minute while visible, and through a manual refresh control. A successful access revocation removes the content. During a failed refresh an already-open itinerary remains readable, with a stale label and editing disabled. Guests can explicitly download an importable offline copy. A new session still requires verified access.
- **Performance:** Lazy route-level chunks and independently loaded owner, guest, map and discovery code reduce initial local JavaScript from 1,323,380 to approximately 478,812 bytes on Explore, measured from browser response bodies with service workers disabled (64% reduction). The offline shell drops from 8.57 MB to about 4.24 MB (50% reduction). Catalogue photos, the social preview card, and enhanced illustrated-map assets are fetched and cached on demand. Core app routes and the basic offline map remain precached.
- **Accessibility and consistency:** Added a keyboard skip link with a focus target, labelled navigation, accessible loading and refresh states, a labelled day selector, large link and select targets, and common owner/guest layout. The new [design system](../../DESIGN.md) records existing tokens and shared components. Browser keyboard, compact viewport and reduced-motion coverage is included in the regression suite. Physical-device VoiceOver and formal WCAG conformance remain unverified.
- **Destination motion:** Brazil water and sailboat, Peru condor, Portugal tram, Vietnam sailing craft, Slovenia swallows, Iceland aurora, Morocco wind, and related variants for additional supported countries join the existing Japan train. Scenic effects finish within five seconds and are hidden with reduced motion; all are decorative and do not intercept interaction.

The existing publication access model and database schemas are retained. Social images remain the same safe, global Atlas preview. A specific private link cannot be verified without the owner's shared URL and an authorized session; owner/guest component comparisons can be run against the same public snapshot and isolated test fixtures.
