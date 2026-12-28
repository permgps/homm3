# Relief of the battlefield: forest, hill and swamp hexes

> T-132, T-133 · Rules studied: the reference edition · Research date: 2026-12-24

This brief fixes the relief of a field battle: a few patches of passable hexes that change a shot, a melee strike or the price of a step. It gives the table (`src/game/content/battleRelief.ts`), the placement (`createBattle`), the effect on damage and movement (`src/game/battle/relief.ts`, `rules.ts`), what the player sees, and how the battle AI uses it. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

## How the reference game does it

- **There is no such rule.** The battlefield has **11** rows of **15** hexes, and a hex is free or it is not ([combat](https://heroes.thelazy.net/index.php/Combat)). No natural hex changes a shot, a strike or the price of a step. This is a departure from the rule of the battlefield.
- **The nearest rules** are three. A target behind a standing town wall takes **50 %** of a shot, and a shot over more than **10** hexes deals **50 %**; both are factors that multiply the damage after the sum of increasers ([damage](https://heroes.thelazy.net/index.php/Damage)). A moat stops a walker ([combat](https://heroes.thelazy.net/index.php/Combat)). The ground of the whole field gives creatures at home on it **+1** attack, defense and speed ([native terrain](https://heroes.thelazy.net/index.php/Native_terrain)).
- **On the adventure map** a swamp costs more movement than other ground, except for an army at home in it ([terrain](https://heroes.thelazy.net/index.php/Terrain)). Our swamp hex follows the same thought on the battlefield.

### The idea from another game

The idea comes from Brigandine: the hexes of its battlefield change hitting and evading. Our strikes never miss, so with us a hex changes damage and movement, and it does so in few places of the field instead of everywhere. Only the idea is taken; the kinds, the numbers, the placement and the texts are ours. The public pages on the game do not describe the effect of its hexes in numbers, so these links are general ones: [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [the basics of Grand Edition](https://gemelog.jp/games/brigandine-grand-edition/basics/).

## Edge cases

All of them are our own rule (`our value`).

- **A large creature** stands where its head stands: the hex of its tail neither helps nor hinders it. In melee attacker and target first turn to each other, so a large stack struck from behind counts the hex its head comes to, and whoever foretells the strike reads the same hex (`strikeStance` in `src/game/battle/stance.ts`).
- **Retaliation** at a stack on a hill is weakened like any melee strike. A strike *from* a hill gets nothing.
- **A shooter striking hand to hand** makes a melee strike: a hill under it gives no +15 %, a forest around its target takes nothing.
- **Several targets** (area shot, breath, all around): the hex of each target counts for that target.
- **War machines** shoot by the same rule: a target in a forest takes less from a ballista.
- **Spells** are not affected, neither their damage nor their targets.
- **The spell that removes obstacles** leaves relief alone. Mines, fire, quicksand and force fields may stand on it.
- **Flyers** and creatures whose faction is at home on a swamp pay **1** for a swamp hex, on any field. Neutral creatures are at home nowhere.
- **A slow stack** with fewer points than a swamp hex costs may still enter one beside it as its whole move, so nobody is ever shut in.
- **A siege has no relief.** A town without fortifications is fought for in the open, so relief appears there.
- **The ground** is that of the attacker's map tile, as for the rest of the battlefield.
- **A battle saved before the rule** goes on without relief.

## Reference edition vs later edition

- No known differences: neither edition has such hexes ([combat](https://heroes.thelazy.net/index.php/Combat)).

## What we adopt

Boundary: the way factors multiply the damage and the thought that a swamp is slow except for its own are rules, adopted as facts ([damage](https://heroes.thelazy.net/index.php/Damage), [terrain](https://heroes.thelazy.net/index.php/Terrain)); no text, name, picture or table of another game is copied.

- The relief factors stand where the wall and the range factors stand, and multiply with them.
- Rounding stays the formula's: the damage is rounded down once, at the end.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| forest | a shot at a stack in it **× 0.75** | the user's starting number: half of what a town wall takes |
| hill | a shot from it **× 1.15**; a melee strike at a stack on it **× 0.90** | the user's starting numbers: worth taking, less than a level of a skill |
| swamp | entering costs **2** points, **1** for flyers and natives | the user's starting number: a detour of one hex is as good as wading |
| patches | **2–3** of **2–4** joined hexes, none touching another | the user's numbers: enough to matter, most of the field stays plain |
| fairness | of any kind, neither half has more than **1** hex more than the other; the middle column belongs to neither | the user's rule: the place of the start decides nothing |
| free columns | the outer **3** of either side (`BATTLE_OBSTACLE_MARGIN`) | nobody starts in relief; the wider strip of the tactics phase may hold it, which gives that skill a use |

### Bench

Share of wins of the first faction, 1200 battles of equal armies on seed 1 (`npm run sim -- battles --baseline`):

| Battles | Kept baseline | Before relief | With relief | Difference from the baseline |
|---|---|---|---|---|
| field | 74.67 % | 78.50 % | 78.67 % | +4.00 |
| siege | 61.67 % | 62.83 % | 62.83 % | +1.17 |
| all | 68.17 % | 70.67 % | 70.75 % | **+2.58**, the limit is 3 |

Relief itself moves the share of all battles by **0.08** points; a siege has none and does not change. The numbers above are the starting ones, none had to be tuned.

## Formula

```
cost(unit, hex)  = 1 for a flyer, or when the creature's faction is at home on the kind's native ground
                 = enterCost of the kind of relief on the hex, 1 without relief
reachable        = the cheapest ways of the head whose sum of cost ≤ steps, stopped by enemy zones; and, with steps ≥ 1, every neighbouring hex   // battle-zones.md
relief factors   = shot:  (1 + shotFromPercent[attacker's hex] / 100) × (1 + shotAtPercent[target's hex] / 100)
                   melee: (1 + meleeAtPercent[target's hex] / 100)
damage           = floor(count × (min…max) × (1 + increase) × (1 − reduce) × Π reducers × range × wall × relief factors)
```

**Placement**, drawn from the battle's own random numbers right after the obstacles, so that the obstacles of a seed stay where they were:

```
kinds = BATTLE_RELIEF_KINDS[terrain]; none, or a siege → no relief and no draw
n = 2 or 3
repeat: n patches one after another, each a random kind and a size of 2…4, grown hex by hex from a random free hex;
        a hex is free inside the inner columns, without an obstacle or a stack on it and beside no other patch
until every patch has its size and |left − right| ≤ 1 for each kind
```

Relief is passable, and at most six obstacles cannot close eleven rows, so a way between the sides always exists.

**Named terms.** `strikeTerms` gives `{ kind: "relief", percent, id }`, one for the attacker's hex and one for the target's, each with its own percent and never a product. `damageRange` takes the factors from the same call.

**What the player sees.** Relief hexes are painted flat into the field under the grid and the figures, obstacles stand upright on it. The kinds differ in drawing and in shade: a dark thicket, a light mound with a shaded foot, dull water. A long press or the right button on a hex names the kind and says what it does; on a hex with a stack the card of the stack has one more line about the hex under it. The forecast names the correction («цель в лесу −25%»). The marked hexes of a move already count the swamp.

**The computer player** ([battle-ai](battle-ai.md)) places shooters on hills and in forests before the battle when it has the right to, breaks ties between equal hexes by relief, and ends a walk in a swamp only when that saves a turn.

## config.ts keys

- `BATTLE_RELIEF_PATCHES_MIN = 2`, `BATTLE_RELIEF_PATCHES_MAX = 3`
- `BATTLE_RELIEF_PATCH_MIN = 2`, `BATTLE_RELIEF_PATCH_MAX = 4` (hexes)
- `BATTLE_RELIEF_UNFAIR_MAX = 1` (hexes of one kind)

## Content tables

`src/game/content/battleRelief.ts`: `BATTLE_RELIEF`, the kinds with their effects, and `BATTLE_RELIEF_KINDS`, terrain → kinds.

| Terrain | Kinds |
|---|---|
| grass, dirt, snow | forest, hill |
| sand, rough, lava, subterranean | hill |
| swamp | swamp, forest |
| water | none (no battles there) |

## Tests

`src/game/battle/relief.test.ts`; the numbers are `example`: a stack whose strike or shot deals **200** on plain ground.

1. Forest: a shot at a stack in it 150; a shot from it 200; a melee strike at it 200.
2. Hill: a shot from it 230; a melee strike at a stack on it 180, the retaliation at a stack on it 180; a shot at it 200.
3. Hill and forest together 200 × 1.15 × 0.75 = 172.5 → 172; with a wall between × 0.5 → 86; over more than ten hexes × 0.5 → 86.
4. Swamp: speed 5 (four steps) reaches two swamp hexes in a row, or one and two plain ones; a flyer and a native four hexes; speed 1 enters one swamp hex and no second.
5. The way found is the cheapest, not the one with the fewest steps.
6. A large creature: the head hex counts, the tail hex does not.
7. A spell's damage is the same; the spell that removes obstacles leaves relief; a spell obstacle stands on it.
8. A siege has none; a town without fortifications has.
9. 1000 seeds over all terrains: number, size, joining, distance, kinds, fairness, free columns, no obstacle or stack under relief, a way between the sides; the obstacles are those of the same seed without relief.

`src/game/battle/ai.test.ts`: a decision for each line about the computer player. `src/game/save.samples.test.ts`: a battle of a version 10 save has no relief. `src/app/battle/relief.test.ts`: the lines of the forecast and the window of a hex.

## Sources

- https://heroes.thelazy.net/index.php/Combat — the field, its obstacles by terrain, the siege; no hex with an effect of its own.
- https://heroes.thelazy.net/index.php/Damage — the damage formula, the range and the obstacle penalty.
- https://heroes.thelazy.net/index.php/Native_terrain — creatures at home on the ground of the field.
- https://heroes.thelazy.net/index.php/Terrain — the price of movement on the map, combat terrains.
- https://en.wikipedia.org/wiki/Brigandine_(video_game), https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia, https://gemelog.jp/games/brigandine-grand-edition/basics/ — general pages on the game the idea comes from.

Project files read: `src/game/battle/setup.ts`, `src/game/battle/rules.ts`, `src/game/battle/ai.ts`, [siege](siege.md), [surround](surround.md), [two-hex-creatures](two-hex-creatures.md), [battle-spells](battle-spells.md), [battle-ai](battle-ai.md).
