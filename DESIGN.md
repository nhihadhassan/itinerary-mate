# Atlas design system

Atlas combines illustrated destination scenes and a practical travel planner. The approved visual references and layout landmarks live in [docs/atlas/VISUAL.md](docs/atlas/VISUAL.md).

## Foundations

- Onest for readable tool labels, forms and body text. Unbounded for prominent headings and the wordmark.
- Use the CSS theme variables in `src/style.css`: `--ink`, `--bg`, `--paper`, `--blue`, `--muted`, `--line`, `--sky`, `--tint` and `--gap`. Destination artwork carries the richer color palette.
- Use outlined Lucide icons with text on consequential actions. Native buttons, links, selects and dialogs retain their semantics. Focus must remain visible. Status changes use live regions where appropriate.
- Desktop uses a split itinerary and map; phone layouts stack itinerary first. Maintain 44px minimum interaction targets and avoid horizontal page overflow.

## Shared itinerary presentation

`TripHero` provides the same stage, title and date treatment in every itinerary. `ItineraryGrid`, `OverviewMap` and `TripHighlights` are the presentation source for both guest and owner overview. The adaptive day preview matches the map's measured height, with a minimum of four days on narrow layouts. Owner travel details and traveller profile photos are private; the shared traveller strip uses the same avatar shape and colors with guest-safe initials.

`primary` and `outline` are action styles; `overview-note` is the information surface. `Sheet` is the existing native modal component. Guest activity details use labelled controls and a single day selector.

## Motion

Destination art uses the existing illustrations and small, separately animated motifs: Japan train and blossoms, Brazil boats and water, Peru condor, Portugal tram, Vietnam sailing craft, Slovenia swallows, Iceland aurora, Morocco wind, and variants for other supported countries. Motion is confined to scenic layers, finishes in under five seconds and is suppressed with reduced-motion preferences. Functional interaction transitions use short ease-out transforms and opacity. Keep decorative layers hidden from assistive technology.
