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

### Optional rules (host setup)

Choose **Classic auction** (turn-based rising bids) or **Reverse auction** (all lots start at 30% of the room's original budget, rounded up; the price falls every two seconds toward €1M, and the first eligible claim wins). All managers still reserve €1M for every other unfilled slot.

- **Mystery cards:** about one in five lots hide all clues until the sale.
- **Wildcard positions:** once per manager, sign a player in a different vacant lineup position. The schedule adjusts to keep every XI fillable; a wildcard is offered only when that position has sufficient spare players.
- **Bidding timer:** 15, 30, 45 or 60 seconds per classic turn; expiry passes automatically, or signs for €1M if only one team is eligible. In reverse, the timer is the time allowed at the €1M floor before automatic assignment.
- **Transfer market:** after all XIs are filled, managers with unused auction cash take one turn in descending order of their opening leftover cash. Steal a higher-rated player in the same assigned position by exchanging your player and paying the opponent a fee: max(€1M, target auction price minus your player's auction price) + €2M per rating point gained. Both swapped players become locked; fees received do not increase the opening spending allowance. Managers with no affordable move are skipped, and results appear automatically. This is a game rule, not a real-world transfer simulation.
- **Era mode / Legends mode / League mode:** combine classic or modern tags, the curated legend tier, and career appearances in one of the five supported leagues. League tags are curated for gameplay and not a live exhaustive career database; ratings are game estimates. Invalid combinations are blocked before room creation.
- **Random formation:** automatically select a shared formation from the compatible formations when the host starts the round.

**Hint unlocks:** one hint appears initially. Reveal hint 2 after the current bid reaches €5M and hint 3 at €10M; in Reverse Auction the respective unlocks are at asking prices of €10M and €5M or below. Mystery lots remain hidden until sold.

The original two-manager Classic auction remains the default. Rules stay fixed during a round and are retained on rematch. A GitHub Pages host must keep their room tab open for peer synchronization.

### Party modes and warm-ups

- **Higher or Lower** is an independent 2–4-player hosted game. Ten rounds draw from 21 curated categories, with exactly one World Cup round and a balanced mix of domestic career statistics, Premier League, Bundesliga, La Liga, Champions League, club records, awards, and goalkeeper clean sheets. Each round compares unequal values; no category repeats during a game. The countdown bar represents the actual time remaining, not round progress. Each manager has 20 seconds to lock a private answer; after everyone answers or time expires, the stat and guesses are revealed. Correct guesses earn one point, shared high scores tie, and the host advances the round and can return everyone to the lobby. Data sources: [FIFA's Messi career overview and historical World Cup top scorers](https://www.fifa.com/en/tournaments/mens/worldcup/articles/lionel-messi-argentina?searchOverlay=1), [FIFA Qatar 2022 top scorers](https://www.fifa.com/en/articles/top-goalscorers-leading-marksmen-golden-boot-fifa-world-cup-qatar-2022).
- Quiz statistics use fixed completed seasons / historical totals rather than live feeds. Additional sources: [Premier League all-time stats](https://www.premierleague.com/en/stats/all-time), [2023/24 goals](https://www.premierleague.com/en/news/4027257), [2023/24 assists](https://www.premierleague.com/en/news/4021251), [Golden Glove archive](https://www.premierleague.com/en/news/1206130), [Bundesliga 2023/24 goals](https://www.bundesliga.com/en/bundesliga/stats/players/goals/2023-2024), [Bundesliga shots](https://www.bundesliga.com/en/bundesliga/stats/players/goal-shots/2023-2024), [Bundesliga table](https://www.bundesliga.com/en/bundesliga/matchday/2023-2024/1/bayer-04-leverkusen-vs-rb-leipzig/table), [La Liga 2023/24 goals (AS)](https://en.as.com/resultados/futbol/primera/2023_2024/ranking/jugadores/goles/), [UEFA Champions League goals](https://www.uefa.com/uefachampionsleague/news/0257-0e910cf2494a-5185150de9d4-1000--all-time-top-scorers/), [appearances](https://www.uefa.com/uefachampionsleague/news/025a-0e9f8a3d1e40-d534e8b4a897-1000--all-time-champions-league-most-appearances/), [2023/24 goals](https://www.uefa.com/uefachampionsleague/news/0285-1906eba1bea4-31faa14228af-1000--cha/), [European Cup honours](https://www.uefa.com/uefachampionsleague/news/0275-1541637ad1db-88aeeefefefd-1000--all-time-honours-board-which-teams-have-won-the-european/), [Europa League honours](https://www.uefa.com/uefaeuropaleague/news/0275-152d42886a65-efc6ff0e2d60-1000--uefa-cup-uefa-europa-league-roll-of-honour/), [Ballon d’Or winners](https://www.uefa.com/ballondor/news/0287-195e642735da-0594342b9554-1000%E2%80%93history-of-the-ballon-d-or-all-the-winners/). Club title/final counts and awards are capped at the date shown.
- The top-right game menu centralizes restart and leave. Only the host can reset a room; guests can leave, while the home menu restarts the selected warm-up.
- **Lobby penalty shootout**: challenge a connected manager; they must accept. Alternating shooters and keepers privately choose left, centre or right. A matching dive saves the kick. Play five attempts per participant; other managers watch the revealed result and scores. The host can start the main game at any time. Participants and the host can cancel an unfinished shootout.
- **Landing warm-ups**: switch between stacked Penalty and Crossbar cards. Each round is limited to five shots, and perfect rounds trigger confetti inside the pitch only. Crossbar is a timing game: shoot while the power marker is in the green zone. Each card retains its current score until restarted or the page is left.
- Run `node make.mjs && node party-test.mjs` for mode and shootout validation. GitHub Pages is peer-hosted; static client code and the host's local state are inspectable, so the game is intended for friendly play, not cheat-proof competition.
