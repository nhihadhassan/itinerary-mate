# Itinerary Mate: record of the old app

> **Retired design. Do not audit, fix or extend it.** The current product is **Atlas** ([atlas.nhihadhassan.ca](https://atlas.nhihadhassan.ca), code at the repository root). This file only records what the old app did.

Taken on 29 December 2026 from `main` at `4937661`, the version live at `itinerary-mate.vercel.app`. Fixes in the unmerged pull request 7 are not included.

## At a glance

| Item | Detail |
|---|---|
| Purpose | Personal, local-first workspace to plan, carry and review three trips |
| Live address | https://itinerary-mate.vercel.app |
| Repository | github.com/nhihadhassan/itinerary-mate (public, MIT licence) |
| Hosting | Vercel project `itinerary-mate`, connected to the GitHub repository |
| Accounts, server, database | None. Everything stayed in the browser |
| Analytics, AI services, paid APIs | None |

## Trips it shipped with

| Trip | Dates (2026) | Local currency | Contents |
|---|---|---|---|
| Japan | 1–30 September | JPY, compared in CAD | Hokkaido and Kyushu branches, stay areas, budget ranges |
| Peru | 11–26 July | PEN, compared in CAD | Wanderlog import: 55 dated cards, 4 flights, 10 lodging blocks, 2 train/transit blocks, 19 expenses, 16 daily route summaries |
| Portugal (Plan) | 8–24 June | EUR, compared in CAD | 17 days, booked flights and lodging, route timings, region calendar |
| Portugal (Actual) | 8–24 June | CAD and EUR | 57 visit records, 103 expenses, CA$4,563.76 total, travel journal |

Also built in: 36 Japan place ideas (`japanExplore.ts`) and 19 future-trip ideas (`discoveryPlaces.ts`) for 6–24 June or 1–12 September.

## Features

### Navigation
- Trip switcher for the three trips.
- Views: **Today, Plan, Explore, Budget, Map, More**. Peru and Portugal Plan add **Calendar**. Portugal Actual adds **Journal**.
- Portugal Plan / Actual switch. Japan Hokkaido / Kyushu switch.
- A separate URL for each trip and view, plus a custom 404 page.

### Today (overview)
- Trip header, route strip by region, next anchor items.
- Photo slideshow (Wikimedia Commons), destination map, compact region calendar.
- Flights, stays, transfers and attachment placeholders.
- Route warnings and a per-trip checklist with add, complete, restore and delete.

### Planning
- Day-by-day timeline with a day selector and pacing labels: Light, Balanced, Full, Too packed.
- Add, edit, delete and drag to reorder cards. Add a rest day. Reset a trip to its built-in data.
- Card fields: title, description, category, address, map query, coordinates, times, duration, travel time, cost, booking status and reference, notes, image URL and credit.
- Search places, notes and addresses. Filter by category, city and day.
- Categories: Must See, Non-Negotiable, Nice To Have, Extra, Flight, Hotel, Food, Transit, Note.
- Mark as booked or completed.

### Calendar
- Month view, date strip and region calendar.
- **Export to calendar file (`.ics`).**

### Explore
- Japan idea board with search and type and city filters. Add an idea to a chosen day.
- Travel-ideas board (`/explore`) with window, type and country filters.

### Budget
- CAD-first totals with low, mid and high estimates, by category and by day.
- Add an expense. Edit costs in place. Filter to missing costs, flights, hotels, food and so on.
- Editable exchange rate (planning estimates, not live rates).
- Portugal Actual: full expense ledger with search, city filter and category totals.

### Maps
- Interactive Leaflet maps with pins and day maps.
- Place search (Photon) with "add to day".
- "Open in Google Maps" links.
- Copy all rows, or **download CSV**, for use in map tools.

### Portugal Actual mode and journal
- Each stop marked visited, unconfirmed or skipped, with its evidence (expense, dated itinerary or manual).
- Bulk "mark all visited".
- Journal in five chapters, with copy and Markdown download.

### More
- "Trip helper": local rules only (lighter day, rain swaps, cheaper options). No AI.
- Paste-in preview for Wanderlog or Google Doc text (preview only).
- JSON backup export and restore, one trip at a time.

### Look, access and offline
- Light and dark themes.
- Phone and desktop layouts, 44px touch targets, visible focus, reduced-motion support.
- Installable web app (manifest and service worker) with basic offline use.

### Search and sharing metadata
- Per-route titles, descriptions, canonical links, Open Graph and Twitter cards, JSON-LD, `sitemap.xml`, `robots.txt`, social image.

## Connectors and outside services

There were no account connectors. The app called or linked to these public services:

| Service | Used for | Key needed |
|---|---|---|
| CARTO Voyager tiles (OpenStreetMap data) | Map images | No |
| Photon (`photon.komoot.io`) | Place search | No |
| Wikimedia Commons | Photos | No |
| Google Maps links | Opening places in Google Maps | No |
| Vercel | Hosting and preview builds | Account |
| GitHub and Dependabot | Source and dependency alerts | Account |

Written but never called by the app: Nominatim (reverse geocoding), Overpass (place details), OSRM (route estimates) and the Google Maps URL parser in `lib/placeParsing.ts`. `VITE_GOOGLE_MAPS_API_KEY` in `.env.example` is left over and unused.

Data came in once, by hand, from Wanderlog PDFs and Google Docs. There was no live sync with either.

## Languages

**Interface:** English only (`lang="en"`). No translation system. Money and dates were formatted with `en-CA`, `ja-JP`, `es-PE` and `de-DE`.

**Code:** TypeScript and TSX, CSS, HTML, and a little JavaScript (service worker, check scripts).

## Built with

React 19, React Router 7, Vite 7, TypeScript 5, Leaflet, dnd-kit, lucide-react, pnpm.

## Where data lives

Browser `localStorage` on the `itinerary-mate.vercel.app` address only:

| Key | Holds |
|---|---|
| `itinerary-mate-v2` | Trips, edits, theme, exchange rate |
| `september-japan-planner-v1` | The earliest Japan planner |
| `itinerary-mate-checklists-v1` | Checklists |
| `itinerary-mate-portugal-mode-v1` | Plan or Actual choice |

The built-in trip data is in the source code. Edits made in the app exist **only** in each browser that made them.

## What Atlas does not have

Checked against `atlas/src` at `45364ed`. This is a record, not a to-do list.

- Budget, expense ledger, currency conversion
- Flights and hotels as their own records (imports keep them in a hidden archive)
- Calendar view and `.ics` export
- CSV export
- Checklists
- Interactive maps and place search (Atlas shows illustrated diagrams and Google Maps links)
- Travel journal and Actual-trip records
- Japan place ideas and the travel-ideas board

Atlas adds what the old app lacked: sign-in and private sync, offline tickets, shared copies, ready-made routes, Surprise Me, trip replanning and a travel-day view.
