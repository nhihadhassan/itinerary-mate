# Atlas · Visual specification and acceptance

[PRD](README.md) · [Delivery plan](PLAN.md) · [Review record](REVIEW.md)

The nine PNGs in boards/ are the approved reference, preserved byte for byte. Keep them outside the application bundle. Run `shasum -a 256 -c SHA256SUMS` from this directory before review. Do not overwrite them when updating regression tests. Open each image at native size. The left panel is desktop, the right panel is phone. The seam is a presentation device.

## Layout targets derived from the artwork

The boards measure 1585 or 1586 × 992 pixels, with a divider near x=1203. Compare at approximately **1200 × 992** and **380 × 992** CSS pixels, DPR 1. These are reference views, not minimum device heights. The positions below are approximate image measurements. Match landmarks, hierarchy and optical size first, then test compact heights with real content.

| Reference | Desktop landmarks | Phone landmarks and adaptation |
|---|---|---|
| [01 Explore](boards/01-Explore.png) | 60px nav. Full bleed hero ends near y=504. Left headline wraps after “to”, search about 410×62, dice below. Fuji and train occupy right two thirds. Filter row above three edge-aligned landscape posters. | Recompose art below title and full-width search, train intact. Hero ends near y=494. Three compact filters, AI link, one full poster and peek of next above fixed nav. |
| [02 Japan](boards/02-Japan.png) | Banner ends near y=270, duration tabs plus Filters, photos start near y=366. Three columns, 16:9 crops and captions on page. | Banner to y=270, Duration and Filters, one column, full-width photos with bookmark inset. Preserve image subject when cropped. |
| [03 Preview](boards/03-Preview.png) | Banner to y=300, list 43% and route art 57%. Five aligned numbered dots, nights right aligned, actions below. | Illustration then short route map to y=450, then tabs and list. Sticky Save and Customize replace bottom nav. Keep the order readable without the map. |
| [04 Customize](boards/04-Customize.png) | Two near-equal columns. White form, one blush change summary with illustrated top. No panel around each question. | Thin illustration, back link, title, controls, impact summary and sticky Review changes. Keep primary action above keyboard when practical. |
| [05 Night](boards/05-Night.png) | Same geometry as 01. Midnight ground, warm moon, lit train, reflections, periwinkle controls. Preserve saturated poster art below. | Same stacking as 01. White search and light lettering. Night variants must retain recognizable silhouettes and legibility. |
| [06 Surprise](boards/06-Surprise-Me.png) | Landscape ends near y=600. Country, postal mark, plane and island form a single composition. Three connected stops on white, Explore first. | Landscape to y=540, route strip then full-width primary action and compact secondary row. Wrap long stops into a vertical route. |
| [07 AI](boards/07-AI-Planner.png) | Prompt and constraints left, one pale blue route sheet right. Prominent review action. Keep “AI draft” visible. | Editable prompt summary first, tram art, connected stops, retry and review above nav. Expand prompt in place. |
| [08 My trips](boards/08-My-Trips.png) | Inset Japan panorama from y≈200 to 560, countdown and Open plan left. Past trips and Dreaming tabs above two stamped posters. | Taller portrait composition, title and countdown above landscape. Horizontal past trip rail, partial next poster. Keep cloud state in header. |
| [09 Travel day](boards/09-Travel-Day.png) | Compact destination header, left departure and right local map approximately 43:57. Actions side by side, short Later today timeline. | Banner to y≈225, map to y≈440, departure, actions and timeline. On short screens shrink scenery and map first. Keep departure and both actions visible at 390×844. |

### Design tokens to calibrate on the first slice

- Bundle licensed Unbounded 800/900 for wordmark and display type, Onest 400/500/700 for labels, prose, dates and actions. Keep real text selectable. Use tabular times, tight display spacing and generous text line height. Start desktop hero at 84–96px, phone 44–52px, section headings 36–48 / 24–30px, items 22–30 / 18–22px, body 18–22 / 16–18px, metadata 14–18px. Fit with measured line breaks, never scale a whole screenshot.
- Palette starting points — white #FFFFFF, warm paper #FEFAF6, ink #08080C, action #182BFF, selection #E0E8FF, night #040718, night ink #FFF8E8, night accent #B1BEFF. Japan blush #FFD0BD, Peru saffron #FFCA26, Slovenia butter #FFF38B, Portugal sky #DBEEFF. Tune against boards and measured contrast. Destination colors belong in art, not arbitrary UI statuses.
- Spacing scale 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Desktop horizontal inset 28–40px, phone 16–20px. Poster corners 12–20px. Pills for filters and actions. Flat surfaces, minimal dividers, no repeated elevated boxes. Use one consistent outlined icon set and custom map logo. No emoji controls.
- Desktop ≥1024px, tablet 700–1023px and compact below 700px as starting rules. Tablet uses two-column galleries and stacks split pages when either pane gets too narrow. Above 1600px constrain reading width while continuing scenic backgrounds. Respect safe areas and reserve bottom navigation height. Single scroll owner on phone. No page-wide sideways scrolling. Provide visible focus and alternate controls for every gesture.
- Use 44×44px minimum action targets, normal text contrast ≥4.5:1, large text and essential UI ≥3:1. Validate contrast over the worst animation frame. Use solid backing or change crop. Test keyboard-only, 200% zoom, VoiceOver, screen reader announcements and no-color comprehension. Decorative art is hidden from assistive technology. Provide actual stop names in order beside route graphics.

## Asset and motion plan

Recreate original scenery as authored, separable layers. Do not crop complete UI images into production or flatten text into art. The generated photos, street geometry, letters inside stamps and tiny poster details are illustrative. Replace them with rights-cleared photographs, reviewed coordinates and legible custom decorative marks. Do not substitute generic stock cards or emoji when assets are late.

| Set | Required variants |
|---|---|
| Japan | Wide and portrait Fuji, track, blossoms, train, near and far hills, moon/sun, water, reflection and windows. Alternate Kyoto pagoda strip, six distinct licensed route photos |
| Peru | Yellow terrace panorama, train and bridge, crest, Andes day strip, custom stamp, station walk schematic and list |
| Portugal | Tram street, harbor, tile details and stamp. Wide poster and planner crop |
| Slovenia and Vietnam | Bled lake with boat, dotted flight path and stamp. Limestone islands and red sailboat |
| Generic | Coast, mountain, city and countryside palettes with safe text zones, common transit and skyline layers, static fallback for a never-seen destination |

Each scene manifest specifies art version, credit/license, viewBox, desktop and portrait focal anchors, title-safe bounds, palette, reduced-motion still and small fallback. Reuse shared elements, never stretch landscapes. Load only current scene and visible thumbnails first. Reserve intrinsic dimensions. Keep first frame useful without animation. No runtime image-generation calls.

| Interaction | Proposed timing and behavior |
|---|---|
| Theme | 450–650ms twilight, separate moving sun and moon, windows illuminate. No white flash |
| Scene | Train travels on track once for 4–5s, then rests. Occasional ambient motion only with pause control. Pause offscreen and on hidden tab |
| Open route | 220–320ms shared poster transition, then 450ms route stroke and staggered markers. Stop list usable immediately |
| Surprise Me | Brief globe turn, landscape reveal and stamp within 900ms. Decide result before motion. Repeated taps resolve once, no blocking interstitial |
| Edit | 150–220ms list reflow and path update. Focus follows moved stop. Undo visible and announced |

Prefer SVG paths and CSS transforms with opacity. Avoid per-frame layout and always-running canvas. Reduced motion shows final state immediately, with no automatic pan, twinkle, spin, parallax or route drawing. Never require motion to communicate completion.

## Fidelity gate

1. Start with Explore day and night, Preview and Travel day. These establish art, typography, transit line, map, controls and both shells. Do this before proliferating pages or wiring providers.
2. Pin browser version, DPR, locale, date, theme, loaded fonts, art versions, synthetic fixtures and static test clock. Render DOM and deterministic local map fixtures. Freeze motion at its intended resting pose. Capture the two references separately. Never compare the whole two-up board to a single browser.
3. For each panel place reference, actual and 50% opacity overlay side by side. Measure header, hero edge, title lines, illustration focal point, action position and first list row. Aim within 8px for aligned control edges, within 3% of viewport height for major section boundaries at reference size. Review all exceptions by eye. Artwork similarity, reading order, visual weight and discoverability matter even when dimensions pass.
4. Repeat at 320×568, 390×844, 430×932, 768×1024, 1024×768, 1440×900 and 1920×1080. Check long names, 30 days, no photos, large text, denied location, offline, empty, errors, slow assets and keyboard. Verify touch on iOS Safari and Android Chrome. Capture first, middle and last motion frames separately plus reduced motion.
5. Populate [review record](REVIEW.md). Stop on missing actions, clipping, unreadable text, wrong mode, broken navigation, wrong route or materially different illustration. Keep explicit notes for accessible or data-driven differences. Once accepted, store separate implementation screenshots as regression baselines. Flag changes above 0.5% differing pixels per stable region for review and review all critical changes regardless of percentage. No blanket masking or automatic baseline replacement. This threshold applies to stable browser captures, never to generated art vs live UI.
