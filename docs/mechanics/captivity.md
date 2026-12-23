# Captivity: a beaten hero is held by the winner

> T-112, T-113, T-114 · Rules studied: the reference edition · Research date: 2026-12-23

This brief fixes what becomes of a hero that lost a battle against a player: it is held in a town of the winner, may be ransomed, taken into service, released, or escapes. It gives the rule (`src/game/town/captivity.ts`, called by `finishBattle`, the day start, the change of a town's owner and the elimination of a player), the return of a hero to its tavern (`returnToTavern`, used by retreat and surrender too) and the computer player's part (`src/game/ai/captivity.ts`). It replaces one rule of [battle-heroes](battle-heroes.md), the way of the defeated hero into the pool, for battles won by a player. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: a *captive* is a hero held after a lost battle (the hero of a map prison is a *prisoner*, another thing); its *holder* is the player that keeps it; its *former owner* the player it fought for; *service* means that it fights for its holder.

## How the reference game does it

- **There is no captivity.** A battle ends when one army is destroyed or a hero retreats or surrenders ([combat](https://heroes.thelazy.net/index.php/Combat)); a beaten hero leaves the map and its player. This is a departure from that rule.
- **The nearest rules**:
  - a hero that retreats keeps its artifacts, loses its army and can be hired again at once in its player's tavern; one that surrenders for gold keeps its army as well ([retreat and surrender](https://heroes.thelazy.net/index.php/Combat#Retreat));
  - a hero that retreats on the seventh day of a week, after its player's turn, fills one of the two tavern places of the new week ([retreat](https://heroes.thelazy.net/index.php/Combat#Retreat));
  - every hero costs **2500** gold to hire, whoever offers it, and one that takes a place during the week comes with **1** creature of the first level ([tavern](https://heroes.thelazy.net/index.php/Tavern));
  - a hero held in a prison of the map joins whoever frees it, unless that player already has **8** heroes ([prison](https://heroes.thelazy.net/index.php/Prison)).

### The idea from another game

The idea comes from Brigandine: a beaten hero is held by the winner and can come back. Only the idea is taken. Our heroes stay off the battlefield and are not killed or caught in it, so with us the whole lost battle decides, not a blow against the hero; the terms, prices and texts are ours. The page on Forsena says that a beaten commander leaves the battle and that its monsters may then be taken by the other side; the pages read do not describe a commander that is held, so the links are general ones: [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [the basics of Grand Edition](https://gemelog.jp/games/brigandine-grand-edition/basics/).

## Edge cases

All of them are our own rule (`our value`).

**Where a hero is.** A hero is in one place at a time: on the map or in a garrison (`GameState.heroes`), in a prison of the map, in the pool (`GameState.heroPool`; a tavern shows a hero of the pool and is no place of its own), held (`GameState.captives`), or away on a task (`GameState.absences`). A dismissed hero is in none and open to the taverns. No tavern offers a captive, an absent hero or a prisoner.

**Who counts.** An absent hero counts as its player's hero for the defeat, for the limit of 8 heroes and for the computer's gold reserve; a captive counts for none of them. Neither gives income, spell points or sight. The characteristics and the maximum of spell points of a hero off the map are the ones it had on it. The pool may be empty; a tavern place is empty then.

**The capture.**

- A battle lost by the limit of rounds, or with nobody left alive, is a defeat like any other.
- The defenders of a town cannot retreat, so a hero beaten in a town's defence is always taken when the winner owns a town after the battle; a winner without towns sends it to the pool.
- The capture is settled after the town has changed its owner: the hero beaten in a town's defence is held in that very town.
- A hero that beats another one of a player without any town: the loser goes to the pool, as after a defeat by neutrals.
- Level-ups that waited for a choice are kept and offered when the hero is back on the map.

**The town changes hands**, by a battle or by walking in.

- Taken by the captive's former owner: the captive is free and in that owner's tavern; several of one town in the order of their ids.
- Taken by anyone else: the captive passes on. Its term of service starts anew, its escape does not, and its ransom is allowed again.

**A player leaves the game.**

- The former owner: its captives may serve at once, also a holder they pass to later. Released or escaped, such a hero goes to the pool as a novice, without its level.
- The holder, when conquered: it has no town left, so it has no captives left either. With towns still in its hands (the debug command): the captives of living players return to their taverns, the others go to the pool as novices.
- Its own saved heroes in the pool and its absent heroes become novices; its tavern is emptied and not drawn any more, so the other taverns may offer all of them.

**Several heroes freed on one day.** The first takes place 1 of the tavern, the second place 2, the third waits in the pool with its level and skills and is offered to its own player only.

**Saves.** A save of version 10 knows no captives. It may hold one hero in a prison of the map and elsewhere too (a tavern could offer a prisoner then): the prison gets the first hero (in the order of `HEROES`) with an unused entry in the pool that no tavern offers, or stands empty when there is none; the other place is not touched.

## Reference edition vs later edition

- No known differences: neither edition has the rule ([combat](https://heroes.thelazy.net/index.php/Combat)).

## What we adopt

Boundary: prices, terms and the way a tavern works are rules and are adopted as facts; no text, name, picture or table of another game is copied.

- **The price of service** is the price of any hire, **2500** gold ([tavern](https://heroes.thelazy.net/index.php/Tavern)), and the hero comes with **1** creature of its faction's first level, as every hero that comes back during a week ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **The limit** of 8 heroes ([prison](https://heroes.thelazy.net/index.php/Prison)) stands in the way of a ransom and of service.
- **The kept place**: a hero that came back on the last day of a week, after its player's turn, is still offered in the new week ([retreat](https://heroes.thelazy.net/index.php/Combat#Retreat)); without it the hero would vanish before its player could hire it.
- **Artifacts** go to the winning hero as before ([battle-heroes](battle-heroes.md)).

### What may become of a captive

| Outcome | Who | Conditions | Result |
|---|---|---|---|
| ransom, `ransomHero` | former owner | ransom allowed; an own town with a tavern; its visiting place free; fewer than 8 heroes, absent ones counted; the price | the gold goes to the holder; the hero stands at that town's gates with full spell points, a day's movement and 1 first-level creature |
| service, `recruitCaptive` | holder | the term is over; the visiting place of the town that holds it free; fewer than 8 heroes; 2500 gold; no tavern is needed | the hero changes its owner and stands at that town's gates in the same way |
| release, `releaseCaptive` | holder | none | the hero returns to its former owner's tavern; every hero of the holder gets +1 morale until the end of the week, at most once a week |
| `setRansomAllowed` | holder | none; allowed at first | the ransom of this captive is allowed or not |
| escape, at a day start | nobody | the 28th day after the battle | as a release, without the morale |

A refusal changes nothing and names its reason, the first that holds in this order: `invalid` (no such captive or town), `ransomForbidden`, `rule` (the town has no tavern), `tooEarly`, `placeTaken`, `heroLimit`, `resources`.

### The computer player

- As a holder it never forbids a ransom and never releases. It takes a captive into service as soon as the rule allows, when `AI_GOLD_RESERVE` stays after the payment and it has fewer heroes than its difficulty's `maxHeroes`: the highest level first, a tie going to the smaller id.
- As a former owner it ransoms a hero of level `AI_RANSOM_MIN_LEVEL` or higher on the same two conditions, in the same order, into the town with the smallest id among its own towns that meet the conditions of the table. The reserve is the plain `AI_GOLD_RESERVE` also when it has no hero left: the ransom is that hero. A former owner always knows who holds its hero and where.
- It ransoms before it takes into service, and looks at the conditions anew for each step. Otherwise it hires in the tavern as before.
- A town that holds a captive of level `AI_RANSOM_MIN_LEVEL` or higher is worth `AI_CAPTIVE_TOWN_VALUE` more as the goal «capture the town», once, for every player and whoever's captive it is. The card of every town a player sees names the captives held in it with their levels, so the computer reads nothing a human could not.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| `CAPTIVE_SERVICE_DAYS` | **14** days | the user's starting number: two weeks to pay the ransom. Without a term the rule would not act in a game of two, where the fall of the other realm is the end |
| `CAPTIVE_ESCAPE_DAYS` | **28** days | the user's starting number: a month, twice the term of service, so that a holder without the gold has two weeks to find it |
| `RANSOM_BASE`, `RANSOM_PER_LEVEL` | **1000**, **400** a level | the user's starting numbers: 1400 at level 1, below a hire; 3000 at level 5; 5000 at level 10, two hires |
| `CAPTIVE_ARMY_COUNT` | **1** creature | as after a retreat (`RETREAT_ARMY_COUNT`) |
| `CAPTIVE_MERCY_MORALE` | **+1** until the end of the week, once a week | the user's starting number: a reason to release, too small to be worth collecting captives for |
| `AI_RANSOM_MIN_LEVEL` | **4** | the user's starting number: the price of level 4, 2600, is about that of a new hero |
| `AI_CAPTIVE_TOWN_VALUE` | **100** | a small addition to 800, below every other goal of a town |
| a freed hero does not push out a protected one | — | see *Formula*: a player must have a turn to hire a hero that came back |

**The bench.** `npm run sim -- games --baseline` (160 games of two computer players on size S up to day 112, seed 1), beside the baseline measured before the new mechanics. The limit for this rule is the baseline's number of unfinished games plus 9: **35** of 160.

| Figure | With captivity | Baseline |
|---|---|---|
| games without a winner by day 112 | **28** of 160 (17.50 %) | 26 (16.25 %) |
| games without a winner by day 56 | 44 | 45 |
| hero defeats, retreats, surrenders a game | 2.42, 0.54, 2.13 | 2.41, 0.51, 2.11 |
| won by the winner of the first battle of two heroes | 58.33 % | 65.67 % |
| captures, ransoms, services, releases, escapes in all games | 358, 18, 15, 0, 43 | — |

The limit holds with the starting numbers, so none of them was changed. The computer never releases a captive, hence no releases. Ransoms are few: the computer pays from level 4 on, and the median level of a player's best hero is 3 on day 28 and 4 on days 56 and 84.

## Formula

```
capture (finishBattle, after the town has changed hands), loser without retreat or surrender, the winning side has an owner W:
    town = the battle's town, if W owns it now
           else W's town with the least (dx² + dy²) to the battle, tie: the smaller id
    no town: to the pool, as after a defeat by neutrals
    captive = { hero, holder: W, townId, capturedDay: day, serviceDay: day + CAPTIVE_SERVICE_DAYS,
                escapeDay: day + CAPTIVE_ESCAPE_DAYS, ransomAllowed: true, capturedBy: the winning hero's definition or null }
    kept: level, experience, skills, spells, book, spell points, pending level-ups; the artifacts when no hero won
    gone: the army, the war machines but the catapult, timed effects, the route, the sleep mark

ransom price = RANSOM_BASE + RANSOM_PER_LEVEL × level
service      = day ≥ serviceDay
escape       = day ≥ escapeDay, at a day start: after the week's redraw of the taverns, before spell points, income and movement;
               captives in the order of their ids; then captiveReady for each captive whose serviceDay is that day
```

The battle is where the defender stood (its hero, or the town).

**Return to a tavern** (`returnToTavern`). Place 1 is `Player.tavern[0]`, place 2 is `Player.tavern[1]`. `Player.tavernMarks` keeps for each place the day a hero came back to it, whether its hire is free, and whether its player's turn of that day was over (`turnOver`).

```
protected(place) = the place holds a hero with a mark, and
                   (the mark is free, or it came back today, or today is a week start and it was kept through it)
freed or escaped : place 1 unless protected, else place 2 unless protected, else the pool with its level and skills
left a battle    : place 1, always (retreat and surrender); a protected hero there moves with its mark to place 2, unless that is
                   protected too: then it waits in the pool, and a free hire's player gets HERO_HIRE_COST gold instead
week start       : a place marked the day before with turnOver keeps its hero; every other place is drawn anew
former owner out of the game: the pool, as a novice
```

A returned hero is hired at the ordinary price ([tavern](tavern.md)); behind a free mark the hire costs nothing.

**Events.** `heroCaptured` (also when a captive passes to a new holder with the town: `cause` tells which), `heroRansomed`, `captiveJoined`, `captiveReleased` with its cause (`released`, `townRetaken`, `holderEliminated`), `captiveEscaped`, `captiveReady` (the term of service is over).

## config.ts keys

- `CAPTIVE_SERVICE_DAYS = 14`, `CAPTIVE_ESCAPE_DAYS = 28`
- `RANSOM_BASE = 1000`, `RANSOM_PER_LEVEL = 400`
- `CAPTIVE_ARMY_COUNT = 1`, `CAPTIVE_MERCY_MORALE = 1`
- `AI_RANSOM_MIN_LEVEL = 4`, `AI_CAPTIVE_TOWN_VALUE = 100`

## Content tables

None.

## Tests

`src/game/town/captivity.test.ts`:

1. One place: no tavern offers a captive, an absent hero or a prisoner; absent heroes count for the limit and the defeat, captives do not; an empty pool; the characteristics of a hero off the map; no income, no spell points; timed effects of an absent hero end.
2. Capture: the nearest town and the tie; the battle's town after it changed hands; a garrison without a hero; what is kept and what is lost; neutrals; a winner without towns; the limit of rounds and nobody left alive; retreat and surrender.
3. Outcomes: the prices 1400, 3000, 5000; every command with every refusal, the state unchanged; the 13th and the 14th day of service, the 27th and the 28th day of the escape; the morale once a week; `captiveReady` right after the escapes.
4. Edge cases: two and three heroes freed on one day; the protected places; a free hire pushed out; the week start; the town retaken and taken by a third player; the eliminations.

`src/game/ai/captivity.test.ts`: one decision per line of *The computer player*, and that a foreign captive in an unseen town changes nothing. `src/game/save.samples.test.ts`: the version 10 samples and the prison with a double. `src/game/commands.test.ts`: the refusals, the replay of a log with captivity, and every hero in one place after every day of the smoke run (`npm run smoke`).

## Sources

- https://heroes.thelazy.net/index.php/Combat — the end of a battle, retreat and surrender, the retreat on the last day of a week.
- https://heroes.thelazy.net/index.php/Tavern — the price of a hire, the two places, the army of a hero that fills a place during the week.
- https://heroes.thelazy.net/index.php/Prison — the hero of a map prison and the limit of 8 heroes.
- https://en.wikipedia.org/wiki/Brigandine_(video_game), https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia, https://gemelog.jp/games/brigandine-grand-edition/basics/ — general pages on the game the idea comes from; none describes a commander that is held.

Project files read: `src/game/adventure/battles.ts`, `src/game/adventure/turn.ts`, `src/game/town/tavern.ts`, `src/game/session/victory.ts`, `src/game/ai/town.ts`, [battle-heroes](battle-heroes.md), [tavern](tavern.md), [retreat-surrender](retreat-surrender.md), [victory-loss](victory-loss.md), [adventure-ai](adventure-ai.md).
