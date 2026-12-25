# Adventure spells: sight, disguise, flight, walking on water and the two map jumps

This brief fixes what the eight adventure spells do on the map at each school level: the reveal spells (visions, view air, view earth), the disguise of a hero's army, flight and walking on water, the short jump to a nearby tile and the jump to an own town. Schools, levels and mana costs come from `spell-book.md` and are cross-checked here against each spell's page. The two boat spells are not part of the game. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number of our own is marked `our value`, a test input `example`.

## How the reference game does it

- **Casting on the map.** An adventure spell is cast from the book on the adventure map, for its mana cost at the hero's school level; its effect at no school skill equals the basic effect ([fly](https://heroes.thelazy.net/index.php/Fly), table footnote: "without the skill … equivalent to the basic level").
- **Visions** (all four schools, level **2**, cost **4**/**2**, lasts **1** day — [visions](https://heroes.thelazy.net/index.php/Visions)). The hero learns the exact number of creatures in wandering stacks near it, and whether a stack would join. The range around the hero is the larger of **3** and the hero's spell power × **1** at basic, × **2** at advanced, × **3** at expert ([visions](https://heroes.thelazy.net/index.php/Visions)). From advanced it also shows an enemy hero's primary skills and army; at expert also a town's garrison.
- **Disguise** (air, level **2**, cost **4**/**2**, **1** day — [disguise](https://heroes.thelazy.net/index.php/Disguise)). Enemies looking at the hero see a false army. Basic: every stack looks like the strongest creature of the hero's army, with its true size. Advanced: the same, but every size reads **0**. Expert: every stack looks like the strongest creature of the hero's home town line-up (the longest-owned starting town, else its class's town), sizes **0**.
- **View air** (air, level **1**, cost **2**/**1**, instant — [view air](https://heroes.thelazy.net/index.php/View_Air)). On the world overview it marks every artifact lying on the map; from advanced also every hero; at expert also every town — unexplored land included. Spell scrolls and boxes of the random kind are not marked.
- **View earth** (earth, level **1**, cost **2**/**1**, instant — [view earth](https://heroes.thelazy.net/index.php/View_Earth)). On the world overview it marks every loose resource; from advanced also every mine; at expert it also shows the whole terrain.
- **Fly** (air, level **5**, cost **20**/**15**, **1** day — [fly](https://heroes.thelazy.net/index.php/Fly)). The hero may cross water and map obstacles (not the solid rock of the underground) and must land on a free tile. A step over water or an obstacle costs the plain price **100** raised by **40** % at basic, **20** % at advanced and nothing at expert: **140**, **120**, **100** straight and **197**, **169**, **141** diagonally ([fly](https://heroes.thelazy.net/index.php/Fly), movement table). Over ordinary land the lower of the land price and the flight price applies (the same table: swamp **175** becomes **140** at basic; grass stays **100**; roads stay at their own price).
- **Water walk** (water, level **4**, cost **12**/**8**, **1** day — [water walk](https://heroes.thelazy.net/index.php/Water_Walk)). The hero may walk across water with a **40** %, **20** %, **0** % penalty at basic, advanced, expert, as long as the route stops on free land.
- **Dimension door** (air, level **5**, cost **25**/**20**, instant — [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)). The hero jumps to a free tile within **8** tiles upward and **9** tiles in every other direction (diagonals included). It may be cast **2** times a day at basic, **3** at advanced, **4** at expert; each cast takes **300** movement points (**200** at expert), and no cast is allowed that would leave the hero at zero points or below. Water or a shore as destination makes the cast fail with its mana and points lost; a tile holding an object refuses the target.
- **Town portal** (earth, level **4**, cost **16**/**12**, instant — [town portal](https://heroes.thelazy.net/index.php/Town_Portal)). Basic: the hero goes to the nearest own town whose entrance has no visiting hero; it costs **300** movement points. Advanced: the hero chooses any own town without a visiting hero, **300** points. Expert: as advanced, **200** points. A town with only a garrison hero may be reached; if the nearest town is taken and the hero has no advanced skill, the spell cannot be cast.

## Edge cases

- **Uses per day.** Only dimension door has a daily count ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); the other seven pages give none (`spell-book.md` already keeps the count in `Hero.spellUsesToday`).
- **Dimension door into the shroud.** The page says a hero may jump onto an unexplored tile that happens to be free ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); the refused cursor over a taken tile leaks what the shroud hides.
- **Dimension door next to a stack.** Landing on a free tile next to a wandering stack starts no battle in the reference edition ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); a later step next to the stack does.
- **Flight ending over water.** The route must end on a free land tile ([fly](https://heroes.thelazy.net/index.php/Fly), [water walk](https://heroes.thelazy.net/index.php/Water_Walk)); the reference stops a hero that runs out of points over a forbidden tile with known bugs.
- **Skill raised after the cast.** A fly effect keeps the level it was cast at ([fly](https://heroes.thelazy.net/index.php/Fly), listed as a bug of the reference edition).
- **Visions against disguise.** The pages disagree in their commentary: one note says disguise still hides the army from visions, the other that nothing nullifies visions ([visions](https://heroes.thelazy.net/index.php/Visions), [disguise](https://heroes.thelazy.net/index.php/Disguise)).
- **Town portal and a garrison hero.** A town whose garrison holds a hero but whose entrance is free is a valid destination ([town portal](https://heroes.thelazy.net/index.php/Town_Portal)).

## Reference edition vs later edition

- Disguise: the later edition lasts until the start of the caster's next turn; the reference edition one day ([disguise](https://heroes.thelazy.net/index.php/Disguise)). Not adopted.
- Fly, water walk and dimension door: the later edition makes a guarded object trigger its guard even when reached by these spells, and fixes the interrupted flight ([fly](https://heroes.thelazy.net/index.php/Fly)). Not adopted.
- Fly: the later edition fixes the level kept after a skill rise and the effect lost with an unequipped artifact ([fly](https://heroes.thelazy.net/index.php/Fly)). Not adopted (we keep the cast level; no artifact gives flight yet).
- Water walk: the later edition fixes a bug that let the computer player fly with it ([water walk](https://heroes.thelazy.net/index.php/Water_Walk)). Not relevant.
- Dimension door: the later edition has an optional tournament limit of one or two casts a day and puts the spell behind guild research ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); town portal likewise behind research ([town portal](https://heroes.thelazy.net/index.php/Town_Portal)). Not adopted.
- Visions, view air, view earth: no known differences.

## What we adopt

Boundary: the eight spells' schools, levels, costs, durations, ranges, reveal sets per school level, the disguise rule, the flight and water-walk step prices, the daily casts and movement-point costs of dimension door and the destinations and costs of town portal are game rules and numbers adopted as facts; no spell description, in-game text, picture or proper name of the reference game is copied — spell ids are our own English words, the Russian names are generic words and every description in `src/i18n/ru.ts` is ours.

- **Effect at no school skill = basic effect** for every spell ([fly](https://heroes.thelazy.net/index.php/Fly)): the per-level tables below repeat the basic value at index 0.
- **Payment.** Mana = `manaCost(state, heroId, spell)` (`spell-book.md`); the daily count and the movement-point cost live in the spell's row (`SpellDef.adventure`). A refused cast changes nothing.
- **Visions**: reveal kind `stackCounts` around the casting hero, radius `max(3, power × k)` with `k` = **1**, **1**, **2**, **3** ([visions](https://heroes.thelazy.net/index.php/Visions)), for **1** day. While it lasts, `visibleArmy` of a wandering stack within the radius of the hero's current tile is exact for the caster's player.
- **Disguise**: a hero effect `disguised` of value **1**, **1**, **2**, **3** until the end of the day ([disguise](https://heroes.thelazy.net/index.php/Disguise)). An enemy's `visibleArmy` of that hero shows: value 1 — every stack as the army's strongest creature, true sizes; value 2 — the same with sizes 0; value 3 — every stack as the strongest creature of the owner's faction, sizes 0.
- **View air**: reveal kinds per level — `artifacts`; `artifacts`; `artifacts` + `heroes`; `artifacts` + `heroes` + `towns` ([view air](https://heroes.thelazy.net/index.php/View_Air)).
- **View earth**: reveal kinds per level — `resources`; `resources`; `resources` + `mines`; `resources` + `mines` + `terrain` ([view earth](https://heroes.thelazy.net/index.php/View_Earth)).
- **Fly**: a hero effect `flight` until the end of the day whose value is the step price percent over water and obstacles, **140**, **140**, **120**, **100** (derived: 100 + the page's penalty **40**, **40**, **20**, **0** — [fly](https://heroes.thelazy.net/index.php/Fly)). The hero crosses water and every blocked tile; it may not end a route there.
- **Water walk**: a hero effect `waterWalking` until the end of the day of value **140**, **140**, **120**, **100** (derived as for fly from the penalties of [water walk](https://heroes.thelazy.net/index.php/Water_Walk)). The hero crosses water tiles; the route ends on land.
- **Dimension door**: casts per day **2**, **2**, **3**, **4**; movement points **300**, **300**, **300**, **200**, and the hero must keep more than that; range **8** tiles up and **9** in every other direction ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); the target is a free, passable tile; landing next to a wandering stack starts no battle.
- **Town portal**: none and basic — the nearest own town with a free entrance (no visiting hero, no hero on it); advanced and expert — any own town with a free entrance, chosen; movement points **300**, **300**, **300**, **200** ([town portal](https://heroes.thelazy.net/index.php/Town_Portal)). The hero arrives as the town's visiting hero (the town visit of `mage-guild.md` and `garrison.md` follows).
- **No uses-per-day limit** for the other seven spells and no movement cost for the reveal spells, disguise, fly and water walk (their pages name none).

## What we change and why

- **Summon boat and scuttle boat are excluded** — the game has no boats (`fixed by the user`).
- **View air and view earth last until the end of the day** (`our value`): the reference shows them once on an overview screen; our map has no separate overview, so the marks stay on the map for the rest of the day.
- **Visions shows stack sizes only** (`our value`): our game already shows enemy heroes' armies and town garrisons exactly (`visibleArmy`), so the advanced and expert extras change nothing; the join hint stays with the existing neutral forecast of `neutral-creatures.md`. The range is measured as the larger of the column and row distance from the hero's current tile (`our value`; the page gives no metric).
- **Disguise wins over visions** (`our value`, the page commentaries disagree): a disguised hero's view is the disguise view for every enemy.
- **Expert disguise uses the owner's faction** (`our value`): we do not track the longest-owned town; the player's faction is its starting town's faction. "Strongest" = the highest `aiValue` (`creature-balance.md`), ties the first in table order (`our value`).
- **Every refused target is refused before payment** (`our value`): the reference loses the mana on a water target; our cast is checked first and refused with nothing spent.
- **Dimension door needs an explored tile** (`our value`): the player chooses among tiles it sees; jumping into the shroud would leak the map like the reference cursor does.
- **No stop over water or an obstacle** (`our value`): a step onto a tile where the hero may not stop (water, a blocked tile) is taken only when the hero can reach the next landing tile of its route today; else the step is refused for lack of movement points.
- **Town portal needs at least its cost in movement points** (`our value` reading: the page says the points are spent; dimension door's page alone forbids reaching zero). "Nearest" = the smallest squared straight distance to the town entrance, ties the lower town id (`our value`).
- **A garrison hero casts no map jump** (`our value`): it is off the map (`garrison.md`), so dimension door and town portal are refused for it.
- **Repeated reveal** (`our value`): a new visions cast by the same hero replaces its earlier entry; other reveal kinds keep one entry per kind.

## Formula

```
cast(hero, spell, target?, town?):
    refuse "invalid": unknown spell; unknown town id
    refuse "rule": no book; spell not known; not an adventure spell;
                   usesToday[spell] ≥ usesPerDay[L] (when not null);
                   target shape wrong; jump target out of range / unexplored / taken / not passable;
                   portal: no town with a free entrance; town not the rule's choice
    refuse "resources": mana < manaCost; mp < movementCost[L]  (mp ≤ movementCost[L] for dimension door)
    pay: mana −= manaCost; usesToday[spell] += 1 (limited spells); mp −= movementCost[L]
    L = schoolLevel(hero, spell); P = spell power
    apply effects[L]:
        reveal(kind, radius?, days): player.revealed += { kind, until: day + days − 1 (, heroId, radius) }
            radius = max(radiusMin, radiusPerPower × P)            // 3; 1, 1, 2, 3
        heroEffect(bonus): addEffect(hero, bonus, source spell)    // until the end of the day
        mapTeleport(up 8, other 9): hero → target; fog; no battle
        townTeleport(choose): hero → chosen or nearest free own town entrance; fog; town visit

step price while flying or water walking (tile left = a):
    over = a is water (water walk), or a is impassable terrain or a blocked tile (fly)
    base = over ? 100 × percent / 100 : terrainPrice(a)
    fly and not over: base = min(terrainPrice(a), 100 × percent / 100)
    diagonal: floor(base × √2)

day start: player.revealed drops entries with until < day; effects "until the end of the day" end
```

Numbers in this block: 3 and the factors 1, 2, 3 ([visions](https://heroes.thelazy.net/index.php/Visions)); 8 and 9, the casts and points ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); 300, 200 ([town portal](https://heroes.thelazy.net/index.php/Town_Portal)); 100 and the percents (derived above from [fly](https://heroes.thelazy.net/index.php/Fly) and [water walk](https://heroes.thelazy.net/index.php/Water_Walk)).

## config.ts keys

None. Every number of these spells varies by spell and school level, so it lives in the spell's row of `SPELLS` (`src/game/content/spells.ts`): the effects per school level and `SpellDef.adventure` (casts per day, movement points). The straight step price **100** is the existing grass price of `TERRAIN` (`core-numbers.md`), and the diagonal factor is the existing `DIAGONAL_FACTOR`.

## Content tables

Effects use these `SpellEffectSpec` kinds, beside the kinds of the battle spells (`battle-spells.md`), which are unchanged: `reveal { reveal: RevealKind; radiusMin?: number; radiusPerPower?: number; days: number }`, `heroEffect { bonus: BonusSpec }`, `mapTeleport { rangeUp: number; rangeOther: number }`, `townTeleport { choose: boolean }`. `RevealKind` = `stackCounts` | `artifacts` | `heroes` | `towns` | `resources` | `mines` | `terrain`. New bonus types (named by the state they give): `disguised`, `flight`, `waterWalking`. Index = school level none, basic, advanced, expert.

| Spell id | Cost | Effects per school level | `adventure` (casts per day; movement points; keep more than the cost) |
|---|---|---|---|
| `visions` | 4, 2, 2, 2 | `reveal stackCounts radiusMin 3 radiusPerPower` 1, 1, 2, 3, `days 1` | null ×4; 0 ×4; no |
| `disguise` | 4, 2, 2, 2 | `heroEffect disguised` 1, 1, 2, 3 (until the end of the day) | null ×4; 0 ×4; no |
| `viewAir` | 2, 1, 1, 1 | `reveal` artifacts / artifacts / artifacts, heroes / artifacts, heroes, towns, `days 1` | null ×4; 0 ×4; no |
| `viewEarth` | 2, 1, 1, 1 | `reveal` resources / resources / resources, mines / resources, mines, terrain, `days 1` | null ×4; 0 ×4; no |
| `fly` | 20, 15, 15, 15 | `heroEffect flight` 140, 140, 120, 100 (until the end of the day) | null ×4; 0 ×4; no |
| `waterWalk` | 12, 8, 8, 8 | `heroEffect waterWalking` 140, 140, 120, 100 (until the end of the day) | null ×4; 0 ×4; no |
| `dimensionDoor` | 25, 20, 20, 20 | `mapTeleport rangeUp 8 rangeOther 9` | 2, 2, 3, 4; 300, 300, 300, 200; yes |
| `townPortal` | 16, 12, 12, 12 | `townTeleport choose` false, false, true, true | null ×4; 300, 300, 300, 200; no |

Costs cross-checked with `spell-book.md` → *Content tables* (same rows). Sources of each row: [visions](https://heroes.thelazy.net/index.php/Visions), [disguise](https://heroes.thelazy.net/index.php/Disguise), [view air](https://heroes.thelazy.net/index.php/View_Air), [view earth](https://heroes.thelazy.net/index.php/View_Earth), [fly](https://heroes.thelazy.net/index.php/Fly), [water walk](https://heroes.thelazy.net/index.php/Water_Walk), [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door), [town portal](https://heroes.thelazy.net/index.php/Town_Portal).

What each reveal kind shows in `visibleObjects` beyond the fog: `artifacts` — map objects of kind `artifact` (from stage 7); `towns` — kind `town`; `resources` — kind `pile`; `mines` — kind `mine`. `heroes` and `terrain` are not map objects: the shell reads them from `Player.revealed`. `stackCounts` changes `visibleArmy` only.

## Tests

Spell power **2** (`example`), a hero with the school skill of the spell at the level named (none = no skill).

| Spell | School level | Expected |
|---|---|---|
| visions | none, basic, advanced, expert | radius 3, 3, 4, 6; a stack 4 tiles away is exact at advanced and expert only; gone the next day |
| disguise | none, basic | enemy view: every stack the army's strongest creature, true sizes |
| disguise | advanced | the same, sizes 0 |
| disguise | expert | every stack the faction's strongest creature, sizes 0; exact view again the next day |
| view air | none, basic / advanced / expert | revealed kinds artifacts / + heroes / + towns; a town beyond the fog is in `visibleObjects` at expert only, until the day ends |
| view earth | none, basic / advanced / expert | resources / + mines / + terrain; a beyond-fog pile at every level, a mine from advanced |
| fly | none, basic / advanced / expert | a straight step off water costs 140 / 120 / 100; `findPath` crosses water and an obstacle |
| water walk | none, basic / advanced / expert | a straight step off water costs 140 / 120 / 100; `findPath` crosses water; no path without the spell |
| dimension door | none, basic / advanced / expert | moves within range, costs 300 / 300 / 200 points; refused beyond 8 up or 9 sideways, onto a taken or unexplored tile, after 2 / 3 / 4 casts, with movement left ≤ the cost |
| town portal | none, basic | goes to the nearest own town with a free entrance; `choose: false` |
| town portal | advanced, expert | goes to the chosen own town; `choose: true` lists every own town with a free entrance; 300 / 200 points |
| every spell | — | mana charged per `manaCost`; a refused cast leaves the state unchanged and `adventureSpellCheck` gives the same reason |

## Sources

- https://heroes.thelazy.net/index.php/Visions — school, level, cost pair, duration, range per level, what it shows.
- https://heroes.thelazy.net/index.php/Disguise — school, level, cost pair, duration, the three disguise views; the later edition's duration.
- https://heroes.thelazy.net/index.php/View_Air — school, level, cost pair, what each level marks.
- https://heroes.thelazy.net/index.php/View_Earth — school, level, cost pair, what each level marks.
- https://heroes.thelazy.net/index.php/Fly — school, level, cost pair, duration, penalties, landing rule, the movement table (through its template), the later edition's fixes.
- https://heroes.thelazy.net/index.php/Water_Walk — school, level, cost pair, duration, penalties, landing rule.
- https://heroes.thelazy.net/index.php/Dimension_Door — school, level, cost pair, casts per day, movement points, range, destinations.
- https://heroes.thelazy.net/index.php/Town_Portal — school, level, cost pair, destinations per level, movement points, the garrison case.
- https://heroes.thelazy.net/index.php/Template:Flying_movepoints_consumption_table — the step prices while flying (shown on the fly page).
