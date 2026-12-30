# Adventure AI: goals and their priorities, the attack and defence thresholds, town building and hiring, level-up and spell choices, and what difficulty changes

> Roadmap stage 8 · T-82, T-184 · Rules studied: the reference edition's described computer behaviour and an open engine's adventure-AI document (ideas only, no code) · Research date: 2026-12-08

This brief fixes how a computer player plays its turn on the adventure map: which goals it considers, in which order, how it judges whether an army is weak enough to attack (only through the one army estimate `armyStrength` of `hero/strength.ts`), how it builds, recruits, hires heroes, chooses skills and learns spells, and how the difficulty level changes it. It is built as the pure function `nextAiCommand(world, playerId): Command | null` in the core module `ai`, driven one command at a time through `dispatch` (`aiStep`, `runAiTurn`). It owns no new rule of the game: every move it makes is an ordinary command, refused or accepted like a person's. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`, and a test input `example`.

## How the reference game does it

- **What the reference describes.** The computer's behaviour is described by level, not by formula ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)): how boldly its heroes walk into enemy land, whether they misjudge an enemy hero's strength before attacking, how often it builds (every **2** days on easy and normal, every day from hard on), whether it takes neutral stacks that offer to join, whether its heroes join armies, how much it explores, and how many heroes it hires (at most **3**, **4**, **5**, **6** from normal to impossible; none while **9**, **12**, **15**, **18**, **21** heroes of all players stand on the map). `difficulty.md` transcribes these into `AI_DIFFICULTY`.
- **Personalities.** Each computer player draws one of three personalities — a builder that defends and develops its towns and explores little, a warrior that seeks fights and takes neutral towns, an explorer that hires more heroes and explores in order, with **50** more movement points a day ([AI behaviour](https://heroes.thelazy.net/index.php/AI_Behavior)).
- **Which object first.** Observed preferences when two objects are equally reachable: an obelisk before a creature dwelling, a dwelling before a resource-giving windmill, that before a resource wagon, that before a learning stone, that before an observatory or a gold pile; scholars and witch huts before corpses ([AI behaviour](https://heroes.thelazy.net/index.php/AI_Behavior)). In short: lasting gains (dwellings, mines, weekly resources) before one-time gains, and skills before information.
- **Ideas from an open engine's adventure AI** ([open-engine AI document](https://github.com/vcmi/vcmi/blob/develop/docs/developers/AI.md), ideas only, nothing copied): the AI gathers every possible task on the map, rates each by its reward and its cost in time, and gives each hero the best one; analysers prepare the facts once a day (what can be built and with which resources, which tiles an enemy hero can reach and with what army strength, which hero carries the main army and which scouts); behaviours produce the tasks — capture objects that give a reward, clear guards that block treasure, build in towns, buy army, bring armies together to the main hero, hire a hero when it is stronger than a main one or when there is something to collect, stay in a town to regain spell points, defend towns by beating a threatening hero or by sitting in the garrison; a startup behaviour keeps the main hero in town on the first day while it hires and gathers. A task that cannot be done yet is broken down into the steps that unlock it.
- **Battle.** Fights the computer starts are played by the battle AI of `battle-ai.md`, the same one that plays quick battles.

## Edge cases

- **A hero with a pending level-up** cannot act or end the turn until it chooses (`"pendingChoice"`): the AI resolves every level-up of its heroes first.
- **A pending visit choice** (arena, paying tree, witch hut, chest) blocks the hero's other commands: the AI resolves it first.
- **A hero that never leaves a threatened town** (known, not solved): a rival counts as a threat by plain walking, past the zones of wandering stacks, while the hero's own victory must be reached today by a route around them. When both stand still, a far stronger hero waits for ever. With a player that only ends its turns this kept 1 of 60 games on S open to day 168, and 2 of 60 on the map of before the setting of density.
- **No reachable goal**: the hero sleeps (`setAsleep`) or simply stops; the turn ends when no hero and no town has anything left to do.
- **A target that moved or vanished** (another hero took it, a stack fled): the next call re-plans from the state; nothing is remembered between calls.
- **A refused command**: the AI never sends a command it has not checked through the same pure queries the shell uses; if `dispatch` still refuses, the driver ends the turn (the guard in `runAiTurn`).
- **The whole turn must end**: a turn is capped at `AI_MAX_COMMANDS_PER_TURN` commands.
- **Ties** between equal options are broken by a seeded draw (`hashSeed(state.seed, state.day, playerId, state.commandCount)`), so the same state always gives the same command.

## Reference edition vs later edition

- The later edition improves the computer's adventure play in many details that its documentation does not give as rules; nothing of it is adopted. The level list of `difficulty.md` has no known difference on the pages read.

## What we adopt

Boundary: the goals a computer player pursues, their broad order (lasting gains before one-time gains), the level switches of `difficulty.md` (build every second day, hero limits, joining, judging enemy strength) and the open engine's idea of rating every task by reward and time are adopted as ideas and facts; no code, data file or text of the reference game or of the open engine is copied — the thresholds, weights and orders below are our own values.

### One command at a time

`nextAiCommand(world, playerId)` is pure: it reads the state and returns the next command, or `null` when the turn is done (the driver then sends `endTurn`). It never draws from `state.rngState`; ties use `createRng(hashSeed(seed, day, playerId, commandCount))`. Its order of concerns:

1. **Pending choices**: a hero's level-up (`chooseLevelUpSkill`, *Skills*) and a pending visit (`resolveVisit` / `resolveChest`: take gold from a chest when the kingdom has less than `AI_GOLD_RESERVE` gold, else experience; pay at a tree when gold stays above the reserve; fight in the arena for attack).
2. **Captives** ([captivity](captivity.md), *The computer player*): ransom an own hero of level `AI_RANSOM_MIN_LEVEL` or higher, then take a captive into service, one command at a time, while the conditions hold.
3. **Towns**, each own town in id order: build (*Building*), advance and replenish stacks (*Growth of stacks*), recruit (*Recruiting*), hand stacks to the heroes there, hire a hero (*Hiring*).
4. **Errands** ([errands](errands.md), *The computer player*), each own town in id order: an idle hero there is sent on the best errand of the board; a hero that came back into the garrison and stays steps out.
5. **Heroes**, each own hero on the map in id order, with movement points left: the way to a town where a ready stack advances (*Growth of stacks*), else the best goal (*Goals*), one `planRoute` then `moveStep` commands until the hero arrives, stops or runs out of points; a hero standing next to its target attacks or visits by the step itself.
6. `null`: the turn is over.

### Goals of a hero

A goal is a target tile with a value; the hero takes the goal with the highest **score = value ÷ (days to reach + 1)**, where days to reach comes from the hero's route over the map (the same `findPath` / `planTurns` as the shell), and only goals reachable within `AI_MAX_GOAL_DAYS` days count. Values (`AI_GOAL_VALUES`, `our value`, in the order the reference prefers lasting gains, [AI behaviour](https://heroes.thelazy.net/index.php/AI_Behavior)):

| Goal | Value | When |
|---|---|---|
| defend an own town | 1000 | an enemy hero can reach the town within `AI_THREAT_DAYS` days and its army strength (as seen, *Difficulty*) exceeds the town's defenders; the hero goes to the town and stays in its garrison or at its gate, unless it leaves for a sure victory (*Leaving a town for a victory*) |
| capture an enemy or unowned town | 800, and `AI_CAPTIVE_TOWN_VALUE` **100** more when a captive of level `AI_RANSOM_MIN_LEVEL` or higher is held in it | the hero's army strength ≥ `AI_ATTACK_RATIO` × the defenders' strength |
| attack an enemy hero | 600 | the hero's army strength ≥ `AI_ATTACK_RATIO` × the enemy hero's strength as seen |
| capture a mine | 400 | not own; a guard beside it weaker by `AI_NEUTRAL_RATIO` |
| capture a map dwelling | 350 | not own; its own guard weaker by `AI_NEUTRAL_RATIO` |
| pick up a map artifact | 300 | its guard (if any) weaker by `AI_NEUTRAL_RATIO` |
| visit a visitable object not yet visited | 200 | the object gives something to this hero today |
| collect a chest | 150 | — |
| collect a resource pile or campfire | 100 | — |
| fight a wandering stack for experience | 80 | the stack's strength × `AI_NEUTRAL_RATIO` ≤ the hero's, and a victory teaches the hero's stacks: the stack is at least a quarter of the hero's strength ([stack-experience](stack-experience.md)) |
| fight a wandering stack | 50 | the same, but the victory teaches nothing; or the stack will surely join |
| explore | 20 | the nearest tile next to unexplored land |
| take an errand | 25 | an own town with a tavern and free gates while the board has an offer, only for a hero none of whose other goals scores above its best «explore», and only when it may be sent ([errands](errands.md)) |
| go to an own town to recruit | 250 | the town has creatures for hire and the kingdom can pay at least half of them |

`fightForExperience` 80 is below every capture and the defence of a town even when these are `AI_MAX_GOAL_DAYS` = 3 days away and the stack is next to the hero: the least of them, a dwelling, is then 350 ÷ 4 = 87.5 (`our value`). A mine that a stack guards is a goal only when the hero may fight that stack, whatever side it comes from ([map-generator](map-generator.md#guards-of-mines)). A stack that would flee is fought when it is harmless or when the hero may fight it and learns from it, else let go.

Strength is always `armyStrength(state, army, heroId)` (`hero/strength.ts`) — the hero's army with its hero, a wandering stack or a garrison without; the AI computes no second estimate. "Weaker by R" means own strength ≥ R × the other's.

### Leaving a town for a victory

A hero that holds a threatened own town, or would go back to one today, goes out instead for a victory that is sure and of the same day (`aiSally`, `ai/sally.ts`, `our value`; the reference describes no such rule):

- **The victory** is a goal «capture a town» or «attack an enemy hero» of the table above, so the hero is at least `AI_ATTACK_RATIO` times as strong and the tile is not one that a stronger rival reaches; and the route the hero would walk, around the zones of stacks where that is possible, ends with the movement points left today. The best of them goes by the ordinary score. Nothing less, a mine or a stack, takes the hero away.
- **What it leaves behind.** When every rival hero that threatens the town belongs to the player to be beaten, the hero goes. When another player's hero can take the town the same day, the town counts as lost: only the capture of a town that gives more gold value a day (`townYield` by `GOLD_VALUES`) than all such towns together is worth it; a victory over a hero is not.
- **No turning back.** Once out, the hero sees its town threatened again, and defending it (1000) would outweigh the capture (800). So the same rule holds on the way, and a hero whose route already ends at such a victory keeps to it, without weighing again, while it stays sure and within today's points. The route is part of the state, so nothing new is saved and nothing is drawn. For the same reason an own hero does not stop a rival when threats are counted: a town that is safe only while the hero stands in the pass would call it back as soon as it went.
- After the victory the ordinary goals hold again: with points left the hero goes back to a town still under threat.

The rule is for the open map. In the regions mode heroes do not walk, and the computer player has its own rules of leaving a region ([war-of-lands](war-of-lands.md#the-computer-player)).

### Building

Once a day (or once every `buildEveryDays` days of `AI_DIFFICULTY`) per town, the first building of `AI_BUILD_ORDER` that the town may build now (`canBuild`) and the kingdom can pay while keeping `AI_GOLD_RESERVE` gold (`our value`, the order puts income and growth first, as the open engine's building behaviour does):
`villageHall`, `townHall`, `fort`, `dwelling1`, `dwelling2`, `tavern`, `dwelling3`, `mageGuild1`, `marketplace`, `dwelling4`, `citadel`, `cityHall`, `dwelling5`, `mageGuild2`, `resourceSilo`, `dwelling6`, `castle`, `blacksmith`, `dwelling7`, `mageGuild3`, `capitol`, `mageGuild4`, `mageGuild5`, then the faction's growth and special buildings in table order.

The upgrades of the dwellings are in no list: one is built when a stack of the player is close to the limit of the stage before it (*Growth of stacks*). The first one of a kind serves every stack; a second one is built in another town only for a stack of that town's garrison, or for a hero that can get to this town and to none that has the upgrade (for a stack that is only close, the defence of the town the hero stands in is not asked: until the stack is ready the hero goes about its business). It then stands after the dwellings and the buildings of income (halls, the silo) and before everything else of the list, a missing requirement of it in the same place. It waits while a dwelling of a new creature level whose requirements are met can be paid now or within `AI_DWELLING_INCOME_DAYS` **3** days of income. Dwellings above `topDwellingTier` are skipped, and with `dwellingsCappedByHuman` no dwelling tier above the best basic dwelling tier any human player has built.

### Recruiting

In each own town, from the highest tier down, every creature available that the kingdom can pay while keeping `AI_GOLD_RESERVE` gold, into the visiting hero's army if one stands there with room, else into the garrison; never into a stack that is close to its next stage (*Growth of stacks*): when the first stack of the kind is one, they go to another stack of the kind or to a free place, which the command `recruit` names (`toSlot`). Only base creatures are hired ([creature-growth-paths](creature-growth-paths.md)). A hero in a town takes the garrison's stacks when its army has room and the town is not threatened (`moveStack`), as many as its Authority allows, and only when `mergesArmies` allows.

### Growth of stacks

The computer player develops its stacks by the rules of [creature-growth-paths](creature-growth-paths.md), with commands a person has too (`src/game/ai/growth.ts`, `upgrades.ts`, `stacks.ts`; the reference has no growth of stacks). `Fixed by the user`: experience is gathered in separate stacks and recruits do not thin out one that is close to its stage; the hero goes to a town when a stack is ready and the upgrade stands or can be built, unless that breaks a defence or a capture; shooters and strikers lean to onslaught, those that cover to fortitude, and nothing is drawn; an upgrade is built only for a stack that needs it soon, and not before a dwelling of a new level; advanced stacks are spread among the heroes within Authority and replenished; the regions mode does the same with a turn of a week. All else here is `our value`: every number, what counts as a defence or a capture, which of several towns is chosen, when a second upgrade is built, the gold that is kept, and that a pack is not taken into a close stack.

- **What it gathers.** A stack with a stage ahead of it is *close* when it is within `AI_CLOSE_EXP` **10** experience of the limit of its stage. No recruit and no other stack is poured into it when that would cost it experience, and it is poured into none. Recruits then join another stack of their kind or take a free place: first an army whose first stack of the kind may take them, the visiting hero's before the garrison's, then a place named in the command, in the same order. Only when neither army has such a place do they stay in the town. A garrison that is picked up is treated the same way, and so are the creatures of a map dwelling: `recruitAtDwelling` names the place as `recruit` does, and without one they are not hired. For a pack that offers to join no place can be named: it always goes to the first stack of its kind, so when that one is close it is not taken.
- **When a hero goes home.** A hero with a ready stack goes to an own town of its faction where the stack can advance: the upgrade stands there, or no town that has it can be reached, a building day comes no later than the hero, its requirements are met, nothing goes before it (*Building*), and the gold covers the building and at least one creature; Authority must have room for one, and a part of a stack needs a free place. It goes before any other goal of the table, but
  - not while an own town it can reach is under threat (*defend an own town*), nor from a town left without defence: one with nobody in its garrison, or one that a rival stronger than what stays can reach within `AI_LEAVE_DAYS` **2** days;
  - a town it can capture this turn or the next and a mine it can capture this turn come first, by the route it would walk.

  A town that has the upgrade and can be reached (a safe route of at most `AI_MAX_GOAL_DAYS` days, out of a town that is not left without defence) comes before one that would have to build it: that is cheaper. Of several towns it keeps to the one its route already leads to, else the nearest. In the town itself it waits for the building day.
- **No turning back.** What the hero went for is kept for it: the gold for the stage and for the upgrade, or for what the town must build before the upgrade (a citadel for stage II), is not spent on recruits, on buildings of lesser use or on a new hero. Nothing is kept for a stack when the only towns that have its upgrade are out of its reach and no other can be reached. A hero on its way turns only for a reason named above: a threat, a capture, a stronger rival on the way, or when the stack, the town or the price is gone.
- **Which way.** A stack that shoots goes to onslaught. In an army with a shooter a melee stack of `AI_COVER_STEPS` **4** steps or fewer covers it and goes to fortitude; every other stack goes to onslaught. Nothing is drawn.
- **How many.** The whole stack; when Authority or the gold allows only a part, that part is split off and advances. A stack of a garrison advances where it stands.
- **Who leads them.** In a town the strongest hero (`armyStrength`, when equal the higher level) gets the advanced stacks first, the dearest first (count × `stackAiValue`), then the other hero of the town. A stack that fits only in part is split when the hero has a free place, else it goes whole to the next one, or stays in the garrison. Only where the difficulty merges armies.
- **Replenishing.** An advanced stack that is not close is replenished where the rule allows it, from the stock of the town or from a base stack that is not close itself, with as many creatures as keep it within `AI_REPLENISH_LEVELS` **2** levels of its level at the start of the turn. For that every stack is replenished once a turn: `Player.replenished` holds the stacks of this turn as they were left (kind, number, experience) and is dropped at the day start. When one of them is no longer found so, another stack of its kind may hold a part of it, and none of that kind is replenished again before the next turn.
- **In the regions mode** all of it holds with a turn of a week: "within 2 days" is the coming turn, "within 3 days of income" the income of the coming turn. The towns do their business first; then a hero goes to a region whose upgrade stands, or, when it can get to none, to one that can order it at once. It does not leave a region with no garrison and no other hero in it, nor one beside which a rival is stronger than what stays (`aiRegionLeftOpen`). A hero alone in a region without a garrison therefore stays; it leaves no stack of its own behind to be free, for a decision that hangs on the size of its army would be taken back as soon as that size changes. While it is about to go, a garrison that is there is not handed to it; afterwards it is fetched like any other ([war-of-lands](war-of-lands.md)). A hero that comes to a region with its gates taken goes inside, where the garrison's stacks join the first of their kind, and no place can be named. So for a stage, or to fetch a garrison, it does not go there when a stack close to its stage would lose experience by it. For its place on the border it stays out only when base creatures, which the hired are, would join a close stack; an advanced stack may be thinned out by it. A region under threat is defended at any price in experience. A hero that a close stack keeps from the region beside its target counts as having a target: it is not sent on an errand. These rules do not stop its growth: in 160 games of this mode (seeds 1 / 2) both players together advance 835 / 826 stacks, 875 / 808 when a hero could leave a stack behind as the garrison.

### Hiring

At most one hero per day: in a town with a tavern, when the player has fewer heroes on the map than `maxHeroes`, all players together fewer than `mapHeroLimit`, and the kingdom has at least `HERO_HIRE_COST` + `AI_GOLD_RESERVE` gold; the tavern place whose hero comes with the stronger army. A hero whose hire is free ([errands](errands.md)) comes first and needs no gold. A hero away on a task counts as a hero of the player, for the limit and for the larger reserve kept while it has none; a held one does not.

### Skills and spells

- **Level-up**: of the offered skills, the first in `AI_SKILL_PRIORITY` (`our value`): `offense`, `armorer`, `archery`, `leadership`, `logistics`, `wisdom`, `earthMagic`, `airMagic`, `fireMagic`, `waterMagic`, `tactics`, `resistance`, `luck`, `pathfinding`, `estates`, `intelligence`, `sorcery`, `mysticism`, `ballistics`, `artillery`, `firstAid`, `diplomacy`, `necromancy`, `scouting`, `eagleEye`, `learning`, `scholar`, `navigation`; a skill missing from the list ranks last, ties by the seeded draw.
- **Titles**: at levels 5 and 10 the title with the higher weight, before anything else its heroes do ([rank-titles](rank-titles.md)).
- **Spells**: a hero learns spells by visiting an own town with a mage guild, which the rules already do on a visit; a hero without a spell book buys one there when the kingdom keeps `AI_GOLD_RESERVE` gold after paying.
- **Joining stacks**: a wandering stack offering to join is accepted when `acceptsJoiners` and the price leaves `AI_GOLD_RESERVE` gold.

### Difficulty

`AI_DIFFICULTY[session.difficulty]` (`difficulty.md`): `enemyStrengthPercent` scales the strength the AI sees of an enemy hero (**75** on easy and normal, **100** above), `avoidsEnemyHeroes` drops goals on tiles an enemy hero can reach this day unless the hero is stronger by `AI_ATTACK_RATIO`, `acceptsJoiners`, `buildEveryDays`, `maxHeroes`, `mapHeroLimit`, `topDwellingTier`, `dwellingsCappedByHuman`, `mergesArmies`; `retreatChancePercent` is the battle AI's (`battle-ai.md`).

## What we change and why

- **No personalities**: one behaviour per level (`difficulty.md`); deterministic and testable.
- **No memory between commands**: the AI keeps no state of its own, so a saved game resumes the AI turn from the state alone; the open engine keeps a small memory, ours keeps none.
- **Scores instead of a full task graph**: one score per goal (value over days) replaces the open engine's decomposition of blocked goals; a blocked goal is simply not reachable and drops out.
- **Thresholds are ours**: the reference gives no numbers for its judgement; every `AI_*` key below is `our value`, chosen so that the AI attacks only clearly weaker armies.

## Formula

```
score(goal, hero) = (AI_GOAL_VALUES[goal.kind] + AI_CAPTIVE_TOWN_VALUE when it applies) / (daysToReach(hero, goal.tile) + 1)
  // goals with daysToReach > AI_MAX_GOAL_DAYS are dropped

seen(enemyHero) = armyStrength(state, enemyHero.army, enemyHero.id) * enemyStrengthPercent / 100
mayAttackHero  = armyStrength(state, hero.army, hero.id) >= AI_ATTACK_RATIO * seen(enemyHero)
mayAttackTown  = armyStrength(state, hero.army, hero.id) >= AI_ATTACK_RATIO * defendersStrength(town)
mayFightStack  = armyStrength(state, hero.army, hero.id) >= AI_NEUTRAL_RATIO * armyStrength(state, [stack], null)
townThreatened = some enemy hero h: daysToReach(h, town) <= AI_THREAT_DAYS and seen(h) > defendersStrength(town)
spendable      = kingdom.gold - AI_GOLD_RESERVE
tieBreak       = createRng(hashSeed(state.seed, state.day, playerId, state.commandCount))
```

## config.ts keys

All `our value`:

- `AI_ATTACK_RATIO = 1.5` — own strength over an enemy hero's (as seen) or a town's defenders before attacking.
- `AI_NEUTRAL_RATIO = 1.3` — own strength over a wandering stack, a mine's, dwelling's or artifact's guard before fighting it.
- `AI_THREAT_DAYS = 1` — an enemy hero that can reach a town within this many days threatens it.
- `AI_MAX_GOAL_DAYS = 3` — goals further away are not considered.
- `AI_CLOSE_EXP = 10`, `AI_LEAVE_DAYS = 2`, `AI_DWELLING_INCOME_DAYS = 3`, `AI_COVER_STEPS = 4`, `AI_REPLENISH_LEVELS = 2` — *Growth of stacks* and *Building*; starting numbers.
- `AI_GOLD_RESERVE = 1000` — gold the AI keeps when it builds, recruits, hires or pays.
- `AI_MAX_COMMANDS_PER_TURN = 500` — the driver ends a computer turn after this many commands.
- `AI_GOAL_VALUES` — the table of *Goals of a hero* (keys `defendTown`, `captureTown`, `attackHero`, `captureMine`, `captureDwelling`, `pickArtifact`, `visitObject`, `collectChest`, `collectPile`, `fightStack`, `fightForExperience`, `explore`, `takeErrand`, `recruitInTown`).
- `AI_BUILD_ORDER` — the list of *Building*.
- `AI_SKILL_PRIORITY` — the list of *Skills and spells*.
- `AI_RANSOM_MIN_LEVEL`, `AI_CAPTIVE_TOWN_VALUE` — [captivity](captivity.md); `GOLD_VALUES`, by which errands are compared, — [errands](errands.md).
- Level parameters: `AI_DIFFICULTY` (`difficulty.md`).

## Content tables

The goal values, the building order and the skill order above; nothing keyed by content id beyond building and skill ids, which are the generic ids of `content/buildings.ts` and `content/skills.ts`.

## Tests

In `src/game/ai/*.test.ts` and `src/game/commands.test.ts` (`describe("aiStep")`, `"runAiTurn"`, `"AI determinism"`, `"AI resume"`, `"AI smoke"`):

- a hero with a pending level-up gets `chooseLevelUpSkill` with the first offered skill of `AI_SKILL_PRIORITY` first;
- a town with resources builds the first buildable entry of `AI_BUILD_ORDER`, and on easy and normal not on two days in a row;
- a hero next to a weaker wandering stack (strength ratio ≥ `AI_NEUTRAL_RATIO`) attacks it; next to a stronger one it does not;
- an enemy hero weaker by `AI_ATTACK_RATIO` is attacked; on easy a hero whose strength is under 1.5 × but over 1.125 × the enemy's still attacks (75 % seen), on hard it does not (`example` numbers);
- a threatened town draws its nearest hero back;
- the AI hires no hero beyond `maxHeroes` or `mapHeroLimit`;
- the same state and player give the same command (determinism), and a saved state resumes the same command sequence;
- what it does with captives: `captivity.md`, *Tests* (`src/game/ai/captivity.test.ts`); what it does with errands: `errands.md`, *Tests* (`src/game/ai/errands.test.ts`);
- a hero leaves a threatened town for a sure victory of the same day, keeps to it on the way, stays when the victory is a day too far or not sure, and leaves the town to a third player only for a better one (`src/game/ai/sally.test.ts`);
- the growth of stacks, a test for every line of its section, on the open map (`src/game/ai/growth.test.ts`) and in the regions mode (`src/game/lands.growth.test.ts`); there too whole turns from drawn states in both modes and on every difficulty (full armies, garrisons with several stacks of one kind, two heroes in one region, ready and close stacks): within a turn no state returns, and it ends below half of `AI_MAX_COMMANDS_PER_TURN`;
- an AI-versus-AI game runs three months without a refused command loop (smoke).

## Sources

- https://raw.githubusercontent.com/vcmi/vcmi/develop/docs/developers/AI.md — the open engine's AI document (the index row's Study line); ideas only.
- https://heroes.thelazy.net/index.php/Difficulty_level — the computer's behaviour by level, hero limits, build frequency.
- https://heroes.thelazy.net/index.php/AI_Behavior — personalities and object preferences.
