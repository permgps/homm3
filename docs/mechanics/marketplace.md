# Marketplace and resource silo: trade rates by the number of marketplaces, and the silo's daily yield

> Roadmap stage 3 · T-33 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how a player swaps one resource for another at a marketplace, how the rate depends on how many marketplaces the player owns, how a trade is counted in whole units, and what the resource silo of each faction yields per day. Task 16 builds the market (`town/market.ts`: `marketRate`, `marketCount`, the command `trade`); the silo is a row of `TOWN_BUILDINGS` with its `resourcePerDay` effect (task 15, from `town-buildings.md`); task 17 builds the market dialog from `town-screen.md`. The building costs and requirements of the marketplace and the silo are in `town-buildings.md` and are not repeated here. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **What the building does.** A marketplace lets its owner swap resources for other resources at a fixed rate, and the more marketplaces the player owns across all towns, the better every rate gets ([marketplace](https://heroes.thelazy.net/index.php/Marketplace); [manual, marketplace window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)). The rate is the same in each of the player's marketplaces; it depends only on how many the player owns, not on the town the window is opened in.
- **Resource classes.** For trading, the seven resources form three classes: gold; the two common resources, wood and ore; and the four rare resources, mercury, sulfur, crystal and gems ([rate table](https://heroes.thelazy.net/index.php/Template:Marketplace), legend under the table).
- **The rate table.** The wiki gives the rates as a table with one row per number of marketplaces, from **1** to **9**, the last row standing for nine or more ([rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)). Each cell is a pair "give → get". When gold or a resource is bought, the pair is "N of what is paid → **1** of what is bought"; when a resource is sold for gold, it is "**1** resource → N gold". The full table is under *Content tables*. With one marketplace, for example, one common resource costs **2500** gold, one rare resource **5000** gold, and a common resource sells for **25** gold, a rare one for **50** gold; with nine or more, the same trades are **500**, **1000**, **125** and **250** ([rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).
- **No formula behind the cells.** The cells are whole numbers that do not follow one rounding rule of a single scale (derived from the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace): the common-for-common column runs **10, 7, 5, 4, 3, 3, 3, 2, 2**, so one step is rounded up and another down). The table itself is the rule.
- **Nine is the best rate.** Rates stop improving at nine marketplaces; the same cap holds for the reference's town-specific trading buildings that reuse the marketplace count ([marketplace](https://heroes.thelazy.net/index.php/Marketplace)).
- **How a trade is made.** The window lists the kingdom's resources on one side and the market's offers with their rates on the other; the player picks what to give and what to get, sets the amount with a slider or a maximum button, and confirms ([manual, marketplace window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)). Since every cell is a pair of whole numbers, a trade is a whole number of "lots": buying k units at "N → 1" costs k × N; selling k units at "1 → N" yields k × N gold (derived from the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) and the slider of the [manual page](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)). No fractional unit changes hands.
- **Giving resources away.** The same window lets a player give resources to another player (allies on maps that define them) ([manual, marketplace window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)).
- **The trading map location** trades at the rate of five marketplaces, whatever the visitor owns ([trading map location](https://heroes.thelazy.net/index.php/Trading_Post)).
- **Resource silo.** Built after the marketplace, it adds resources every day, which ones depending on the town kind: either one unit of the rare resource that town's top-tier creature needs, or **1** wood and **1** ore ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)). The knights' town yields **1** wood and **1** ore; the woodland town yields **1** crystal ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)).

## Edge cases

- **Zero marketplaces.** A player without a built marketplace has no market window in any town and cannot trade (there is no row for **0** in the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).
- **More than nine.** Ten or more marketplaces trade at the nine-marketplace row ([marketplace](https://heroes.thelazy.net/index.php/Marketplace)).
- **Same resource on both sides.** Swapping a resource for itself is not offered; in the window's picture the selected resource's own offer is marked unavailable ([manual, marketplace window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)).
- **Not enough to pay.** A trade the kingdom cannot pay for is refused; the largest affordable whole number of lots is what the maximum button picks ([manual, marketplace window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)).
- **Count changes during the turn.** Building a marketplace, capturing a town that has one or losing one changes the count at once, so the next trade uses the new row (derived: the rate depends only on the count owned, [marketplace](https://heroes.thelazy.net/index.php/Marketplace)).
- **Marketplaces in towns of other kinds** count the same; any town the player owns with a marketplace adds one (derived, same reason).
- **Silo on the day it is built.** The silo produces "each day" ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)); the pages read do not say whether the day of construction already pays. Ours pays from the next day start (*What we change and why*).

## Reference edition vs later edition

- The later edition adds a town whose special building counts as two more marketplaces ([marketplace](https://heroes.thelazy.net/index.php/Marketplace)). Not adopted.
- The rate table itself, the trading map location and the silo yields of the two towns our factions follow: no known differences on the pages read (the later edition's three new town kinds add their own silo rows, [resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)).

## What we adopt

Boundary: the rate table, the three resource classes, the whole-lot trade, the count of marketplaces as the only input, the cap at nine and the silo's per-day yield are game rules and numbers adopted as facts; no window text, picture, offer sentence or proper name of the reference game is copied, and every label of our market dialog is our own, in `src/i18n/ru.ts`.

- **Rates** 1:1 from the reference table for **1** to **9** marketplaces and every pair class (*Content tables*; [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)); a count above **9** uses the row of **9** (the user asked for "формула 1:1" in CL-106; the table is that rule).
- **Count**: the number of towns owned by the trading player that have a built `marketplace` (`marketCount(state, playerId)`).
- **Where**: a trade is made from the market dialog of one of the player's towns that has a `marketplace`; no hero needs to be present.
- **Whole lots** as described: buying k units at "N → 1" costs k × N; selling k units at "1 → N" yields k × N gold. A trade between two different non-gold resources is always "N → 1" in the table, so it buys k units (derived from the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).
- **Refusals**: the same resource on both sides; zero marketplaces; a town without a marketplace or not the current player's; k < 1; not enough of the resource given.
- **Silo yields** (assumption A7): `order` «Склад руды и дерева» gives **1** ore and **1** wood a day (`fixed by the user (CL-213)`); `forest` «Склад самоцветов» gives **1** gem a day (`fixed by the user (CL-216)`). These are the silo rows of `town-buildings.md`.

## What we change and why

- **The Forest silo yields gems, not crystal.** The woodland town of the reference yields **1** crystal ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)); the user fixed **1** gem for our Forest faction (`fixed by the user (CL-216)`, assumption A7). The Order silo matches the reference.
- **The silo pays from the next day start**, together with the halls' income at day start (`our value`; the pages read do not settle the day of construction, and paying at day start keeps all income in one place, `town-hall-fort.md`).
- **No giving resources to other players.** The game has no alliances between players in this run; the reference's gift function is not built.
- **No trading map location in stage 3.** Its fixed five-marketplace rate is recorded for the map-object brief of stage 7.
- **No town-kind trading upgrades** (artifact or creature trading): our two trees have none.

No part of this brief was stopped. The study line's page `Trading_post` does not exist under that spelling (HTTP 404); the page is `Trading_Post` and was read under that name.

## Formula

```
marketCount(state, playerId) = number of towns t with t.owner == playerId and "marketplace" in t.built

pairClass(from, to):                      // from != to
    gold   -> common : "goldToCommon"      gold   -> rare : "goldToRare"
    common -> gold   : "commonToGold"      rare   -> gold : "rareToGold"
    common -> common : "commonToCommon"    common -> rare : "commonToRare"
    rare   -> common : "rareToCommon"      rare   -> rare : "rareToRare"
    where common = wood, ore; rare = mercury, sulfur, crystal, gems

marketRate(state, playerId, from, to): { give, get } | null
    n = marketCount(state, playerId); if n == 0 or from == to: null
    return MARKET_RATES[min(n, MARKET_MAX_COUNT)][pairClass(from, to)]

trade(state, townId, from, to, lots):     // lots: whole number >= 1
    town is the current player's and has "marketplace"         // else refused
    rate = marketRate(...)                                     // null -> refused
    pay  = rate.give × lots of `from`; receive = rate.get × lots of `to`
    player has >= pay of `from`                                // else refused "resources"
    resources[from] -= pay; resources[to] += receive; event resourcesTraded

dayStart(owner): for each owned town, for each active building with resourcePerDay: add it (silo)
```

Example lots: with one marketplace, buying **3** ore (`example`) costs 3 × 2500 = **7500** gold (derived from the **2500** gold cell, [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)); selling **4** gems (`example`) yields 4 × 50 = **200** gold (derived from the **50** gold cell, [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).

## config.ts keys

- `MARKET_RATES`: `Record<1 | 2 | … | 9, Record<PairClass, { give: number; get: number }>>`, the table under *Content tables*, one row per marketplace count ([rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).
- `MARKET_MAX_COUNT = 9`: the count above which the rate no longer improves ([rate table](https://heroes.thelazy.net/index.php/Template:Marketplace), row "9+"; [marketplace](https://heroes.thelazy.net/index.php/Marketplace)).
- The silo needs no key: its yield is the `resourcePerDay` effect of the `resourceSilo` row of each faction in `TOWN_BUILDINGS` (`town-buildings.md`).

## Content tables

`MARKET_RATES`, all cells from the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace). "a → b" means: give a, get b. Gold → resource and resource → resource cells buy **1** unit; resource → gold cells sell **1** unit.

| Marketplaces | `goldToCommon` | `goldToRare` | `commonToGold` | `commonToCommon` | `commonToRare` | `rareToGold` | `rareToCommon` | `rareToRare` | Source |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 2500 → 1 | 5000 → 1 | 1 → 25 | 10 → 1 | 20 → 1 | 1 → 50 | 5 → 1 | 10 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 2 | 1667 → 1 | 3333 → 1 | 1 → 37 | 7 → 1 | 13 → 1 | 1 → 75 | 3 → 1 | 7 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 3 | 1250 → 1 | 2500 → 1 | 1 → 50 | 5 → 1 | 10 → 1 | 1 → 100 | 3 → 1 | 5 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 4 | 1000 → 1 | 2000 → 1 | 1 → 62 | 4 → 1 | 8 → 1 | 1 → 125 | 2 → 1 | 4 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 5 | 833 → 1 | 1667 → 1 | 1 → 75 | 3 → 1 | 7 → 1 | 1 → 150 | 2 → 1 | 3 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 6 | 714 → 1 | 1429 → 1 | 1 → 88 | 3 → 1 | 6 → 1 | 1 → 175 | 1 → 1 | 3 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 7 | 625 → 1 | 1250 → 1 | 1 → 100 | 3 → 1 | 5 → 1 | 1 → 200 | 1 → 1 | 3 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 8 | 556 → 1 | 1111 → 1 | 1 → 112 | 2 → 1 | 4 → 1 | 1 → 225 | 1 → 1 | 2 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |
| 9 or more | 500 → 1 | 1000 → 1 | 1 → 125 | 2 → 1 | 4 → 1 | 1 → 250 | 1 → 1 | 2 → 1 | [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace) |

Silo rows (from `town-buildings.md`, repeated for the tests): `order` `resourceSilo` `resourcePerDay` **1** wood and **1** ore (`fixed by the user (CL-213)`); `forest` `resourceSilo` `resourcePerDay` **1** gems (`fixed by the user (CL-216)`).

## Tests

For task 16, `src/game/town/market.test.ts`; expected values are this brief's table, kept in the test file (F-2), with `// brief: docs/mechanics/marketplace.md#content-tables`.

- **Rates for 1 … N marketplaces** (the user's acceptance, CL-108): for every count from **1** to **9** and for **10** (`example`), and for every one of the eight pair classes, `marketRate` returns the cell of the table above; the counts **9** and **10** return the same row. One concrete pair per class is enough per count (for example wood → ore for `commonToCommon`, wood → gems for `commonToRare`, gems → wood for `rareToCommon`, sulfur → crystal for `rareToRare`).
- **Count**: a player with marketplaces in **3** of its towns (`example`) and a fourth town without one gets `marketCount` **3**; a marketplace in another player's town is not counted.
- **Whole lots**: with **1** marketplace, `trade` of **3** lots gold → ore takes **7500** gold and gives **3** ore; **4** lots gems → gold takes **4** gems and gives **200** gold (derived above); with **2** marketplaces, **2** lots wood → ore takes **14** wood and gives **2** ore (derived: 2 × the **7** of the [rate table](https://heroes.thelazy.net/index.php/Template:Marketplace)).
- **Refused, state unchanged** (`JSON.stringify` equal): **0** marketplaces; wood → wood; **0** lots; **7499** gold for the **7500**-gold trade (`example`); a town without a marketplace; a town of another player.
- **Count changes at once**: building a second marketplace (another town) between two trades moves the second trade to row **2** (`example`).
- **Silo**: an `order` town with `resourceSilo` adds **1** wood and **1** ore at the next day start, a `forest` town **1** gems (`fixed by the user (CL-213)`, `fixed by the user (CL-216)`); nothing on the day it is built.

## Sources

Study line of T-33: `Marketplace`, `Trading_post`, `Resource_Silo`.

- https://heroes.thelazy.net/index.php/Marketplace — what the building does, the cap at nine, the later edition's extra marketplaces.
- https://heroes.thelazy.net/index.php/Trading_post — no page under this spelling (HTTP 404); read as https://heroes.thelazy.net/index.php/Trading_Post — the map location at the rate of five marketplaces.
- https://heroes.thelazy.net/index.php/Resource_Silo — the silo's daily yield per town kind.
- https://heroes.thelazy.net/index.php/Template:Marketplace — the rate table and the resource classes.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53 — the marketplace window: sides, slider, maximum, giving to another player.

Project files read: `docs/mechanics/town-buildings.md` (marketplace and silo rows), `src/game/content/resources.ts` (`RESOURCE_IDS`).
