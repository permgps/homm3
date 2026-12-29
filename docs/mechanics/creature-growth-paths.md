# Growth of stacks: levels, stages and directions

> T-180, T-181, T-182, T-183, T-186, T-187 · T-184, T-185 are planned · Rules studied: the reference edition · Research date: 2026-12-29

This brief fixes how a stack grows: the levels its experience gives, the limit of every stage, what a level is worth, the lines of creatures with their stages and directions, the path a stack keeps and the traits it brings along, how an older save is carried over, how a stack advances in a town, how an advanced stack is replenished, and the Authority that limits the advanced stacks of a hero. It also fixes the creatures that fill the lines, what a trait of the path is worth, and how that was measured. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: a *line* is a base creature with everything it may grow into; a *stage* is the step of a creature in its line, 0 for the base one; a *direction* is one of the ways to advance at every stage; the *path* of a stack is the list of the creatures of the stages it went through before the present one; a *trait* is what a stage brings and a stack keeps; *stack experience* is `ArmySlot.exp`, a *stack level* the number it gives; an *increase* is what a stack gains at certain levels; a stack is *ready* when it has all the experience of its stage and another stage follows; to *advance* is to become a creature of the next stage, to *replenish* is to add base creatures of the line to an advanced stack; the *weight* of a stack counts against the *Authority* of its hero; the *rest* of a garrison is what stays in it while a hero leads the garrison.

## How the reference game does it

- **There is no such rule.** Experience belongs to heroes: "a measurement of hero's capability"; a won battle gives it to the hero, and nothing to the creatures ([experience](https://heroes.thelazy.net/index.php/Experience)). Levels of stacks are a departure from that.
- **Two forms, no more.** Every level of a town has a basic creature and one upgrade of it ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); the upgraded dwelling hires the upgraded form at once ([town](https://heroes.thelazy.net/index.php/Town)). Further stages, a choice between two directions and growth by battles are departures.
- **An upgraded creature has characteristics and abilities of its own**, written down for it as for any other ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); nothing of a stack's past acts on it.
- **Creatures of one kind are all alike**, so their stacks are merged and split without a loss; raised creatures need a stack of their kind or a free slot ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **An upgrade** costs the difference of the two hiring prices, and is allowed in a town with the upgraded dwelling, for the garrison and for the heroes in the town ([town](https://heroes.thelazy.net/index.php/Town); [upgrade](upgrade.md)). It asks nothing of the stack itself.
- **The army of a hero** is limited by its seven places only, never by the strength of what stands in them ([heroes](https://heroes.thelazy.net/index.php/Hero)). A limit by weight is a departure.
- **A wandering stack that joins** joins whole ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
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
- **A part of a stack** does not advance: it is split off first. When Authority does not allow the whole stack, the greatest part it does allow is named.
- **Any direction** may be chosen at every stage, whatever the earlier ones were. A passed stage is neither undone nor changed.
- **A stack of the last stage** and one of no faction have nothing to advance to.
- **The rest of a garrison** may advance where it stands; it is led by nobody and has no limit. It is not replenished, for nothing enters it while a hero is inside.
- **A recruit from an own stack** keeps the experience it has: a base stack of level 10 replenishes stage I without a limit by experience. The last stack of a hero gives all its creatures but one.
- **No reserve of experience.** A stack that has just advanced stands on the least experience of its stage and takes no recruit without experience until it has won again.
- **An army above its Authority** (an old save) loses nothing. What makes it heavier is refused until its weight falls; a stack that weighs nothing may always join.
- **A swap of two stacks** is checked for both heroes and is whole or refused.
- **An advanced pack that joins** joins as far as Authority allows; the rest leave, and offer, price and message name the number that joins. When not one fits, no offer is made: the pack fights, as after an offer that was declined. A pack that finds no place in the army is offered as before, and the acceptance is refused.
- **Creatures given as a reward** take a free place of their own when a merge would cost a stack an increase or the readiness, and merge only when no place is free. Raised creatures are no reward: they join their stack as said above.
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
| place and conditions of advancing | in an own town of the creature's faction, by a stack of the garrison or of a hero in the town, at level **10, 20, 30**, with the upgrade of that stage of the dwelling | the user's rule: growth is won in battles and taken home |
| price of advancing, per creature | **50, 75, 100** % of the gold price of the base creature, rounded up, gold only | the user's numbers; the difference of the hiring prices is gone together with the hire of upgraded creatures |
| hiring | **base creatures only** | the user's rule: a stage is grown into, not bought |
| recruits of an advanced stack | base creatures of the line, for the price of all passed stages; the average of the experience may not fall below the least of the stage | the user's rule |
| weight of one creature by its level 1–7 | **1, 2, 3, 6, 8, 17, 50**, times **1, 2, 3** for the stages I, II, III; base creatures and those of no faction **0** | the user's numbers, starting ones |
| Authority of a hero | **60 + 45 × level + 2 × level²** | the user's numbers, starting ones |
| a hero that enters a garrison | takes what fits, the rest stays in the garrison | the user's answer; before, the entry was refused |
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

advance(stack, to)  : stack.creature = to; the former creature joins the path when its stage is I or higher; exp stays
price of stage s    = ceil(gold of the base creature × pricePercent(s) / 100)           per creature
refusals, in order  : wrongPhase · wrongTown · level · building · gold · authority; lastStage only by the command

replenish(stack, n) : the upgrades of the stages 1 … s of the stack stand in the town
  price             = n × (Σ price of stage 1 … s  +  the hiring price, when the recruits come from the town's stock)
  exp               = floor((count × exp + n × exp of a recruit) / (count + n))         ≥ least experience of the stage
  most by exp       = floor(count × (exp − least) / (least − exp of a recruit)), no limit when a recruit has the least itself
  most              = min(most by exp, most by Authority, creatures at hand)            gold is not in it

weight(stack)       = count × AUTHORITY_WEIGHT_BY_TIER[level of the creature] × weightFactor of the stage; 0 without a faction
Authority(level)    = AUTHORITY_BASE + AUTHORITY_PER_LEVEL × level + AUTHORITY_PER_LEVEL_SQUARED × level²
fits(before, after) = weight(after) ≤ Authority  or  weight(after) ≤ weight(before)
take(army, stacks)  : in order, each into its equal stack or else a free place, as many of it as fit; what does not stays

armyStrength  = floor( Σ floor(aiValue × count × (100 + INCREASE_STRENGTH_PERCENT × number of increases) / 100) × factor of the hero )

abilities(creature, path) = the abilities of the creature, then for every creature of the path, in order, those of its
                            abilities that its trait names; a trait that is there already takes for each parameter:
                              the number of the greater size · "unlimited" over any number · the entries of both lists ·
                              else the value of the present creature
least experience of a stage = exp(level to enter it): 0, 30, 80, 150

value(creature, path) = round( aiValue(creature) × Π (1 + TRAIT_VALUE_PERCENT[c] / 100) )
                        over every creature c of the path whose traits, joined to the creature's own abilities, change them
```

| Level | 1 | 5 | 10 | 15 | 20 | 25 | 30 |
|---|---|---|---|---|---|---|---|
| Experience | 0 | 14 | 30 | 55 | 80 | 115 | 150 |

| Level of the hero | 1 | 3 | 5 | 10 | 15 | 20 |
|---|---|---|---|---|---|---|
| Authority | 107 | 213 | 335 | 710 | 1185 | 1760 |

Examples: 20 creatures of stage I with experience 55 take 16 recruits, (20 × 55) ÷ 36 = 30. A week's growth of all seven lines weighs 183 at stage I, 366 at II and 549 at III. A hero of level 1 leads 17 crossbowmen of stage I or 5 of stage III.

**Where Authority is asked.** Advancing; replenishing; a move or a swap of stacks between a hero, a garrison and another hero; a hero's entry into a garrison, by its own step, from another region or back from an errand; a pack that joins; the hire of a hero that comes with the army it surrendered with. Every other way gives base creatures: the hire in a town and at a map dwelling, starting armies, rewards, raised creatures, a captive that is ransomed, serves or returns.

**The rest of a garrison** stands in `TownObject.garrison`. While a hero leads the garrison nothing enters it and its stacks go out only to a hero in the town. In a siege it fights beside the garrison hero, in the places its army leaves free of the seven; when that hero falls the town falls, and the whole rest with it.

Example: a breath of length 4 on the path and one with 3 uses now give a breath of length 4 with 3 uses. Ten creatures with 30 and ten recruits are twenty with 15: level 10 becomes 5, the readiness is lost and the player is asked.

**One place each.** `src/game/content/stages.ts` alone knows how many stages and directions there are; `src/game/core/army.ts` alone makes, merges and splits stacks, with their path; `stackDef(creature, path)` is what a rule asks an ability of. `src/game/core/armyGuard.test.ts` names every place that writes a stack without its experience or its path.

**The computer player** reads the levels through the strength of an army and hires base creatures; it neither advances nor replenishes a stack yet (T-184). It keeps to Authority when it takes over a garrison and when a pack joins.

**What the player sees.** On every picture of a stack stand the number of its level and the sign of its stage, I, II or III; a base creature has no sign. On the battlefield they have a dark plate of their own above the number of creatures. The card of a stack names the level, the stage with its direction, what the level gives and how many points are missing for the next one, or that the stack is ready. Before a merge that costs an increase or the readiness the player is asked and may decline. The window of a won battle names the stacks with a new level and says «Отряд готов к развитию» of those at their limit.

**The bench.** `npm run sim -- battles --levels` gives both heroes their titles and the stacks the levels of their stage in turn: the one it is entered with, those of the increases on its way and its limit, for a base creature 1, 5 and 10.

## What a trait of the path is worth

The value of a creature counts what it is and has itself. What a stack brings along from the stages it went through is added in percent, one figure for every creature of the stages I and II: `TRAIT_VALUE_PERCENT` (`src/game/content/stages.ts`). All of it is `our value`.

- **A trait the creature has already in the same or a greater strength** adds nothing. A longer breath adds to a shorter one.
- **Who reads it**: the strength of an army, every score of the battle AI, the choice of the tower, the number of creatures in a pack, the bench. All of them ask `stackAiValue(creature, path)`.
- **How it is measured.** `npm run sim -- duels --a <creature>[:<path>] --b <…>`: one stack a side on an empty field without heroes' skills, numbers chosen so that count × `stackAiValue` is equal within 2 %, the smaller stack of at least 50 creatures, the side that begins changing every battle, 200 battles with seed 1 and 200 with seed 2. The two stacks are the same creature, one with the trait on its path and one without; up to three carriers (one that walks, one that shoots, a large one) that can use it. A percent is right when their mean lies between 45 and 55 % of wins.
- **Three stacks a side.** `areaShot` and `frontArcAttack` have nothing to hit in a duel of two stacks. They are measured with three stacks of the same creature a side, a third of the number each, standing side by side.
- **What a duel cannot show.** Resistance to magic and its aura, less damage from spells, no penalty from walls and no charge against the stack have nothing to act on there. Their percent is **3**. A creature that brings such a trait and a measured one gets the measured figure and 3 more.
- **What stage III brings** nobody inherits, so it has no percent. The duels of whole paths check it.

### The duels of the traits

Seeds 1 and 2, 200 battles each, the stack with the trait against the same creature without it. Every mean lies between 45 and 55 %; single carriers differ more, because one percent serves all of them.

| Brought by | Trait | % | Mean of wins | By carrier |
|---|---|---|---|---|
| `hurler` | `noRangePenalty` | 40 | 50.1 | watchSlinger 49.3, fireHurler 51.5, slingerForeman 49.5 |
| `accurateHurler` | `defenseReduction` | 3 | 49.0 | fireHurler 49.3, slingerForeman 48.8 |
| `shieldSlinger` | `noMeleePenalty` | 3 | 50.1 | watchSlinger 54.8, fireHurler 43.5, slingerForeman 52.0 |
| `watchSlinger` | `retaliations` | 0 | 50.3 | fireHurler 50.5, slingerForeman 50.0 |
| `spearman` | `noRetaliation` | 33 | 48.8 | lineGuard 50.3, duellist 51.8, unbreakable 44.5 |
| `halberdier` | `frontArcAttack` | 18 | 50.1 | duellist 51.5, unbreakable 48.8 |
| `warhound` | `noRetaliation` | 35 | 51.2 | chainDog 57.3, sunHound 48.3, houndLeader 48.0 |
| `dawnHound` | `chargeBonus` | 5 | 50.9 | sunHound 51.3, houndLeader 50.5 |
| `watchdog` | `retaliations` | 1 | 48.9 | chainDog 41.3, sunHound 50.5, houndLeader 55.0 |
| `chainDog` | `binding` | 2 | 50.4 | sunHound 50.5, houndLeader 50.3 |
| `siegeCrossbowman` | `defenseReduction` | 7 + 3 | 48.8 | paviseBearer 47.5, dawnCrossbowman 50.0, shooterCaptain 48.8 |
| `masterCrossbowman` | `doubleShot` | 38 | 50.4 | dawnCrossbowman 51.0, shooterCaptain 49.8 |
| `heavyCrossbowman` | `noMeleePenalty` | 1 | 48.3 | paviseBearer 47.3, dawnCrossbowman 49.8, shooterCaptain 47.8 |
| `vanguardBearer` | `noRetaliation` | 33 | 50.5 | bannerKeeper 54.0, lineMarshal 51.8, dawnVoice 45.8 |
| `commander` | `frontArcAttack` | 12 | 49.8 | lineMarshal 51.8, dawnVoice 47.8 |
| `guardCaptain` | `luckAura` | 2 | 50.3 | bannerKeeper 51.5, lineMarshal 52.0, dawnVoice 47.3 |
| `bannerKeeper` | `fearless` | 0 | 48.9 | lineMarshal 51.8, dawnVoice 46.0 |
| `paladin` | `noRetaliation` | 31 | 50.7 | faithShield 53.5, punishingKnight 50.3, lightbearer 48.3 |
| `dawnKnight` | `chargeBonus` | 3 | 50.3 | punishingKnight 50.3, lightbearer 50.3 |
| `oathkeeper` | `retaliations` | 0 + 3 | 52.1 | faithShield 52.5, punishingKnight 50.3, lightbearer 53.5 |
| `giantLion` | `moraleAura` | 1 | 45.6 | stoneManeLion 48.3, skyLion 45.0, bulwarkLion 43.5 |
| `fireManeLion` | `lineBreath` | 11 | 47.5 | skyLion 49.5, bulwarkLion 45.5 |
| `guardianLion` | `regeneration` | 0 | 54.8 | stoneManeLion 57.5, skyLion 50.5, bulwarkLion 56.5 |
| `poisonSwarm` | `noRetaliation` | 26 | 50.6 | denseSwarm 54.5, stormSwarm 44.5, eternalSwarm 52.8 |
| `bloodSwarm` | `doubleStrike` | 17 | 50.6 | stormSwarm 47.8, eternalSwarm 53.5 |
| `royalSwarm` | `spellOnHit` | 2 | 49.3 | denseSwarm 47.0, stormSwarm 51.8, eternalSwarm 49.0 |
| `denseSwarm` | `regeneration` | 1 | 48.5 | stormSwarm 51.0, eternalSwarm 46.0 |
| `masterFalconer` | `noRangePenalty` | 42 | 50.1 | watchFalconer 50.5, hawkMaster 49.8, birdLord 50.0 |
| `eagler` | `doubleShot` | 38 | 50.0 | hawkMaster 51.0, birdLord 49.0 |
| `forestFalconer` | `noMeleePenalty` | 1 | 48.7 | watchFalconer 49.3, hawkMaster 49.3, birdLord 47.5 |
| `watchFalconer` | `retaliations` | 0 | 50.5 | hawkMaster 50.5, birdLord 50.5 |
| `tusker` | `defenseReduction` | 6 | 50.3 | seasonedBoar 51.0, giantBoar 46.5, indomitableBoar 53.3 |
| `ironBoar` | `chargeBonus` | 3 | 48.3 | giantBoar 46.5, indomitableBoar 50.0 |
| `bristleback` | `damageReflect` | 10 | 47.7 | seasonedBoar 46.8, giantBoar 45.3, indomitableBoar 51.0 |
| `seasonedBoar` | `retaliations` | 0 | 52.4 | giantBoar 51.5, indomitableBoar 53.3 |
| `rogueBear` | `doubleStrike` | 21 | 49.1 | caveBear 71.3, ancientBear 38.8, mossBear 37.3 |
| `caveBear` | `noRetaliation` | 33 | 50.1 | ancientBear 47.8, mossBear 52.5 |
| `stoneBear` | `retaliations` | 0 | 51.7 | sleepingMountain 51.0, ancientBear 52.5, mossBear 51.5 |
| `sleepingMountain` | `regeneration` | 2 | 52.5 | ancientBear 48.5, mossBear 56.5 |
| `thornDruid` | `spellOnHit` | 4 | 50.1 | groveKeeper 52.3, stormDruid 49.8, forestSpeaker 48.3 |
| `thunderDruid` | `areaShot` | 71 | 50.1 | stormDruid 50.0, forestSpeaker 50.3 |
| `archdruid` | `spellcaster` | 0 | 48.8 | thunderDruid 49.5, stormDruid 49.8, forestSpeaker 47.0 |
| `groveKeeper` | `spellcaster` | 0 | 48.4 | stormDruid 49.8, forestSpeaker 47.0 |
| `packLeader` | `noRetaliation` | 33 | 49.9 | oldWerewolf 52.3, werewolfPrince 50.3, cursedLeader 47.3 |
| `greyHunter` | `chargeBonus` | 3 | 49.5 | werewolfPrince 50.3, cursedLeader 48.8 |
| `moonWerewolf` | `lifeDrain` | 41 | 51.0 | oldWerewolf 52.5, werewolfPrince 45.8, cursedLeader 54.8 |
| `fangedSerpent` | `noRetaliation` | 17 | 49.8 | scalySerpent 39.5, progenitorSerpent 49.3, eternitySerpent 60.5 |
| `stormSerpent` | `lineBreath` | 0 | 48.6 | progenitorSerpent 47.5, eternitySerpent 49.8 |
| `scalySerpent` | `damageReflect` | 5 | 52.5 | progenitorSerpent 48.3, eternitySerpent 56.8 |

`rogueBear` was 19 % by the duels of `sleepingMountain`, `ancientBear` and `mossBear`; it is 21 % because `caveBear`, which joins two strikes with no retaliation, gets more from it than the others: the pair fell from 78.5 to 71.5 % against `caveBear:stoneBear`. At 23 % the pair would stand at 64 %, but the mean of the three carriers below falls to about 40 %.

### The charge

At the 5 % a hex of the reference game the trait added 4, 2, 2 and 2 % to `dawnHound`, `dawnKnight`, `ironBoar` and `greyHunter`, less than the 3 % it must be worth. `CHARGE_BONUS_PERCENT_PER_HEX` is therefore **6**: the four are worth 5, 3, 3 and 3 %.

### The dangerous pairs

A path that has two strikes or two shots together with no retaliation, an area shot or a strike at three hexes, against every other path of its line and stage; seeds 1 and 2, 200 battles each; the last two kinds with three stacks a side. No path should win more than 60 % against another one.

| Two strikes or shots with | Stage | Path | Mean of wins | More than 60 % against |
|---|---|---|---|---|
| no retaliation | II | `bloodSwarm:poisonSwarm` | 55.0 | denseSwarm:poisonSwarm 64.8 |
| no retaliation | II | `caveBear:rogueBear` | 58.3 | caveBear:stoneBear 71.3 |
| no retaliation | III | `ancientBear:rogueBear,caveBear` | 56.3 | ancientBear:stoneBear,caveBear 74.3; mossBear:stoneBear,caveBear 71.0 |
| no retaliation | III | `duellist:spearman,halberdier` | 38.6 | none |
| no retaliation | III | `duellist:spearman,lineGuard` | 55.7 | unbreakable:spearman,halberdier 92.3; unbreakable:ironclad,halberdier 63.0 |
| no retaliation | III | `eternalSwarm:poisonSwarm,bloodSwarm` | 75.7 | stormSwarm:poisonSwarm,bloodSwarm 84.0; stormSwarm:poisonSwarm,denseSwarm 90.5; eternalSwarm:poisonSwarm,denseSwarm 73.0; stormSwarm:royalSwarm,bloodSwarm 83.8; stormSwarm:royalSwarm,denseSwarm 88.3 |
| no retaliation | III | `lineMarshal:vanguardBearer,bannerKeeper` | 67.2 | dawnVoice:vanguardBearer,commander 93.3; dawnVoice:vanguardBearer,bannerKeeper 82.8; dawnVoice:guardCaptain,commander 82.5 |
| no retaliation | III | `lineMarshal:vanguardBearer,commander` | 54.9 | dawnVoice:vanguardBearer,commander 82.8 |
| no retaliation | III | `mossBear:rogueBear,caveBear` | 65.1 | ancientBear:stoneBear,caveBear 98.8; mossBear:stoneBear,caveBear 99.3 |
| no retaliation | III | `punishingKnight:paladin,dawnKnight` | 70.4 | lightbearer:paladin,dawnKnight 85.8; lightbearer:paladin,faithShield 87.0; lightbearer:oathkeeper,dawnKnight 83.8; lightbearer:oathkeeper,faithShield 85.5 |
| no retaliation | III | `punishingKnight:paladin,faithShield` | 69.7 | lightbearer:paladin,dawnKnight 85.3; lightbearer:paladin,faithShield 86.3; lightbearer:oathkeeper,dawnKnight 82.5; lightbearer:oathkeeper,faithShield 83.3 |
| no retaliation | III | `stormSwarm:poisonSwarm,bloodSwarm` | 34.3 | none |
| no retaliation | III | `sunHound:warhound,chainDog` | 32.4 | none |
| no retaliation | III | `sunHound:warhound,dawnHound` | 45.4 | houndLeader:warhound,chainDog 79.8 |
| no retaliation | III | `werewolfPrince:packLeader,greyHunter` | 73.0 | cursedLeader:packLeader,greyHunter 85.0; cursedLeader:packLeader,oldWerewolf 86.0; cursedLeader:moonWerewolf,greyHunter 91.5; cursedLeader:moonWerewolf,oldWerewolf 97.3 |
| no retaliation | III | `werewolfPrince:packLeader,oldWerewolf` | 72.7 | cursedLeader:packLeader,greyHunter 84.8; cursedLeader:packLeader,oldWerewolf 86.3; cursedLeader:moonWerewolf,greyHunter 89.5; cursedLeader:moonWerewolf,oldWerewolf 97.5 |
| area | III | `stormDruid:archdruid,thunderDruid` | 78.6 | forestSpeaker:thornDruid,thunderDruid 100.0; forestSpeaker:thornDruid,groveKeeper 100.0; forestSpeaker:archdruid,thunderDruid 100.0; forestSpeaker:archdruid,groveKeeper 100.0 |
| area | III | `stormDruid:thornDruid,thunderDruid` | 78.6 | forestSpeaker:thornDruid,thunderDruid 100.0; forestSpeaker:thornDruid,groveKeeper 100.0; forestSpeaker:archdruid,thunderDruid 100.0; forestSpeaker:archdruid,groveKeeper 100.0 |
| three hexes | III | `duellist:ironclad,halberdier` | 54.6 | unbreakable:spearman,lineGuard 87.0 |
| three hexes | III | `duellist:spearman,halberdier` | 46.8 | unbreakable:spearman,lineGuard 71.8 |
| three hexes | III | `lineMarshal:guardCaptain,commander` | 68.7 | dawnVoice:vanguardBearer,commander 83.0; lineMarshal:vanguardBearer,bannerKeeper 66.0; dawnVoice:vanguardBearer,bannerKeeper 94.8; dawnVoice:guardCaptain,bannerKeeper 68.8 |
| three hexes | III | `lineMarshal:vanguardBearer,commander` | 54.8 | dawnVoice:vanguardBearer,commander 69.3; dawnVoice:vanguardBearer,bannerKeeper 82.0 |

**The limit is broken in 19 of the 22 rows.** What was done: the characteristics of the stages II and III of nine lines were chosen anew inside their corridors to bring these duels nearer (`shieldbearer`, `wolfhound`, `standardBearer`, `templar`, `druid`, `crossbowman`, `werewolf`, `falconer`, `hornetSwarm`; before it the paths to a creature of stage III with two strikes won 85–100 % against the paths to the other direction), then the percents. What is left comes mostly from stage III itself: `punishingKnight`, `werewolfPrince`, `stormDruid` beat only the paths to the other creature of their stage, whatever traits they bring, and are even among themselves. Two strikes and two shots have no weight in the [value method](creature-balance.md#weighted-value-method), so such a creature costs as much as one that strikes once. The options, for the owner:

1. **A weight for two strikes and two shots in the value method.** Removes the cause. Price: the values and characteristics of nine creatures of the stages II and III and of `rogueBear` anew, their ratios of 1.25 and 1.2 must be allowed to differ, all duels again.
2. **The second strike and shot at a part of the damage** (60–70 %) for the creatures of a line. Price: a new parameter of two abilities, a text for the player, present creatures with two shots change too, all duels again.
3. **Leave it.** Price: at stage III Onslaught is the better way for `templar`, `werewolf` and `druid`, so the choice of the last stage is no choice there.

### Breathing stacks

At equal value, seeds 1 / 2, 200 battles each. Only measured, no number was changed.

| Breathes | Against | Wins, % |
|---|---|---|
| `emeraldSerpent` | `sunLion` | 64.0 / 74.0 |
| `ancientSerpent` | `giantLion` | 89.0 / 92.5 |
| `ancientSerpent` | `guardianLion` | 0.5 / 0.5 |
| `waterSpirit` | `swordsman` | 82.0 / 81.5 |
| `waterSpirit` | `sentinel` | 0.0 / 0.0 |
| `waterSpirit` | `warden` | 74.0 / 72.0 |

`fireSpirit` has no other neutral of its level 4; against `crossbowman` and `brownBear` of the factions it wins 0 / 0 and 27 / 29.5 %.

### The bench with the stages

`npm run sim -- battles --stage 0…3`: armies of that stage, the two sides take the ways of a line independently. `--direction onslaught`: both armies are of one faction, one went onslaught at every stage and the other fortitude. 1200 battles, seeds 1 / 2.

| Armies | Order wins, all | Order wins, field | Rounds, field | Rounds, siege | Shots' damage, field | Onslaught wins against fortitude, all |
|---|---|---|---|---|---|---|
| base | 59.08 / 58.92 | 58.83 / 60.17 | 9 / 9 | 12 / 12 | 24.80 / 25.73 | — |
| stage I | 55.75 / 55.25 | 55.00 / 55.50 | 8 / 8 | 10.5 / 11 | 25.01 / 26.14 | 30.33 / 33.67 |
| stage II | 56.00 / 55.25 | 57.33 / 56.83 | 7 / 7 | 9 / 9 | 23.76 / 25.15 | 36.67 / 38.92 |
| stage III | 45.08 / 46.75 | 44.00 / 45.67 | 6 / 6 | 8 / 8 | 20.08 / 21.07 | 24.25 / 27.67 |

The limits and what they say:

- **Order wins 45–65 % at every stage**: holds at all four. Stage III lies at the edge, 45.08 with seed 1.
- **53–63 % in all battles and 55–68 % in the field**, the limits since the breath along a line: hold for base armies and for stage I, there at the edge with 55.00 in the field.
- **60–73 % in the field**, the older limit of the zones: broken for base armies with seed 1 (58.83) and for stage I (55.00 / 55.50). It was set before the serpents breathed. Options: take the later limit as the one in force (no price); weaken the breath, `percent` 75 → 60 (the base armies move, the serpents of the Forest lose what they got).
- **Melee stacks against half shooters, neither above 65 %**: broken, half shooters win 71.50 / 73.50 % (77.50 / 78.00 % before these creatures). Options: a dearer price or value of the creatures that shoot in the value method (all their numbers anew); fewer shots a battle (the player feels it in every battle); accept up to 75 %.
- **Games without a winner by day 112**, 160 games, seed 1, at most 21.25 %: broken, 36.25 % (30.00 % before these creatures, 10 games fewer). Most of it was there before; the balance of the wandering packs is open ([neutral-creatures](neutral-creatures.md)). What of the rest is chance was not measured with a second seed.
- **Onslaught against fortitude, neither above 60 %**: broken at every stage, fortitude wins. By lines the duels are uneven in both directions; the armies follow the creatures of level 7: `guardianLion`, `stoneManeLion` and `bulwarkLion` win 90–100 % against the lions of onslaught, and `moonWerewolf` 99 % against `packLeader`. `guardianLion` with the defense at its least, 23, and 285 of health still wins 99 % against `giantLion`: the value method gives much for speed and little for defense and health. Options: other weights of speed, defense and health in the method (all creatures anew); the values of the lion line set by duels and not by the method (the ratio of the directions, 8 %, breaks there); accept it until growth is measured in whole games.

## config.ts keys

- `LEVEL_INCREASES`: levels 5, 15 and 25 with attack 1 and defense 1, level 30 with morale 1
- `INCREASE_STRENGTH_PERCENT = 5`
- `AUTHORITY_WEIGHT_BY_TIER = { 1: 1, 2: 2, 3: 3, 4: 6, 5: 8, 6: 17, 7: 50 }`
- `AUTHORITY_BASE = 60`, `AUTHORITY_PER_LEVEL = 45`, `AUTHORITY_PER_LEVEL_SQUARED = 2`
- `VETERAN_EXP_WIN = 10`, `VETERAN_EXP_HARD_WIN = 20`, `VETERAN_MIN_ENEMY_PERCENT = 25`, as before
- `STAGE_VALUE_RATIOS`, `STAGE_VALUE_TOLERANCE`, `DIRECTION_VALUE_TOLERANCE` of [creature-balance](creature-balance.md)
- `CHARGE_BONUS_PERCENT_PER_HEX = 6` (*The charge*), `AI_CREATURE_BUFF_VALUE_PERCENT` of [battle-ai](battle-ai.md)
- `LATE_STAGE_WEEK` of [neutral-creatures](neutral-creatures.md)

The steps of the levels stand in `src/game/core/army.ts`, which may not read `config.ts`.

## Pictures until the figures exist

A creature without a figure, a portrait or a map figure of its own is shown by stage I of its direction, and when that is not painted by the base of its line (`creatureFigures`, `src/render/sprites.ts`). The sign of the stage on its badge tells it apart.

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

| Line | Onslaught | Its trait | % | Fortitude | Its trait | % |
|---|---|---|---|---|---|---|
| `slinger` | `hurler` | `noRangePenalty` | 40 | `shieldSlinger` | `noMeleePenalty` | 3 |
| `shieldbearer` | `spearman` | `noRetaliation` | 33 | `ironclad` | `chargeImmunity` | 3 |
| `wolfhound` | `warhound` | `noRetaliation` | 35 | `watchdog` | `retaliations` (count 2) | 1 |
| `crossbowman` | `siegeCrossbowman` | `noObstaclePenalty`; `defenseReduction` (percent 20) | 10 | `heavyCrossbowman` | `noMeleePenalty` | 1 |
| `standardBearer` | `vanguardBearer` | `noRetaliation` | 33 | `guardCaptain` | `luckAura` (value 1, side own) | 2 |
| `templar` | `paladin` | `noRetaliation` | 31 | `oathkeeper` | `magicResistanceAura` (percent 20); `retaliations` (count 2) | 3 |
| `sunLion` | `giantLion` | `moraleAura` (value -1, side enemy) | 1 | `guardianLion` | `regeneration` | 0 |
| `hornetSwarm` | `poisonSwarm` | `noRetaliation` | 26 | `royalSwarm` | `spellOnHit` (spell weakness, chance 20, schoolLevel 2, power 3) | 2 |
| `falconer` | `masterFalconer` | `noRangePenalty` | 42 | `forestFalconer` | `noMeleePenalty` | 1 |
| `boar` | `tusker` | `defenseReduction` (percent 40) | 6 | `bristleback` | `damageReflect` (percent 20) | 10 |
| `brownBear` | `rogueBear` | `doubleStrike` | 21 | `stoneBear` | `retaliations` (count 2) | 0 |
| `druid` | `thornDruid` | `spellOnHit` (spell weakness, chance 20, schoolLevel 2, power 3) | 4 | `archdruid` | `spellcaster` (spells bless, casts 2, schoolLevel 2, power 6, target ally, choice fixed) | 0 |
| `werewolf` | `packLeader` | `noRetaliation` | 33 | `moonWerewolf` | `lifeDrain` | 41 |
| `emeraldSerpent` | `fangedSerpent` | `noRetaliation` | 17 | `ancientSerpent` | `magicResistance` (percent 20) | 3 |

The creatures of stage II:

| Line | Onslaught | Its trait | % | Fortitude | Its trait | % |
|---|---|---|---|---|---|---|
| `slinger` | `accurateHurler` | `defenseReduction` (percent 20) | 3 | `watchSlinger` | `retaliations` (count 2) | 0 |
| `shieldbearer` | `halberdier` | `frontArcAttack` | 18 | `lineGuard` | `magicResistance` (percent 20) | 3 |
| `wolfhound` | `dawnHound` | `chargeBonus` | 5 | `chainDog` | `binding` | 2 |
| `crossbowman` | `masterCrossbowman` | `doubleShot` | 38 | `paviseBearer` | `magicResistance` (percent 20) | 3 |
| `standardBearer` | `commander` | `frontArcAttack` | 12 | `bannerKeeper` | `fearless` | 0 |
| `templar` | `dawnKnight` | `chargeBonus` | 3 | `faithShield` | `spellDamageReduction` (percent 50) | 3 |
| `sunLion` | `fireManeLion` | `lineBreath` (element fire, length 3, percent 75, uses 2) | 11 | `stoneManeLion` | `magicResistance` (percent 20) | 3 |
| `hornetSwarm` | `bloodSwarm` | `doubleStrike` | 17 | `denseSwarm` | `regeneration` | 1 |
| `falconer` | `eagler` | `doubleShot` | 38 | `watchFalconer` | `retaliations` (count 2) | 0 |
| `boar` | `ironBoar` | `chargeBonus` | 3 | `seasonedBoar` | `retaliations` (count 2) | 0 |
| `brownBear` | `caveBear` | `noRetaliation` | 33 | `sleepingMountain` | `regeneration` | 2 |
| `druid` | `thunderDruid` | `areaShot` (radius 1, livingOnly false) | 71 | `groveKeeper` | `spellcaster` (spells bless/haste/stoneSkin/shield, casts 2, schoolLevel 2, power 6, target ally, choice fixed) | 0 |
| `werewolf` | `greyHunter` | `chargeBonus` | 3 | `oldWerewolf` | `magicResistance` (percent 20) | 3 |
| `emeraldSerpent` | `stormSerpent` | `lineBreath` (element acid, length 4, percent 75, uses 2) | 0 | `scalySerpent` | `damageReflect` (percent 20) | 5 |

The creatures of stage III:

| Line | Onslaught | Its trait | Fortitude | Its trait |
|---|---|---|---|---|
| `slinger` | `fireHurler` | `areaShot` (radius 1, livingOnly false) | `slingerForeman` | `moraleAura` (value 1, side own) |
| `shieldbearer` | `duellist` | `doubleStrike` | `unbreakable` | `fearless` |
| `wolfhound` | `sunHound` | `doubleStrike` | `houndLeader` | `moraleAura` (value 1, side own) |
| `crossbowman` | `dawnCrossbowman` | `noRangePenalty` | `shooterCaptain` | `luckAura` (value 1, side own) |
| `standardBearer` | `lineMarshal` | `doubleStrike` | `dawnVoice` | `moraleAura` (value 1, side own) |
| `templar` | `punishingKnight` | `doubleStrike` | `lightbearer` | `reviveAlly` (hpPerCreature 30, casts 1) |
| `sunLion` | `skyLion` | `flying` | `bulwarkLion` | `fear` (chance 10) |
| `hornetSwarm` | `stormSwarm` | `deathBlow` (chance 20) | `eternalSwarm` | `rebirth` (percent 20) |
| `falconer` | `hawkMaster` | `defenseReduction` (percent 20) | `birdLord` | `luckAura` (value 1, side own) |
| `boar` | `giantBoar` | `frontArcAttack` | `indomitableBoar` | `fearless` |
| `brownBear` | `ancientBear` | `fear` (chance 10) | `mossBear` | `magicResistance` (percent 20) |
| `druid` | `stormDruid` | `doubleShot` | `forestSpeaker` | `reviveAlly` (hpPerCreature 15, casts 1) |
| `werewolf` | `werewolfPrince` | `doubleStrike` | `cursedLeader` | `rebirth` (percent 20) |
| `emeraldSerpent` | `progenitorSerpent` | `lineBreath` (element acid, length 3, percent 75, uses 3) | `eternitySerpent` | `regeneration` |

The column % is `TRAIT_VALUE_PERCENT`. The characteristics are in `src/game/content/creatures.ts`; their corridors are in [creature-balance](creature-balance.md#corridors-of-the-stages-ii-and-iii).

## Tests

- `src/game/core/army.test.ts`: every boundary of the levels, the average and its rounding, the path through making, merging, splitting and joining. `src/game/core/armyGuard.test.ts`: no place outside loses the experience or the path; planted losses are found.
- `src/game/content/stages.test.ts`: the table, the joined traits, a fifth stage and a third direction by data alone.
- `src/game/content/balance.test.ts`: the 98 creatures against the table of the lines, their traits, corridors, ratios and differences, the eight paths, a percent for every creature of the stages I and II. `src/game/content/stages.test.ts` also: the value of a stack with its path.
- `src/game/sim.test.ts`: equal value and numbers of a duel, the armies of a stage and of a direction. `src/game/battle/creatureCasts.test.ts`: raising the fallen, the breath a path keeps.
- `src/render/battle/creatureFigures.test.ts`: the picture every creature is shown by.
- `src/game/hero/levelLosses.test.ts`, `src/game/adventure/levelLoss.test.ts`: what a merge costs, and that every command does what was told of it.
- `src/game/adventure/veterans.test.ts`: the gain and the limit of every stage, the event. `src/game/battle/veterans.test.ts`: the increases, the least experience of a wandering stack, traits of the path in battle.
- `src/game/adventure/weeklyPacks.test.ts`: packs of the stages II and III, where and when they appear, and their path.
- `src/game/town/advance.test.ts`: every condition and refusal, the prices, the eight paths of a line, two stacks of one line with different paths, a fifth stage and a third direction.
- `src/game/town/replenish.test.ts`: the boundary of 16, the price, both sources, the limit by Authority, the rest.
- `src/game/hero/authority.test.ts`: the formula and the taking of stacks. `src/game/authorityPlaces.test.ts`: every place of the check, the number of creatures before and after. `src/game/authorityGuard.test.ts`: no other place of the core gives a hero a stack.
- `src/game/save.samples.test.ts`: every recorded save keeps every stack, plays on and saves again.
- `src/app/stackLevels.test.ts`: the words, the question, the window of results; `src/render/battleBadge.test.ts`: the size on a small field.

## Sources

- https://heroes.thelazy.net/index.php/Experience — experience belongs to heroes; nothing on creatures.
- https://heroes.thelazy.net/index.php/List_of_creatures — a basic creature and one upgrade a level, each with its own characteristics.
- https://heroes.thelazy.net/index.php/Town — the upgraded dwelling hires the upgraded form.
- https://heroes.thelazy.net/index.php/Necromancy — raised creatures need a stack of their kind or a free slot.
- https://heroes.thelazy.net/index.php/Wandering_creature — the stacks met on the map.
- https://heroes.thelazy.net/index.php/Hero — an army of one to seven stacks, no other limit.

Project files read: `src/game/core/army.ts`, `src/game/bonus/collect.ts`, `src/game/battle/setup.ts`, `src/game/adventure/veterans.ts`, `src/game/world/packs.ts`, `src/game/save.ts`, [stack-experience](stack-experience.md), [upgrade](upgrade.md), [upgrade-variants](upgrade-variants.md), [neutral-creatures](neutral-creatures.md), [creature-balance](creature-balance.md).
