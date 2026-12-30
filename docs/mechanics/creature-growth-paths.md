# Growth of stacks: levels, stages and directions

> T-180, T-181, T-182, T-183, T-184, T-185, T-186, T-187 · Rules studied: the reference edition · Research date: 2026-12-29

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
- **A pack of a later stage** gets its path when it appears: one direction for every stage from I to the one before its own, drawn from the game's stream after every other draw of the week start.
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
- **The last stack of a hero** never goes whole to another army. When the hero it goes to may lead a part of it, the refusal is that of Authority and names the greatest part: of 15 paladins a hero of level 1 takes 6, and 9 stay. When no part may go, or the whole would fit, the refusal is that of the last stack and names no number.
- **An advanced pack that joins** joins as far as Authority allows; the rest leave, and offer, price and message name the number that joins. When not one fits, no offer is made: the pack fights, as after an offer that was declined. A pack that finds no place in the army is offered as before, and the acceptance is refused.
- **Creatures given as a reward** take a free place of their own when a merge would cost a stack an increase or the readiness, and merge only when no place is free. Raised creatures are no reward: they join their stack as said above.
- **Saves of version 11.** A creature that was upgraded is of stage I of its direction: experience below 30 becomes 30, above 80 becomes 80. A base creature, one of no faction too, keeps at most 30. This holds for heroes, captives, heroes away on an errand and those saved in the pool, garrisons and every stack of a battle in progress, also of no player. The stacks on the map and the guards keep their shape. `upgradedDwelling<N>` is `dwelling<N>Upgrade1` now. A line about new stars that the player had not read yet is dropped; the other news stay.

## Reference edition vs later edition

- No known differences that matter here: neither edition has levels of stacks or a third form of a creature ([experience](https://heroes.thelazy.net/index.php/Experience), [list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)).

## What we adopt

Boundary: that a creature has a basic and an upgraded form, that each form has characteristics of its own, and that a stack is one slot of like creatures are rules, adopted as facts; the lines, their creatures, the numbers of the stages, all names, signs and texts are ours.

- **One creature a stage, with characteristics of its own.** A stack is always of one creature of the table ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); its past adds abilities, never characteristics.
- **The abilities** of a stage come from the library as it is ([creature-abilities](creature-abilities.md)).
- **The gain of a won battle**: 20 points, 40 against an enemy at least as strong, none against one below a quarter of the own strength ([stack-experience](stack-experience.md)). It was 10 and 20 until the pace of growth was measured (*Pace and balance of growth*).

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

**Three creatures of stage I got their trait** when the lines were written down: `hurler` shoots without a distance penalty, `ironclad` takes no charge bonus, `warhound` strikes without retaliation. The first two add nothing to the value method. The third adds to it ([creature-balance](creature-balance.md)), so `warhound` is worth more and costs more than a hound without it: attack 9, AI value 438, fight value 348, price 325 gold, against 8, 406, 365 and 300 of the `watchdog`, the other creature of its stage. The strength of the order's stage I stays within `FACTION_STRENGTH_TOLERANCE` in every combination.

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

**The computer player** reads the levels through the strength of an army and hires base creatures. It develops its stacks with the same commands: it keeps recruits out of a stack close to its next stage, builds the upgrade such a stack needs, leads the hero home, chooses the direction by the army, gives the advanced stacks to its strongest hero as far as Authority goes and replenishes them ([adventure-ai](adventure-ai.md#growth-of-stacks)). It keeps to Authority also when it takes over a garrison and when a pack joins.

**What the player sees.** On every picture of a stack stand the number of its level and the sign of its stage, I, II or III; a base creature has no sign. On the battlefield they have a dark plate of their own above the number of creatures. The card of a stack names the level, the stage with its direction, what the level gives and how many points are missing for the next one, or that the stack is ready. In the texts the level of a stack is «отряд, ур. 12», a change of it «отряд, ур. 9 → 3», and that of creatures, their place in the town, «существа 3 уровня»: the two are never written alike. Two sentences of the town keep words of their own, which name the stacks: «для отрядов 10 уровня» under the steps of a dwelling and «Отряды этой линии могут развиться на 10 уровне и расти до 20» on the card of its upgrade. Before a merge that costs an increase or the readiness the player is asked and may decline. The window of a won battle names the stacks with a new level and says «Отряд готов к развитию» of those at their limit.

### The bench

`npm run sim -- battles --levels` gives both heroes their titles and the stacks the levels of their stage in turn: the one it is entered with, those of the increases on its way and its limit, for a base creature 1, 5 and 10.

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
| `spearman` | `noRetaliation` | 29 | 54.3 | lineGuard 55.5, duellist 51.5, unbreakable 56.0 |
| `halberdier` | `frontArcAttack` | 11 | 53.0 | duellist 55.8, unbreakable 50.3 |
| `warhound` | `noRetaliation` | 37 | 46.9 | chainDog 50.8, sunHound 50.3, houndLeader 39.8 |
| `dawnHound` | `chargeBonus` | 7 | 45.9 | sunHound 50.3, houndLeader 41.5 |
| `watchdog` | `retaliations` | 1 | 47.0 | chainDog 42.3, sunHound 50.3, houndLeader 48.5 |
| `chainDog` | `binding` | 2 | 48.9 | sunHound 50.0, houndLeader 47.8 |
| `siegeCrossbowman` | `defenseReduction` | 7 + 3 | 48.8 | paviseBearer 46.5, dawnCrossbowman 50.0, shooterCaptain 49.8 |
| `masterCrossbowman` | `doubleShot` | 42 | 47.1 | dawnCrossbowman 50.3, shooterCaptain 44.0 |
| `heavyCrossbowman` | `noMeleePenalty` | 0 | 53.4 | paviseBearer 56.3, dawnCrossbowman 50.5, shooterCaptain 53.5 |
| `vanguardBearer` | `noRetaliation` | 30 | 53.8 | bannerKeeper 57.5, lineMarshal 51.8, dawnVoice 52.3 |
| `commander` | `frontArcAttack` | 15 | 48.4 | lineMarshal 55.8, dawnVoice 41.0 |
| `guardCaptain` | `luckAura` | 3 | 45.9 | bannerKeeper 44.5, lineMarshal 51.8, dawnVoice 41.5 |
| `bannerKeeper` | `fearless` | 0 | 49.3 | lineMarshal 51.8, dawnVoice 46.8 |
| `paladin` | `noRetaliation` | 35 | 46.8 | faithShield 47.5, punishingKnight 50.3, lightbearer 42.8 |
| `dawnKnight` | `chargeBonus` | 5 | 47.1 | punishingKnight 50.3, lightbearer 44.0 |
| `oathkeeper` | `retaliations` | 0 + 3 | 50.5 | faithShield 50.8, punishingKnight 50.3, lightbearer 50.5 |
| `giantLion` | `moraleAura` | 1 | 46.2 | stoneManeLion 49.8, skyLion 43.8, bulwarkLion 45.0 |
| `fireManeLion` | `lineBreath` | 11 | 47.6 | skyLion 49.0, bulwarkLion 46.3 |
| `guardianLion` | `regeneration` | 0 | 54.5 | stoneManeLion 57.8, skyLion 48.5, bulwarkLion 57.3 |
| `poisonSwarm` | `noRetaliation` | 31 | 47.4 | denseSwarm 49.8, stormSwarm 44.0, eternalSwarm 48.5 |
| `bloodSwarm` | `doubleStrike` | 22 | 45.1 | stormSwarm 45.5, eternalSwarm 44.8 |
| `royalSwarm` | `spellOnHit` | 2 | 52.5 | denseSwarm 57.8, stormSwarm 51.3, eternalSwarm 48.5 |
| `denseSwarm` | `regeneration` | 0 | 52.0 | stormSwarm 50.8, eternalSwarm 53.3 |
| `masterFalconer` | `noRangePenalty` | 43 | 47.3 | watchFalconer 42.3, hawkMaster 49.0, birdLord 50.8 |
| `eagler` | `doubleShot` | 42 | 47.3 | hawkMaster 49.3, birdLord 45.3 |
| `forestFalconer` | `noMeleePenalty` | 2 | 49.6 | watchFalconer 53.5, hawkMaster 48.3, birdLord 47.0 |
| `watchFalconer` | `retaliations` | 0 | 51.1 | hawkMaster 50.5, birdLord 51.8 |
| `tusker` | `defenseReduction` | 6 | 50.3 | seasonedBoar 51.0, giantBoar 46.5, indomitableBoar 53.3 |
| `ironBoar` | `chargeBonus` | 3 | 48.3 | giantBoar 46.5, indomitableBoar 50.0 |
| `bristleback` | `damageReflect` | 10 | 47.7 | seasonedBoar 46.8, giantBoar 45.3, indomitableBoar 51.0 |
| `seasonedBoar` | `retaliations` | 0 | 52.4 | giantBoar 51.5, indomitableBoar 53.3 |
| `rogueBear` | `doubleStrike` | 21 | 45.2 | caveBear 53.3, ancientBear 41.0, mossBear 41.3 |
| `caveBear` | `noRetaliation` | 33 | 46.0 | ancientBear 44.8, mossBear 47.3 |
| `stoneBear` | `retaliations` | 0 | 51.4 | sleepingMountain 51.8, ancientBear 50.8, mossBear 51.8 |
| `sleepingMountain` | `regeneration` | 1 | 48.6 | ancientBear 49.0, mossBear 48.3 |
| `thornDruid` | `spellOnHit` | 4 | 47.5 | groveKeeper 45.8, stormDruid 49.3, forestSpeaker 47.5 |
| `thunderDruid` | `areaShot` | 76 | 48.3 | stormDruid 50.0, forestSpeaker 46.5 |
| `archdruid` | `spellcaster` | 0 | 48.8 | thunderDruid 50.0, stormDruid 49.8, forestSpeaker 46.5 |
| `groveKeeper` | `spellcaster` | 0 | 47.9 | stormDruid 49.8, forestSpeaker 46.0 |
| `packLeader` | `noRetaliation` | 37 | 46.0 | oldWerewolf 46.0, werewolfPrince 50.3, cursedLeader 41.8 |
| `greyHunter` | `chargeBonus` | 4 | 45.8 | werewolfPrince 50.3, cursedLeader 41.3 |
| `moonWerewolf` | `lifeDrain` | 41 | 52.3 | oldWerewolf 51.5, werewolfPrince 46.5, cursedLeader 59.0 |
| `fangedSerpent` | `noRetaliation` | 17 | 51.9 | scalySerpent 39.5, progenitorSerpent 49.3, eternitySerpent 67.0 |
| `stormSerpent` | `lineBreath` | 0 | 49.1 | progenitorSerpent 47.5, eternitySerpent 50.8 |
| `scalySerpent` | `damageReflect` | 6 | 48.6 | progenitorSerpent 42.8, eternitySerpent 54.5 |

### The charge

At the 5 % a hex of the reference game the trait added 4, 2, 2 and 2 % to `dawnHound`, `dawnKnight`, `ironBoar` and `greyHunter`, less than the 3 % it must be worth. `CHARGE_BONUS_PERCENT_PER_HEX` is therefore **6**: the four are worth 7, 5, 3 and 4 %.

### The dangerous pairs

A path that has two strikes or two shots together with no retaliation, an area shot or a strike at three hexes, against every other path of its line and stage; seeds 1 and 2, 200 battles each; the last two kinds with three stacks a side. No path may win more than 60 % against another one.

| Two strikes or shots with | Stage | Path | Mean of wins | Most wins |
|---|---|---|---|---|
| no retaliation | II | `bloodSwarm:poisonSwarm` | 51.3 | 52.5 against `denseSwarm:poisonSwarm` |
| no retaliation | II | `caveBear:rogueBear` | 51.1 | 53.3 against `caveBear:stoneBear` |
| no retaliation | III | `ancientBear:rogueBear,caveBear` | 50.6 | 52.8 against `ancientBear:stoneBear,caveBear` |
| no retaliation | III | `duellist:spearman,halberdier` | 48.3 | 54.3 against `unbreakable:spearman,halberdier` |
| no retaliation | III | `duellist:spearman,lineGuard` | 52.6 | 56.3 against `unbreakable:spearman,halberdier` |
| no retaliation | III | `eternalSwarm:poisonSwarm,bloodSwarm` | 53.1 | 59.3 against `stormSwarm:poisonSwarm,denseSwarm` |
| no retaliation | III | `lineMarshal:vanguardBearer,bannerKeeper` | 51.3 | 58.8 against `dawnVoice:vanguardBearer,commander` |
| no retaliation | III | `lineMarshal:vanguardBearer,commander` | 43.7 | 52.0 against `dawnVoice:vanguardBearer,commander` |
| no retaliation | III | `mossBear:rogueBear,caveBear` | 51.9 | 58.3 against `ancientBear:stoneBear,caveBear` |
| no retaliation | III | `punishingKnight:paladin,dawnKnight` | 51.0 | 53.5 against `lightbearer:paladin,faithShield` |
| no retaliation | III | `punishingKnight:paladin,faithShield` | 50.4 | 53.5 against `lightbearer:paladin,faithShield` |
| no retaliation | III | `stormSwarm:poisonSwarm,bloodSwarm` | 50.7 | 52.8 against `eternalSwarm:poisonSwarm,denseSwarm` |
| no retaliation | III | `sunHound:warhound,chainDog` | 50.5 | 54.3 against `houndLeader:warhound,chainDog` |
| no retaliation | III | `sunHound:warhound,dawnHound` | 49.7 | 55.3 against `houndLeader:warhound,chainDog` |
| no retaliation | III | `werewolfPrince:packLeader,greyHunter` | 52.3 | 59.0 against `cursedLeader:moonWerewolf,oldWerewolf` |
| no retaliation | III | `werewolfPrince:packLeader,oldWerewolf` | 50.6 | 54.3 against `cursedLeader:moonWerewolf,oldWerewolf` |
| area | III | `stormDruid:archdruid,thunderDruid` | 50.0 | 50.0 against `stormDruid:thornDruid,thunderDruid` |
| area | III | `stormDruid:thornDruid,thunderDruid` | 50.1 | 50.5 against `forestSpeaker:thornDruid,groveKeeper` |
| three hexes | III | `duellist:ironclad,halberdier` | 49.5 | 59.3 against `duellist:spearman,lineGuard` |
| three hexes | III | `duellist:spearman,halberdier` | 53.2 | 59.5 against `unbreakable:spearman,lineGuard` |
| three hexes | III | `lineMarshal:guardCaptain,commander` | 47.5 | 60.0 against `lineMarshal:vanguardBearer,bannerKeeper` |
| three hexes | III | `lineMarshal:vanguardBearer,commander` | 44.3 | 59.3 against `lineMarshal:vanguardBearer,bannerKeeper` |

**The limit holds in all 22 rows**, the most is 60.0 %. Before, 19 of them broke it, up to 100 %: two strikes and two shots had no weight in the [value method](creature-balance.md#weighted-value-method), so such a creature cost as much as one that strikes once. What was decided (`fixed by the user`) and done:

- **Two strikes and two shots have a weight in the value method**: e^0.2 and e^0.32 times the value.
- **The characteristics of the stages were chosen anew inside their corridors**, by duels and by battles of armies, for all lines but `slinger` and `boar`; then the percents of the traits. Base creatures keep their numbers. The ratios of 1.25 and 1.2 and the difference of 8 % hold for every creature.
- **Nine creatures are valued by battles**, each named with its factor and its reason in [creature-balance](creature-balance.md#creatures-valued-by-battles).

Not taken: the second strike and shot at a part of the damage, a new rule of battle and a text for the player; and leaving it, which made the last stage no choice for `templar`, `werewolf` and `druid`.

In many of these duels the side that begins wins, so equal paths stand near 50 % and one step of a characteristic moves a row by several percent, at times against what one expects. Some rows lie close to the limit: whoever changes a creature of these lines runs its duels again.

### Breathing stacks

At equal value, seeds 1 / 2, 200 battles each. Only measured, no number was changed.

| Breathes | Against | Wins, % |
|---|---|---|
| `emeraldSerpent` | `sunLion` | 64.0 / 74.0 |
| `ancientSerpent` | `giantLion` | 10.0 / 7.0 |
| `ancientSerpent` | `guardianLion` | 100.0 / 100.0 |
| `waterSpirit` | `swordsman` | 82.0 / 81.5 |
| `waterSpirit` | `sentinel` | 0.0 / 0.0 |
| `waterSpirit` | `warden` | 74.0 / 72.0 |

`fireSpirit` has no other neutral of its level 4; against `crossbowman` and `brownBear` of the factions it wins 0 / 0 and 27 / 29.5 %.

### The bench with the stages

`npm run sim -- battles --stage 0…3`: armies of that stage, the two sides take the ways of a line independently. `--direction onslaught`: both armies are of one faction, one went onslaught at every stage and the other fortitude. 1200 battles, seeds 1 / 2.

| Armies | Order wins, all | Order wins, field | Rounds, field | Rounds, siege | Shots' damage, field | Onslaught wins against fortitude, all |
|---|---|---|---|---|---|---|
| base | 59.08 / 58.92 | 58.83 / 60.17 | 9 / 9 | 12 / 12 | 24.80 / 25.73 | — |
| stage I | 60.58 / 57.17 | 63.33 / 61.50 | 8 / 8 | 11 / 10 | 23.84 / 25.33 | 41.67 / 41.58 |
| stage II | 56.00 / 53.42 | 58.50 / 54.83 | 7 / 7 | 10 / 11 | 19.95 / 20.90 | 41.33 / 40.58 |
| stage III | 50.75 / 48.67 | 49.33 / 49.50 | 6 / 6 | 8 / 8 | 21.01 / 22.12 | 44.33 / 43.75 |

The limits and what they say:

- **Order wins 45–65 % at every stage**: holds at all four, 48.67 to 60.58.
- **53–63 % in all battles and 55–68 % in the field**, the limits since the breath along a line: hold for base armies and for stage I.
- **60–73 % in the field**, the older limit of the zones: broken for base armies with seed 1 (58.83). It was set before the serpents breathed.
- **Onslaught against fortitude, neither above 60 %**: holds at every stage; onslaught wins 40.58 to 44.33 %, before 24 to 39 %. The armies follow the creatures of level 7, which stand alone or in twos there; their values are set by these battles ([creature-balance](creature-balance.md#creatures-valued-by-battles)).
- **No battle ended by the round cap**: holds for base armies only. Between armies of the stages 2 to 13 of 1200 reach round 100, where onslaught meets fortitude 1 to 73 ([battle-zones](battle-zones.md#the-limits-on-the-finished-version)).
- **Melee stacks against half shooters, neither above 65 %**: broken, half shooters win 68.50 / 71.00 % (77.50 / 78.00 % before the creatures of the stages). Nothing was tuned for it. Options: a dearer price or value of the creatures that shoot in the value method (all their numbers anew); fewer shots a battle (the player feels it in every battle); accept up to 75 %.
- **Games without a winner by day 112**, 160 games, seed 1, at most 17.5 %: 28.13 % when the creatures of the stages came (30.00 % before them), 5.63 % now (*Pace and balance of growth*).

### Pace and balance of growth

`npm run sim -- games --n 160`: whole games of two computer players on S up to day 112 (`src/game/bench/growth.ts`). "Before growth" is the game before experience gave levels and stages; "before the computer grew" is the game with all the rules of this brief and a computer player that never advanced a stack. The limits hold for seed 1; seed 2 is run beside it, because one run of the figure about the first battle proves little. With 160 games a share is known to about ±4 to ±8 points.

| Figure | Limit | Before growth, seeds 1 / 2 | Before the computer grew, 1 / 2 | Now, 1 / 2 | Met |
|---|---|---|---|---|---|
| the winner's first advancement, median (a winner that never advanced counts as later than any day) | not later than day 28 (day 14–28 until the decision below) | never / never | never / never | **day 4 / 4** | yes |
| the winner has stage II at the end | ≥ 30 % | 0 / 0 % | 0 / 0 % | 31.29 / 28.95 % | yes, just |
| stage III before day 28 | ≤ 5 % of games | 0 / 0 % | 0 / 0 % | 1.25 / 1.25 % | yes |
| the winner of the first battle of heroes wins the game | ≤ 5 points more often than before growth, 67.14 % | 62.14 / 70.50 % | 69.03 / 67.76 % | 64.63 / 71.71 % | yes |
| games without a winner by day 112 | ≤ 17.5 % | 12.50 / 13.13 % | 3.13 / 5.00 % | 8.13 / 5.00 % | yes |
| battles with neutrals per player and week, days 14 to 56 | 1.8–2.5 | 0.32 / 0.23 | 1.01 / 0.82 | 2.17 / 2.33 | yes |
| Order wins at the stages 0, I, II, III (*The bench with the stages*) | 45–65 % | — | 59.08, 60.58, 56.00, 50.75 % | the same | yes |
| onslaught against fortitude at the stages I, II, III | neither above 60 % | — | 41.67, 41.33, 44.33 % | the same | yes |

"Now" is measured on the map of before the setting of density. At the default density of today, with twice the treasure groups, two of these limits are not met (figures of before the correction below): stage II 22.97 / 26.32 %, the first battle 76.19 / 75.00 %. The first advancement comes on day 5 / 5, stage III before day 28 in 0.63 / 1.25 % of the games, 7.50 / 5.00 % are without a winner, and there are 2.05 / 1.99 battles with neutrals a week. The user has accepted both with these figures (2026-12-29); the decision and what was not taken: [map-generator](map-generator.md#density-of-the-map). All limits together, measured on the finished version: [battle-zones](battle-zones.md#the-limits-on-the-finished-version).

**After the correction of 2026-12-30** no number was changed, only what the computer player does: it builds a second upgrade when the town that has the first is out of the hero's reach, hires recruits into a free place beside a close stack, in a town and at a map dwelling, replenishes every stack of a kind, keeps no gold for a stack that cannot get to its upgrade, and in the regions mode leaves no region empty for a stage and does not go inside to a garrison whose recruits would thin out a close stack ([adventure-ai](adventure-ai.md#growth-of-stacks)). Default density, 160 games:

| Figure | Limit | Before the correction, seeds 1 / 2 | After it, 1 / 2 | Met by seed 1 |
|---|---|---|---|---|
| the winner's first advancement, median | not later than day 28 (once day 14–28) | day 5 / 5 | day 4 / 4 | yes (the old lower end: **no**) |
| the winner has stage II at the end | ≥ 30 % | 22.97 / 26.32 % | 27.81 / 23.84 % | **no**, as before |
| stage III before day 28 | ≤ 5 % of games | 0.63 / 1.25 % | 0 / 0.63 % | yes |
| the winner of the first battle of heroes wins the game | ≤ 67.14 % | 76.19 / 75.00 % | 74.32 / 73.51 % | **no**, as before |
| games without a winner by day 112 | ≤ 17.5 % | 7.50 / 5.00 % | 5.63 / 5.63 % | yes |
| battles with neutrals per player and week, days 14 to 56 | 1.8–2.5 | 2.05 / 1.99 | 2.01 / 1.99 | yes |
| Order wins the whole game | no limit | 68.92 / 71.05 % | 75.50 / 70.86 % | — |

The figures of `battles --stage` are the same to the last battle, for the battles did not change. Of the 160 games 146 / 139 end on another day or with another winner, 46 / 55 of them with another winner, with one where there was none, or with none. All differences are within the noise of one run: stage II rises with one seed and falls with the other (over both seeds 74 of 300 won games before, 78 of 302 after), and the Order wins 210 of 300 before, 221 of 302 after.

**A hero leaves no stack behind** (2026-12-30, the regions mode only). With the correction above a hero alone in its region could leave a stack as the garrison to be free for a stage; one with a full army could take the stack back and leave it again until the turn was broken off. Now it stays ([adventure-ai](adventure-ai.md#growth-of-stacks)). The games of the open map are the same to the last command, so the table above holds. The regions, 160 games, difficulty 1, up to turn 40; there are no limits for them:

| Figure | With a stack left behind, seeds 1 / 2 | Now, 1 / 2 |
|---|---|---|
| battles with garrisons of regions of nobody a game | 7.09 / 7.12 | 7.04 / 7.22 |
| games without a winner by turn 40 | 0 / 3.13 % | 2.50 / 2.50 % |
| the winner of the first battle of heroes wins the game | 80.00 / 78.71 % | 78.85 / 80.77 % |
| the winner has stage II at the end | 1.88 / 1.29 % | 3.21 / 2.56 % |
| the winner has stage III at the end | 0 / 0 % | 0 / 0 % |
| stacks advanced | 875 / 808 | 835 / 826 |

What was changed, in the order the user gave (first more packs, then the experience of a battle, never the thresholds), seed 1; the rows with 48 games only looked for the direction:

| Computer player and numbers | Games | First advancement | Stage II | First battle | Without a winner | Battles with neutrals |
|---|---|---|---|---|---|---|
| it develops its stacks; 4 packs a week, 30 on the map | 48 | day 8 | 6.52 % | 71.74 % | 4.17 % | 0.80 |
| 8 packs, 45 | 48 | day 8 | 6.67 % | 73.33 % | 6.25 % | 1.33 |
| 12 packs, 60 | 48 | day 9 | 6.67 % | 75.56 % | 6.25 % | 1.74 |
| 16 packs, 80 | 48 | day 20 | 9.09 % | 63.64 % | 8.33 % | 2.55, above the limit |
| the same, 15 and 30 points a battle | 48 | day 4 | 25.58 % | 73.81 % | 10.42 % | 2.31 |
| the same, 20 and 40 points | 48 | day 4 | 19.57 % | 56.52 % | 4.17 % | 2.34 |
| 14 packs, 70; from here on it also saves for what stage II requires (the citadel) | 160 | day 9 | 7.28 % | 70.20 % | 5.63 % | 2.16 |
| the same, 15 and 30 points | 160 | day 4 | 21.43 % | 73.86 % | 3.75 % | 1.98 |
| the same, 20 and 40 points | 160 | day 4 | 30.26 % | 67.11 % | 5.00 % | 1.92 |
| the same after a correction: no hero goes to a town that would have to build an upgrade another own town has | 160 | day 4 | 29.33 % | 66.67 % | 6.25 % | 1.92 |
| **16 packs, 80 on the map, 20 and 40 points: as built** | 160 | day 4 | **31.29 %** | **64.63 %** | **8.13 %** | **2.17** |

- **More packs** bring the battles with neutrals into their limit and hardly change the growth: half of the games ended by about day 24, before a stack had won the eight battles that stage II took at 10 points each.
- **More experience** brings stage II to its limit and moves the first advancement further below its own.
- One of 160 games more or less is 0.6 points, so stage II is met by two games. With seed 2 it is 28.95 %. The last step, from 14 to 16 packs, was taken because the correction had put seed 1 at 29.33 %, and it was judged on the same seed: read stage II as "about 30 %", not as safely above it.

**Decided by the user (2026-12-29): the early first advancement stays.** Its limit is "not later than day 28" instead of day 14 to 28; the numbers of packs and of experience stay as built. Measured: day 4 with both seeds. A stack is ready after its second victory, in the median game of the winner on day 0; the upgrade of a dwelling of the first level costs 1000 gold and 5 wood, and nothing holds it back once the second dwelling stands, so it is built on day 4. The price of the decision: stage I is a thing of the first week, for the player too. A slow start of the first advancement would also take away stage II from a game of three to four weeks.

Not taken (160 games, seed 1):

- the upgrades of stage I require the citadel, as those of stage II do: day 8, stage II 25.33 %, no longer met;
- the experience of a battle back to 10 and 20 (with 14 packs): day 9, stage II 7.28 % and the first battle 70.20 %, neither met;
- a higher experience limit of stage 0 than 30: not measured, the user had ruled the thresholds out.

### The lions in duels

A duel of equal value takes at least fifty creatures a side, an army of the bench one or two of level 7. The two say opposite things of the lions, and of `eternitySerpent` at stage III. At the values of the method the armies of fortitude won 61–76 % of their battles, because its creatures of level 7 outlasted those of onslaught: 50 health given back every turn is a fifth of a lone creature. At the values the armies ask for, the lions of onslaught win nearly every duel of fifty against those of fortitude, at every stage. None of these paths has a dangerous pair. The armies were followed, because a player has a few lions and never fifty; who gathers such a stack late in a long game is better served by onslaught.

## config.ts keys

- `LEVEL_STEPS`: up to level 10 a stack needs 30 points of experience, to 20 80, to 30 150 (written in `src/game/core/army.ts`, which may not read `config.ts`; `config.ts` passes it on, as it does `MAX_ARMY_SLOTS`)
- `LEVEL_INCREASES`: levels 5, 15 and 25 with attack 1 and defense 1, level 30 with morale 1
- `INCREASE_STRENGTH_PERCENT = 5`
- `AUTHORITY_WEIGHT_BY_TIER = { 1: 1, 2: 2, 3: 3, 4: 6, 5: 8, 6: 17, 7: 50 }`
- `AUTHORITY_BASE = 60`, `AUTHORITY_PER_LEVEL = 45`, `AUTHORITY_PER_LEVEL_SQUARED = 2`
- `VETERAN_EXP_WIN = 20`, `VETERAN_EXP_HARD_WIN = 40` (10 and 20 before), `VETERAN_MIN_ENEMY_PERCENT = 25`, as before
- `STAGE_VALUE_RATIOS`, `STAGE_VALUE_TOLERANCE`, `DIRECTION_VALUE_TOLERANCE` of [creature-balance](creature-balance.md)
- `CHARGE_BONUS_PERCENT_PER_HEX = 6` (*The charge*), `AI_CREATURE_BUFF_VALUE_PERCENT` of [battle-ai](battle-ai.md)
- `LATE_STAGE_WEEK` of [neutral-creatures](neutral-creatures.md)

## Pictures

Every creature has a figure, a portrait and a stance on the map of its own. While a file is on its way, or when it cannot be loaded, the base of its line stands in (`creatureFigures` and `MONSTER_SPRITES`, `src/render/sprites.ts`); the sign of the stage on its badge tells it apart.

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
| `shieldbearer` | `spearman` | `noRetaliation` | 29 | `ironclad` | `chargeImmunity` | 3 |
| `wolfhound` | `warhound` | `noRetaliation` | 37 | `watchdog` | `retaliations` (count 2) | 1 |
| `crossbowman` | `siegeCrossbowman` | `noObstaclePenalty`; `defenseReduction` (percent 20) | 10 | `heavyCrossbowman` | `noMeleePenalty` | 0 |
| `standardBearer` | `vanguardBearer` | `noRetaliation` | 30 | `guardCaptain` | `luckAura` (value 1, side own) | 3 |
| `templar` | `paladin` | `noRetaliation` | 35 | `oathkeeper` | `magicResistanceAura` (percent 20); `retaliations` (count 2) | 3 |
| `sunLion` | `giantLion` | `moraleAura` (value -1, side enemy) | 1 | `guardianLion` | `regeneration` | 0 |
| `hornetSwarm` | `poisonSwarm` | `noRetaliation` | 31 | `royalSwarm` | `spellOnHit` (spell weakness, chance 20, schoolLevel 2, power 3) | 2 |
| `falconer` | `masterFalconer` | `noRangePenalty` | 43 | `forestFalconer` | `noMeleePenalty` | 2 |
| `boar` | `tusker` | `defenseReduction` (percent 40) | 6 | `bristleback` | `damageReflect` (percent 20) | 10 |
| `brownBear` | `rogueBear` | `doubleStrike` | 21 | `stoneBear` | `retaliations` (count 2) | 0 |
| `druid` | `thornDruid` | `spellOnHit` (spell weakness, chance 20, schoolLevel 2, power 3) | 4 | `archdruid` | `spellcaster` (spells bless, casts 2, schoolLevel 2, power 6, target ally, choice fixed) | 0 |
| `werewolf` | `packLeader` | `noRetaliation` | 37 | `moonWerewolf` | `lifeDrain` | 41 |
| `emeraldSerpent` | `fangedSerpent` | `noRetaliation` | 17 | `ancientSerpent` | `magicResistance` (percent 20) | 3 |

The creatures of stage II:

| Line | Onslaught | Its trait | % | Fortitude | Its trait | % |
|---|---|---|---|---|---|---|
| `slinger` | `accurateHurler` | `defenseReduction` (percent 20) | 3 | `watchSlinger` | `retaliations` (count 2) | 0 |
| `shieldbearer` | `halberdier` | `frontArcAttack` | 11 | `lineGuard` | `magicResistance` (percent 20) | 3 |
| `wolfhound` | `dawnHound` | `chargeBonus` | 7 | `chainDog` | `binding` | 2 |
| `crossbowman` | `masterCrossbowman` | `doubleShot` | 42 | `paviseBearer` | `magicResistance` (percent 20) | 3 |
| `standardBearer` | `commander` | `frontArcAttack` | 15 | `bannerKeeper` | `fearless` | 0 |
| `templar` | `dawnKnight` | `chargeBonus` | 5 | `faithShield` | `spellDamageReduction` (percent 50) | 3 |
| `sunLion` | `fireManeLion` | `lineBreath` (element fire, length 3, percent 75, uses 2) | 11 | `stoneManeLion` | `magicResistance` (percent 20) | 3 |
| `hornetSwarm` | `bloodSwarm` | `doubleStrike` | 22 | `denseSwarm` | `regeneration` | 0 |
| `falconer` | `eagler` | `doubleShot` | 42 | `watchFalconer` | `retaliations` (count 2) | 0 |
| `boar` | `ironBoar` | `chargeBonus` | 3 | `seasonedBoar` | `retaliations` (count 2) | 0 |
| `brownBear` | `caveBear` | `noRetaliation` | 33 | `sleepingMountain` | `regeneration` | 1 |
| `druid` | `thunderDruid` | `areaShot` (radius 1, livingOnly false) | 76 | `groveKeeper` | `spellcaster` (spells bless/haste/stoneSkin/shield, casts 2, schoolLevel 2, power 6, target ally, choice fixed) | 0 |
| `werewolf` | `greyHunter` | `chargeBonus` | 4 | `oldWerewolf` | `magicResistance` (percent 20) | 3 |
| `emeraldSerpent` | `stormSerpent` | `lineBreath` (element acid, length 4, percent 75, uses 2) | 0 | `scalySerpent` | `damageReflect` (percent 20) | 6 |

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
- `src/game/content/balance.test.ts`: the 98 creatures against the table of the lines, their traits, corridors, ratios and differences, the creatures valued by battles, the eight paths, a percent for every creature of the stages I and II. `src/game/content/stages.test.ts` also: the value of a stack with its path.
- `src/game/sim.test.ts`: equal value and numbers of a duel, the armies of a stage and of a direction. `src/game/battle/creatureCasts.test.ts`: raising the fallen, the breath a path keeps.
- `src/render/battle/creatureFigures.test.ts`: the picture every creature is shown by.
- `src/game/hero/levelLosses.test.ts`, `src/game/adventure/levelLoss.test.ts`: what a merge costs, and that every command does what was told of it.
- `src/game/adventure/veterans.test.ts`: the gain and the limit of every stage, the event. `src/game/battle/veterans.test.ts`: the increases, the least experience of a wandering stack, traits of the path in battle.
- `src/game/adventure/weeklyPacks.test.ts`: packs of the stages II and III, where and when they appear, and their path.
- `src/game/town/advance.test.ts`: every condition and refusal, the prices, the eight paths of a line, two stacks of one line with different paths, a fifth stage and a third direction.
- `src/game/town/replenish.test.ts`: the boundary of 16, the price, both sources, the limit by Authority, the rest.
- `src/game/hero/authority.test.ts`: the formula and the taking of stacks. `src/game/authorityPlaces.test.ts`: every place of the check, the number of creatures before and after. `src/game/authorityGuard.test.ts`: no other place of the core gives a hero a stack or turns one into another creature where it stands. `src/game/hero/army.test.ts`, `src/game/commands.test.ts`: the last stack of a hero that fits only in part.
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
