# Atlas · Product requirements

**29 December 2026 · Design approved · Implementation proposed**
Owner and first traveller — Nhihad Hassan. First audience — Nhihad and invited friends. A possible commercial release is a later decision. The target is a private pilot with **US$0 additional recurring spend** and no loss of existing trip data.

[Visual specification and nine reference boards](VISUAL.md) · [Architecture and migration](ARCHITECTURE.md) · [Cost controls and sources](COSTS.md) · [Implementation sequence and release checks](PLAN.md)

This is the build brief for Atlas. The legacy PRODUCT.md and DESIGN.md, which described the old app, have been removed (see docs/legacy/ITINERARY-MATE.md). Their dashboard, neutral palette, card and photography-only rules do not govern Atlas. Keep legacy behavior intact while building separately. The mockups govern composition, this PRD governs interactions, and real data, privacy and accessibility take precedence over incidental text in the artwork. Record material deviations in the visual review log.

## Why Atlas exists

A traveller with ten free days can discover a route worth taking, adapt it without retyping it, open the same trip on a phone and reach the next stop even with poor reception. Itinerary Mate scattered those tasks across dashboards, maps, planning modes and financial tools. In Atlas, a route becomes an editable plan, and that plan becomes the travel-day view.

**Pilot test:** Give a friend the prompt “You have eleven days for Japan and love food and photography.” Without instructions they should find a two-week rail trip, shorten it, understand the trade-offs, save a copy, then find tomorrow's first stop on another device. On departure day they should find the ticket without searching through the trip.

## Release boundaries

| Milestone | Included | Evidence required |
|---|---|---|
| Visual prototype | All 18 approved views, motion, realistic fixtures, day and night, adaptive widths | Side-by-side review before repeating a design pattern |
| Personal alpha | Browse, filters, bookmarks, Surprise Me, editable routes, blank trips, My Trips, local persistence, day plan and travel view | Complete the Japan flow locally and reload offline |
| Friends pilot | Clerk, private cloud sync, trusted-device access, invitation roles, offline tickets, export and recovery, migration rehearsal, reviewed catalogue | Two real devices and separate test users pass release checks |
| Optional pilot features | Live maps, computed directions and model-generated trips behind independent switches | Verified provider terms, available allocation, explicit enablement, working fallback |
| Later | Larger collections, trip replay, passport collection, FairShare link, community submissions, public domain and commercial review | Separate scope and cost review |

Keep AI generation in the product design and test it in the prototype. The live model has no approved budget yet. A disabled service must never masquerade as a generated answer. No payments, social feed, chat, booking engine, expense dashboard, automatic publication or always-on GPS in the pilot.

## Navigation and ownership

- Public catalogue content is safe to serve anonymously. During private testing restrict deployment access if desired. A visitor can browse, filter, try Surprise Me and draft locally. Save locally with “On this device.” Offer sign-in to sync, preserve the exact return URL and ask before attaching an anonymous draft to an account. Never silently merge shared-browser data.
- Browse shell — Explore, Saved, My trips, profile. Mobile adds the central plus for New trip, Save place and, when available, Plan with AI. A bookmark saves a reference. “Customize trip” makes a working copy. Dates remain optional.
- Trip shell — Trips, Plan, Map, Places. The mobile plus targets the selected day or unscheduled list. The trip title opens switcher, members, export and settings. Back returns to the previous list and scroll position. Deep links respect their target. Only a normal app launch may prefer an active trip.
- Private by default. Owner invites or removes people and deletes the trip. Editors can change plan items. Viewers can read shared content. Personal notes, tickets and imports stay owner-only unless explicitly shared per item. An invitation grants no access to other trips.
- Use arbitrary trip IDs, places and countries. A route may cross borders, revisit a city or contain just one stop. Days can be unstructured. Unscheduled items must stay accessible after all edits.

## Screen requirements and acceptance

| ID and route | Behaviour | Acceptance example |
|---|---|---|
| 01 · Explore / | Search destinations, itinerary titles, cities and styles from a local index. Combine exact duration range, season and style. Preserve query in URL for public filters. Featured scene links to its route. | “Japan” plus photography narrows results. Clear filters restores the collection. Zero results suggests one reversible relaxation. Do not load an interactive map here. |
| 02 · /destinations/:slug | Illustrated local identity above photographic itineraries. Show days, pace or style, and save action. Use exact duration filtering alongside shortcuts. | A five-day city trip and a 14-day train journey appear independently. Explain gaps between shortcut ranges with a custom range option. A missing photo uses destination art without shifting the grid. |
| 03 · /routes/:slug | Route tab shows ordered stays, nights and matching map markers. Day by day reveals the timeline. Selecting a stop focuses both views. Save and Customize are distinct. | The Japan fixture has Tokyo 4, Hakone 1, Kyoto 4, Osaka 2, Hiroshima 2 nights. Total 13 nights and 14 days. No account needed to inspect days. |
| 04 · /customize/:slug | Choose dates or flexible, duration, pace, interests, and locked stops. Compute a proposed diff locally first. Show changed nights, displaced items and travel constraints before confirmation. | Shorten Japan to 11 days by taking one night each from Tokyo, Kyoto and Osaka. Keep five stops and ten nights. Undo, cancel and retry leave the template unchanged. Confirm once creates one private copy. |
| 05 · Theme | System default plus persistent light and dark preferences. Apply theme before first paint across all routes, including maps and overlays. | Night Explore retains the same control positions, moonlit art and train lights. Switching theme preserves scroll, focus, filters and draft. |
| 06 · /surprise | Select from eligible reviewed routes using duration, season, style and optional exclusions. Pick a destination then route to avoid overweighting popular countries. | Show Slovenia with eight days and three stops. Spin again avoids the last five when possible, cycles after exhaustion, respects hard filters and never calls AI. One match offers change preferences. Zero matches offers reset. |
| 07 · /plan/new | Editable prompt and explicit constraints produce an AI draft. Mark assumptions and unverified places. Permit edits, another route and review before saving. | A relaxed week by rail yields Lisbon 3, Coimbra 1, Porto 2 nights. No invented reservations. If offline, out of budget or invalid, preserve input and offer matching curated routes or blank planning. |
| 08 · /trips | Feature active then nearest upcoming trip. Dreaming holds undated personal plans. Past trips show artwork, dates and a stamp. Saved holds bookmarked routes and places separately. | No trips offers Explore and New trip. Future, current and past trips move on local date boundaries. Overlaps open a chooser with last selection remembered. Deletion requires confirmation and allows recovery. |
| 09 · /trips/:id/today | Show local date and trip day, next meaningful action, departure zone, address, access to directions and available ticket, later stops and Full day. | Peru fixture opens to the 4:06 PM train. One tap opens a downloaded ticket. Missing file gives booking details. Offline provides the address and copy action. Never imply live position or walk time without evidence. |

### The planner between these screens

- **Plan** — swipe or select day with keyboard equivalents. Add a place, meal, free time, journey, stay or note with a title alone. Optional times, address, link, notes and reservation. Support morning / afternoon / evening and untimed stops. Move by drag or Move menu, undo, mark visited or skipped and restore. Show transit between stops only when known. Avoid a second Actual mode.
- **Places and map** — accept pasted HTTPS links or text immediately, including unresolved locations. No automatic arbitrary URL fetching. Keep source, optional coordinates and user correction. Assign to a day, return to unscheduled, or favorite. Filter by day or all. Bidirectional list and marker selection. Every map function has a list alternative. Never discard a place when location lookup fails.
- **Dates** — count trip days inclusively. Use local calendar dates plus IANA time zones. Store departures and arrivals separately, with explicit overnight and ambiguous time handling. Free days, same-day visits and overnight journeys do not require hotels. Lock confirmed reservations by default. Changing dates previews conflicts and never silently moves a booking.
- **Travel logic** — prioritize the next uncompleted timed commitment on the selected local day. Show ongoing items when applicable, allow manual next stop for loose plans, mark overdue without assuming completion, then show tomorrow or end-of-trip. No GPS permission needed to view a plan.
- **Resilience** — explicit Loading, Empty, Offline, Pending sync, Conflict, No access and Provider unavailable states. Keep drafts through failed saves, auth renewals and interrupted imports. A cached ticket is only labelled available offline after a local read succeeds.

## Catalogue and editorial standard

Start with fixture coverage for Japan, Peru, Portugal, Vietnam and Slovenia, plus an unfamiliar destination without bespoke art. Fixtures are never published as verified guidance. Pilot target is at least ten reviewed routes across five countries, including two lengths for one country, a weekend, slow travel, photography, a multi-country route and three weeks or longer. Grow toward 30 destinations and 75–100 routes only when review capacity permits.

Each published version needs stable ID, slug, destinations, localized names, summary, styles, pace, length, suitable months with rationale, day order, overnight allocations, local zones, place sources, transfer assumptions, rights/credits, reviewer and review date. Check feasibility, seasonal access, closed days, real transfer buffers and geography. Mark estimates. Expire volatile details separately and recheck before promotion. User photography needs explicit publication rights and stripped location metadata. Never turn a personal booking or historical ledger into a public seed.

## Pilot scorecard

Proposed targets for a moderated session with Nhihad and up to four friends. Report actual counts and misses, especially with a small sample. No tracking SDK required.

| Task | Pass condition |
|---|---|
| Find and inspect an appropriate route | At least 4 of 5 within 60 seconds, without coaching |
| Adapt a route and save | At least 4 of 5 within three minutes, able to name what changed |
| Find next departure and ticket | Each tester within ten seconds, ticket in one tap from Today |
| Reliability | Zero lost acknowledged edits, cross-account reads or duplicate imports in release suite |
| Cost and visual quality | All nine pairs reviewed, no unapproved paid requests, optional services can all be off |

Record times and anonymized observations only. Do not log prompts, precise locations, ticket contents, private titles or personal travel dates. Treat every proposed limit, initial content count and rollout gate as a starting decision for implementation, not an existing capability.
