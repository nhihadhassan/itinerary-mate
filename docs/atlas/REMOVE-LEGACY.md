# Plan: remove Itinerary Mate, leave only Atlas

Written 29 December 2026. **Steps 0 and 2 are done, and the old address now redirects to Atlas. Steps 1 and 4 and the rest of 3 are partly or wholly to do.** Data from one Mac's Chrome was exported and restored into a local Atlas copy. Record of the old app: [ITINERARY-MATE.md](../legacy/ITINERARY-MATE.md).

## Why work keeps landing on the old site

1. GitHub's default branch, `main`, contains only the old app. Atlas is on `atlas/illustrated-pilot`, never merged. New chats and worktrees start from `main`.
2. On the Atlas branch the old app still sits at the repository root, with Atlas in a subfolder.
3. The Vercel project `itinerary-mate` builds every pushed branch from the root, so preview links for Atlas branches show the **old** app.
4. `README.md`, `PRODUCT.md`, `DESIGN.md`, `.claude/launch.json` and the GitHub description all describe or start the old app.

## Order matters

- **Save the old data before touching the old address.** Once `itinerary-mate.vercel.app` redirects, its saved browser data can no longer be read by the export script.
- **Disconnect the old Vercel project from GitHub before changing `main`.** Otherwise it rebuilds from the new `main`. Atlas's page redirects any `*.vercel.app` address, which would cut off the old data early.

## Step 0 · Stop the confusion (small, reversible)

- [x] Add `CLAUDE.md` at the root: Atlas in `atlas/` is the only product; never audit or change the old app; live site is atlas.nhihadhassan.ca.
- [x] Put the same notice at the top of `README.md`.
- [x] Point `.claude/launch.json` at Atlas (local file, not in Git).
- Pull request 7 (old-site audit) was merged on 29 December, after the tag, and was not deployed. Its changes are only in Git history (commit 87cf64d). Its findings still need re-checking in Atlas.

## Step 1 · Protect your data (owner)

- [ ] In every browser and phone that used the old site, run `scripts/legacy-export.js` and keep the file somewhere private. The script covers all four storage keys.
- [ ] Compare costs and expenses with the old app, and save the Portugal journal and ledger (Journal → Export) and each trip's CSV. Atlas does not show costs.
- [ ] Restore an Atlas export into an empty browser profile and check the three trips (open item in [OWNER-CHECKS.md](OWNER-CHECKS.md)).

## Step 2 · Make Atlas the repository

- [x] In Vercel, disconnect `itinerary-mate` from GitHub. The current old site stays up. Done differently: the old Vercel project's Ignored Build Step is set to `exit 0` (undo by clearing it)
- [x] Tag the last old version: `legacy-itinerary-mate-final` on `main`.
- [x] Move `atlas/` to the repository root, on a branch from `atlas/illustrated-pilot`.
- [x] Delete the old `src/`, `public/`, `index.html`, `scripts/`, `vite.config.ts`, `tsconfig*.json`, `vercel.json`, `package.json`, pnpm files, `.env.example`.
- [x] Delete `PRODUCT.md`, `DESIGN.md`, `docs/easyItinerary-reference.md`, `docs/portugal-2026-actual-trip.md`. Keep `LICENSE` and the legacy record.
- [x] Write a new `README.md`.
- [x] Fix paths that mention `atlas/` in the docs, `.gitignore` and `CLAUDE.md`.
- [x] **Keep** the importer in `transfer.ts` and `legacy-export.js` until Step 3 is done and the data is confirmed.
- [x] Run `npm ci`, `npm test`, `npm run build`, `npm run e2e`. Check the deploy still uploads only the built files to the `atlas` project.
- [x] Open a pull request into `main` and merge it.

## Step 3 · Retire the old website

Choose one:

| Option | Result | Trade-off |
|---|---|---|
| **A. Redirect to Atlas (recommended)** | Old links land on Atlas and the name stays yours | One tiny Vercel project remains |
| B. Delete the Vercel project | Nothing left | Permanent. Old links break and the name can be claimed by someone else |

For option A, deploy only a redirect plus a replacement `/sw.js` that clears the old cache and unregisters itself. Serve `/sw.js` directly, not redirected. Without it, an installed copy of the old app can keep opening offline.

- [x] Deploy the redirect (or delete the project). Done 29 December (option A), deployment `dpl_6bAvKjNzH4vg2vrf61hAgQPhyonL`, a temporary (307) redirect plus a self-removing `/sw.js`. To undo, promote the last old build, `dpl_Gi364sJKHwbuPuuHphSMeUy4JmLE`, in Vercel. Saved browser data on the old address is not erased, only unreachable while the redirect is up.
- [ ] Delete old preview and production deployments, so no old copy stays reachable.
- [ ] Remove the old home-screen icon from your devices.

## Step 4 · Tidy up

- [x] GitHub: new description and homepage. Optionally rename the repository to `atlas`.
- [x] Close the Dependabot pull requests 4 and 5 (old app only).
- [ ] Delete merged and old-app branches and unused worktrees. Check each for uncommitted work first; `laughing-brattain-799e85` had one changed file on 29 December.
- [ ] Move the private PDFs in the local `docs/` folder and `easyItinerary-reference/` out of the project. They are not in Git, so do not delete them without a copy.
- [ ] Later, once you no longer need old imports, remove the legacy importer and its tests.

## Privacy: needs your decision

The repository is **public** and the old app was built around real trip records. Review what should not be public. Deleting files does not remove them from Git history. Making the repository private is the quickest fix. Rewriting history is the thorough one, and is destructive.

## Done when

- `main` contains only Atlas, and a fresh clone has no old app.
- `itinerary-mate.vercel.app` no longer serves the old app.
- A new chat asked to "audit the site" audits Atlas.
