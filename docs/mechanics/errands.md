# Errands: a hero leaves on a task and comes back with an outcome

> T-115, T-116, T-117 · Rules studied: the reference edition · Research date: 2026-12-23

This brief fixes the errands: the board of a player's taverns, the sending of a hero with its army for 2–5 days, its return, the roll of the outcome, the reward, the wound, and the computer player's part. It gives the rule (`src/game/town/errands.ts`, called by the command `sendOnErrand`, the day start and the creation of a game), the table (`src/game/content/errands.ts`) and the decisions of the computer (`src/game/ai/errands.ts`). The free place in the tavern belongs to [tavern](tavern.md) and [captivity](captivity.md), *Return to a tavern*. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: an *errand* is a task from the board; a *chain* is an errand of three steps; an *offer* is a place of the board with an errand in it; a hero is *away* while it is on an errand (`GameState.absences`); the *town of departure* is where it was sent from.

## How the reference game does it

- **No hero leaves the map on a task.** The nearest rule is the seer's hut, a building of the map that gives a quest ([seer's hut](https://heroes.thelazy.net/index.php/Seer%27s_Hut)):
  - the quest names a condition: a level or primary skills, a hero or a stack to beat, artifacts, creatures or resources to bring, or being a certain hero or colour; what is brought is lost;
  - the reward is experience, spell points, morale, luck, a resource, a primary skill, a secondary skill, an artifact, a spell or creatures;
  - several quests of one hut open one after another;
  - on random maps the quest is always to bring an artifact, and the reward is creatures, gold or experience.
- **The departure.** There the hero does the quest itself, on the map, for as long as the player wants, and the reward is certain. Here the hero is off the map for a fixed number of days and a roll decides.

### The idea from another game

The idea comes from Brigandine: a hero who does not fight is sent away on a task for some time. The page on Forsena says that a knight with its troop can be sent on quests and is then unavailable for a number of turns, with mostly random results, and that rulers cannot go; the page on Runersia says that idle knights are sent on quests for rare items ([Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia)). Only the idea is taken. Changed: the player sees the errand, its days, its reward and the chance before sending; the chance depends on the hero; every hero may go; the errands, chains, rewards and texts are ours.

## Edge cases

All of them are our own rule (`our value`).

**The board.**

- A place stays empty when nothing is left to draw. A taken offer leaves its place empty until the week start, unless the next step of a chain comes there.
- A step that succeeds during a week with no empty place on the board: the next step comes with the next week start, in the first place.
- The chain of a player is the active one from the sending on its first step until its last step succeeds. A failed step stays the next one; with a full board it waits for the week start as well.
- A player without a tavern has a board and nobody to read it. A player out of the game gets no board.
- A step that succeeds on the first day of a week: the hero returns first and the new boards of the week are drawn after that, so the next step stands on the new board already, and the player hears of one new board, not of two.

**The sending.**

- A hero in the garrison may go although another hero stands at the gates: it does not pass through the visiting place. It is refused when the player already has 8 heroes, those away counted; a visiting hero is one of the 8 already.
- The town loses the hero's army as its defence. A route and a sleep mark are dropped; effects of a day or a week run on and end in time.
- A hero with a choice waiting (a level, a title, a visit) does not go.

**The return.**

- The gates are taken: into the garrison, when no hero is there. It takes the stacks that wait there by the rule of [garrison](garrison.md): as far as places and Authority reach; the rest stays in the garrison, and the window of the return says how many. Both places taken: the hero waits and tries again on the next day. Nothing is rolled while it waits.
- Several heroes of one town on one day come in the order of their ids: the first at the gates, the second into the garrison, the third waits.
- The town of departure was lost: the nearest own town in a straight line, a tie going to the smaller id. No own town: the hero goes to the pool with its skills and its army, no tavern place is touched, nothing is rolled, and the outcome is `noTown`.
- A hero back on a day gets that day's spell points and movement like any other; a wound acts at once.
- A player who leaves the game: its heroes away go the way of its heroes on the map ([captivity](captivity.md)).
- A player whose only hero is away and who has no town: the seven days without a town run while the hero is away ([victory-loss](victory-loss.md)). A hero that comes back to no town leaves its player with no hero and no town, so the player is out of the game at once, on the day of the return.

**The screens.**

- The screen of a hero away opens read-only at any time, also while computer players move, and closes when the hero is back: the window of returns tells where it is. A hero of a town does not open while computer players move, and the kingdom overview stays open then.
- A day start that ends the game: the summary comes alone. The returns, the captivity messages and the choices of a level still unread are dropped with it.
- The window of the last hero lost, while the game goes on for a hero away or a town: `Enter` and `Esc` play on; a new map starts only from its own button.

**The wound.** A wounded hero does not go, so a second wound never comes on top of the first. A wound counts down wherever the hero is: on the map, away, held, or saved in the pool. Of a captive nothing remains to count, it loses its timed effects when it is taken.

**The reward.**

- Experience is what the hero really gained, with its own experience bonus and up to the highest level.
- An artifact goes to a free slot, else to the backpack; it may complete a combination.
- In the challenge of the combination an errand brings none of its parts, and a carrier back to no town leaves its parts at the entrance of the town it left ([challenges](challenges.md)).
- Creatures: the hero's army (the same creature or a free slot), else the garrison of the town where the hero is back, else gold at their hiring price.
- A new hero: see *A new hero*.
- The computer's difficulty does not multiply errand rewards.

**Saves.** A save of version 10 has no board: it stays empty until the next week start. A player that was already out of the game in such a save gives its tavern's places and its saved heroes back to the pool, as one that leaves the game now.

## Reference edition vs later edition

- No known differences that matter here: neither edition sends a hero away on a task ([seer's hut](https://heroes.thelazy.net/index.php/Seer%27s_Hut)).

## What we adopt

Boundary: that a task has a condition, a reward and sometimes a sequel is an idea and free; no quest, text, name, picture or table of another game is copied. All errands, their names and texts are ours, in `src/i18n/ru.ts`.

- **Kinds of reward** known from the hut: experience, gold, a resource, creatures, an artifact, a primary skill ([seer's hut](https://heroes.thelazy.net/index.php/Seer%27s_Hut)). A new hero is our addition.
- **Steps one after another** ([seer's hut](https://heroes.thelazy.net/index.php/Seer%27s_Hut)): our chains.
- **The limit** of 8 heroes ([heroes](https://heroes.thelazy.net/index.php/Hero)), those away counted.

### The board

One board for each player, shown in every own town with a tavern: `ERRAND_OFFERS` places with distinct errands drawn with equal weight. It is filled when the game is created (the last draw of the creation, so nothing else of a new game depends on it) and at every week start. At most one offer is a step of a chain. The next step of the active chain takes the first place, unless a hero is away on it. Not drawn: an errand this player has a hero away on, a finished chain, another chain while one is active. A refresh does not touch the heroes away.

### Sending

`sendOnErrand { heroId, townId, slot }`: the visiting or garrison hero of an own town with a tavern leaves with its whole army and all its artifacts. It cannot be called back, does not defend the town, sees nothing, earns nothing, and neither it nor its army can die. A refusal changes nothing and names its reason, the first that holds in this order:

| Reason | When |
|---|---|
| `invalid` | not an own hero on the map or in a garrison, not an own town, no such place of the board |
| `rule` | the town has no tavern; the hero is neither its visiting nor its garrison hero; the place is empty |
| `pendingChoice` | the hero has a choice waiting |
| `wounded` | the hero carries a wound |
| `heroLimit` | a garrison hero, and the player already has 8 heroes |

### The outcome

Rolled at the return, never earlier. *Fits* means: the errand names the hero's class, or a skill the hero has at any level.

- **Success**: the experience of the difficulty and the reward of the table; for a step of a chain, the next step.
- **Failure**, in equal parts: nothing, or a wound (`ERRAND_WOUND_CHANCE`).
- **A wound**: `WOUND_MOVEMENT_PERCENT` to the hero's movement points on land for `WOUND_DAYS` days, the day of return being the first. The effect is `movementLandPercent` of the source `errand` with the duration `{ kind: "days" }` ([bonus-system](bonus-system.md)).

### A new hero

It is drawn for a place of the player's tavern by the present rule of that place: place 1 (a hero of the player's faction while one is available) unless it is protected, else place 2 (any faction) unless it is protected. It costs nothing to hire and stays until it is hired, also through week starts; a hero that left a battle may push it out, for 2500 gold ([captivity](captivity.md), *Return to a tavern*). With both places protected or nobody left to draw it is `HERO_HIRE_COST` gold. All other conditions of a hire hold ([tavern](tavern.md)).

### The computer player

- An idle hero in an own town with a tavern goes on an errand when another hero of the player is on the map (not in a garrison, not away), none of the player's towns is threatened ([adventure-ai](adventure-ai.md)), its own town would not be threatened without the hero and its army, and none of the hero's goals scores higher than its best goal «explore». A hero without any goal is idle too.
- It takes the offer with the highest *chance × value ÷ days*; a tie goes by the seeded draw of [adventure-ai](adventure-ai.md). The value is the reward in gold by `GOLD_VALUES`; of several resources or creature tiers, their mean; experience has no price and is left out.
- The goal `takeErrand` brings an idle hero to an own town with a tavern and free gates while the board has an offer, on the same conditions.
- It decides after the business of its towns and before its heroes walk, town by town, the visiting hero before the garrison hero.
- A hero that came back into a garrison goes on the next errand or steps out as soon as the gates are free and the town is not threatened.
- A hero that costs nothing is hired first, at any gold, below its difficulty's `maxHeroes`.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| `ERRAND_OFFERS` | **3** places | the user's starting number: a choice, and not one for every hero |
| days | easy **2**, medium **3**–**4**, hard **5** | the user's starting numbers: a hard errand takes most of a week |
| `ERRAND_CHANCE_BASE` | **70**, **50**, **30** % | the user's starting numbers: a novice should think twice about a hard one |
| `ERRAND_CHANCE_PER_LEVEL`, `ERRAND_CHANCE_FIT` | **5** a level, **15** | the user's starting numbers: three levels are worth as much as the right skill |
| `ERRAND_CHANCE_MIN`, `ERRAND_CHANCE_MAX` | **10**, **95** % | the user's starting numbers: never certain. The table's lowest is 30, so the lower bound guards later entries |
| `ERRAND_EXPERIENCE` | **300**, **700**, **1500** | the user's starting numbers |
| `ERRAND_WOUND_CHANCE` | **50** % of the failures | in equal parts, *The outcome* |
| `WOUND_DAYS`, `WOUND_MOVEMENT_PERCENT` | **3** days, **−20** % | the user's starting numbers: a price for a failure that is felt and passes |
| amounts of the rewards | *Content tables* | the user's starting numbers |
| `AI_GOAL_VALUES.takeErrand` | **25** | the user's starting number: just above «explore» (20) |
| `GOLD_VALUES` | *config.ts keys* | the middle between the market's best buying and selling rates for resources, the class value for artifacts, the price of a hire for a hero |

**The bench.** `npm run sim -- games --baseline` (160 games of two computer players on size S up to day 112, seed 1), beside the baseline measured before the new mechanics. The limits for this rule: at most **35** unfinished games of 160 (the baseline's 26 plus 9), and errands bring at most **15 %** of all income.

| Figure | With captivity and errands | With captivity | Baseline |
|---|---|---|---|
| games without a winner by day 112 | **26** of 160 (16.25 %) | 28 (17.50 %) | 26 (16.25 %) |
| games without a winner by day 56 | 43 | 44 | 45 |
| median level of the best hero on days 28, 56, 84 | 3.5, 4.5, 5 | 3, 4, 4 | 3, 4, 3 |
| hero defeats, retreats, surrenders a game | 2.31, 0.49, 2.21 | 2.42, 0.54, 2.13 | 2.41, 0.51, 2.11 |
| won by the winner of the first battle of two heroes | 71.43 % | 58.33 % | 65.67 % |
| errands sent, succeeded in all games | 400, 290 | — | — |
| errand income as a share of all income | **0.73 %** | — | — |

Both limits hold with the starting numbers, so none of them was changed. The share is far below its limit because the computer sends only idle heroes: 2.5 errands a game.

## Formula

```
board (creation of the game, week start), players in order, the eliminated skipped:
    places = [next step of the active chain], unless no chain is active or a hero is away on it
    until there are ERRAND_OFFERS places: draw with equal weight among the errands that are
        not on this board, not under way for this player,
        no chain while one is active, not a finished chain, no second chain on the board
        (a chain is offered by its first step); nothing left: the place is empty

return, at a day start with day ≥ day of sending + days of the errand, heroes in the order of their ids:
    after the escapes of the captives, before the new boards of a week, spell points, income and movement
    town = the town of departure, if still own; else the own town with the least (dx² + dy²), tie: the smaller id
    no town → the pool, `noTown`
    gates free → visitor; else no garrison hero → garrison hero, it takes what fits and the rest stays; else wait

chance  = min(ERRAND_CHANCE_MAX, max(ERRAND_CHANCE_MIN, base + ERRAND_CHANCE_PER_LEVEL × (level − 1) + (fits ? ERRAND_CHANCE_FIT : 0)))
success = roll × 100 < chance                       roll in [0, 1), the game's stored RNG
failure → second roll × 100 < ERRAND_WOUND_CHANCE: wound, else nothing
success → experience, then the rewards in the order of the table; "or" is one more draw with equal weight

creatures = weeks × growth of the basic creature of the tier, of the player's faction
```

A hero of level 1 that does not fit an easy errand has 70 %; one of level 4 that fits has 70 + 15 + 15 = 100, held at 95 %.

**Income of the bench** (`src/game/sim.ts`). What the players receive from towns (halls and silos), mines, map objects (piles, campfires, chests taken as gold, artifacts, points of primary skills, freed heroes; creatures at their hiring price less the gold paid for them) and errands, valued by `GOLD_VALUES`. Left out: what heroes and their armies earn a day or a week, ransoms, trade, spoils of battle, starting resources, experience.

**Events.** `errandsRefreshed` (a new board, or the next step of a chain on it), `heroSentOnErrand` with the day of return, `heroReturned` with the outcome (`success`, `nothing`, `wound`, `noTown`) and the list of what was really received after every conversion, empty when nothing was. The town of `heroReturned` is null with `noTown`.

## config.ts keys

- `ERRAND_OFFERS = 3`
- `ERRAND_CHANCE_BASE = { easy: 70, medium: 50, hard: 30 }`, `ERRAND_CHANCE_PER_LEVEL = 5`, `ERRAND_CHANCE_FIT = 15`, `ERRAND_CHANCE_MIN = 10`, `ERRAND_CHANCE_MAX = 95`
- `ERRAND_EXPERIENCE = { easy: 300, medium: 700, hard: 1500 }`
- `ERRAND_WOUND_CHANCE = 50`
- `WOUND_DAYS = 3`, `WOUND_MOVEMENT_PERCENT = -20`
- `AI_GOAL_VALUES.takeErrand = 25`
- `GOLD_VALUES`: gold 1, wood and ore 250, crystal, gems, sulfur and mercury 500; an artifact 2000, 5000, 10 000, 20 000 by class from treasure to relic (`ARTIFACT_CLASS_AI_VALUE`); a point of a primary skill 2000; a hero `HERO_HIRE_COST`. Creatures count at their hiring price.

## Content tables

`ERRANDS` in `src/game/content/errands.ts`. The amounts by difficulty: gold 1000 / 2000 / 3500; 5 wood or ore, 4 of one rare resource; one week's growth of the basic creature. Every success also brings the experience of its difficulty. "Or" is drawn with equal chance.

| Id | Difficulty, days | Fits: classes; skills | Reward |
|---|---|---|---|
| `escortCaravan` | easy, 2 | —; `logistics`, `pathfinding` | 1000 gold |
| `drillRecruits` | easy, 2 | `marshal`; `leadership` | creatures of tier 1 or 2 |
| `clearRoad` | easy, 2 | —; `scouting`, `offense` | 5 wood or ore |
| `tendVillage` | easy, 2 | `chaplain`; `firstAid` | 1000 gold |
| `trackBeast` | medium, 3 | `hunter`; `archery` | creatures of tier 3 |
| `oldArchive` | medium, 3 | `seer`; `scholar`, `wisdom` | a treasure artifact |
| `borderTalks` | medium, 4 | —; `diplomacy`, `estates` | 4 of crystal, gems, sulfur or mercury |
| `sunkenShrine` | hard, 5 | —; `waterMagic`, `mysticism` | +1 spell power or knowledge |
| `veteransOath` | hard, 5 | `marshal`, `hunter`; `tactics` | creatures of tier 4 or 5 |
| `wanderingSword` | hard, 5 | —; `leadership`, `diplomacy` | a new hero |

Chains: three steps, easy 2 days, medium 3, hard 5, each with the gold of its difficulty; each chain is completed once in a game.

| Id | Fits: skills | The last step also brings |
|---|---|---|
| `darkLighthouse` | `airMagic`, `scouting` | a minor artifact and +1 knowledge |
| `crownDebtor` | `estates`, `diplomacy` | 5000 gold and 6 of each rare resource |

An artifact is drawn with equal weight among those of the class a map may hold: no spell book, no combination ([map-artifacts](map-artifacts.md)).

## Tests

`src/game/authorityPlaces.test.ts`: the hero back in a garrison whose stacks are too heavy for it.

`src/game/town/errands.test.ts`: the board (distinct, equal weight, one chain step at most, the first place of the active chain, what is not drawn, the refresh and the heroes away, a player out of the game); every refusal of the sending with the state unchanged; what the hero takes along; the return at the gates, into the garrison, the wait without a roll, the lost town, the tie, no town; one message of a new board when a step succeeds on the first day of a week; the seven days of a player without a town, played through.

`src/game/town/errandOutcomes.test.ts`: `chanceWithin` at both bounds (a base of 0 at level 1 gives 10, a base of 70 at level 20 gives 95); `errandChance` for each difficulty; success, nothing and wound; every kind of reward and where it goes when it does not fit; both chains to their end, a failed step; the new hero and its place; `hireRefusal`; the movement points of a wounded hero, 1560 → 1248 for three days, also in the pool.

`src/game/content/errands.test.ts`: the table above, every reference. `src/game/content/extensibility.test.ts`: an entry added as data is offered, taken and paid. `src/i18n/i18n.test.ts`: the texts of every errand and step. `src/game/ai/errands.test.ts`: one case for each line of *The computer player*. `src/game/save.samples.test.ts`: the version 10 samples and the player already out of the game. `src/game/commands.test.ts`: the refusal, the replay of a log with errands, also through a save after every day. `src/game/sim.test.ts`: the counting of income.

`src/app/errands/errands.test.ts`: the board, the hero away, its screen while computer players move, the words of every kind of reward and of every outcome. `src/app/errands/returns.test.ts`: the window of returns on a day that starts in a computer player's turn, its place among the windows of a day, the level-up and the title after it, a day start that ends the game. `src/app/presenters/lastHero.test.ts`: the window of the last hero lost and its keys.

## Sources

- https://heroes.thelazy.net/index.php/Seer%27s_Hut — the quests, their rewards, their order and what random maps offer; about the first two thirds of the page were read.
- https://heroes.thelazy.net/index.php/Tavern — the price of a hire, the two places.
- https://heroes.thelazy.net/index.php/Hero — the limit of 8 heroes on the map.
- https://en.wikipedia.org/wiki/Brigandine_(video_game), https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — the idea of a hero sent away for some turns.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — mentions quests only in passing; a general link.

Project files read: `src/game/town/tavern.ts`, `src/game/town/captivity.ts`, `src/game/town/garrison.ts`, `src/game/adventure/turn.ts`, `src/game/ai/goals.ts`, `src/game/sim.ts`, [captivity](captivity.md), [tavern](tavern.md), [garrison](garrison.md), [bonus-system](bonus-system.md), [adventure-ai](adventure-ai.md).
