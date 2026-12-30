# Atlas · Discovery and trip planning roadmap

29 December 2026 · Proposed next release

## Outcome

A traveller can start with a destination or a collection of saved ideas, discover worthwhile experiences, decide what matters, and turn the shortlist into a practical, editable itinerary. Atlas should remain useful offline and before any AI provider is enabled. Keep the approved Illustrated Atlas design in Explore, the trip workspace, and generated drafts.

## Current implementation

- Explore contains 18 sample routes across ten countries in `src/domain.ts`. A route has city stays and a flat list of ideas. Trip creation distributes roughly one idea per day.
- The AI screen in `src/discover.tsx` matches prompts against this static catalogue. There is no model adapter or live research.
- New Trip in `src/plan.tsx` creates one destination with no places. The Places screen already supports unscheduled entries (day 0) and assignments to the itinerary.
- `src/map.tsx` renders schematic city markers. Only Japan by Rail and the example walk receive an illustrated geographic background. There is currently no general-purpose geographic basemap or activity-level map provider.
- New Trip, route customization and trip settings use native date inputs. The global focus rule in `src/style.css` outlines the entire parent label orange when a child input receives visible focus. This is a likely cause of the reported orange rectangle, pending reproduction.
- New Trip defaults to the browser's zone. Existing curated routes have destination zones. Today's trip view uses the trip's calendar and zone.

## Release sequence

| Phase | Work | Acceptance |
|---|---|---|
| 1 · Trip creation polish | Shared Atlas calendar, optional dates, focused field-level outline, Toronto default for account/new-trip preference, explicit trip destination | Full date displayed (January 10, 2026), mobile calendar opens, typed and keyboard dates work, clear date works, no orange parent rectangle, local-day behavior preserved |
| 2 · Ideas and recommendations | Destination starter packs; Places as an ideas board; pasted links, bulk text entry, categories, shortlist, priorities, source and reason to visit, city/neighborhood and booking/weather flags | Start a Brazil or Morocco trip and immediately find relevant ideas. Add, dismiss, edit, move to a day and undo. Ideas survive offline reload and sync |
| 3 · Local catalogue | Grow from 18 to roughly 35–50 useful templates across 15–20 destinations; group by length and interests, review in batches | Rio/Ilha Grande, Morocco, Spain, Mexico, Greece, Colombia, South Korea and Indonesia among candidate additions. Include weekend, week, long trip, food, nightlife, beach, photography, adventure, road/rail and slower itineraries |
| 4 · Maps and scheduling | Geographic markers when coordinates are known; fit markers by city/day; list/marker selection; links to navigation; map loading, failure and offline fallback; draft scheduling from the shortlist | Distinct stops within Rio appear independently, map works for imported as well as new trips. Unknown locations remain visible in a list. Proposals respect weekdays, travel blocks, weather-sensitive activities and locked bookings |
| 5 · Optional AI | Authenticated server adapter, generation and extraction with explicit user action, schema validation and preview, source-aware suggestions, quotas and kill switch | Draft from interest text; add suggested ideas to an existing trip; review changes before applying; no fabricated bookings or verification claims; no provider required to browse or edit |

Start phases 1 and 2 together, with the Brazil starter pack as the first test case. Include a clear geographic map slice in the same personal-use release if the provider is ready. Complete representative catalogue routes in parallel with the planner model. AI integration follows once the ideas and draft contract is stable.

## The new trip flow

1. Where to? Search/select a destination or type one freely. Pick a start date from the Atlas calendar or leave flexible. Select duration and optional interests/budget/pace.
2. Open your trip workspace with illustrated destination art, suggested activities, an Ideas counter, and a clear Add ideas action. Three ways to add ideas: browse recommendations, paste a link, or paste a list. Support source fragments or descriptions copied from TikTok/Instagram/web pages. Keep pasted links even when content cannot be accessed. Initial suggestion packs come from bundled data.
3. Review experience cards containing a name, specific appeal, neighborhood, category, recommended duration, best time/day where verified, reservation/weather flag, map link and source. Save as Must do, Interested or Maybe; dismiss freely.
4. Select Plan my days. Propose geographic clusters, daily morning/afternoon/evening blocks, transfers, downtime and unscheduled leftovers. Explain date/booking conflicts. Let the user add, drag, reorder and lock any entry.
5. Use the existing Plan, Places, Map and Today surfaces for travel. Reuse the existing day-0 concept for unscheduled ideas. Keep ideas and finished trips private and local-first.

An unfamiliar destination should still have an active capture interface, with suggested search topics and an optional AI discovery action when enabled. Never seed unrelated generic attractions just because the catalogue lacks a match.

## Content and storage

Extend the existing Entry/Route model with optional structured idea metadata (category, priority, rationale, location, coordinates with provenance, source links, weekday/weather/booking constraints). Give published templates explicit grouped days and multiple entries per day. Keep stable IDs, date/time semantics, existing imported items, route-night calculations, sharing, export/restore and offline saves compatible. Review integrity guards in the database and the sync function before releasing any new fields.

Separate a source-backed local destination guide from reusable itineraries. The same 30 Rio experience records could power a weekend, social/beach week and Rio plus island escape without duplicate editorial work or duplicate facts. Add consistent destination-specific illustrated artwork rather than applying another country's image. Review every published template for pacing, season, geography, operational claims and attribution.

## Time zones and maps

Toronto is the default preference for new plans and account display. Destination-local times are used for attraction opening hours, events, bookings and itinerary day boundaries. Preserve imported time zones and explicitly label local times where they differ. Treat dates as calendar dates, with no UTC conversion that shifts a date.

Mapbox is the preferred geographic provider to evaluate because the owner already has access. Keep the map token origin-restricted, check account usage and cost controls in COSTS.md, mount the interactive map on deliberate use and retain a route/list fallback; no tile prefetch or general geocoding on every keystroke. Store independently sourced coordinates where permitted or user-entered coordinates. Test missing coordinates, one city, multiple countries, repeat city, saved imports, phone, dark mode and provider timeout. Schematics remain an attractive route visualization.

## AI approach

Google's Gemini Developer API publishes an eligible free inference tier and schema-constrained output. A separate Atlas-only unbilled project is a candidate for a small development pilot, after verifying available models, project quotas, terms (including permitted audience/use), and privacy acceptance. Free-tier content may be used for product improvement. Current pricing separates search grounding from basic inference; plan for no live search tools in the initial free pilot. See [pricing](https://aistudio.google.com/docs/pricing), [billing](https://aistudio.google.com/docs/billing), [structured outputs](https://aistudio.google.com/docs/structured-output) and [terms](https://aistudio.google.com/docs/terms). Recheck immediately before activation.

Use one server-side provider adapter with a tested local fixture fallback. Only send the destination, approximate duration, categories and deliberately supplied non-sensitive ideas. Exact private travel dates, bookings, accounts, tickets and private notes stay with Atlas. Dates and pre-existing locked plans are applied by local scheduling logic. The model returns structured idea candidates and proposed day groupings; render them using Atlas' own styles rather than model-generated pages. Suggested facts and source status are visible, and the user confirms the draft before it changes their plan.

Pilot with 2 explicit drafts per user per day, 30 total per month, strict input/output limits, duplicate request suppression and independent off switch. No automatic paid retries. If provider terms or costs are unsuitable, keep the local workflow and evaluate a locally hosted model separately. Treat travel research as a separate capability from draft generation; vetted sources, user links and optional approved search can supply evidence. A model suggestion alone is insufficient evidence of current hours, events, prices or safety.

## Release checks

- Verify existing private library, shared trips, backups and offline behavior with synthetic tests and no personal data changes.
- Exercise creation, capture, review, schedule, edit, calendar keyboard control, and map fallback on desktop and phone in both themes.
- Run a complete Brazil example and a Morocco example without AI, then repeat with fixture AI responses, malformed responses and unavailable provider.
- Reconcile map/AI usage before enabling any externally metered operation. Separate Atlas from photography credentials and data.
- Keep personal examples private. Public Brazil templates use independently curated generic example content.


## Local implementation checkpoint

The pilot adds Brazil and Morocco starter guides, 35 total catalogue templates (17 additional editorial drafts), a shared calendar, shortlist priorities, bulk link capture, reviewable day proposals and a geographic map tab. The map renders locally using Natural Earth public-domain 1:50m land, a regional Rio 1:10m extract, and populated-place locations ([source and terms](https://www.naturalearthdata.com/about/terms-of-use/)). Place markers are approximate. City matches are explicitly city-level; unidentified addresses remain available through external navigation links and can be edited to include coordinates. This is a regional overview and does not provide street-level routing. No Mapbox key, AI service or paid usage is enabled.

The optional idea metadata is checked by the client and a new Atlas-only migration. Apply and verify the migration on the designated Atlas host before deploying this change to production. The local preview and test fixtures do not modify the private live library.
