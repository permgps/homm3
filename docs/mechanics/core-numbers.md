# Core numbers: damage, defending, experience, movement, neutral growth and roads

> Roadmap stage 0 · T-02 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief replaces the temporary numbers of the prototype (`PROJECT.md` §7) with the reference game's. Code takes them 1:1 from here into `src/game/config.ts` and the rule functions of `battle/rules.ts`, `battle/result.ts`, `adventure/movement.ts` and `adventure/turn.ts`. Every number from the reference game sits next to a link to its wiki page. A derived number names its inputs and its rule. A number of our own is marked `our value`, and a test input is marked `example`.

## How the reference game does it

### Damage

- A stack's damage starts from its **base damage**. Each creature in the stack rolls a value within the creature's damage range, and the rolls are added up. A stack of more than 10 creatures rolls for 10 of them, scales the sum by N/10 and rounds down ([damage](https://heroes.thelazy.net/index.php/Damage)).
- The base damage is then multiplied by one group of **increasers** and several separate **reducers**: `base × (1 + I1 + I2 + I3 + I4 + I5) × (1 − R1) × (1 − R2 − R3) × (1 − R4) × … × (1 − R8)` ([damage](https://heroes.thelazy.net/index.php/Damage)).
- **Attack against defense** is the main term. Attack is the creature's attack plus its hero's, and defense is the target's defense plus its hero's, with spells and terrain included. If attack is higher, damage grows by **5 %** per point of difference (I1 = 0.05 × (A − D)). If defense is higher, damage falls by **2.5 %** per point (R1 = 0.025 × (D − A)). Only one of the two applies, and a difference of 0 changes nothing ([damage](https://heroes.thelazy.net/index.php/Damage), [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)).
- **Caps.** The bonus stops at **+300 %** (four times the damage), which is reached at a difference of **+60**. The reduction stops at **−70 %** (30 % of the damage), reached at **−28** ([damage](https://heroes.thelazy.net/index.php/Damage), [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)).
- **Shooters.** A shooter deals **half** damage (R5 = 0.50) when it fights hand to hand ([melee penalty](https://heroes.thelazy.net/index.php/Melee_penalty)) and when it shoots at a target more than **10** hexes away ([range penalty](https://heroes.thelazy.net/index.php/Range_penalty)). Both are the same reducer, so only one of them can apply to an attack.
- **Rounding.** The final damage is rounded down ([damage](https://heroes.thelazy.net/index.php/Damage), the skill-reduction example: 94.05 becomes 94).
- The other increasers and reducers (skills, luck, abilities, spells, walls) come with the systems that use them. They are listed under *Edge cases*.

### Defend

A stack that chooses to defend ends its turn and gets a **20 %** bonus to its defense until it acts again. The bonus is taken from the defense after bonuses and spells ([combat order](https://heroes.thelazy.net/index.php/Combat#Order_in_Combat), where the wiki page `Defend` redirects). The damage page's worked example rounds the result **down**: a defense of 49 becomes 1.2 × 49 = 58.8, which is 58 ([damage, example](https://heroes.thelazy.net/index.php/Damage)). Neither page gives a minimum bonus.

### Experience

- A hero levels up when its total experience reaches the threshold of the next level. The thresholds of levels 1–12 are **0, 1000, 2000, 3200, 4600, 6200, 8000, 10000, 12200, 14700, 17500, 20600** ([experience](https://heroes.thelazy.net/index.php/Experience)).
- From level 13 on, the same page lists every threshold up to level 74 (and a 75th row). Each step between two levels is the previous step × 1.2, rounded down. For example, level 13 needs 20600 + 3100 × 1.2 = 24320. This rule is derived: it reproduces every listed row from level 13 to level 75 (*Content tables → Experience table*).
- **Battle experience.** The winner gets **1** experience point per hit point of the enemy creatures it killed. Clones, war machines and hit points added by artifacts do not count. Defeating an enemy hero, or capturing a town in a siege, adds **500**. A hero who retreats or surrenders gets nothing ([experience](https://heroes.thelazy.net/index.php/Experience)).

### Hero movement points

- At the start of each day a hero's movement points are reset. They are not carried over ([movement](https://heroes.thelazy.net/index.php/Movement)).
- On land, the base is set by one number: the **lowest creature speed** among the army's stacks when the day begins. Speed 0 → **1300**, 1 → **1360**, 2 → **1430**, 3 → **1500**, 4 → **1560**, 5 → **1630**, 6 → **1700**, 7 → **1760**, 8 → **1830**, 9 → **1900**, 10 → **1960**, 11 or more → **2000** ([movement, initial points](https://heroes.thelazy.net/index.php/Movement)). Changing the army during the day does not change the day's points.
- On top of the base come **Logistics** (+10 %, +20 %, +30 % of the base for basic, advanced and expert), artifacts, stables and lighthouses. The sum is then multiplied by a terrain factor: `M = (B + L + A + S) × T` ([movement, calculation](https://heroes.thelazy.net/index.php/Movement)). In this stage only the base is applied. Logistics comes in stage 1 (`secondary-skills.md`).
- An army always holds at least one stack ([heroes](https://heroes.thelazy.net/index.php/Hero)), so the reference game has no rule for an army without creatures.

### Step costs

- A straight step costs **100** on grass, dirt, lava, subterranean and water, **125** on rough, **150** on sand and snow, and **175** on swamp. A diagonal step costs √2 times as much, so the table lists **141**, **176**, **212** and **247** ([movement, consumption](https://heroes.thelazy.net/index.php/Movement), [terrain](https://heroes.thelazy.net/index.php/Terrain)).
- **Roads** ignore the terrain. There are three kinds: **dirt 75** (diagonal **106**), **gravel 65** (diagonal **91**) and **cobblestone 50** (diagonal **70**). The road bonus applies only to a step from a road tile to a road tile ([road](https://heroes.thelazy.net/index.php/Road), [movement](https://heroes.thelazy.net/index.php/Movement)).
- **Which tile sets the price.** Terrain to terrain: the tile left. Road to road: the tile left. Road to terrain, either way: the terrain tile ([movement](https://heroes.thelazy.net/index.php/Movement)).
- Every listed diagonal cost equals the straight cost × √2, rounded down (141.4 → 141, 176.8 → 176, 212.1 → 212, 247.5 → 247, 106.1 → 106, 91.9 → 91, 70.7 → 70). This is derived from the table on the [movement](https://heroes.thelazy.net/index.php/Movement) page.
- A hero can take a step when its remaining points cover that step's cost. The one exception, a final diagonal step, is described under *Edge cases*.

### Neutral growth

From week 2 on, each new week adds **10 %** to a wandering stack. The fraction is kept and the count is rounded **down** when the stack is met: 15 becomes 16.5 (shown as 16), then 18.15, then 19.965 ([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature), [growth, wandering stacks](https://heroes.thelazy.net/index.php/Growth)). A stack never grows past **9999** in the reference edition, or 4000 in the first release ([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature)).

### Mine income

At the start of each day an owned mine produces **+1000** gold, **+2** wood, **+2** ore, or **+1** of a rare resource (crystal, gems, mercury, sulfur) ([mine](https://heroes.thelazy.net/index.php/Mine)).

## Edge cases

- **Base damage of large stacks.** The reference game rolls each creature (at most 10) and scales the sum ([damage](https://heroes.thelazy.net/index.php/Damage)). We roll once within the stack's lower and upper bound (*What we change and why*).
- **Range penalty: two wordings.** By the damage page, a target exactly 10 hexes away already halves the shot. By the range-penalty page, only targets beyond 10 hexes do ([damage](https://heroes.thelazy.net/index.php/Damage), [range penalty](https://heroes.thelazy.net/index.php/Range_penalty)). We follow the dedicated page, which is also what the prototype does (distance > 10).
- **Shooters without the melee penalty** (an ability of some creatures) and creatures that ignore the range penalty come with the ability library (`creature-abilities.md`, stage 2) ([melee penalty](https://heroes.thelazy.net/index.php/Melee_penalty), [range penalty](https://heroes.thelazy.net/index.php/Range_penalty)).
- **Skill quirk.** With the armor skill, damage that comes out as an exact integer is reduced by one more point ([damage](https://heroes.thelazy.net/index.php/Damage)). Skills arrive in stage 1, and we do not plan to copy this quirk.
- **Defend minimum.** The sources give none. A defense below 5 gains nothing from defending (1.2 × 4 = 4.8 → 4).
- **Last diagonal step.** With fewer points than a diagonal step costs, but at least a straight step's cost, a hero may still take one diagonal step as its last move. On roads the game handles this inconsistently ([movement, diagonal move exception](https://heroes.thelazy.net/index.php/Movement)). Not adopted in stage 0: our hero stops when the next step costs more than the points left, as in the prototype.
- **Road to terrain.** The reference charges the terrain tile in both directions ([movement](https://heroes.thelazy.net/index.php/Movement)). We keep charging the tile left (*What we change and why*).
- **Native terrain** removes the terrain penalty for an army that is native to that terrain, and an army on water uses a base of 1500 ([movement](https://heroes.thelazy.net/index.php/Movement)). We have no native terrains and no boats yet.
- **No army.** The reference game never has an army without creatures ([heroes](https://heroes.thelazy.net/index.php/Hero)). Our state can have one, for example in a test fixture, so we set a value of our own (*Formula → Our own values*).
- **Neutral fractions.** The reference keeps the fractional count of a wandering stack ([growth](https://heroes.thelazy.net/index.php/Growth)). Our `MonsterObject.count` is an integer, so the count is rounded down every week (*What we change and why*).
- **Level overflow.** In the reference edition a hero who reaches level 75 jumps to level 88, and the levels after that are unstable. The later edition caps the level at 74 ([experience](https://heroes.thelazy.net/index.php/Experience)). We do not copy the overflow: our table ends at level 74.
- **Starting experience.** A newly hired hero starts with 40–90 experience points ([experience](https://heroes.thelazy.net/index.php/Experience)). This belongs to hero creation (`mana-and-experience.md`, stage 1).

## Reference edition vs later edition

- Luck: in the reference edition a lucky strike adds 1.00 to the increasers. The later edition multiplies the whole damage by 2 (lucky) or 0.5 (unlucky) instead ([damage](https://heroes.thelazy.net/index.php/Damage)). This belongs to `morale-luck.md`.
- Logistics: +10 / 20 / 30 % in the reference edition, +5 / 10 / 20 % in the later edition ([movement](https://heroes.thelazy.net/index.php/Movement)). It is applied in stage 1.
- Stables give +400 movement points in the reference edition and +300 in the later edition ([movement](https://heroes.thelazy.net/index.php/Movement)).
- Expert Pathfinding removes every terrain penalty only in the later edition, which also adds the highlands (100) and wasteland (125) terrains ([movement](https://heroes.thelazy.net/index.php/Movement)).
- Levels: the reference edition overflows at level 75, and the later edition stops at 74 ([experience](https://heroes.thelazy.net/index.php/Experience)).
- Damage caps, the Defend bonus, step costs, road costs, the movement table, neutral growth, mine income and battle experience: no known differences on the pages read.

## What we adopt

Boundary: we take the rules and numbers as facts: the damage formula with its per-point rates, caps and rounding, the Defend bonus, the experience table and its rule beyond level 12, battle experience, the movement table, step and road costs, neutral growth and its cap, and mine income. We copy no text: every rule here is described in our own words and cited by link, and no name from the reference game appears in code.

- Damage: `base × (1 + bonus) × (1 − reduction) × penalties`, rounded down, with bonus = 0.05 × (A − D) up to 3 and reduction = 0.025 × (D − A) up to 0.7. Shooters deal half in melee and beyond 4 hexes.
- Defend: +20 % of defense, rounded down, with no minimum.
- Experience thresholds of the reference table up to level 74. Battle experience of 1 per hit point killed, plus 500 for a defeated hero once hero battles exist.
- Movement points at the start of each day from the slowest creature's speed, using the reference table.
- Three road kinds with their costs, and the √2 diagonal rounded down. Between two roads, the road left sets the price.
- Neutral growth of 10 % a week from the second week, rounded down, capped at 9999.
- Mine income as in the reference game, which is also what the prototype had.

## What we change and why

- **One damage roll per stack.** We keep the prototype's single roll between the stack's bounds (`count × minDamage` … `count × maxDamage`, each multiplied and rounded down) instead of per-creature rolls with a sample of 10. The multipliers and rounding follow the reference. The difference is only in the spread of the random roll, and the battle state stays small.
- **Damage of at least 1.** The prototype never deals 0 damage. The sources say nothing about a minimum, so we keep it (`our value`).
- **Road to terrain uses the tile left.** The reference charges the terrain tile when a step leaves or enters a road ([movement](https://heroes.thelazy.net/index.php/Movement)). Stage 0 keeps the tile-left rule for every step that is not road to road. The two differ only when a road leaves onto a terrain with a different cost. We keep this open for the hero movement move in stage 1 (`hero/movement.ts`).
- **Neutral counts stay integers.** The reference keeps fractions and rounds down when the stack is met. We round down every week. Stacks of 10 or more grow almost as in the reference, but stacks under 10 do not grow (5 × 1.1 = 5.5 → 5). The prototype rounded up instead. The full neutral rules (sizes, growth, reactions) come with `neutral-creatures.md` in stage 2, and that brief wins over this one for neutral stacks.
- **Starting heroes keep 1700 and 1500 on day one.** The map generator may not depend on the adventure module, so the two starting heroes keep their prototype points for the first day. From the second day on, `endTurn` sets every hero's points by the slowest-speed rule. Stage 1 moves `heroMovementPoints` to `hero/movement.ts` and builds the starting heroes with it.
- **Level cap 74.** We do not copy the overflow bug (*Edge cases*).
- **Road kinds on the generated map.** The prototype generator has no zones yet. It lays cobblestone within `TOWN_ROAD_RADIUS` tiles of a town and dirt elsewhere (`our value`). Gravel appears with the zoned generator of `map-generator.md` (stage 7).
- **Neutral stack sizes.** The generator used `power` to size neutral stacks. It now uses `aiValue` with a budget scale of our own, so the sizes stay close to the prototype's until `neutral-creatures.md` (stage 2).

No part of this brief was stopped. Every number of the must-have list has a source within the page budget.

### Was and became

Every number of `PROJECT.md` §7 as it stood at commit `9a6814a`, and every replaced `config.ts` key. "This brief" in the last column means that the number was set in stage 0 (T-02).

| item | was (prototype) | became | applied where |
|---|---|---|---|
| step cost by terrain | meadow / wasteland 100, rough 125, sand / snow 150, swamp 175 | unchanged: grass, dirt, lava, subterranean 100, rough 125, sand / snow 150, swamp 175 ([movement](https://heroes.thelazy.net/index.php/Movement)) | `src/game/content/terrain.ts`, unchanged (every value equals the reference) |
| diagonal step | ×√2, rounded down (100 → 141) | unchanged: ×√2 rounded down, as the reference table lists 141 / 176 / 212 / 247 ([movement](https://heroes.thelazy.net/index.php/Movement)) | `DIAGONAL_FACTOR`, this brief (stage 0) |
| road on both tiles | 50 (diagonal 70) | by kind: dirt 75 (106), gravel 65 (91), cobblestone 50 (70); the road left sets the price ([road](https://heroes.thelazy.net/index.php/Road), [movement](https://heroes.thelazy.net/index.php/Movement)) | `ROAD_COST: Record<RoadKind, number>`, this brief (stage 0) |
| hero movement points | 1700 and 1500 per day | by the slowest creature's speed: 1300 … 2000 ([movement](https://heroes.thelazy.net/index.php/Movement)) | `MOVEMENT_POINTS_BY_SPEED`, `heroMovementPoints`, this brief (stage 0) from the second day on; the starting heroes keep 1700 / 1500 on day one until stage 1; Logistics in `secondary-skills.md`, stage 1 |
| scouting radius | hero 5, town 7 | skill levels add +1 / +2 / +3 to the hero's radius ([scouting](https://heroes.thelazy.net/index.php/Scouting)); the base radii are set by `secondary-skills.md` | `secondary-skills.md`, stage 1 |
| town income | +1000 gold | by hall: 500 / 1000 / 2000 / 4000 ([halls](https://heroes.thelazy.net/index.php/Halls)) | `town-hall-fort.md`, stage 3 |
| mine income | gold +1000, wood / ore +2, rare +1 | unchanged: gold 1000, wood 2, ore 2, crystal / gems / mercury / sulfur 1 ([mine](https://heroes.thelazy.net/index.php/Mine)) | `MINE_INCOME`, this brief (unchanged) |
| neutral growth | +10 % per week (rounded up) | +10 % per week from week 2, rounded down, at most 9999 ([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature), [growth](https://heroes.thelazy.net/index.php/Growth)) | `NEUTRAL_WEEKLY_GROWTH` (0.1, unchanged), `NEUTRAL_MAX_COUNT`, this brief (stage 0); full rule in `neutral-creatures.md`, stage 2 |
| level thresholds | 1000, 2200, 3600, 5300, 7300, … | 1000, 2000, 3200, 4600, 6200, … up to level 74 ([experience](https://heroes.thelazy.net/index.php/Experience)) | `LEVEL_EXP`, this brief (stage 0) |
| damage | count × (min…max) × 1.05^(attack − defense), multiplier 0.3…3 | × (1 + 0.05 × (A − D)) up to ×4 when A > D, × (1 − 0.025 × (D − A)) down to ×0.3 when D > A, rounded down ([damage](https://heroes.thelazy.net/index.php/Damage)) | `ATTACK_BONUS_PER_POINT`, `ATTACK_BONUS_CAP`, `DEFENSE_REDUCTION_PER_POINT`, `DEFENSE_REDUCTION_CAP`, this brief (stage 0) |
| shooter penalties | ×0.5 in melee and beyond 10 hexes | half damage in melee as there, and beyond 4 hexes instead of 10, because a stack walks fewer hexes a turn ([battle-zones](battle-zones.md#bench); [melee penalty](https://heroes.thelazy.net/index.php/Melee_penalty), [range penalty](https://heroes.thelazy.net/index.php/Range_penalty)) | `SHOOTER_MELEE_FACTOR`, `LONG_SHOT_FACTOR`, this brief (unchanged); `LONG_SHOT_DISTANCE` (4), [battle-zones](battle-zones.md#bench) |
| Defend | +30 % defense, rounded up | +20 % defense, rounded down, no minimum ([combat order](https://heroes.thelazy.net/index.php/Combat#Order_in_Combat), [damage, example](https://heroes.thelazy.net/index.php/Damage)) | `DEFEND_BONUS`, this brief (stage 0) |
| battle experience | Σ power × 5 | 1 per hit point of the enemy creatures killed; +500 for a defeated hero ([experience](https://heroes.thelazy.net/index.php/Experience)) | `EXP_PER_KILLED_HP`, `EXP_FOR_DEFEATED_HERO`, `battleResult`, this brief (stage 0); the hero bonus once hero battles exist (stage 5) |
| starting armies | 30 / 12 / 6 and 16 / 6 | an army holds at least one stack ([heroes](https://heroes.thelazy.net/index.php/Hero)); the starting stacks are set by the tavern and generator briefs | `tavern.md`, `map-generator.md` |
| neutral line-up | five neutral creature types | set by `neutral-creatures.md` | `neutral-creatures.md`, stage 2 |
| `ATTACK_STEP` | 1.05 (multiplier per point, both ways) | removed: 0.05 per point above, 0.025 per point below ([damage](https://heroes.thelazy.net/index.php/Damage)) | `ATTACK_BONUS_PER_POINT`, `DEFENSE_REDUCTION_PER_POINT`, this brief |
| `DAMAGE_MULT_MIN` | 0.3 | removed: the reduction cap 0.7 gives the same lowest multiplier 0.3 ([damage](https://heroes.thelazy.net/index.php/Damage)) | `DEFENSE_REDUCTION_CAP`, this brief |
| `DAMAGE_MULT_MAX` | 3 | removed: the bonus cap +300 % gives the highest multiplier ×4 ([damage](https://heroes.thelazy.net/index.php/Damage)) | `ATTACK_BONUS_CAP`, this brief |
| `DEFEND_BONUS` | 0.3, rounded up | 0.2, rounded down ([combat order](https://heroes.thelazy.net/index.php/Combat#Order_in_Combat)) | `DEFEND_BONUS`, this brief |
| `LEVEL_EXP` | `[0, 0, 1000, 2200, 3600, 5300, 7300, 9700, 12500, 15800, 19600]` | the reference table to level 74 ([experience](https://heroes.thelazy.net/index.php/Experience)) | `LEVEL_EXP`, this brief |
| `EXP_PER_POWER` | 5 | removed, together with `CreatureDef.power`: 1 per hit point killed ([experience](https://heroes.thelazy.net/index.php/Experience)) | `EXP_PER_KILLED_HP`, this brief |
| `NEUTRAL_WEEKLY_GROWTH` | 0.1 | unchanged: 0.1 ([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature)); the rounding changed from up to down | `NEUTRAL_WEEKLY_GROWTH`, this brief |
| `ROAD_COST` | 50 | dirt 75, gravel 65, cobblestone 50 ([road](https://heroes.thelazy.net/index.php/Road)) | `ROAD_COST`, this brief |
| `SHOOTER_MELEE_FACTOR` | 0.5 | unchanged: 0.5 ([melee penalty](https://heroes.thelazy.net/index.php/Melee_penalty)) | this brief (unchanged) |
| `LONG_SHOT_DISTANCE` | 4 | the reference has 10 ([range penalty](https://heroes.thelazy.net/index.php/Range_penalty)) | `our value`: [battle-zones](battle-zones.md#bench) |
| `LONG_SHOT_FACTOR` | 0.5 | unchanged: 0.5 ([range penalty](https://heroes.thelazy.net/index.php/Range_penalty)) | this brief (unchanged) |
| `DIAGONAL_FACTOR` | √2 | unchanged: √2, rounded down ([movement](https://heroes.thelazy.net/index.php/Movement)) | this brief (unchanged) |

## Formula

### Damage formula

```
attack  = attacker creature's attack
defense = effectiveDefense(target)                     // see Defend formula
diff    = attack − defense
if diff >= 0: mult = 1 + min(ATTACK_BONUS_CAP, diff × ATTACK_BONUS_PER_POINT)
else:         mult = 1 − min(DEFENSE_REDUCTION_CAP, −diff × DEFENSE_REDUCTION_PER_POINT)
if melee and attacker has shots:                       mult ×= SHOOTER_MELEE_FACTOR
if ranged and hexDistance(attacker, target) > LONG_SHOT_DISTANCE: mult ×= LONG_SHOT_FACTOR
lo = max(1, floor(count × minDamage × mult))
hi = max(lo, floor(count × maxDamage × mult))
damage = lo + floor(random × (hi − lo + 1))            // battle RNG
```

The two penalties share one reducer in the reference game ([damage](https://heroes.thelazy.net/index.php/Damage)). An attack is either melee or ranged, so they never apply together. The `max(1, …)` is `our value` (*What we change and why*).

### Defend formula

```
effectiveDefense(unit) = unit.defending ? d + floor(d × DEFEND_BONUS) : d    // d = creature defense
```

`d + floor(0.2 × d)` equals `floor(1.2 × d)` for whole numbers, the reference's rounding ([damage, example](https://heroes.thelazy.net/index.php/Damage)).

### Experience formula

```
LEVEL_EXP[L] = experience needed to reach level L       // index 0 unused, LEVEL_EXP[1] = 0
LEVEL_EXP[L] = LEVEL_EXP[L−1] + floor((LEVEL_EXP[L−1] − LEVEL_EXP[L−2]) × 1.2)   for L ≥ 13
the highest level is 74
```

The rule for L ≥ 13 is derived from the [experience](https://heroes.thelazy.net/index.php/Experience) table and matches every listed row. The config holds the table itself, transcribed.

### Battle experience formula

```
exp(battle won by the hero) = Σ over enemy stacks of (killed creatures × creature hp) × EXP_PER_KILLED_HP
                              + EXP_FOR_DEFEATED_HERO if an enemy hero was defeated   (from stage 5)
exp(lost or fled)           = 0
```

([experience](https://heroes.thelazy.net/index.php/Experience))

### Movement points formula

```
heroMovementPoints(state, hero):
  speeds = speed of every stack in hero.army with count > 0
  if speeds is empty: return MOVEMENT_POINTS_NO_ARMY                  // our value
  slowest = min(speeds)
  return MOVEMENT_POINTS_BY_SPEED[min(slowest, MOVEMENT_POINTS_BY_SPEED.length − 1)]

at the start of each day (endTurn): hero.maxMp = heroMovementPoints(state, hero); hero.mp = hero.maxMp
```

The table comes from [movement](https://heroes.thelazy.net/index.php/Movement). Logistics, artifacts, stables and the terrain factor are added in later stages.

### Step cost formula

```
stepCost(map, from, to):
  a = tile at from, b = tile at to
  base = (a.road and b.road) ? ROAD_COST[a.road] : TERRAIN[a.terrain].moveCost   // the tile left
  return diagonal ? floor(base × DIAGONAL_FACTOR) : base
A* estimate per straight step = min(ROAD_COST)                                     // stays admissible
```

([movement](https://heroes.thelazy.net/index.php/Movement), [road](https://heroes.thelazy.net/index.php/Road))

### Neutral growth formula

```
when a new week begins, week 1 excluded (day % 7 == 0):
  for every neutral stack with count < NEUTRAL_MAX_COUNT:
    count = min(NEUTRAL_MAX_COUNT, floor(count × (1 + NEUTRAL_WEEKLY_GROWTH)))
```

([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature), [growth](https://heroes.thelazy.net/index.php/Growth))

### Our own values

These are not reference numbers:

- `TOWN_ROAD_RADIUS = 6` (`our value`): road tiles within 6 tiles (Chebyshev distance) of a town are cobblestone, and the rest are dirt. It gives each town a paved ring that reaches its nearby mines, and the long roads between towns stay dirt.
- `NEUTRAL_BUDGET_SCALE = 15` (`our value`): a generated neutral stack has `max(2, round(budget × 15 / aiValue))` creatures, where `budget = randInt(8, 16) × strength × 10` as before. The prototype divided by `power`. The prototype creatures' `aiValue / power` ratios run from 9 to 20, with a median of about 15, so the sizes stay close to the prototype's. Stage 2 replaces this with the rule of `neutral-creatures.md`.
- `MOVEMENT_POINTS_NO_ARMY = 2000` (`our value`): with no creature, nothing slows the hero down, so it gets the top row of the table.
- The damage minimum of 1 (`our value`), kept from the prototype.

## config.ts keys

| key | value | where in this brief |
|---|---|---|
| `ATTACK_BONUS_PER_POINT` | `0.05` | *Formula → Damage formula* |
| `ATTACK_BONUS_CAP` | `3` | *Formula → Damage formula* |
| `DEFENSE_REDUCTION_PER_POINT` | `0.025` | *Formula → Damage formula* |
| `DEFENSE_REDUCTION_CAP` | `0.7` | *Formula → Damage formula* |
| `SHOOTER_MELEE_FACTOR` | `0.5` (unchanged) | *Formula → Damage formula* |
| `LONG_SHOT_DISTANCE` | `4` (the reference: 10) | *Formula → Damage formula* |
| `LONG_SHOT_FACTOR` | `0.5` (unchanged) | *Formula → Damage formula* |
| `DEFEND_BONUS` | `0.2` (no minimum key: the sources have none) | *Formula → Defend formula* |
| `LEVEL_EXP` | *Content tables → Experience table*, `[0, 0, 1000, 2000, …, 1508362195]` | *Formula → Experience formula* |
| `EXP_PER_KILLED_HP` | `1` | *Formula → Battle experience formula* |
| `EXP_FOR_DEFEATED_HERO` | `500` | *Formula → Battle experience formula* |
| `MOVEMENT_POINTS_BY_SPEED` | `[1300, 1360, 1430, 1500, 1560, 1630, 1700, 1760, 1830, 1900, 1960, 2000]` (index = speed, the last one for 11 and more) | *Formula → Movement points formula* |
| `MOVEMENT_POINTS_NO_ARMY` | `2000` — `our value` | *Formula → Our own values* |
| `ROAD_COST` | `{ dirt: 75, gravel: 65, cobblestone: 50 }` | *Formula → Step cost formula* |
| `DIAGONAL_FACTOR` | `Math.SQRT2` (unchanged) | *Formula → Step cost formula* |
| `TOWN_ROAD_RADIUS` | `6` — `our value` | *Formula → Our own values* |
| `NEUTRAL_WEEKLY_GROWTH` | `0.1` (unchanged) | *Formula → Neutral growth formula* |
| `NEUTRAL_MAX_COUNT` | `9999` | *Formula → Neutral growth formula* |
| `NEUTRAL_BUDGET_SCALE` | `15` — `our value` | *Formula → Our own values* |
| `MINE_INCOME` | unchanged | *Content tables → Mine income* |

Removed: `ATTACK_STEP`, `DAMAGE_MULT_MIN`, `DAMAGE_MULT_MAX`, `EXP_PER_POWER`, and the creature field `power`. The creature balance keys (`CREATURE_CORRIDORS`, `TIER_GROWTH`, …) come from `creature-balance.md`. The terrain step costs stay in `src/game/content/terrain.ts`, unchanged.

## Content tables

### Experience table

Level → total experience ([experience](https://heroes.thelazy.net/index.php/Experience)); `LEVEL_EXP[level]` holds the same numbers:

| levels | thresholds |
|---|---|
| 1–10 | 0, 1000, 2000, 3200, 4600, 6200, 8000, 10000, 12200, 14700 |
| 11–20 | 17500, 20600, 24320, 28784, 34140, 40567, 48279, 57533, 68637, 81961 |
| 21–30 | 97949, 117134, 140156, 167782, 200933, 240714, 288451, 345735, 414475, 496963 |
| 31–40 | 595948, 714730, 857268, 1028313, 1233567, 1479871, 1775435, 2130111, 2555722, 3066455 |
| 41–50 | 3679334, 4414788, 5297332, 6356384, 7627246, 9152280, 10982320, 13178368, 15813625, 18975933 |
| 51–60 | 22770702, 27324424, 32788890, 39346249, 47215079, 56657675, 67988790, 81586128, 97902933, 117483099 |
| 61–70 | 140979298, 169174736, 203009261, 243610691, 292332407, 350798466, 420957736, 505148860, 606178208, 727413425 |
| 71–74 | 872895685, 1047474397, 1256968851, 1508362195 |

### Movement points table

Slowest speed → movement points ([movement](https://heroes.thelazy.net/index.php/Movement)): 0 → 1300, 1 → 1360, 2 → 1430, 3 → 1500, 4 → 1560, 5 → 1630, 6 → 1700, 7 → 1760, 8 → 1830, 9 → 1900, 10 → 1960, 11 or more → 2000.

### Step costs table

| surface | straight | diagonal | source |
|---|---|---|---|
| grass, dirt, lava, subterranean | 100 | 141 | [movement](https://heroes.thelazy.net/index.php/Movement) |
| rough | 125 | 176 | [movement](https://heroes.thelazy.net/index.php/Movement) |
| sand, snow | 150 | 212 | [movement](https://heroes.thelazy.net/index.php/Movement) |
| swamp | 175 | 247 | [movement](https://heroes.thelazy.net/index.php/Movement) |
| dirt road | 75 | 106 | [road](https://heroes.thelazy.net/index.php/Road), [movement](https://heroes.thelazy.net/index.php/Movement) |
| gravel road | 65 | 91 | [road](https://heroes.thelazy.net/index.php/Road), [movement](https://heroes.thelazy.net/index.php/Movement) |
| cobblestone road | 50 | 70 | [road](https://heroes.thelazy.net/index.php/Road), [movement](https://heroes.thelazy.net/index.php/Movement) |

`src/game/content/terrain.ts` already holds these terrain costs (water is impassable in our game). No terrain cost differs.

### Mine income

Gold 1000, wood 2, ore 2, crystal 1, gems 1, mercury 1, sulfur 1 per day ([mine](https://heroes.thelazy.net/index.php/Mine)). This equals `MINE_INCOME`.

## Tests

Hand-computed expected values. The creature stats used are those of our prototype creatures (`src/game/content/creatures.ts`), which are test inputs (`example`). The results follow from the formulas above. Stacks have 10 creatures unless stated.

**Damage** (`src/game/battle/battle.test.ts`, cases named `damage…`):

- +k: attack 7, damage 3–5, vs defense 3 (`example`). Difference +4 → ×1.20 → **[36, 60]**.
- −k: attack 4, damage 1–3, vs defense 10 (`example`). Difference −6 → ×0.85 → [8.5, 25.5] → **[8, 25]**.
- Beyond the attack cap: attack 70, damage 2–4, vs defense 3 (`example`). Difference +67, the bonus is capped at +300 % → ×4 → **[80, 160]**.
- Beyond the defense floor: attack 1, damage 2–4, vs defense 40 (`example`). Difference −39, the reduction is capped at −70 % → ×0.30 → **[6, 12]**.
- Defend: defense 10 → 10 + floor(2.0) = 12. Attack 7, damage 3–5: difference −5 → ×0.875 → [26.25, 43.75] → **[26, 43]**.
- Defend rounding: defense 8 → 8 + floor(1.6) = 9. Attack 7 → difference −2 → ×0.95 → [28.5, 47.5] → **[28, 47]**. Without Defend, the difference is −1 → ×0.975 → **[29, 48]**. Rounding up would have given 10 and [27, 46].
- Shooter: attack 6, damage 2–3, vs defense 3 → ×1.15 → **[23, 34]** at a distance of 10. At a distance of 11, and in melee, ×0.575 → **[11, 17]**.
- Prototype case: attack 7, damage 3–5: vs defense 3 → **[36, 60]**, vs defense 10 → ×0.925 → **[27, 46]**, vs defense 10 defending → **[26, 43]**.
- Battle experience: 7 enemy creatures of 10 hp killed (`example`) → **70**.

**Step costs** (`src/game/adventure/adventure.test.ts`):

- Road to road of the same kind, straight / diagonal: cobblestone **50 / 70**, gravel **65 / 91**, dirt **75 / 106**.
- No road, straight / diagonal: grass **100 / 141**, rough **125 / 176**, sand **150 / 212**, swamp **175 / 247**.
- Cobblestone to dirt: **50**. Dirt to cobblestone: **75** (the road left).
- A road on one tile only, on swamp (`example`): **175**, the terrain left.

**Movement points** (slowest speed among non-empty stacks): 3 → **1500**, 4 → **1560**, 5 → **1630**, 6 → **1700**, 7 → **1760**. An empty stack does not count. No creature at all → **2000** (`our value`). After `endTurn`, an army whose slowest speed is 3 has `maxMp = mp = 1500`.

**Neutral growth** on the 7th `endTurn` (day 7, the first day of week 2), from counts 10, 15, 19, 5, 9500, 9999 (`example`): **11, 16, 20, 5, 9999, 9999**. Nothing changes on days 1–6.

**Level thresholds** (`addExp` from level 1 with 0 experience): 999 → **1**, 1000 → **2**, 1999 → **2**, 2000 → **3**, 2001 → **3**, 20600 → **12**, 24319 → **12**, 24320 → **13**, 24321 → **13**, 1508362195 → **74**, 2000000000 → **74**.

## Sources

The study line of T-02 is `Damage`, `Defend`, `Experience`, `Movement`, `Neutral_creatures` / `Wandering_monsters`. All pages were opened as raw wiki text (`?action=raw`), 24 loads in total:

- Damage: https://heroes.thelazy.net/index.php/Damage
- Defend (a redirect to the combat order): https://heroes.thelazy.net/index.php/Defend → https://heroes.thelazy.net/index.php/Combat
- Experience: https://heroes.thelazy.net/index.php/Experience
- Movement: https://heroes.thelazy.net/index.php/Movement
- Neutral_creatures (redirect): https://heroes.thelazy.net/index.php/Neutral_creatures → https://heroes.thelazy.net/index.php/Neutral_creature
- Wandering_monsters (redirect): https://heroes.thelazy.net/index.php/Wandering_monsters → https://heroes.thelazy.net/index.php/Wandering_creature
- Growth (wandering stacks): https://heroes.thelazy.net/index.php/Growth
- Terrain: https://heroes.thelazy.net/index.php/Terrain
- Roads (redirect): https://heroes.thelazy.net/index.php/Roads → https://heroes.thelazy.net/index.php/Road
- Mine: https://heroes.thelazy.net/index.php/Mine
- Range penalty: https://heroes.thelazy.net/index.php/Range_penalty
- Melee penalty: https://heroes.thelazy.net/index.php/Melee_penalty
- Defense (redirect): https://heroes.thelazy.net/index.php/Defense → https://heroes.thelazy.net/index.php/Primary_skill
- Scouting: https://heroes.thelazy.net/index.php/Scouting
- Town_Hall (redirect): https://heroes.thelazy.net/index.php/Town_Hall → https://heroes.thelazy.net/index.php/Halls
- Heroes: https://heroes.thelazy.net/index.php/Hero
- Tried, no page: https://heroes.thelazy.net/index.php/Level, https://heroes.thelazy.net/index.php/Level_up (empty answer).
- `PROJECT.md` §7 (the prototype numbers) as it stood at commit `9a6814a`. `PROJECT.md` §9 sources other than the wiki and VCMI documents: not used.
