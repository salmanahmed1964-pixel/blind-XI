# Modern auction player source audit

The 50 modern-era additions in `lib/modern.ts` use a dated, curated roster snapshot of senior club spells and milestones, not live transfers or full career histories. Each player has verified experience in at least one of the Premier League, La Liga, Serie A, Bundesliga or Ligue 1. A historical club outside those leagues is allowed as a career clue. Ratings are subjective game values. Position assignments are game slots, including regular secondary positions where appropriate. Incomplete records are not claims that a player never played elsewhere.

The structured inputs used by the existing auction remain the curated `match-data.ts`, league tags, and `hint-bank.ts` (see HINT_SOURCES.md). For the new records we used the official UEFA EURO 2024 squad list (national side, club as of the tournament, role), official tournament reports/statistics and official club and league profiles below. Data are paraphrased in original clue wording. Dates identify completed events; older hints have not been comprehensively re-verified. Club histories here are partial and are not used as complete Career Journey answers.

## Shared source records

- [UEFA EURO 2024 squads](https://www.uefa.com/uefaeuro/history/news/028e-1b154cb8afd1-b5ab2c4eebf5-1000--uefaeuro2024-squads-confirmed-check-out-every-team-s-list-in-full/)
- [UEFA EURO 2024 tournament statistics and awards](https://www.uefa.com/uefaeuro/history/news/028f-1b61cc9835db-185592165f27-1000--uefa-euro-2024-at-a-glance/)
- [UEFA EURO 2024 tournament XI](https://www.uefa.com/uefaeuro/history/news/028f-1b61a0e91074-427664e9bbfe-1000--uefa-euro-2024-team-of-the-tournament/)
- [UEFA Champions League 2023/24 team](https://www.uefa.com/uefachampionsleague/news/028e-1b0b073031ef-cb7193efc2dc-1000--2023-24-team-of-the-season/)
- [UEFA Champions League 2024/25 team](https://www.uefa.com/uefachampionsleague/news/029a-1de594e11846-742ee836b971-1000%E2%80%932024-25-champions-league-team-of-the-season/)
- [UEFA EURO 2024 top scorers](https://www.uefa.com/uefaeuro/history/news/028e-1b2c0d015a5f-e6ac102266dd-1000--euro-2024-alipay-top-scorers-gakpo-kane-mikautadze-musia/)
- [Raya Golden Glove, Premier League](https://www.premierleague.com/en/news/3980036)
- [Watkins playmaker award, Premier League](https://www.premierleague.com/en/news/4023185)
- [Wirtz season award, Bundesliga](https://www.bundesliga.com/en/bundesliga/news/florian-wirtz-player-of-the-season-2023-24-ea-sports-27424)
- [Wirtz career, Bundesliga](https://www.bundesliga.com/en/bundesliga/news/who-is-florian-wirtz-bayer-leverkusen-wonderkid-youngest-ever-debutant-liverpool-11192)
- [Leverkusen unbeaten season, Bundesliga](https://www.bundesliga.com/en/bundesliga/news/bayer-leverkusen-record-unbeaten-run-xabi-alonso-26289)

## Player-specific source keys

These correspond to the final column of each modern record; shared UEFA/league sources also apply where relevant.

- **maignan**: [Official source 1](https://www.acmilan.com/en/teams/men-first-team/players/mike-maignan)
- **raya**: [Official source 1](https://www.arsenal.com/news/raya-and-nwaneri-select-new-squad-numbers-aqE4X4j2isy4)
- **kobel**: [Official source 1](https://www.bvb.de/de/en/teams/football/player/gregor-kobel.html)
- **mamardashvili**: [Official source 1](https://www.uefa.com/uefaeuro/history/news/028f-1b61cc9835db-185592165f27-1000--uefa-euro-2024-at-a-glance/)
- **simon**: [Official source 1](https://www.athletic-club.eus/en/news/2024/05/24/unai-simon-extends-his-contract-with-athletic-club-until-2029/)
- **vicario**: [Official source 1](https://www.tottenhamhotspur.com/news/988023/vicario-joins-from-empoli)
- **kounde**: [Official source 1](https://www.fcbarcelona.com/en/football/first-team/players/15552/jules-kounde), [Official source 2](https://www.fcbarcelona.com/en/football/first-team/news/4341835/-fc2030/featured)
- **dumfries**: [Official source 1](https://www.inter.it/en/news/inter-thanks-denzel-dumfries-move-real-madrid), [Official source 2](https://www.uefa.com/uefachampionsleague/news/0298-1da5c3bc589c-c4df7635b884-1000--barcelona-33-inter-denzel-dumfries-double-helps-visitors-to-thrilling-draw/)
- **frimpong**: [Official source 1](https://www.liverpoolfc.com/teams/mens-team/jeremie-frimpong?tab=bio)
- **dalot**: [Official source 1](https://www.manutd.com/en/teams/mens-team/diogo-dalot)
- **cucurella**: [Official source 1](https://www.chelseafc.com/en/news/article/marc-cucurella-departs-chelsea)
- **dimarco**: [Official source 1](https://www.inter.it/en/teams/first-team/player/federico-dimarco)
- **gvardiol**: [Official source 1](https://www.mancity.com/players/josko-gvardiol)
- **maatsen**: [Official source 1](https://next.avfc.co.uk/teams/mens/ianmaatsen)
- **bastoni**: [Official source 1](https://www.inter.it/en/teams/first-team/player/alessandro-bastoni)
- **konate**: [Official source 1](https://www.liverpoolfc.com/news/ibrahima-konate-join-real-madrid)
- **vandeven**: [Official source 1](https://www.tottenhamhotspur.com/news/988145/van-de-ven-arrives-from-vfl-wolfsburg)
- **schlotterbeck**: [Official source 1](https://www.bvb.de/de/en/news/news-overview/news.html/2026/4/10/Borussia-Dortmund-extends-contract-with-Nico-Schlotterbeck.html)
- **akanji**: [Official source 1](https://www.mancity.com/news/mens/manuel-akanji-inter-loan-63892331)
- **guehi**: [Official source 1](https://www.cpfc.co.uk/news/announcement/marc-guehi-departs-crystal-palace-to-join-manchester-city/)
- **pacho**: [Official source 1](https://www.psg.fr/en/players/willian-pacho)
- **musiala**: [Official source 1](https://fcbayern.com/en/teams/first-team/jamal-musiala)
- **wirtz**: Shared Bundesliga sources above.
- **barella**: [Official source 1](https://www.inter.it/en/teams/first-team/player/nicolo-barella)
- **camavinga**: [Official source 1](https://www.realmadrid.com/en-US/football/first-team/players/eduardo-camavinga), [Official source 2](https://www.realmadrid.com/en-US/news/football/first-team/new-signings/camavinga-joins-real-madrid)
- **tchouameni**: [Official source 1](https://www.realmadrid.com/en-US/football/first-team/players/aurelien-tchouameni)
- **szoboszlai**: [Official source 1](https://www.liverpoolfc.com/news/dominik-szoboszlai-signs-new-long-term-liverpool-contract)
- **fabian**: [Official source 1](https://www.psg.fr/en/players/fabian-ruiz)
- **macallister**: [Official source 1](https://www.liverpoolfc.com/teams/mens-team/alexis-mac-allister)
- **caicedo**: [Official source 1](https://www.chelseafc.com/en/teams/profile/moises-caicedo)
- **neves**: [Official source 1](https://www.psg.fr/en/players/joao-neves)
- **palmer**: [Official source 1](https://www.chelseafc.com/en/teams/profile/cole-palmer)
- **bowen**: [Official source 1](https://www.whufc.com/en/teams/mens-team/jarrod-bowen)
- **guler**: [Official source 1](https://www.realmadrid.com/en-US/football/first-team/players/arda-guler)
- **ferran**: [Official source 1](https://www.fcbarcelona.com/en/football/first-team/news/4559667/agreement-with-paris-saint-germain-for-the-transfer-of-ferran-torres), [Official source 2](https://www.psg.fr/en/content/cp-ferran-torres-joins-paris-saint-germain)
- **foden**: [Official source 1](https://www.premierleague.com/en/news/4011458?gsid=0b997e1b-8b33-414e-8c9d-0bce38e74e34)
- **savinho**: [Official source 1](https://www.mancity.com/news/mens/savinho-joins-tottenham-hotspur-63923242)
- **nico**: [Official source 1](https://www.athletic-club.eus/en/players/nicholas-williams-arthuer/)
- **barcola**: [Official source 1](https://www.psg.fr/en/players/bradley-barcola)
- **doku**: [Official source 1](https://id.mancity.com/players/jeremy-doku)
- **doue**: [Official source 1](https://www.uefa.com/uefachampionsleague/news/029a-1de593e81763-a1312db28c5a-1000--desire-doue-named-2024-25-uefa-champions-league-young-playe/), [Official source 2](https://www.psg.fr/en/players/desire-doue)
- **gakpo**: [Official source 1](https://www.uefa.com/uefaeuro/history/news/028e-1b2c0d015a5f-e6ac102266dd-1000--euro-2024-alipay-top-scorers-gakpo-kane-mikautadze-musia/), [Official source 2](https://www.liverpoolfc.com/teams/mens-team/cody-gakpo?tab=bio)
- **lookman**: [Official source 1](https://www.uefa.com/uefaeuropaleague/news/028d-1af3bf5e7e68-7d9202792002-1000--atalanta-3-0-leverkusen-lookman-treble-brings-uefa-europa/), [Official source 2](https://en.atalanta.it/news/welcome-lookman)
- **watkins**: [Official source 1](https://www.avfc.co.uk/news/2023/october/06/watkins-new-contract/)
- **hojlund**: [Official source 1](https://www.manutd.com/en/news/transfer-news-hojlund-signs-for-napoli-on-permanent-deal?t=y)
- **sesko**: [Official source 1](https://www.bundesliga.com/en/bundesliga/news/benjamin-sesko-manchester-united-rb-leipzig-slovenia-striker-33400)
- **openda**: [Official source 1](https://www.bundesliga.com/en/bundesliga/news/rb-leipzig-striker-lois-openda-joins-juventus-loan-option-to-buy-33803)
- **dovbyk**: [Official source 1](https://www.laliga.com/en-GB/news/artem-dovbyk-named-laliga-ea-sports-player-of-the-month-for-december)
- **guirassy**: [Official source 1](https://www.bundesliga.com/en/bundesliga/news/serhou-guirassy-uefa-champions-league-top-goalscorer-borussia-dortmund-raphinha-barcelona-32496), [Official source 2](https://www.bvb.de/de/en/news/news-overview/news.html/bvb-sign-serhou-guirassy.html)
- **endrick**: [Official source 1](https://www.realmadrid.com/en-US/football/first-team/players/endrick-felipe-moreira-de-sousa)

