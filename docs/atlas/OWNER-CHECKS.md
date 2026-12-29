# Atlas · Checks only the owner can do

In order. Tick each one, and note anything that looks wrong.

## 1. Your real trips (A0, A8) · imported 2026-12-29
Japan, Peru and Portugal (158 entries) are imported and confirmed on the phone. An export read back with all entries identical.

Still open:
1. Compare planned costs and expenses with the old app. Atlas does not show them.
2. Restore an export into an empty library, for example a separate browser profile, and check the trips.
3. If another browser or device holds a different copy of the old app, export it with `atlas/scripts/legacy-export.js` and compare before retiring the old app. Importing does not merge trips with matching IDs.

Atlas imports activities only. Keep the old app and the export files.

## 2. Real phone (A2, A6)
1. Open https://atlas.nhihadhassan.ca, sign in and enable sync.
2. Add it to the home screen and open it from there.
3. Turn on airplane mode. Close and reopen Atlas, open a trip, add a stop and open a saved ticket.
4. Turn airplane mode off. Check the stop appears on your laptop.
5. Look at Explore and a trip in light and dark, then with VoiceOver on and with larger text.

## 3. Friend invite (A5)
1. Your friend signs in, opens Profile and sends you their Atlas ID. Approve it in the database (see [atlas/README.md](../../atlas/README.md)), then they enable sync.
2. Publish a shared copy of a test trip, enter the ID, choose Viewer and create the invitation.
3. Your friend accepts the code and saves the copy. Then revoke and check they can no longer load it.
4. Review who has a pilot membership and remove anyone you do not expect.

## 4. Before wider use (A3, A7, A9)
- Editorial: every sample route is unreviewed. Check places, seasons, transfer times and closures before calling one a recommendation. Italy, Morocco, Iceland, Thailand and Canada have no artwork of their own.
- Keep maps and AI off. Before enabling anything paid, check the provider's live limits against [COSTS.md](COSTS.md).
- Rehearse rollback: in Vercel, promote the previous Atlas deployment, confirm it loads, then promote the current one again.
- Do a fresh install on the final domain.
