# Atlas · Cost safeguards and operating plan

**Pilot update, 2026-12-29** — [Current deployment and limits](BUILD.md) take precedence over the original proposals below. Atlas has a dedicated Clerk development app and uses only the private atlas schema and atlas-sync Edge Function on rachel-tracker. The photography project is excluded. No new database instance or optional paid services were provisioned.

[PRD](README.md) · [Architecture](ARCHITECTURE.md) · [Launch checks](PLAN.md)

**Target — US$0 incremental monthly cost during personal use.** This excludes subscriptions already being paid. It is a design target, not a guarantee. No account balances, plan assignments, billing dates, existing workloads or dashboards were verified or changed. The figures below are public reference points checked on 29 December 2026. Recheck before provisioning and at each plan change. Never assume the whole account allowance belongs to Atlas.

## Recommended starting configuration

Build and run locally with fixture providers. For the friends pilot, deploy a static catalogue with bundled artwork and authenticated sync after verifying capacity. Use an existing suitable database only if isolation is proven. Start with **no paid AI, no live Mapbox requests, no new database instance, no background generation and no automatic plan upgrades**. Enable each optional integration independently. If an included allowance cannot be enforced safely, leave that feature local or disabled. Before any recurring charge, present the incremental USD estimate and alternative to Nhihad.

| Service | Published reference and scope | Proposed Atlas ceiling per provider cycle and fallback |
|---|---|---|
| Vercel | [Hobby limits](https://vercel.com/docs/plans/hobby) show 100 GB fast transfer, 10 GB origin transfer and 1M CDN requests. Verify actual team plan, function duration, CPU, build and request meters separately. | Aim ≤2 GB transfer, 250 MB origin transfer, 50k CDN requests, 15k function calls, 30 production builds. Static hashed assets, no SSR browsing, no runtime image transforms, no per-keystroke functions. Shed optional API work first. |
| Clerk | [Pricing](https://clerk.com/pricing) shows 50k monthly retained users per Free app. Other features and communication channels have separate terms. | Allowlist 20 pilot accounts, 5 invitations per owner per day. No SMS, paid organization features or open registration. Keep public browsing independent of auth. |
| Supabase Pro | [Pricing](https://supabase.com/pricing) includes $10 monthly compute credit covering one Micro equivalent, 8 GB disk per project and 250 GB egress allowance. [Spend cap](https://supabase.com/docs/guides/platform/cost-control) excludes compute. | Budget ≤200 MB incremental DB data, 1 GB egress, 20 third-party users. No new paid project by default. A further always-on Micro is roughly $10/month if credits are consumed. No paid branches, PITR add-on or automatic scaling changes in this plan. |
| Mapbox | [Pricing](https://www.mapbox.com/pricing) lists 50k GL JS web loads and 100k Directions requests monthly in their respective free bands. [GL JS usage](https://docs.mapbox.com/mapbox-gl-js/guides/pricing/) counts map initialization. | Initially zero. Once verified, ≤500 map loads and ≤300 Directions calls, additionally 5 loads and 3 directions per user per day. Search, geocoding, matrix, static tiles and other services separately disabled. Route diagram, copy address and external navigation remain available. |
| Cloudflare R2 | [Standard pricing](https://developers.cloudflare.com/r2/pricing/) includes 10 GB-month, 1M Class A and 10M Class B monthly. Free R2 egress does not remove operation or other platform costs. | Start at zero until verified. Then ≤500 MB live data, ≤0.5 GB-month, 2k Class A and 10k Class B. Private tickets ≤3 MB each, 25 MB/user. Reject oversized uploads and offer external booking links. |
| AI | Provider, model, retention terms, rates and credits undecided. A chat subscription is not an API allocation. | **$0 and zero live requests** until a funded or verifiably free allocation is approved. Curated matching and deterministic customization still work. No generation on open, edit, spin, scroll or reconnect. |

These are low pilot ceilings and alert thresholds, not provider-enforced hard caps. Measure static traffic separately from functions. Reconcile the account totals for all services including other apps, preview environments, retries, backups, logs and outbound bandwidth.

### Database decision before cloud work

1. Verify project, region, plan, credit utilization, remaining disk and compatibility with Clerk. Adding a trusted issuer can affect existing applications. Audit existing grants, anonymous and authenticated policies, functions and all other exposed schemas. Test other app tokens in Atlas and Atlas tokens in other apps with isolated synthetic fixtures.
2. Reuse capacity only when boundaries work both ways, retain separate migration history and rehearse independent restore. A schema name alone does not provide isolation. Do not weaken or change another app to make this fit.
3. If proof fails, keep the local build. Compare an eligible isolated free environment against an explicitly approved additional project. Document any sleep, recovery and availability constraints before choosing. Never launch a billable project automatically.

## Enforcement design

Use per-provider flags and counters in the database, checked by the server. Optional work defaults off on missing configuration. Store cycle start, reset date in provider time, verified allowance, total observed usage, observation timestamp, Atlas allocations, requests in flight and audit reason. Never accept balances, prices or authorization from the client.

- On each verified provider snapshot compute **available = max(0, 80% of included quota − total observed usage − outstanding reservations − conservative estimate of unreported usage across apps)**. For counts round down. The remaining Atlas allowance is the smaller of available and unused Atlas ceiling. Count each unit once. Track storage in bytes and GB-month independently. No borrowing from a different meter.
- Warn at 50% of the Atlas ceiling, throttle at 75%, deny new optional calls at 90% or sooner if the shared margin runs out. At 80% of a shared provider meter stop optional calls for that meter. Limit essential writes separately with reserved headroom. Keep offline edits exportable even in a full outage.
- Observations older than 24 hours, missing prices, unavailable counters, unknown cycle boundaries or an unverified reset disable optional use. Start with manual snapshot registration by the owner. Automate only with a supported read-only usage feed, within its own request budget. A billing delay or sudden traffic in another app can still cause overage.
- Authenticate and validate before reserving. Use an atomic conditional transaction for global, project and user limits, estimated maximum units and unique request ID. On success record measured units. On timeout, count worst case until reconciled. A replay returns the prior result, never a second paid call. No automatic paid retries. Test 20 parallel calls with one unit remaining.
- Flags for live maps, directions, geocoding, AI, ticket uploads, optional photography and collaboration polling can be switched off separately, with server-side denial. Client switches are convenience only. Keep the last good plan readable. No financial or provider secrets in browser storage.

### Limits that application counters cannot guarantee

- Public Mapbox tokens and static hosting requests may bypass application counters. Use separate least-privilege tokens by environment, restrict production origins, disable preview access and rotate or revoke on anomalies. Only mount an interactive map on deliberate user request. Reuse one instance across selection and theme changes and tear down when hidden long-term. Monitor actual billable loads, including long sessions. No tile prefetch, scraping, offline caching or persistent provider data without explicit rights. If zero exposure is required, use only original route graphics and external navigation.
- Configure provider alerts where available. [Vercel spend management](https://vercel.com/docs/spend-management) documents delayed evaluation, opt-in pause behaviour and remaining preview traffic. Prefer Atlas-specific controls where supported. Never pause a shared team to contain this app. A provider pause can cut off sync, so test local recovery before relying on it.
- Keep private R2 access gated. Budget upload bytes before accepting, validate actual content, clean abandoned uploads and bound download grants. A signed URL may be reused until expiry. Do not assume one grant equals one read. Use an authenticated bounded streaming endpoint if strict per-read enforcement is required and include its transfer cost. No public ticket URLs or unbounded bucket listing.
- AI activation requires approved privacy terms, a pinned model and price version, explicit monthly dollar cap and preferably upstream prepaid or hard-stop controls. Proposed additional maxima after approval: 2 drafts/user/day, 30 total/month, 1,500 input and 2,500 output tokens per call including instructions and schema within the input limit. Reserve worst-case token and tool charges. Disable billable tools. Missing rate or unbounded cost means deny. A request cap alone cannot enforce dollars.

## Worked pilot estimate

Assumptions for planning, not a forecast of current usage. Ten people × six sessions/month × one live map and two explicit route lookups would mean **60 map loads and 120 Directions calls**. At 3 MB transferred per session that is 180 MB, before bots, deployments and previews. At 20 private sync operations per session that is 1,200 operations. Ten people × five 2 MB tickets is 100 MB live storage. Ten times those traffic levels would exceed Atlas map and routing ceilings, so use the offline-friendly fallback. Even the small scenario can exceed a shared allowance if other apps have consumed it.

## Operator checklist and incident response

Before enabling a service, fill in a row in the operating record below for each billable meter. Record dates and totals, never credentials. Owner is Nhihad or an explicitly assigned operator. Review daily while optional services are enabled, weekly for static assets and before any release or marketing push.

| Meter | Provider cycle / as of | Shared used / included | Atlas allocation / reserved | Alert verified | Switch and fallback tested | Decision |
|---|---|---|---|---|---|---|
| Hosting and builds | Unknown | Unknown | Pending | — | — | Local only |
| Identity and DB | Unknown | Unknown | Pending | — | — | Local only |
| Maps and Directions | Unknown | Unknown | 0 | — | — | Off |
| R2 storage and operations | Unknown | Unknown | 0 | — | — | Off |
| AI tokens and dollars | Unknown | Unknown | 0 | — | — | Off |

On surprise usage, disable affected calls, block new grants, revoke the specific Atlas credential if needed and investigate previews, retries, bots and provider logs. Preserve pending sync and access to exports. Reconcile delayed usage and document the cause, remaining exposure and corrective test. Restore at low limits only after a fresh reading. Before commercialization, reassess plan eligibility, map and photo licensing, data processing, model retention and unit economics. No commercial launch assumption is built into this budget.
