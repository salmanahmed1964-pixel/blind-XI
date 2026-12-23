# Blind XI

A football blind auction for 2–4 managers. Build a starting XI in a host-selected formation from 90 players rated 81–99. Reveal up to three clues, bid in millions and compare your final XIs. Play head-to-head with up to four managers, or let a third person act as auctioneer for two managers.

## Run the multiplayer version

Use Node.js 24. No npm install is needed for the game or its tests. From the repository root run

```sh
node site-build.mjs
node site-test.mjs --serve
```

After the tests pass, open http://127.0.0.1:8348/ and choose **Host a game**. Select 2, 3 or 4 total managers (including you) and a starting budget of €11M–€9,999M per team, then select **Create lobby**. Share the room code or invitation link. Guests choose **Join a game** and enter the code (the link pre-fills it). Once all seats are connected, choose a formation and select **Start auction**. All managers use the same formation. 4-3-3, 4-4-2, 4-2-4 and 4-5-1 support every room size; 3-5-2 and 5-3-2 support 2–3 managers because the centre-back pool cannot fill four of those XIs without duplicates. Rematches return everyone to the lobby. Open it in separate browser profiles to test the guest seats. The test server runs on this computer only and uses an in-memory database. Stop it with Ctrl+C.

## Standalone and local network play

Run `node make.mjs` and open `dist/BlindXI.html` and choose **Play on one screen** for offline play. For devices on the same Wi-Fi, run `node dist/host.mjs` and follow the terminal instructions. See Guide.txt for game controls. Run `node test.mjs`, `node multiplayer-test.mjs`, `node lobby-test.mjs` and `node lan-test.mjs` after the standalone build. A 2-, 3- or 4-manager room sells 22, 33 or 44 players respectively. Every manager builds a full XI. To change the manager count, leave and host a new room. The host can remove a guest or release a disconnected seat in the lobby.

## Editing and deployment

- Edit arena.html, style.css, draw.js, lobby.js and controls.js for the interface.
- Edit game.js for auction rules and lib/ for player ratings and hints.
- online.js and site-worker.js handle hosted multiplayer. room.js and host.mjs handle local play.
- For online hosting run `node site-build.mjs` last because both builds write dist/server/index.js. Deploy this ES module as a Worker with a D1 binding named DB and apply drizzle/0000_auction_rooms.sql to a fresh database. Replace the project placeholder in .openai/hosting.json when using Sites. GitHub Pages uses the standalone PeerJS edition instead of this backend. Run `node pages-build.mjs` and publish the contents of `dist/pages/` on the `gh-pages` branch. In repository Settings → Pages select Deploy from a branch → gh-pages → / (root). The host keeps their tab open; some networks may block direct peer connections.

The static deployment uses the generated gh-pages branch; regenerate and publish it when changing source. No live rooms, credentials or player sessions are included.
