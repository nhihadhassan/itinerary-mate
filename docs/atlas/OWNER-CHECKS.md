# Atlas · Checks only the owner can do

In order. Tick each one, and note anything that looks wrong.

## 1. Real trips (A0, A8) · reconciliation and restore verified 2026-12-29
Japan, Peru and Portugal (158 entries) are imported and confirmed on the phone. An export read back with all entries identical.

Reconciliation compared the original private exports with the Atlas export. All 158 activities in the three trips matched exactly. Planned costs and historical expenses matched across the available legacy backups. The Atlas export has the original archive, and the private production library matched the exported library checksum before and after the integrity migration. Restoring into fresh Chromium and WebKit contexts reproduced all plans, bookmarks and archive bytes. Chromium also reloaded the restored library offline. A synthetic WebKit trip reloaded, exposed its cached ticket and saved an edit with the HTTP server stopped.

Still open: confirm that no other old browser or phone holds unique records. Keep the private original exports. Atlas imports activities and retains the original archive locally. Profile provides an original archive download and ticket recovery. Costs, historical journals and attachment records remain in the archive.

## 2. Real phone (A2, A6)
1. Open https://atlas.nhihadhassan.ca, sign in and enable sync. The laptop already passed Sync now under the new production build. Close every old Atlas tab and reopen if the new Profile controls are missing.
2. Add it to the home screen and open it from there.
3. Turn on airplane mode. Close and reopen Atlas, open a trip, add a stop and open a saved ticket.
4. Turn airplane mode off. Check the stop appears on your laptop.
5. Look at Explore and a trip in light and dark, then with VoiceOver on and with larger text.

## 3. Friend invite (A5)
1. Your friend signs in, opens Profile and sends you their Atlas ID. Approve it in the database (see [README.md](../../README.md)), then they enable sync.
2. Publish a shared copy of a test trip, enter the ID, choose Viewer and create the invitation.
3. Your friend accepts the code and saves the copy. Then revoke and check they can no longer load it.
4. Review who has a pilot membership and remove anyone you do not expect.

## 4. Before wider use (A3, A7, A9)
- Editorial: every sample route is unreviewed. Check places, seasons, transfer times and closures before calling one a recommendation. Italy, Morocco, Iceland, Thailand and Canada have no artwork of their own.
- Keep maps and AI off. Before enabling anything paid, check the provider's live limits against [COSTS.md](COSTS.md).
- Rehearse rollback: in Vercel, promote the previous Atlas deployment, confirm it loads, then promote the current one again.
- Do a fresh install on the final domain.
