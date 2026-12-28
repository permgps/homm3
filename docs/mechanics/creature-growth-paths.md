# Growth of stacks: levels, stages and directions

> T-180, T-186 · T-181, T-182, T-183, T-184, T-185, T-187 are planned · Rules studied: the reference edition · Research date: 2026-12-29

This brief fixes how a stack grows: the levels its experience gives, the limit of every stage, what a level is worth, the lines of creatures with their stages and directions, the path a stack keeps and the traits it brings along, and how an older save is carried over. The advancement itself, its price and its place in a town, the replenishment, the weight of a stack and the 66 creatures that fill the lines are items of their own and are described here only by the numbers of their table. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: a *line* is a base creature with everything it may grow into; a *stage* is the step of a creature in its line, 0 for the base one; a *direction* is one of the ways to advance at every stage; the *path* of a stack is the list of the creatures of the stages it went through before the present one; a *trait* is what a stage brings and a stack keeps; *stack experience* is `ArmySlot.exp`, a *stack level* the number it gives; an *increase* is what a stack gains at certain levels; a stack is *ready* when it has all the experience of its stage and another stage follows.

## How the reference game does it

- **There is no such rule.** Experience belongs to heroes: "a measurement of hero's capability"; a won battle gives it to the hero, and nothing to the creatures ([experience](https://heroes.thelazy.net/index.php/Experience)). Levels of stacks are a departure from that.
- **Two forms, no more.** Every level of a town has a basic creature and one upgrade of it ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); the upgraded dwelling hires the upgraded form at once ([town](https://heroes.thelazy.net/index.php/Town)). Further stages, a choice between two directions and growth by battles are departures.
- **An upgraded creature has characteristics and abilities of its own**, written down for it as for any other ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); nothing of a stack's past acts on it.
- **Creatures of one kind are all alike**, so their stacks are merged and split without a loss; raised creatures need a stack of their kind or a free slot ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **A stack on the map** is of one creature; what it does when a hero comes is judged by its strength and its kind ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).

Stack experience was a departure of ours before this brief already ([stack-experience](stack-experience.md)): three stars without an upper limit. The levels replace them.

## Edge cases

All of them are our own rule (`our value`).

- **No field means 0.** A stack without experience has no field `exp`, one of a base creature or of stage I no field `path`; `0` and an empty path are never written.
- **Beyond the limit.** What a battle gives beyond the experience limit of the stage is lost. A stack at the limit still counts as one that fought.
- **Creatures of no faction** have lines of their own with stage 0 only: in an army they grow to level 10 and are never ready.
- **Summoned stacks and war machines** have no level. A copy has the experience and the path of its original, gains nothing and vanishes with it.
- **Creatures without morale** (undead, fearless, also by a trait of the path) get nothing from the morale of level 30 ([morale-luck](morale-luck.md)).
- **A wandering stack, a guard and the garrison of a town of nobody** store no experience. In battle, and when they join, their creatures have the least experience of their stage: stage I fights at level 10, stage II at 20, stage III at 30. The strength the player is told of and the experience for a win count it too.
- **A pack of a later stage** gets its path when it appears: one direction for every stage from I to the one before its own, drawn from the game's stream after every other draw of the week start. While the lines have no stage II nothing is drawn.
- **Merging** needs the same creature reached by the same path; two stacks of one creature with different paths take two slots and swap places instead.
- **A split** gives both parts the experience and the path.
- **A lost level that costs nothing** is not asked about: the question comes when an increase or the readiness is lost.
- **Necromancy.** The gain comes first; then the raised creatures, who have no experience, join their stack and may lower its level again. The window of results tells the level after that.
- **A disguised army** shows the least level of the creature it seems to be, not its own.
- **Towers** of a siege do not count the upgrades of dwellings ([siege](siege.md)).
- **The same trait twice.** The same ability on the present creature and on the path, or on two stages of the path, does not add up: for every parameter the stronger value acts. An aura for the own side and one against the enemy are two different traits.
- **Two stacks of one creature that came by different paths** and give the same aura count once, with the greater value.
- **Saves of version 11.** A creature that was upgraded is of stage I of its direction: experience below 30 becomes 30, above 80 becomes 80. A base creature, one of no faction too, keeps at most 30. This holds for heroes, captives, heroes away on an errand and those saved in the pool, garrisons and every stack of a battle in progress, also of no player. The stacks on the map and the guards keep their shape. `upgradedDwelling<N>` is `dwelling<N>Upgrade1` now. A line about new stars that the player had not read yet is dropped; the other news stay.

## Reference edition vs later edition

- No known differences that matter here: neither edition has levels of stacks or a third form of a creature ([experience](https://heroes.thelazy.net/index.php/Experience), [list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)).

## What we adopt

Boundary: that a creature has a basic and an upgraded form, that each form has characteristics of its own, and that a stack is one slot of like creatures are rules, adopted as facts; the lines, their creatures, the numbers of the stages, all names, signs and texts are ours.

- **One creature a stage, with characteristics of its own.** A stack is always of one creature of the table ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); its past adds abilities, never characteristics.
- **The abilities** of a stage come from the library as it is ([creature-abilities](creature-abilities.md)).
- **The gain of a won battle** stays as it was: 10 points, 20 against an enemy at least as strong, none against one below a quarter of the own strength ([stack-experience](stack-experience.md)).

## What we change and why

| What | Our value | Reason |
|---|---|---|
| levels | **1 to 30**; 1–10 in equal steps to 30 points, 10–20 five points each, 20–30 seven each | the user's table; 30, 80 and 150 are the former thresholds of the stars |
| level limit of the stages 0, I, II, III | **10, 20, 30, 30** | the user's numbers: without advancing a stack grows no further |
| experience limit of the stages | **30, 80, 150, 230** | the user's numbers: what stage III gathers beyond 150 is a reserve for replenishment |
| increase at levels 5, 15 and 25 | attack **+1**, defence **+1** | the user's numbers |
| increase at level 30 | morale **+1** | the user's number; the speed of the third star is gone |
| `INCREASE_STRENGTH_PERCENT` | **5** % of a stack's strength per increase reached | the share a star had |
| merging | the average weighted by numbers, rounded down | as before |
| directions | **two**: onslaught and fortitude | the user's choice: to strike or to hold |

**Three creatures of stage I got their trait** when the lines were written down: `hurler` shoots without a distance penalty, `ironclad` takes no charge bonus, `warhound` strikes without retaliation. The first two add nothing to the value method. The third adds to it ([creature-balance](creature-balance.md)), so `warhound` pays with one point of attack and in gold: attack 8 for 9, AI value 447 for 365, fight value 356 for 299, price 330 for 270. The strength of the order's stage I stays within `FACTION_STRENGTH_TOLERANCE` in every combination.

**The ceiling of the damage** stays at **70** % for everything added to a strike at once: the three increases of level 30 give the +3 attack the third star gave (`src/game/testing/damageBonus.test.ts`).

## Formula

```
exp(level n)  = ceil(30 × (n − 1) / 9)     for n from 1 to 10
              = 30 + 5 × (n − 10)          for n from 10 to 20
              = 80 + 7 × (n − 20)          for n from 20 to 30
level(exp)    = the greatest n with exp(n) ≤ exp, at most 30; no field is 0

gain at the end of a won battle:  exp = min(expLimit of the stage, exp + gain)
ready(stack)  = a faction's creature, a further stage exists, exp ≥ expLimit of the stage
increases(exp) = the rows of LEVEL_INCREASES whose level ≤ level(exp); they add up
bonuses of a unit += the sum of its increases, source { kind: "level", id: the last level reached }

merge(a, b)   : only when creature and path are equal
              = { count: a.count + b.count, exp: floor((a.exp × a.count + b.exp × b.count) / (a.count + b.count)), path }
asked before  : increases(best exp of the merged) > increases(exp of the whole), or ready is lost

armyStrength  = floor( Σ floor(aiValue × count × (100 + INCREASE_STRENGTH_PERCENT × number of increases) / 100) × factor of the hero )

abilities(creature, path) = the abilities of the creature, then for every creature of the path, in order, those of its
                            abilities that its trait names; a trait that is there already takes for each parameter:
                              the number of the greater size · "unlimited" over any number · the entries of both lists ·
                              else the value of the present creature
least experience of a stage = exp(level to enter it): 0, 30, 80, 150
```

| Level | 1 | 5 | 10 | 15 | 20 | 25 | 30 |
|---|---|---|---|---|---|---|---|
| Experience | 0 | 14 | 30 | 55 | 80 | 115 | 150 |

Example: a breath of length 4 on the path and one with 3 uses now give a breath of length 4 with 3 uses. Ten creatures with 30 and ten recruits are twenty with 15: level 10 becomes 5, the readiness is lost and the player is asked.

**One place each.** `src/game/content/stages.ts` alone knows how many stages and directions there are; `src/game/core/army.ts` alone makes, merges and splits stacks, with their path; `stackDef(creature, path)` is what a rule asks an ability of. `src/game/core/armyGuard.test.ts` names every place that writes a stack without its experience or its path.

**For now** a stack still becomes a creature of stage I by the hire and the upgrade of the present town ([upgrade](upgrade.md)); it begins with 30 points, the least of its stage.

**The computer player** reads the levels through the strength of an army and hires as before.

**What the player sees.** On every picture of a stack stand the number of its level and the sign of its stage, I, II or III; a base creature has no sign. On the battlefield they have a dark plate of their own above the number of creatures. The card of a stack names the level, the stage with its direction, what the level gives and how many points are missing for the next one, or that the stack is ready. Before a merge that costs an increase or the readiness the player is asked and may decline. The window of a won battle names the stacks with a new level and says «Отряд готов к развитию» of those at their limit.

**The bench.** `npm run sim -- battles --levels` gives both heroes their titles and the stacks the levels of their stage in turn: the one it is entered with, those of the increases on its way and its limit, for a base creature 1, 5 and 10.

## config.ts keys

- `LEVEL_INCREASES`: levels 5, 15 and 25 with attack 1 and defense 1, level 30 with morale 1
- `INCREASE_STRENGTH_PERCENT = 5`
- `VETERAN_EXP_WIN = 10`, `VETERAN_EXP_HARD_WIN = 20`, `VETERAN_MIN_ENEMY_PERCENT = 25`, as before
- `LATE_STAGE_WEEK` of [neutral-creatures](neutral-creatures.md)

The steps of the levels stand in `src/game/core/army.ts`, which may not read `config.ts`.

## Content tables

`STAGES` (`src/game/content/stages.ts`), one row a stage; all numbers are the user's:

| Stage | Level to enter | Level limit | Experience limit | Price, % | Weight factor | Cost of the upgrade of the dwelling, % | It requires besides |
|---|---|---|---|---|---|---|---|
| 0 | 1 | 10 | 30 | 0 | 0 | 0 | — |
| I | 10 | 20 | 80 | 50 | 1 | 100 | — |
| II | 20 | 30 | 150 | 75 | 2 | 150 | citadel |
| III | 30 | 30 | 230 | 100 | 3 | 225 | castle |

`DIRECTIONS`: `onslaught`, `fortitude`. `FACTIONS[faction].creatures[tier] = { base, stages }`, where `stages[i]` gives for a direction the creature of stage i + 1; a direction without its creature is absent. `CreatureDef`: `line`, `stage`, `direction`, `trait`. The signs of the stages and the names of the directions are texts.

The creatures of stage I:

| Line | Onslaught | Its trait | Fortitude | Its trait |
|---|---|---|---|---|
| `slinger` | `hurler` | `noRangePenalty` | — | |
| `shieldbearer` | — | | `ironclad` | `chargeImmunity` |
| `wolfhound` | `warhound` | `noRetaliation` | — | |
| `crossbowman` | `siegeCrossbowman` | `noObstaclePenalty`, `defenseReduction` | `heavyCrossbowman` | `noMeleePenalty` |
| `standardBearer` | — | | `guardCaptain` | `luckAura` |
| `templar` | `paladin` | `noRetaliation` | `oathkeeper` | `magicResistanceAura`, `retaliations` |
| `sunLion` | `giantLion` | `moraleAura` | — | |
| `hornetSwarm` | — | | `royalSwarm` | `spellOnHit` |
| `falconer` | `masterFalconer` | `noRangePenalty` | — | |
| `boar` | `tusker` | `defenseReduction` | — | |
| `brownBear` | `rogueBear` | `doubleStrike` | `stoneBear` | `retaliations` |
| `druid` | `thornDruid` | `spellOnHit` | `archdruid` | `spellcaster` |
| `werewolf` | `packLeader` | `noRetaliation` | — | |
| `emeraldSerpent` | — | | `ancientSerpent` | `magicResistance` |

## Tests

- `src/game/core/army.test.ts`: every boundary of the levels, the average and its rounding, the path through making, merging, splitting and joining. `src/game/core/armyGuard.test.ts`: no place outside loses the experience or the path; planted losses are found.
- `src/game/content/stages.test.ts`: the table, the joined traits, a fifth stage and a third direction by data alone.
- `src/game/hero/levelLosses.test.ts`, `src/game/adventure/levelLoss.test.ts`: what a merge costs, and that every command does what was told of it.
- `src/game/adventure/veterans.test.ts`: the gain and the limit of every stage, the event. `src/game/battle/veterans.test.ts`: the increases, the least experience of a wandering stack, traits of the path in battle.
- `src/game/adventure/weeklyPacks.test.ts`: packs of the stages II and III, where and when they appear, and their path.
- `src/game/save.samples.test.ts`: every recorded save keeps every stack, plays on and saves again.
- `src/app/stackLevels.test.ts`: the words, the question, the window of results; `src/render/battleBadge.test.ts`: the size on a small field.

## Sources

- https://heroes.thelazy.net/index.php/Experience — experience belongs to heroes; nothing on creatures.
- https://heroes.thelazy.net/index.php/List_of_creatures — a basic creature and one upgrade a level, each with its own characteristics.
- https://heroes.thelazy.net/index.php/Town — the upgraded dwelling hires the upgraded form.
- https://heroes.thelazy.net/index.php/Necromancy — raised creatures need a stack of their kind or a free slot.
- https://heroes.thelazy.net/index.php/Wandering_creature — the stacks met on the map.

Project files read: `src/game/core/army.ts`, `src/game/bonus/collect.ts`, `src/game/battle/setup.ts`, `src/game/adventure/veterans.ts`, `src/game/world/packs.ts`, `src/game/save.ts`, [stack-experience](stack-experience.md), [upgrade](upgrade.md), [upgrade-variants](upgrade-variants.md), [neutral-creatures](neutral-creatures.md), [creature-balance](creature-balance.md).
