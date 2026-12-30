# Steps and zones of control: how far a stack goes in a battle turn, and what stops it

> T-160, T-161, T-162, T-163, T-164, T-199 (*The limits on the finished version*) · Rules studied: the reference edition · Research date: 2026-12-28

This brief fixes two rules of movement in battle: the length of a move is read from the speed by a table, and the hexes beside an enemy stack end a move. It gives the table and the zone (`src/game/battle/steps.ts`, `zones.ts`), their place in the one search of reachable hexes (`rules.ts`, `reachable`), and the figures of the balance bench. How the computer player uses them is in [battle-ai](battle-ai.md) (*Zones*). A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

## How the reference game does it

- **Speed is the number of hexes.** A creature moves as many hexes a turn as its speed; the same number gives the order of turns, and the slowest creature of an army the hero's daily movement ([speed](https://heroes.thelazy.net/index.php/Speed)).
- **The field is crossed in one turn.** It has **11** rows of **15** hexes, and a creature with a speed of **13** can cross it and attack the stack opposite ([combat](https://heroes.thelazy.net/index.php/Combat)).
- **Haste and slow change the speed**: **+3** or **+5** ([haste](https://heroes.thelazy.net/index.php/Haste)), **−25 %** or down to about half ([slow](https://heroes.thelazy.net/index.php/Slow)).
- **There are no zones of control in battle.** A stack walks past its enemies as long as a hex is free. What stops a walker is of another kind: a moat, in which it is stuck for a round ([combat](https://heroes.thelazy.net/index.php/Combat)), and a pit of quicksand, where it is halted and cannot act until the next round ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)).
- **Flying** passes over obstacles and walls ([flying](https://heroes.thelazy.net/index.php/Flying)); **teleport** moves a stack to a free hex at once ([teleport](https://heroes.thelazy.net/index.php/Teleport)).
- **A shooter** with an enemy beside it strikes by hand for half damage, and so does a shot over more than **10** hexes ([damage](https://heroes.thelazy.net/index.php/Damage), [range penalty](https://heroes.thelazy.net/index.php/Range_penalty)).

Zones of control come from wargames on hexes: the six hexes beside a unit, where in the commonest form ("rigid") an enemy must stop on entering ([zone of control](https://en.wikipedia.org/wiki/Zone_of_control)).

## Edge cases

- **Speed 0** is no step at all, not even the one into a dear hex.
- **A dear hex.** A swamp costs two points of the steps; a stack that lacks them may still enter one neighbouring hex as its whole move ([battle-relief](battle-relief.md)). From inside a zone the one step is open whatever the hex costs.
- **Who holds a zone**: a living creature stack that can act. A blinded stack holds none, and holds one again as soon as it can act. A bound stack, one that a zone keeps in its place, and a berserk one do hold; so do summoned stacks and copies. War machines do not.
- **For whom**: the side a stack fights for now. A subjugated stack stops its former fellows and lets its present ones pass.
- **A large stack** holds a zone around both of its hexes and is in a zone when one of them is, the tail as well as the head.
- **Walls** do not break a zone: the hexes beside a defender behind the gate or in a breach are in its zone.
- **Two stacks in a column** close the way between them when at most two free hexes lie between; three leave a passage.
- **A shot** is blocked by any living enemy beside the shooter, also by one that holds no zone.
- **Strike and return** brings the stack back to its first hex, so it is not left in the enemy's zone. **Teleport** does not notice zones. **Good morale** after a stop is a new turn: the rule is applied again, from inside the zone.
- **A stop is no halt of quicksand**: the strike and the morale stay.
- **The placement before the battle** is no movement by turns; zones do not count in it.

## Reference edition vs later edition

The pages read name no difference in the length of a move or in what stops it. Advanced and expert Slow are weaker in the later edition ([slow](https://heroes.thelazy.net/index.php/Slow)); we keep the values of [battle-spells-earth](battle-spells-earth.md).

## What we adopt

- The speed orders the turns and gives the hero's day, as in the reference. Haste and slowing change it.
- A flyer passes over everything; a teleport ignores the way.
- The blocked shooter, unchanged.

## What we change and why

### Our design

- **The length of a move is a table of the speed** (`our value`). Reason: with a hex a point most stacks strike on the first or second turn, and where a stack stands says little. The table keeps the order of the creatures and shortens the fast ones most, so that the way to the enemy takes two or three turns.
- **Zones of control** (`our value`, a departure from the reference, which has none). Reason: a line of stacks protects what is behind it, and a place on the field is worth something.
- **One step from inside a zone, wherever it leads** (`our value`). Reason: a stack in contact can turn to a neighbour or step out, but cannot walk away; nobody is locked in, so no stack is lost without a move.
- **Nothing is stored** (`our value`): a zone is read off the field at the moment of the move, so a save needs no field for it.
- **A shot loses half beyond 4 hexes, not 10** (`our value`, chosen by the owner on 2026-12-28). Reason: stacks are longer under fire now, and with a longer full shot an army of melee stacks alone loses to a mixed one of the same strength; see *Bench*.
- **What a query tells its asker** (`our value`): the way of a move ends where a zone cuts it, and the stacks that hold that zone are named; hidden obstacles of the enemy are not told, since whoever shows the way would show them too (`movePath.ts`).

### Bench

`npm run sim -- battles --baseline`, 1200 battles, and `npm run sim -- armies`, 200 battles, for seeds 1 and 2. The old rules are the state before this brief. The figures of this section are without the [breath along a line](line-breath.md), which came later and has a bench of its own.

- **Damage done by shots** is the damage of the ranged strikes of creature stacks, in percent of the damage of all strikes (blows, retaliations and shots, a ballista's too). Blows struck by a shooter by hand are not shots. By this meaning the old rules give 24.51 % for seed 1.
- **Equal armies.** Both armies are of one faction and worth 30 000 of `armyStrength`. "Melee only" is one stack of each melee line, the lines sharing equally. "Half shooters" has half of its strength in the shooter lines and half in the melee lines. Whole creatures, the nearest number. The field is empty and home to neither side. In battle n bit 0 says who begins, bit 1 the faction, bit 2 the stage: basic or upgraded creatures, of two upgraded forms the one with the greater attack less defense.

| Figure | Limit | Old rules, seeds 1 / 2 | Full shots to 10 hexes, 1 / 2 | To 8 hexes, 1 / 2 | **To 4 hexes (now), 1 / 2** |
|---|---|---|---|---|---|
| Order wins, all battles | 55–66 % | 70.50 / 69.00 | 63.42 / 60.83 | 64.42 / 62.92 | **65.58 / 65.33** |
| Order wins, field | 60–73 % | 79.50 / 79.33 | 69.67 / 69.50 | 73.50 / 73.17, not met | **69.67 / 69.83** |
| Median of rounds, field | up to 9 | 7 / 7 | 8 / 9 | 9 / 9 | **9 / 9** |
| Median of rounds, siege | up to 14 | 12 / 12 | 13 / 13 | 13 / 12 | **12 / 12** |
| Damage done by shots, field | up to 38 % | 24.51 / 26.07 | 37.74 / 38.82, not met | 32.09 / 33.74 | **25.01 / 25.99** |
| Half shooters win against melee only | up to 65 % | 45.00 / 49.00 | 98.50 / 98.00, not met | 84.50 / 90.50, not met | **56.00 / 59.00** |
| Battles ended by the round cap | 0 | 0 / 0 | 0 / 0 | 0 / 0 | **0 / 0** |

The distance went from 10 to 8 at first, because the share of shots was above its limit for seed 2 and half shooters above theirs. `AI_COVER_VALUE_PERCENT` was tried at 15 and 45 with seed 1: every battle is the same as with 30, because going forward has no score to compare it with ([battle-ai](battle-ai.md), *Zones*).

Whole games (`npm run sim -- games`, 160, seed 1): 12.50 % are without a winner by day 112 with full shots to 4 hexes and 10.63 % to 8, against 15.00 % by the old rules (the limit is five points more). The computer thinks no longer over a move (measured at 8 hexes): 279 µs on average over the 1200 battles of seed 1, against 290 µs by the old rules on the same machine (the limit is one and a half times as long).

**The decision: full shots to 4 hexes, chosen by the owner on 2026-12-28.** At 8 hexes two limits were not met. Each option was run on both seeds, everything else the same:

| Option | Half shooters win | Order, field | Order, all | Shots, field | Its price |
|---|---|---|---|---|---|
| **1. Full shots to 4 hexes (chosen)** | 56.00 / 59.00 | 69.67 / 69.83 | 65.58 / 65.33 | 25.01 / 25.99 | The limits of the battles, of the equal armies and of whole games are met. A shooter is at full strength only near the enemy, and creatures without the distance penalty gain much more than now. |
| 2. Full shots to 6 hexes, beyond them 35 % instead of half | 60.00 / 61.00 | 74.33 / 74.83 | 66.08 / 64.17 | 24.59 / 25.68 | The armies are even; the Order is above its limit in the field and, for seed 1, in all battles, and has to be weakened in its creatures. |
| 3. Full shots to 8 hexes, as before the decision | 84.50 / 90.50 | 73.50 / 73.17 | 64.42 / 62.92 | 32.09 / 33.74 | The Order is above its limit in the field by half a point. An army of melee stacks alone loses to a mixed one of the same strength, so shooters are a must until their cost or the abilities of melee stacks change. |

At 5 hexes half shooters win 65.50 / 70.00 %, at 6 hexes 79.00 / 78.00 %.

### The limits on the finished version

Everything together, seeds 1 / 2: 1200 battles, 200 meetings of equal armies and 160 whole games on S at the default density. The battles and the games of seed 1 were measured again on 2026-12-31, the games of seed 2 on 2026-12-30, after the last change of what the computer player does on the map ([creature-growth-paths](creature-growth-paths.md#pace-and-balance-of-growth)). The figures of whole games are judged by seed 1, all others by both. A limit that is not met stands as not met, also where the user has accepted the figure.

| Figure | Limit | Seeds 1 / 2 | Met | Decision of the user |
|---|---|---|---|---|
| Order wins, all battles | 55–66 % (zones), 53–63 % (breath) | 59.08 / 58.92 | yes, both | — |
| Order wins, field | 60–73 % (zones) | 58.83 / 60.17 | **no**, seed 1 | none; the limit was set before the serpents breathed |
| Order wins, field | 55–68 % (breath) | 58.83 / 60.17 | yes | — |
| Median of rounds, field / siege | up to 9 / up to 14 | 9 / 9 and 12 / 12 | yes | — |
| Damage done by shots, field | up to 38 % | 24.80 / 25.73 | yes | — |
| Half shooters win against melee only | neither above 65 % | 68.50 / 71.00 | **no** | none |
| Order wins at stage 0 | 45–65 % | 59.08 / 58.92 | yes | — |
| Order wins at stage I | 45–65 % | 60.58 / 57.17 | yes | — |
| Order wins at stage II | 45–65 % | 56.00 / 53.42 | yes | — |
| Order wins at stage III | 45–65 % | 50.75 / 48.67 | yes | — |
| Onslaught wins against fortitude, stage I | 40–60 % | 41.67 / 41.58 | yes | — |
| the same, stage II | 40–60 % | 41.33 / 40.58 | yes | — |
| the same, stage III | 40–60 % | 44.33 / 43.75 | yes | — |
| Battles with neutrals per player and week, days 14 to 56 | 1.8–2.5 | 2.01 / 1.99 | yes | — |
| Games without a winner by day 112 | up to 17.5 % | 5.63 / 5.63 | yes | — |
| First advancement of the winner, median | day 14–28 | day 4 / 4 | **no** | the lower end is dropped: not later than day 28, which holds |
| The winner has stage II at the end | at least 30 % | 27.81 / 23.84 | **no** | accepted with the denser map |
| Stage III before day 28 | up to 5 % of games | 0 / 0.63 | yes | — |
| The winner of the first battle of heroes wins the game | up to 67.14 % | 74.32 / 73.51 | **no** | accepted with the denser map |
| Battles ended by the round cap | 0 | base armies 0 / 0 | yes for base armies, **no** for the stages | none |

**Battles without an end.** Of 1200 battles 7 / 5, 10 / 13 and 2 / 4 reach the cap of 100 rounds between armies of the stages I, II and III, and 48 / 73, 61 / 71 and 1 / 4 where onslaught meets fortitude: up to one in sixteen. At the cap the defender wins. The first fourteen of such battles with seed 1 at stage I were looked at: each has in one of its armies a single creature of level 6 or 7 that regenerates, which is the likely cause; the course of these battles was not followed.

**Options where nothing is decided.** *Half shooters*: a dearer price or value of the creatures that shoot (all their numbers anew); fewer shots a battle; accept up to 75 %. *Order in the field*: hold only the later limit of 55–68 %; or raise Order a little, which moves all battles towards their 63 %. *Battles without an end*: find what stalls them; let the cap come earlier; accept them.

### Showing zones

The reference has no zones to show; the whole of this part is `our value`. Everything drawn is an answer of the core (`reachable`, `enemyZone`, `zoneOwners`, `movePath`), and every mark has a form of its own, so that none is told from another by colour alone.

| What | Mark |
|---|---|
| A hex the stack can enter | the darkened (on dark grounds lightened) hex, as before |
| A hex where the move is cut short | the same hex with two upright bars |
| The zones of the enemy | thin hatching inside a saw-toothed line whose teeth look inward; it runs around the holders too and lies under all other marks |
| The way of the move aimed at | dots from hex to hex and a larger one at the end; for a flyer one arc to its landing hex |
| The stack whose zone stops the move, and the holders of the zone a turn begins in | a double line around the stack |
| Where an enemy can get | a diamond in every hex and a thin line around them; the zones fade while it is shown |

- **The line of the turn.** A stack that begins its turn in a zone and can move says once in that turn «Рядом враг: можно отойти только на одну клетку», a flyer too. Over a resting pointer the line stays until the pointer goes to another hex. The holders stay outlined for the whole turn.
- **A hex aimed at** by pointer or by the first tap shows the way and, when a zone ends the move there, the stack by name in the status line. For a flyer only the landing hex is asked: zones on the way are nothing to it.
- **An enemy's card**, however it was opened, draws where the stack could get if it were its turn now. The drawing outlives the card, because on a phone the card covers the field; the next tap or click puts it away.
- **What the enemy has hidden** (mines, quicksand) is no part of a way: `movePath` gives the same answer with and without them.
- **«Скорость» and «Ход»** stand side by side in every card of a stack and in the hire and upgrade windows. The card, and every text of a bonus to speed, says that speed decides who acts earlier and that the length of a move is «Ход».

## Formula

```
battleSteps(u)   = BATTLE_STEPS_BY_SPEED[min(floor(max(0, speed total of u)), last index)]
holdsZone(u)     = count > 0, no war machine, able to act (not skipsTurn)
enemyZone(m)     = every field hex beside a hex of a unit u with holdsZone(u) and u.side ≠ m.side
inZone(m, head)  = one of the hexes of m with its head there is in enemyZone(m)

reachable(m):
    held   = inZone(m, where it stands)
    flyer:  every head where it fits, at a distance ≤ (held ? min(1, steps) : steps)
    walker: held     → the neighbouring heads where it fits, if steps ≥ 1
            not held → the cheapest ways of Σ cost ≤ steps on which no head between is inZone;
                       and, if steps ≥ 1, every neighbouring head where it fits
attackHexes(m, t) = the place of m and the heads of reachable(m) that touch t
movePath(m, to)  = null when `to` is not in reachable(m); else the heads entered in order (a flyer: `to` alone),
                   stoppedBy = the holders in whose zone m is with its head on `to`
```

A tower rates a stack by the same steps: within steps + 1 of a defender it is there this turn, within 2 × steps + 1 the next ([siege](siege.md)).

## config.ts keys

- `BATTLE_STEPS_BY_SPEED = [0, 1, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7]` (`our value`; the index is the speed, a greater one reads the last entry)

| Speed with every bonus | 0 | 1 | 2 | 3–4 | 5–6 | 7–9 | 10–12 | 13 and more |
|---|---|---|---|---|---|---|---|---|
| Steps | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |

- `LONG_SHOT_DISTANCE = 4` (`our value`, the decision in *Bench*; the reference has 10)
- `AI_COVER_VALUE_PERCENT = 30` (`our value`, [battle-ai](battle-ai.md))

## Content tables

None is changed. The steps of the 111 creatures of today without bonuses:

| Steps | Order | Forest | Neutral and summoned |
|---|---|---|---|
| 3 | slinger, shieldbearer | — | militia, archer, sentinel, boneWarrior, earthSpirit |
| 4 | hurler, shieldSlinger, watchSlinger, spearman, ironclad, halberdier, lineGuard, duellist, unbreakable, crossbowman, siegeCrossbowman, heavyCrossbowman, masterCrossbowman, dawnCrossbowman, standardBearer, vanguardBearer, commander, templar | falconer, masterFalconer, forestFalconer, boar, brownBear, rogueBear, stoneBear, caveBear, sleepingMountain, druid, thornDruid, archdruid, thunderDruid, groveKeeper | swordsman, bandit, cultist, warden, fireSpirit, waterSpirit |
| 5 | accurateHurler, fireHurler, slingerForeman, wolfhound, watchdog, paviseBearer, shooterCaptain, guardCaptain, bannerKeeper, lineMarshal, dawnVoice, paladin, oathkeeper, dawnKnight, faithShield, punishingKnight, lightbearer, sunLion | hornetSwarm, poisonSwarm, royalSwarm, bloodSwarm, denseSwarm, stormSwarm, eternalSwarm, eagler, watchFalconer, hawkMaster, birdLord, tusker, bristleback, ironBoar, seasonedBoar, giantBoar, indomitableBoar, ancientBear, mossBear, stormDruid, forestSpeaker, werewolf, moonWerewolf | marauder, airSpirit |
| 6 | warhound, dawnHound, chainDog, sunHound, houndLeader, giantLion, guardianLion, fireManeLion, stoneManeLion, skyLion, bulwarkLion | packLeader, greyHunter, oldWerewolf, werewolfPrince, cursedLeader, emeraldSerpent, fangedSerpent, stormSerpent, progenitorSerpent | — |
| 7 | — | ancientSerpent, scalySerpent, eternitySerpent | — |

## Tests

`src/game/battle/steps.test.ts`:

1. Every boundary of the table, on foot and in the air, and a speed beyond it; speed 0 does not move.
2. Speed 6 with +3, +5, −1, −3: 5, 6, 4, 3 steps. A swamp for two points; a point too few still makes one step.
3. The steps of the 45 creatures that were there when the rule came; the order of turns and the hero's movement on fixed cases as before the rule; the tower's target.

`src/game/battle/zones.test.ts`:

1. The entry is the last hex of a way; a start in a zone gives one step, outward, along the enemy and into another zone.
2. Two free hexes between two stacks in a column let no walker through, three do.
3. A large stack as the holder and as the traveller, by head and by tail.
4. A flyer over a formation, and one that takes off from a zone.
5. A blinded stack, a machine and a dead one hold nothing; a subjugated one holds for its new side.
6. The gate and a breach; a swamp; obstacles.
7. `attackHexes` gives only the open places; the dog after "strike and return"; morale, berserk, teleport, the placement; the neutral side.

`src/game/battle/strikes.test.ts`: `movePath` on foot and in the air, and hidden traps. `src/app/battle/zoneView.test.ts`: the marks of a turn, the way and its line by pointer and by touch, the line of a turn that begins in a zone, the reach of an enemy, both numbers in every card. `src/render/battle/battleZones.test.ts`: the shapes of the marks.

`src/game/battle/ai.zones.test.ts`: the computer player. `src/game/bench/bench.test.ts`: the counts and the armies.

## Sources

- https://heroes.thelazy.net/index.php/Speed — the speed as hexes a turn, order of turns and daily movement.
- https://heroes.thelazy.net/index.php/Combat — the size of the field, speed 13 across it, the moat.
- https://heroes.thelazy.net/index.php/Flying, https://heroes.thelazy.net/index.php/Teleport, https://heroes.thelazy.net/index.php/Quicksand — what passes and what halts.
- https://heroes.thelazy.net/index.php/Haste, https://heroes.thelazy.net/index.php/Slow — changes of the speed.
- https://heroes.thelazy.net/index.php/Damage, https://heroes.thelazy.net/index.php/Range_penalty — the shooter beside an enemy and the long shot.
- https://en.wikipedia.org/wiki/Zone_of_control — the zone of control of wargames, by function only.
