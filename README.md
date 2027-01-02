# Blind XI

A football blind auction for 2–4 managers. Build a starting XI in a host-selected formation from 248 players rated 81–99. Reveal up to three rotating clues from a bank of 9–10 per player, bid in millions and compare your final XIs. Play head-to-head with up to four managers, or let a third person act as auctioneer for two managers.

## Run the multiplayer version

Use Node.js 24. Install pinned dependencies once per checkout with `npm ci` (including Phaser for the landing warm-ups). From the repository root run

```sh
npm ci
node site-build.mjs
node site-test.mjs --serve
```

After the tests pass, open http://127.0.0.1:8348/ and choose **Play with friends**. Select 2, 3 or 4 total managers (including you) and a starting budget of €30M–€999M per team, then select **Create lobby**. Share the room code or invitation link. Guests choose **Join a room** and enter the code (the link pre-fills it). Once all seats are connected, choose a formation. Every manager (including the host) must click **I’m ready** before the host can select **Start auction**. Changing formation, reconnecting after a disconnect, or starting a rematch requires readying up again. The lobby includes private room chat (up to 180 characters per message, 50 recent messages) and six quick reactions. All managers use the same formation. All six formations are available for any room size when the selected player pool supplies enough unique players at each position; filters dynamically restrict unavailable formations. At full-time, the final results show rankings, lineups, remaining budgets and awards (highest XI rating, best rating-per-million signing, highest signing fee and strongest goalkeeper/defender rating). Ties share awards. The host may simulate the completed teams or choose a rematch; no automatic restart occurs. Rematches return everyone to the lobby. Open it in separate browser profiles to test the guest seats. The test server runs on this computer only and uses an in-memory database. Stop it with Ctrl+C.

## Standalone and local network play

Run `node make.mjs` and open `dist/BlindXI.html` and choose **Play on one screen** for offline play. For devices on the same Wi-Fi, run `node dist/host.mjs` and follow the terminal instructions. See Guide.txt for game controls. Run `node test.mjs`, `node multiplayer-test.mjs`, `node lobby-test.mjs`, `node lobby-features-test.mjs` and `node lan-test.mjs` after the standalone build. A 2-, 3- or 4-manager room sells 22, 33 or 44 players respectively. Every manager builds a full XI. To change the manager count, leave and host a new room. The host can remove a guest or release a disconnected seat in the lobby.

## Editing and deployment

- Edit arena.html, style.css, draw.js, lobby.js and controls.js for the interface.
- Edit game.js for auction rules and lib/ for player ratings and hints.
- online.js and site-worker.js handle hosted multiplayer. room.js and host.mjs handle local play.
- For online hosting run `node site-build.mjs` last because both builds write dist/server/index.js. Deploy this ES module as a Worker with a D1 binding named DB and apply drizzle/0000_auction_rooms.sql to a fresh database. Replace the project placeholder in .openai/hosting.json when using Sites. GitHub Pages uses the standalone PeerJS edition instead of this backend. Run `node pages-build.mjs` and publish the contents of `dist/pages/` on the `gh-pages` branch. In repository Settings → Pages select Deploy from a branch → gh-pages → / (root). The host keeps their tab open; some networks may block direct peer connections.

The static deployment uses the generated gh-pages branch; regenerate and publish it when changing source. No live rooms, credentials or player sessions are included.

### Interface polish

Each game mode has its own minimalist illustrated card. Advanced auction rules and filters are initially collapsed; the count of active options remains visible. Lobby-to-game transitions use a brief spinning football. On each homepage entry the clickable header football drops into the bar, bounces and settles at the bottom; reduced-motion users see it at rest. Sales flip the mystery card to show the player, rating, winning team and fee, with a floating deduction above the winning budget. The active manager is highlighted (in reverse mode, all managers who can claim are highlighted). During bidding, players can send five preset emoji reactions; reactions are synchronized to teammates, expire after a few seconds, and have a short per-seat anti-spam cooldown. They do not change the auction's bid revision. Motion effects respect the browser's reduced-motion preference.

Run `node make.mjs && node polish-test.mjs` to test reaction authorization, cooldowns, both auction modes and revision isolation. The hosted tests also verify reaction polling and sale feedback.

### Optional rules (host setup)

Choose **Classic XI** (11 players) or **Quick Draft** (5 players), both with turn-based rising bids. All managers reserve €1M for every other unfilled slot. **Reverse Auction is temporarily unavailable for new rooms.** Its engine and saved rooms remain supported; restore hosting by enabling `REVERSE_AUCTION_ENABLED` in `game.js`. The reverse-auction behavior documented below applies to existing rooms and regression tests.

- **Mystery cards:** about one in five lots hide all clues until the sale.
- **Wildcard positions:** removed from new rooms and rematches for both formats. Old already-started wildcard auctions may finish using their saved rule so that paid bids and completed transactions are not invalidated. New and restarted rooms accept natural auction positions only; current squad scores and match reports use original OVR without a separate position-fit penalty.
- **Host pause:** the host can pause and resume an active auction from the lot or room menu. All bidding, decisions and reverse-price movement freeze, including remaining time across devices; restarting clears the pause.
- **Bidding timer:** 15, 30, 45 or 60 seconds per classic turn; expiry passes automatically during competitive bidding or signs for €1M if only one manager can buy. It never spends a forced-buy pass. In reverse, the timer is the time allowed at the €1M floor before automatic assignment.
- **Free Agent Market:** optional post-auction phase. Each eligible manager has 30 seconds to sign or pass; expiration automatically advances to the next eligible manager. Up to ten unsigned footballers (five or more where the filtered pool allows) are revealed, with rated price tiers as a percentage of the starting budget: 80 = 10%, 85 = 15%, 90 = 25%, 93 = 35%, 95 = 45%, 98 = 60%, 99 = 65%. Interpolate between tiers, round to whole millions with a €1M minimum. Each eligible manager may replace one player with a lower effective rating in the same assigned position; the released player earns no refund and is not returned to the market. Highest leftover cash goes first, unaffordable turns are skipped, and no opponent can lose a signed player. Candidate selection respects era, league and legends filters; if the filtered pool has fewer than five unsigned players, the market is smaller. Completed legacy transfers are preserved, but pending old stealing markets close on upgrade.
- **Era mode / Legends mode / League mode:** combine classic or modern tags, the curated legend tier, and career appearances in one of the five supported leagues. League tags are curated for gameplay and not a live exhaustive career database; ratings are game estimates. Invalid combinations are blocked before room creation.
- **Power cards:** optional one-use private card per manager, dealt at kickoff. Private Scout unlocks every remaining clue on one eligible lot privately and adds 3% of starting budget; Budget Boost adds 5% immediately; Signing Cashback refunds one prior signing in full, capped at 7% of starting budget. All cash bonuses round to whole millions. Use powers before the final signing; only the card owner sees its type. Transfer Shield has been retired because free-agent signings cannot take opponents’ players. The host-authoritative static edition is appropriate for friendly play, not tamper-proof competitive play.
- **Random formation:** automatically select a shared formation from the compatible formations when the host starts the round.

**Forced-buy passes:** in Classic Auction, choose 0–3 per manager for the entire auction under Advanced settings (default: 3). Normal passes during competitive bidding are unlimited and free. If only one manager can fill the current lot, they may spend one forced-buy pass to draw another player of the same position instead of signing for €1M. No token is spent if no replacement exists. Timer expiry signs the mandatory player for €1M without spending a token. Reverse Auction does not use passes.

**Hint unlocks:** one hint appears initially. Hint 2 reveals automatically at €5M and hint 3 at €10M; in Reverse Auction the respective unlocks are at asking prices of €10M and €5M or below. Mystery lots remain hidden until sold.

The original two-manager Classic auction remains the default. Rules stay fixed during a round and are retained on rematch. A GitHub Pages host must keep their room tab open for peer synchronization.

### Party modes and warm-ups

- **Higher or Lower** is an independent solo or 2–4-player hosted game. Ten rounds draw from 34 curated categories, covering Serie A, Ligue 1, assists, clean sheets, transfer fees, yellow cards, domestic club history, one World Cup category, and rotating other leagues and European/award categories. See QUIZ_SOURCES.md. Each round compares unequal values; no category repeats during a game. The countdown bar represents the actual time remaining, not round progress. Each manager has 20 seconds to lock a private answer; after everyone answers or time expires, the stat and guesses are revealed. Correct guesses earn one point, shared high scores tie, and the host advances the round and can return everyone to the lobby. Data sources: [FIFA's Messi career overview and historical World Cup top scorers](https://www.fifa.com/en/tournaments/mens/worldcup/articles/lionel-messi-argentina?searchOverlay=1), [FIFA Qatar 2022 top scorers](https://www.fifa.com/en/articles/top-goalscorers-leading-marksmen-golden-boot-fifa-world-cup-qatar-2022).
- Quiz statistics use fixed completed seasons / historical totals rather than live feeds. Additional sources: [Premier League all-time stats](https://www.premierleague.com/en/stats/all-time), [2023/24 goals](https://www.premierleague.com/en/news/4027257), [2023/24 assists](https://www.premierleague.com/en/news/4021251), [Golden Glove archive](https://www.premierleague.com/en/news/1206130), [Bundesliga 2023/24 goals](https://www.bundesliga.com/en/bundesliga/stats/players/goals/2023-2024), [Bundesliga shots](https://www.bundesliga.com/en/bundesliga/stats/players/goal-shots/2023-2024), [Bundesliga table](https://www.bundesliga.com/en/bundesliga/matchday/2023-2024/1/bayer-04-leverkusen-vs-rb-leipzig/table), [La Liga 2023/24 goals (AS)](https://en.as.com/resultados/futbol/primera/2023_2024/ranking/jugadores/goles/), [UEFA Champions League goals](https://www.uefa.com/uefachampionsleague/news/0257-0e910cf2494a-5185150de9d4-1000--all-time-top-scorers/), [appearances](https://www.uefa.com/uefachampionsleague/news/025a-0e9f8a3d1e40-d534e8b4a897-1000--all-time-champions-league-most-appearances/), [2023/24 goals](https://www.uefa.com/uefachampionsleague/news/0285-1906eba1bea4-31faa14228af-1000--cha/), [European Cup honours](https://www.uefa.com/uefachampionsleague/news/0275-1541637ad1db-88aeeefefefd-1000--all-time-honours-board-which-teams-have-won-the-european/), [Europa League honours](https://www.uefa.com/uefaeuropaleague/news/0275-152d42886a65-efc6ff0e2d60-1000--uefa-cup-uefa-europa-league-roll-of-honour/), [Ballon d’Or winners](https://www.uefa.com/ballondor/news/0287-195e642735da-0594342b9554-1000%E2%80%93history-of-the-ballon-d-or-all-the-winners/). Club title/final counts and awards are capped at the date shown.
- The top-right game menu centralizes restart and leave. Only the host can reset a room; guests can leave, while the home menu restarts the selected warm-up.
- **Lobby penalty shootout**: challenge a connected manager; they must accept. Alternating shooters and keepers privately choose left, centre or right. A matching dive saves the kick. Play five attempts per participant; other managers watch the revealed result and scores. The host can start the main game at any time. Participants and the host can cancel an unfinished shootout.
- **Landing warm-ups**: switch between Penalty and Crossbar on one responsive Phaser 4 training pitch with original procedural stadium art. Penalty has five unnumbered aim points, an animated moving keeper and shot flight. Crossbar uses a slower power marker and a 44–64% success zone, with animated crossbar rebounds. Each round has five shots; perfect rounds celebrate inside the pitch only. Both games retain independent progress until restarted or the homepage is left. The lobby’s separate two-player penalty shootout is visible immediately below the lobby heading. Run `node warmup-phaser-test.mjs` for the scoring/markup regression checks.
- Run `node make.mjs && node party-test.mjs` for mode and shootout validation. GitHub Pages is peer-hosted; static client code and the host's local state are inspectable, so the game is intended for friendly play, not cheat-proof competition.


### Quiz playoffs and answer review
- Correct regular-round answers briefly light the comparison card and send a +1 animation toward the earning manager’s score; the revealed statistic counts up to its actual value. Streaks appear after three consecutive correct regular answers and reset on a wrong or unanswered regular round. Sudden death does not award points. Career Journey flips the name card, reveals the full permanent-club timeline, and highlights the round winner for every viewer, including the final round. These effects are local, one-shot, and respect reduced-motion preferences.
- When hosting Higher or Lower, optionally enable sudden death. The normal score still comes from ten regular rounds. Tied leaders alone enter a fresh comparison; only a correct subset advances. If everyone is right or everyone is wrong/unanswered, the surviving group stays together. After at most eight extra rounds, unresolved leaders share the victory. Extra questions never increase the ten-round score. Eliminated managers and spectators can watch.
- At the final results, review all recorded questions, both statistics, the correct direction, each manager’s answer or timeout, and a regular-round performance summary. Tiebreak questions are shown separately. Older saved games may lack earlier answer records.
- Rematch creates a new quiz record and retains the host’s tiebreak setting. Auction rematches explicitly clear all free-agent fields; persisted old rooms are cleaned without affecting a completed market or simulation.
- Run `node make.mjs && node quiz-review-test.mjs` for playoff, review, career pool and rematch regression coverage.

### Career Journey, match simulation and expanded pool

- **Career Journey:** play solo or host a 2–4-player game. The curated pool has 200 recognizable players. Seven rounds use famous players with at least four distinct senior clubs, followed by three short careers of one to three clubs. Club history is frozen through December 2024, ordered by first permanent senior spell; loan-only spells, youth/reserve teams and repeated spells are excluded. One club appears initially. Hosts can retain the classic adaptive 6.5-second clue cadence, or set a fixed 30, 45, 60 or 90 seconds per question. Fixed timing divides the round across all reveal stages, with a longer final window. A short career gets one final identifying clue, then a final guess window. Recent questions rotate across rematches and hosted rounds; the ten questions aim for an even classic/modern mix. The first correct name/accepted alias received by the authority wins one point; incorrect attempts remain private with a 1.8-second cooldown. Rounds advance at the host's discretion. The timed reveal and scores are synchronized across all transport variants. Names are accent- and punctuation-insensitive. These curated facts are not a real-time player transfer feed.
- **Match simulation:** after the auction and optional Free Agent Market, the host launches an instant results-only match (2 managers) or round-robin mini-league (3–4 managers), including five-a-side Quick Draft. The authority freezes the actual signed squads, original ratings, formation, chemistry and a fixed seed per fixture. The seeded event engine resolves the fixture once, stores the final report in the shared room and never regenerates it on refresh. Goals, shots, xG, possession, saves, pass accuracy, fouls, corners, cards, scorers, assists, player ratings and explanations come from the same simulated actions. League rules: 3 points for a win, 1 for a draw; ties use goal difference then goals scored. Auction awards remain separate. The HD-2D animation, highlights, replays and slider are archived in `animated-match-view.js`, `match-view.html`, `match-engine.mjs` and the checked-in bundle; they are not exposed in the current results flow. Existing version-3 seed manifests resolve with their original engine in a compatibility worker rather than being rerolled with the new model. Older scorecard records still work. Run `npm run test:match-results` to check the current engine; `node make.mjs && node match-integration-test.mjs` checks the archived engine.

#### Results-only calibration (v4 / headless-2)

- [OpenFootball football.json](https://github.com/openfootball/football.json): 1,752 completed 2023–24 top-five-league results for calibration and 1,742 completed 2024–25 results held out for validation (the Serie A source has 10 missing completed matches). Holdout mean 2.825 goals/match, 25.09% draws, 5.80% nil-nil.
- [StatsBomb Open Data](https://github.com/statsbomb/open-data): attribution to **StatsBomb** ([official media pack](https://statsbomb.com/media-pack/)). A date-stratified 32-match sample provides event-statistic reference values: 24.66 shots/match, 2.92 xG/match, 9.81 shots on target, 84.48% completed passes, 25.72 fouls, 9.78 corners. The sample includes selected club matches and is not a league-representative sample. Raw event files are not distributed or bundled. Source file hashes, sample match IDs, counts and aggregates are recorded in `match-calibration.json`.
- [Penaltyblog](https://github.com/martineastwood/penaltyblog): independently implemented Dixon–Coles low-score correction in the offline calibration test. A small grid search on training scores gives rho = −0.05. Its neutral equal-strength reference predicts 2.885 goals/match and 26.01% draws; the reference is not used to overwrite event-generated results.
- [Socceraction](https://github.com/ML-KULeuven/socceraction) and [Soccer xG](https://github.com/ML-KULeuven/soccer_xg): references for possession progression and probabilistic shot-quality concepts. The implemented model is an original lightweight approximation, not their trained models or Python packages.
- Open Football Simulator and OpenFoot Manager were considered as references, not copied or imported. Their GPL-family licenses and more complex simulation architectures make them unnecessary for the compact browser/Worker engine.
- Quick Draft uses a distinct 40-minute small-sided model. The [UEFA 2024 futsal World Cup score records](https://www.uefa.com/futsalworldcup/news/028e-1b2711b56f2a-d5140b97e7e3-1000--futsal-world-cup-results-and-fixtures-ukraine-france-into-s/) yield a rough 5.27-goal comparator for 15 knockout matches excluding identified extra time, versus 7.75 in 36 group matches. This is not a validated 5v5 event dataset.

The current engine uses **weighted positional battles**: attack against opposition defence (30%), midfield against midfield (25%), defence against attack (15%), goalkeeper against goalkeeper (10%), historical chemistry (20%). Differences feed possession, pass completion, chance frequency and shot quality; the final score is still generated by actual simulated shots. The weights are model contributions, not win probabilities. Chemistry differences are rescaled to rating-equivalent points (100 chemistry points = 40 before the 20% weight), and chemistry directly influences possession and passing. The match report shows the initial weighted contributions for each side.

Chemistry rewards any known shared senior club or represented national team, irrespective of whether players' careers overlap. Existing match records cover 298 players; permanent club spells from the curated Career Journey records supplement 77 of those lists. Known club-name aliases (such as PSV/PSV Eindhoven and West Ham/West Ham United) are unified; ambiguous club names are not fuzzy-matched. A shared club or nationality counts equally (1 link; both = 1.5). Multiple shared clubs do not multiply a pair's score. An individual player's contribution is capped at three equivalent links in 11v11 and two in Quick Draft; team chemistry is the average of those contributions over the full squad (unfilled spots contribute zero). A linked team gets a substantial advantage, but cannot be guaranteed to win. Career histories remain incomplete; unknown spells do not generate invented chemistry. Completed legacy reports are not recalculated.

In 1,800 seeded equal-90-rating fixtures per format, Classic XI produces 2.864 goals, 24.4% draws, 24.73 shots, 2.932 xG, 84.5% pass completion and 9.67 corners per match. Quick Draft produces 5.296 goals/match. With an eight-point uniform rating advantage, the stronger side wins 75.2% in Classic XI and 80.7% in Quick Draft. In 1,600 otherwise equal fixtures per chemistry scenario, a 30-point chemistry advantage wins 57.0% in Classic XI and 60.9% in Quick Draft; a 60-point advantage wins 75.0% and 78.4%, respectively. These are game balance checks rather than empirically fitted individual-player win probabilities. The test runs 17,200 fixtures in total plus signed-roster fixtures, checks event/accounting consistency, strength and chemistry sensitivity, verifies cross-era links, and verifies four-manager results for each supported formation.

The model has no access to real career finishing, pace or goalkeeping measurements for every drafted player; it infers skills from the existing peak overall rating and position. Formation effects are approximate, chemistry derives from combined but incomplete historic club/national links, and dismissals use simplified rules. Results are fictional, not real-world forecasts. There are no new runtime API calls or Python dependencies.

- **Expanded roster:** 69 additional recognized footballers across all eight positions, with updated league filter tags. Ratings and draw tiers are estimates for the game. Curated career paths and biographical hints draw on public football history, including [UEFA career features](https://www.uefa.com/uefachampionsleague/news/024a-0e9cdf0be0e4-36bb996ad10e-1000--champions-league-100-club-luis-figo/), [Seedorf's club history](https://www.uefa.com/uefachampionsleague/news/0250-0e886c882ffd-36cd0c025d66-1000--happy-birthday-clarence-seedorf-celebrate-his-four-uefa-champio/), [Ibrahimović's career](https://www.uefa.com/uefachampionsleague/news/0294-1c8717433b49-dd570329dcf6-1000--zlatan-ibrahimovic-on-retirement-and-his-new-role-at-milan/), [Fàbregas retirement](https://www.premierleague.com/en/news/3563755), [Premier League historical statistics](https://www.premierleague.com/en/stats/all-time), and [UEFA career records](https://www.uefa.com/uefachampionsleague/news/025a-0e9f8a3d1e40-d534e8b4a897-1000--champions-league-alltime-appearances-cristiano-ronaldo-out-in-front/).
- Run `node make.mjs && node features-test.mjs` for the new features.

### Rotating auction clues

The auction has 298 distinct players, including 154 modern-era and 144 classic-era players. The 50 new modern players have documented top-five-league experience and dated facts; see [modern player sources](MODERN_PLAYER_SOURCES.md). All three builds compile an offline clue index from the curated facts. Selection ranks how each clue narrows the eligible positional pool using known club, league and national-team evidence; for narrative achievements it uses difficulty estimates rather than treating missing data as false. It prioritizes topic diversity, discourages repeated exact wording across lots, and keeps the selected clues fixed through bidding, reconnects and formation changes. A bounded recent-player rotation prioritizes fresh players and targets an even era mix when filters allow. Rematches remember skipped and sold players and recent hints; a browser remembers publicly revealed identities for up to 96 players between hosted rooms. Existing price unlocks, mystery cards and the Scout card still apply. See [original clue sources](HINT_SOURCES.md) and run `node make.mjs && node rotation-test.mjs`.

### Auction team panels

The current position and hints lead the auction, with the bid and personal remaining budget grouped beside bidding controls. The signed player’s original rating remains visible in profiles; pitch/list cards and final standings use original ratings. On phones up to 600px wide, list view is selected initially and the manager’s own squad appears first. Run `node make.mjs && node auction-refinement-test.mjs` for regression coverage.

Live squad boards display budget and XI completion, forced-buy pass allowance, current eligibility, signed-player line averages, live chemistry and occupancy. Signed cards open player details and highlight shared known club/national-team links on hover or keyboard focus; links are historical, not proof of contemporaneous teammates. Choose pitch/list independently for each board; narrow displays use a horizontally scrollable squad rail and fixed auction controls. The owner of a team can choose one of eight preset kit colors, which sync with the room. No metadata for unsigned players is newly revealed by the shared room view.

### Room continuity and optional scaled hints

- **Budget-scaled hints:** Enable in Advanced settings. Hint thresholds are 5% and 10% of the starting budget, rounded to whole millions, with distinct minimum thresholds of €1M and €2M. For example, €999M unlocks clues at €50M and €100M. Classic reveals on rising bids; reverse reveals on falling prices (higher threshold first). The default below €200M is €5M / €10M; budgets at or above €200M always use scaled thresholds. Mystery lots and private scouting cards retain their rules.
- **Countdown:** Live auction and quiz/clue timers pulse subtly in their final five seconds; reduced-motion preferences remove the animation.
- **Rejoin:** Keep the same browser/profile and room URL. The original host saves the authoritative game and guest seat keys locally; other managers keep a private reconnect key. Refresh restores a room automatically, and interrupted guest connections retry with backoff. The homepage also offers Rejoin room. An explicitly released seat can be taken by another manager. Host-side game storage is specific to the original browser.
- **Host privileges:** The in-room menu lets the host transfer moderation to another connected manager; team ownership is unchanged. In the GitHub Pages/PeerJS edition, transport ownership does not migrate: the original host's browser must remain open or reopen the room. The LAN/server editions use the server as the authority. If a transferred host intentionally leaves or is released, privileges return to the original manager.
- **Spectators:** Choose Watch as spectator on the join screen, using the same room code. Up to 12 extra connections can watch the live game, lobby shootout and results, without occupying team slots, guessing, bidding, reading private power cards or voting.
- **Restart and rematch:** Managers can vote (or withdraw their vote) using the hamburger menu. A restart returns everyone to the existing lobby only when every manager has voted yes and all are connected. Results and simulation screens offer the host a rematch in the same room, retaining names, formation, rules, budget, kits and hosting privileges. Ready-up is reset and new questions/players are drawn. Random formation is redrawn at kickoff if enabled.

Test with `node pages-build.mjs && node site-build.mjs && node room-continuity-test.mjs`.

New rooms use four-character alphanumeric codes (ambiguous I and O are excluded), retrying when a generated code is occupied. Existing seven-character invitation links and saved rooms remain compatible; new room codes are not authentication secrets, and seat keys remain 26 characters. Career Journey accepts minor spelling errors using edit distance: up to two edits for names of six or more normalized characters, one for four or five, exact for shorter aliases. Exact matches to a different known player and ambiguous fuzzy matches are rejected.

Career Journey expansion uses the existing curated career metadata with additional permanent senior spells, cross-checked against selected official club/association profiles and public career records. The game uses the December 2024 snapshot, not live transfers. References: [Manchester City – Joe Hart career](https://www.mancity.com/news/mens/joe-hart-retirement-63844207), [FFF – Fabien Barthez](https://www.fff.fr/equipe-nationale/joueur/8457-barthez-fabien/fiche.html), [MLS – Juninho Pernambucano](https://www.mlssoccer.com/players/juninho-pernambucano/), [Transfermarkt – Victor Osimhen](https://www.transfermarkt.com/victor-osimhen/transfers/spieler/401923), [Transfermarkt – Khvicha Kvaratskhelia](https://www.transfermarkt.com/khvicha-kvaratskhelia/transfers/spieler/502670). Club-only loan spells, reserve teams and repeat spells are excluded.

## Cloudflare PartyServer edition (Phase 1, staged backend)

The existing Pages, LAN and D1 builds still work as before. The additional
PartyServer edition serves the same game UI from a Cloudflare Worker and stores
each four-character room in its own SQLite-backed Durable Object. The server
runs the existing auction, quiz, Career Journey, lobby, shootout, market and
simulation rules; the host's browser is no longer the room's network authority.

- Actions use authenticated same-origin HTTP requests. State is committed before
  acknowledgement and is pushed immediately to authenticated WebSocket clients.
  Each client receives only its role-specific view. Browser polling remains a
  fallback and never automatically replays non-idempotent actions such as bids.
- Room state, host/guest/spectator reservations and alarms survive object
  hibernation/restart. Alarms advance clocks even if nobody is polling, including
  reverse auction hints, auction expiry, career clues and free-agent turns.
- A disconnect does not release a manager's seat. Reconnect with the same
  browser's saved token; the moderator can still transfer privileges or release
  a guest seat. Disconnected moderators keep their role unless it is transferred
  through the existing game rules. A room without activity expires after seven days.
- The existing game mode, manager count and starting settings are chosen at room
  creation. The old manual auctioneer mode is not exposed in authoritative rooms.
- Private data remains server-side, but solo quiz practice contains public
  football facts, and players can consult other sources. This is not a
  cheat-proof ranked game. Before public matchmaking, add edge rate limits,
  anti-bot controls, reporting/moderation and load/abuse testing.

### Build/test on a computer with Node.js 24 and npm

```sh
npm ci
npm run test:party-server
npm run test:party-runtime
npm run dev:party
```

The runtime test bundles the Worker with Wrangler's dry-run option and runs it
in Miniflare, exercising real PartyServer WebSockets and Durable Objects. It
does not deploy anything. The local development URL is http://localhost:8787/.

For manual verification, open two separate browser profiles, host a room in
one, join by code in the other, ready up, and start. Close the host's tab during
a timed round and reconnect with the same profile to check that the game survived.

### Deploy a separate staging/live Worker

Use a Cloudflare account authorized to deploy Workers and Durable Objects.
The default Worker name is `blind-xi-party` (change it in `wrangler.jsonc`
if that name already belongs to an unrelated Worker). No D1 database binding is
required for this edition.

```sh
npx wrangler login
npm run deploy:party
```

Wrangler prints the actual Worker URL; open that URL for testing and share it
with friends. All participants must use the same deployment: the existing
GitHub Pages PeerJS rooms and old D1 rooms are separate and are not migrated
automatically. Leave the existing Pages site untouched during beta testing;
after verifying the new deployment, switch the public entry point or attach
a custom domain. Never commit Cloudflare API tokens or account credentials.
Cloudflare Workers Builds: connect the original GitHub repository, select production branch `main` and project root `/`, set build command `npm run build:party`, and keep deploy command `npx wrangler deploy`. The build emits the main HTML, private Worker and separately loaded Phaser static asset. Measure production capacity and costs before advertising the site widely.

Room chat is docked alongside the desktop waiting lobby and remains available from the header during every multiplayer mode and results. The shared transcript keeps the latest 50 messages across rematches. Six original football stickers are shipped with the client; spectators can read chat but cannot post. Chat uses an independent sequence and a 900 ms per-manager send cooldown, so it does not invalidate bids or guesses.


## Web quality checks

The **Web quality** GitHub Actions workflow runs on pushes to main, pull
requests, and manual runs. It builds the authoritative PartyServer edition
locally; it does not deploy the Worker, access live rooms, or publish reports
to a public Lighthouse service. The audit reports are downloadable Actions
artifacts (14-day retention).

To run the same checks locally with Node.js 24:

```sh
npm ci
npx playwright install chromium
npm run test:accessibility
npm run test:lighthouse
```

If Chromium is installed separately, set `CHROME_PATH` to its executable.
Axe visits the home, join, host settings, advanced settings, solo quizzes,
warm-up and actual multiplayer lobby and auction (desktop 11v11 and mobile
5v5). Serious or critical WCAG 2.0/2.1 A/AA violations fail CI; the full JSON
report includes other violations and items needing manual review.
These automated checks do not establish full WCAG compliance.

Lighthouse CI collects three mobile-profile audits of the built landing page
and uses the median. Performance below 70, accessibility below 90 or CLS
above 0.1 fails CI; LCP above 4 seconds and total blocking time above 600 ms
produce warnings. These are lab regression checks, not live user measurements.
Local reports are under `quality-reports/` and `.lighthouseci/`.

The bundled Web Vitals collector records LCP, INP, CLS, FCP and TTFB in
document memory only, across all editions. Use `?diagnostics=1` to log updated
values in the browser console, or call `window.blindXIPerformance.report()`
to see the latest measurements. `snapshot()` returns a plain object for
local debugging. A null value means the metric has not been reported (for
example, INP needs an interaction and browser support). Measurements are
document-level, not separate metrics for each in-game screen. No requests,
cookies, storage or third-party analytics are added by the collector.

To reduce landing-page load, the home warm-up initializes Phaser on demand
when a visitor selects Start warm-up or a training tab. Both challenges and
lobby shootouts remain available. The PartyServer build serves the arena
images as separate cacheable assets; the offline build remains self-contained.
