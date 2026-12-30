# Atlas · Plan ahead or decide as you go

29 December 2026 · Implementation proposal based on the approved Journey prototype. This document takes precedence for the planning flow where NEXT-RELEASE.md differs. Keep that roadmap’s existing capture, calendar, catalogue and offline work. No production changes are part of this handoff.

## One trip with two starting points

Ask **How would you like to start?** after the destination, dates or duration, and stays. Present both choices together. Either can be used on any day of the same trip.

| Choice | What happens on creation | What happens later |
| --- | --- | --- |
| **Decide as I go** · Save places and choose each day | Open Places → Discover with the first stay selected. A blank trip has open days. For a template, put suggested activities in the shortlist, preserving actual commitments. | Browse at leisure, assign something early, open Today or plan the whole trip at any time. |
| **Plan day by day** · Build my itinerary now | Open Plan on day one. A blank trip starts with an editable day and Choose from Places. A template keeps its existing customized itinerary. | Manually schedule every day, set precise times, lock bookings, or preview a draft from saved ideas. Leave gaps whenever desired. |

Default to flexible on a new blank trip and planned on an existing route’s Customize screen. No permanent mode field, conversion, second trip or migration of existing plans. Never clear days when changing screens. Existing trips open as before. A fully scheduled day puts its timeline, tickets and directions first. Offer optional ideas without displacing the schedule.

## Navigation and screen behaviour

Keep the current header and mobile navigation in src/main.tsx. Journey’s four prototype tabs describe steps, not replacement global navigation.

| Atlas surface | Integration |
| --- | --- |
| Explore, route preview, Surprise and draft routes | Keep route discovery, Customize, pace, locked stays, interests and review. Show what will be scheduled versus saved before creation. Global Saved remains bookmarked routes. |
| My trips and New trip | Keep existing cards, import, backup, recovery and active trip entry. New trip supports free-form destinations, optional dates, the shared calendar, local zone and editable stays. Pick a starting neighbourhood per stay if known. Let people enter a real booking from Plan or the add menu. No sample bookings in real trips. |
| Places at /trips/:id/places | Use Discover, Saved places and Add ideas within Places. Scope to a stay or all stops. Preserve search, filters, paste links/lists, manual entry, notes, source, editing, priority and photo credits. Keep capture usable without a matching guide. Saved shows scheduled status and links to the day. Include View trip and Plan my days. |
| Plan at /trips/:id | Trip overview shows dates, stays, fixed commitments and open days. Day by day preserves the full editor, precise times, manual ordering, completion, undo, tickets and replan. Each open interval offers Choose from Places. Keep existing day query links working. |
| Today at /trips/:id/today | Open the current destination-local day. Show next commitment, tickets, directions, free time and relevant saved places first. Offer other ideas separately. Full day returns to the same day in Plan. Outside the trip dates use a labelled day preview. |
| Map at /trips/:id/map | Distinguish unscheduled, planned and completed places using labels and symbols. Use the same place detail and assignment actions. Keep approximate location labels, list fallback, clustering and external directions. |
| Mobile plus | Preserve quick add to the current day and offer Save idea and Add booking. Carry the current day, interval and stay through detail, back navigation and undo. |

### Place previews

Use the Illustrated Atlas identity, existing Brazil artwork, Onest and Unbounded, cobalt actions, transit lines, real photography and Lucide icons. Use the existing light and night tokens. Compare the desktop split view and phone layout against Journey. Avoid one giant new stylesheet or copying the prototype’s DOM and data.

- Photo, bookmark, name and neighbourhood first. Show four icon and text pairs below, in two columns when space allows. Use a category-specific symbol, a labelled flag for Must do / Interested / Maybe, a clock for visit duration, and a walking, driving or boat symbol for the estimated journey. On narrow cards stack the facts without clipping.
- Label the origin once above results, e.g. **Travel from Ipanema**. Allow a day override without changing the whole stay. In detail distinguish the estimate from that area from the actual next leg on the proposed route. Explain onward travel and available time before committing.
- A flag opens explicit choices. An editorial suggestion is separate from the traveller’s choice. Selecting a priority saves once. Never silently replace manual priorities. Bookmarking is independent of scheduling. Removing a bookmark cannot delete a scheduled visit. Returning a flexible visit to Saved retains its notes, links and identity.
- Keep icon buttons named, keyboard accessible and touch friendly. Use visible text in addition to colour. Restore focus and scroll on closing details. Preserve reduced motion, responsive text and photo attribution.

## Implementation order

### 1. Establish compatibility and day rules

Start from the current working tree at the repository root. Record the baseline diff, including untracked files, and baseline tests. Preserve the local discovery pilot. Review src/domain.ts, src/guides.ts, src/transfer.ts, src/merge.ts, src/store.ts, src/cloud.tsx, sharing, restore and the Atlas SQL validators together.

- Reuse Trip.stops and dayList. Atlas stores nights and adds one final day. Four Rio days plus three Ilha Grande days means four and two nights. Never persist a day count as nights. Test single-day trips, repeated cities, changed dates and shortened stays. Reuse stop locks and existing replan protections.
- Reuse Entry.id and idea.guideId where present. Day 0 means unscheduled, positive days mean assigned. Keep an explicit optional bookmark state for scheduled places when needed. Default legacy day-zero ideas to saved. Guide identity prevents accidental double saves. Permit deliberate repeat visits with separate IDs. Use the existing fixed rule for timed, locked and completed entries. A time alone does not imply a confirmed booking.
- Add only necessary optional data, e.g. a stay origin, sparse day overrides, numeric visit or booking duration and a flexible entry’s next fixed entry ID. Keep estimates derived. Use explicit units, validate references within the same day, reject malformed values, and handle removed anchors by preserving the activity for review. Preserve existing time zones and calendar dates. No automatic rewrite on read.
- Update strict import and SQL field allowlists together. Review the pending ideas migration before adding a later Atlas-only migration. Verify old backups, older clients, offline conflict copies, export and restore, sharing redaction, ticket keys, undo and sync. Prevent stale clients from silently stripping fields. Test with isolated synthetic libraries and local database fixtures.

### 2. Build creation and discovery

Extend NewTrip in src/plan.tsx and Customize in src/discover.tsx through shared creation logic. Preserve createTrip’s existing planned output. For flexible template starts, move only proposed untimed, unprotected items to day zero. Keep date-free trips useful with Day 1 labels. Preserve the current custom calendar and zone defaults.

Refactor src/ideas.tsx into reusable cards, detail, filters, capture and assignment components shared by Places, Plan, Map and Today. Reuse src/experience-photos.tsx and src/guides.ts. Match the correct stay using explicit city associations, not just the country or neighbourhood cluster. A missing match should expose manual capture and unassigned ideas. Keep source URLs safe and accessible. Verify real guide coverage for each stay.

### 3. Implement one shared timeline and fit calculation

Build and unit-test pure TypeScript functions before wiring the UI. src/domain.ts currently puts untimed entries after timed ones. For an explicitly chosen gap, keep flexible entries in user order immediately before their next fixed anchor. Leave unplaced untimed legacy entries in their original order. Use the same sequence for Plan, Today, Map and draft previews. Never save an estimated arrival as Entry.time.

1. Build intervals around fixed bookings, transfers and existing timed entries. Start from the destination-local clock for today, or an explicit preview start for other days. Respect completion, known end times, day boundaries and explicit travel buffers. Do not count elapsed visits again.
2. Recompute the candidate route from the chosen origin or last completed stop through all remaining flexible stops to the next anchor. Subtract each journey and visit exactly once. Compare against the interval end. Recompute after origin, order, duration, date, completion or booking changes.
3. Distinguish fits, conflicts and unknown. A known conflict offers another interval or day. Never move a booking automatically. An unknown leg, unclear opening constraint or missing duration gets a review message and manual scheduling, never a fabricated zero or confident fit. Support days without an anchor without inventing a deadline.
4. Use a replaceable estimate source with travel mode, origin, destination and provenance. Start with user-entered estimates and reviewed local data where available. The prototype’s matrix and clock belong in tests only. Do not infer driving times from schematic coordinates. No new paid provider, background location or AI dependency.
5. Keep suggestDays as a separate, optional whole-trip draft. Enforce stay, weekday, transfer and fit constraints, preserve existing assignments, explain leftovers and preview changes before Apply. Allow cancel and undo. Manual day-by-day editing must work without guides, estimates or a draft.

### 4. Integrate and verify

Wire the shared model into src/plan.tsx, src/main.tsx and src/geographic-map.tsx. Keep the existing local-first update path and trip identity. Check scripts/shell.mjs for offline coverage and cache growth. Run npm test, npm run build, then npm run e2e against the fresh build. Use the configured Chromium desktop, 390px WebKit and 320px compact projects. Review day and night screenshots and keyboard navigation. Check offline reload with a production build, including tickets and saved places.

| Acceptance scenario | Required outcome |
| --- | --- |
| Flexible Brazil | Create seven days across two stays. Save Parque Lage, Bar Urca and Ipanema Beach, change priority, reopen and confirm nothing was auto-scheduled. Pick two on day two. |
| Deterministic timing fixture | 11 AM to 4 PM is 300 minutes. Travel 15 + visit 90 + travel 25 + visit 60 + onward 5 leaves **105 minutes**. Keep Sugarloaf at 4 PM. A two-hour addition cannot fit. Test exact fit, one minute over, missing leg and a changed origin. |
| Fully planned | Create a blank trip and schedule every day manually. Customize a route and retain its planned sequence. Verify exact times, locks, tickets, draft cancellation, replan and undo. No forced shortlist step. |
| Mixed trip | Add an untimed lunch before a booking, move it to tomorrow, return it to Saved and undo. Verify identity, priority, note and agreement across all views. Changing tabs never moves anything. |
| Coverage | Try Morocco, an unknown destination, no dates, a return to the same city, a midnight zone boundary, two appointments, a completed stop and an island transfer. No unrelated suggestions or invented estimates. |
| Existing data | Round-trip synthetic legacy and current exports. Verify validators, offline edits, conflict handling, sharing, recovery and a cached old shell. No migration of personal trips for testing. |

### 5. Release separately

Deliver a local working preview, paired screenshots, test results and a migration/rollback note. Before any later rollout, verify compatibility on an isolated Atlas database, deploy compatible validation before new writers, and confirm old cached clients cannot lose data. Roll back new writes first and retain readers for existing fields. Do not revert validators over populated records. Keep production data, accounts and other projects untouched during this build.
