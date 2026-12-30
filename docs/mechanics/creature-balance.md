# Creature balance: tier corridors and the value method

> Roadmap stage 0 · T-01 · Rules studied: the reference edition (SoD); later-edition (HotA) differences are recorded, not adopted · Research date: 2026-12-07

This brief is the single source of the creature balance numbers. Code takes them 1:1 from here: the corridors, ratios, growth and tolerances go to `src/game/config.ts`, the reference rows to the test-only table `src/game/testing/referenceCreatures.ts`, and the value method to `src/game/testing/balanceMethod.ts`. Every number that comes from the reference game sits next to, or in a table row with, a link to its wiki page. A derived number names its inputs and its rule. A number the user set is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Tiers.** Each town recruits seven creature levels. Each level has a base creature and one upgrade. The upgrade usually has the same or slightly better attack, defense, damage, health and speed, and it costs more ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)). Neutral creatures belong to no town. Each one has its own level, and none of them is an upgrade of another ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)).
- **Stats.** A creature is described by attack, defense, a damage range (minimum to maximum per creature), health, speed and, for shooters, a number of shots. It also has a gold price (top-level creatures also need one rare resource), the weekly growth of its dwelling and two hidden numbers ([table header](https://heroes.thelazy.net/index.php/Template:Creature_table)).
- **Growth.** Growth here means the base weekly growth of the dwelling. The castle-level fortification and the horde buildings add to it, and the per-level comparison pages list that maximum separately ([level 1 comparison, key section](https://heroes.thelazy.net/index.php/Comparison_of_Level_1_Creatures)). The corridors use the base number only.
- **AI value.** A hidden worth per creature. Adding these values up over an army gives its army strength, which feeds the diplomacy checks and how neutral armies are split into stacks. A sacrificed creature gives 12.5 % of its AI value as experience, and the random map generator uses AI value / 2.5 + 2300 for guards and content ([AI and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value)).
- **Fight value.** A second hidden worth. It drives battle target priority (after speed) and the losses at a whirlpool ([AI and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value)). The values of all creatures are listed together on one table ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- **No formula.** The wiki records that the designers chose these values by judgment, helped by a spreadsheet, without any underlying equation ([AI and fight value, trivia](https://heroes.thelazy.net/index.php/AI/Fight_Value)). The page does give a formula for how much a single *stack* is worth in battle. That formula reads the fight value, the hero's attack and defense and active spells, so it is not a way to derive the per-creature value. We therefore fit our own weighted method (see *Formula*).
- **Faction strength.** The game does not define it. The user defines it for this project as Σ over the seven tiers of AI value × weekly growth, computed from the reference rows below.

## Edge cases

- **Edition markers in the source.** The wiki writes a value that differs between editions as a pair whose *first* argument is shown with the later edition enabled and whose *second* is shown with it disabled ([edition switch template](https://heroes.thelazy.net/index.php/Template:Swh)). The reference rows take the **second** value. This is the opposite of the order the argument names suggest. The town list pages and the value table agree under this reading for all 141 rows, and ten spot checks confirm it.
- **Teleport counts as flying.** The two top-level creatures of town 4 teleport. The wiki links this to its flying page ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)). Like flying, teleport ignores obstacles, so the `flying` flag is `true` for them. This decision is ours.
- **Level labels of three town-9 creatures.** In the reference edition the game itself treats the tier-3 upgrade of town 9 as level 4, its tier-4 upgrade as level 5 and its tier-5 upgrade as level 3. The wiki calls this a bug, fixed in the later edition ([list of creatures, note](https://heroes.thelazy.net/index.php/List_of_creatures)). The rows use the listed dwelling level, not the bugged internal one.
- **Neutral tier 7 is extreme.** The four neutral dragons cost 10 000–30 000 gold and have AI values up to 78 845 ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)). Because they are in the population, the *max* of the tier-7 base corridor is very wide. The *median* is robust against them and is the better anchor for designing a creature (see *Design method*).
- **Top-tier resources.** Eighteen rows also cost a rare resource. The `cost` column holds only the gold part, and the resource is listed in a note under the reference rows.
- **Halfling-type neutral.** The tier-1 neutral shooter (key `0/1/false/2`) is a neutral only in the reference edition. The later edition moves it into one of its own towns. The row is kept because the reference edition is the rule set we use.
- **Shots.** `shots` is the ammunition from the list page. A creature with no shots in the list has `shots = 0` and `shooter = false`.

## Reference edition vs later edition

SoD numbers are used everywhere. The differences that touch these numbers are listed below, with the reference value first and the later edition's value in brackets. Each one comes from the linked list page or value table.

- The later edition adds three towns. Their creatures are excluded ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)).
- The later edition adds four neutrals. They get no key and are excluded: [Leprechaun](https://heroes.thelazy.net/index.php/Leprechaun), [Satyr](https://heroes.thelazy.net/index.php/Satyr), [Steel Golem](https://heroes.thelazy.net/index.php/Steel_Golem), [Fangarm](https://heroes.thelazy.net/index.php/Fangarm) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)).
- `0/1/false/2` (tier-1 neutral shooter) is a neutral here and a town creature in the later edition ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)).
- `1/5/false/1` aiValue 485 (582) ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)).
- `3/6/false/1` aiValue 2016 (1814); `3/6/true/1` fightValue 2840 (2485) ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `4/6/true/1` aiValue 1848 (2343), fightValue 1584 (1802) ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table), [value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `5/7/true/1` aiValue 4696 (4919), fightValue 3228 (3346) ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `6/6/true/1` aiValue 1589 (1685); `6/7/false/1` aiValue 4702 (5003) ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `7/6/true/1` aiValue 1443 (1544) ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `8/2/false/1` aiValue 126 (151), fightValue 115 (137); `8/2/true/1` aiValue 156 (209), fightValue 130 (174) ([value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `9/6/false/1` cost 750 (950); `9/6/true/1` cost 800 (1200) ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)).
- `9/7/false/1` growth 2 (1), cost 1500 (2000), aiValue 4547 (4336), fightValue 3248 (3097); `9/7/true/1` growth 2 (1), cost 2000 (3000) ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [value table](https://heroes.thelazy.net/index.php/Template:AIFightTable)).
- `0/7/false/1` aiValue 19580 (30501) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)).
- In the reference edition three town-9 upgrades have the wrong internal level (see *Edge cases*). The later edition fixes this. The rows use the listed level in both cases.

## What we adopt

Boundary: we take the numbers and the structure as facts: stats, costs, growth, AI and fight values, the tier skeleton and the base/upgrade pairing. We do not copy any expression: creature and town names appear only in table cells, body text and wiki links of this file, no description is copied, and our creatures are new designs that only have to fall inside these corridors.

- The population is all 141 reference-edition creatures: the 14 creatures (7 tiers × base and upgrade) of each of the 9 towns, which makes 126 rows, plus 15 neutrals. Each one is counted at its listed level.
- The per-tier corridors (min / median / max) of ten characteristics, separately for base and upgraded creatures.
- AI value and fight value as the two worth numbers of a creature. Our creatures get them from the weighted method of *Formula*, because the reference game has no formula for them.
- The gold-per-AI-value ratio per tier, the growth per tier and the faction strength as the user defined it.

### Town numbering

The towns are numbered as follows. Each number links to the town's page, and its list page is the source of that town's rows. Group 0 is the neutral creatures.

1. [Castle](https://heroes.thelazy.net/index.php/Castle) — [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)
2. [Rampart](https://heroes.thelazy.net/index.php/Rampart) — [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table)
3. [Tower](https://heroes.thelazy.net/index.php/Tower) — [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table)
4. [Inferno](https://heroes.thelazy.net/index.php/Inferno) — [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)
5. [Necropolis](https://heroes.thelazy.net/index.php/Necropolis) — [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table)
6. [Dungeon](https://heroes.thelazy.net/index.php/Dungeon) — [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)
7. [Stronghold](https://heroes.thelazy.net/index.php/Stronghold) — [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table)
8. [Fortress](https://heroes.thelazy.net/index.php/Fortress) — [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table)
9. [Conflux](https://heroes.thelazy.net/index.php/Conflux) — [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) (the elemental town of the first expansion)

0 = neutral creatures — [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table).

Every row is identified by a neutral key `town/tier/upgraded/n`. Here `n` is the index within the same `town`/`tier`/`upgraded` group, starting at 1. For a town it is always 1. For the neutrals it follows the order of the neutral list. This file is the only place where a key is tied to a name.

## What we change and why

- **Value numbers by method, not by hand.** The reference designers set AI and fight values by judgment ([AI and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value)). We cannot reuse their per-creature numbers for new creatures, so we fit a weighted method to the 141 rows and compute both values of every creature of ours with it.
- **Abilities weighed in stages.** In stage 0 the method weighs only three abilities, `flying`, `shooter` and `noRetaliation`, because those are the only ones the reference rows record. The stage-2 ability library brought no new weights. The stages of a creature line brought two, for `doubleStrike` and `doubleShot` (`our value`): without them a creature that strikes or shoots twice cost as much as one that does it once, and won nearly every battle of equal value ([the dangerous pairs](creature-growth-paths.md#the-dangerous-pairs)). Every other ability adds 0.
- **Some values are set by battles.** The method knows nothing of an army where the creatures of level 7 stand alone, of drained life or of a wound that closes every turn. Where battles contradict it, the creature is named with its factor and its reason in [Creatures valued by battles](#creatures-valued-by-battles); the general tolerances stay as they are.
- **Faction average over 8 towns.** The corridors include town 9, but the faction-strength average uses only towns 1–8. This is the user's decision, which excludes the expansion's elemental town from the average.
- **One growth per tier.** In the reference game the growth of a tier differs a little between towns. We use one value per tier, the median of the nine towns (see *Formula*), and it is shared by base and upgraded creatures. Tier 7 = 1 per week is `fixed by the user`. Our rule gives 1 for tier 7 too, so the two agree.
- **Tolerances are the user's.** `STAT_TOLERANCE = 0.15` is `fixed by the user`, `COST_TOLERANCE = 0.10` is `fixed by the user` and `FACTION_STRENGTH_TOLERANCE = 0.10` is `fixed by the user`.
- **Teleport as flying**, as described in *Edge cases*.

No part of this brief was stopped. Every number has a source within the page budget, and no part needed a proper name outside body text and links, or a copied text.

## Formula

### Median rule

`median(list)` sorts the values ascending. If the count is odd, the result is the middle value. If the count is even, the result is the mean of the two middle values, **not rounded**. All inputs are integers, so a median is an integer or ends in `.5`.

### Corridor rule

For each tier `t` in 1–7 and each group `g` in {base = `upgraded: false`, upgraded = `upgraded: true`}, the population is every reference row with `tier = t` and `upgraded` matching `g`. That covers towns 1–9 and the neutrals, and all neutrals are in the base group. For each characteristic `c` in `attack, defense, hp, minDamage, maxDamage, speed, cost, growth, fightValue, aiValue`:

```
CREATURE_CORRIDORS[t][g][c] = { min: min(rows.c), median: median(rows.c), max: max(rows.c) }
```

### Corridors of the stages II and III

The reference game has one upgrade, so stage I takes the `upgraded` corridor and the stages II and III have no rows of their own ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)). Their corridors are those of stage I moved by the growth of a stage (`our value`):

```
STAGE_VALUE_RATIOS = [1.25, 1.2]            // stage II over I, stage III over II
R(II) = 1.25,  R(III) = 1.25 × 1.2 = 1.5
aiValue, fightValue             : min × R … max × R
attack, defense, min/maxDamage, hp : round(min × √R) … round(max × √R)
speed                           : min … max + 1 at stage II, max + 2 at stage III
PURE_FIGHTER_MEDIANS            : × √R
cost, growth                    : not used, nobody hires these creatures
```

Within one direction stage II is worth `1.25` of stage I and stage III `1.2` of stage II, each within `STAGE_VALUE_TOLERANCE` (±10 %). The two directions of one stage differ in `aiValue` by at most `DIRECTION_VALUE_TOLERANCE` (8 %, the greater over the lesser). Onslaught has the higher attack and mean damage, Fortitude the higher defense and health. Speed grows by at most 1 per stage; only the step from a base creature to a creature of stage I that existed before the lines is longer.

### Faction strength rule

```
strength(town, upgraded) = Σ over the 7 rows of that town with that upgraded flag of (aiValue × growth)   // an integer
REFERENCE_FACTION_TOWNS = [1, 2, 3, 4, 5, 6, 7, 8]                                                     // town 9 excluded
FACTION_STRENGTH_AVERAGE.base     = (Σ strength(town, false) for town in REFERENCE_FACTION_TOWNS) / 8   // exact, not rounded
FACTION_STRENGTH_AVERAGE.upgraded = (Σ strength(town, true)  for town in REFERENCE_FACTION_TOWNS) / 8   // exact, not rounded
```

The average of 8 integers is a multiple of 1/8, so it is written out in full (`21956.375`).

### Cost ratio rule

```
COST_PER_AI_VALUE[t] = round4( median( cost / aiValue  for every reference row with tier = t ) )
```

The population is every row of the tier: base and upgraded together, towns 1–9 and neutrals. The quotients are not rounded. For an even count the median is the mean of the two middle quotients, also not rounded. Then `round4` rounds once to 4 decimal places, half away from zero. None of the seven unrounded medians is within 0.00001 of a rounding tie, so floating-point arithmetic gives the same 4-place result.

### Pure-fighter rule

```
pure(t) = reference rows with tier = t and flying = false and shooter = false and noRetaliation = false
PURE_FIGHTER_MEDIANS[t] = { attack: median(pure(t).attack), hp: median(pure(t).hp) }
```

The population is base and upgraded together, towns 1–9 and neutrals. A median can end in `.5`.

### Tier growth rule

```
TIER_GROWTH[t] = median( growth of the 9 town rows with tier = t and upgraded = false )   // towns 1–9, neutrals excluded
                 if the median ends in .5, round half up (does not happen today: the count is 9, odd)
TIER_GROWTH[7] = 1   // fixed by the user; the rule also gives 1
```

### Weighted value method

`weightedValue(def)` returns `{ aiValue, fightValue }` from `attack`, `defense`, `minDamage`, `maxDamage`, `hp`, `speed`, `shots` and a list of ability ids. It is a log-linear model, fitted by ordinary least squares on `ln(aiValue)` and on `ln(fightValue)` over all 141 reference rows. The coefficients below are the fit rounded to 4 decimal places, and the errors quoted are those of the rounded coefficients.

```
function weightedValue(def, abilities):            // abilities: list of ability ids
  avgDamage = (def.minDamage + def.maxDamage) / 2
  for (K, out) in [(AI, "aiValue"), (FV, "fightValue")]:
    s = K.C0
      + K.DMG * ln(avgDamage)
      + K.HP  * ln(def.hp)
      + K.ATT * def.attack
      + K.DEF * def.defense
      + K.SPD * ln(def.speed)
    if def.shots > 0:                 s += K.shooter        // "shooter" is read from shots, never from the list
    if "flying" in abilities:         s += K.flying
    if "noRetaliation" in abilities:  s += K.noRetaliation
    if "doubleStrike" in abilities:   s += K.doubleStrike
    if "doubleShot" in abilities:     s += K.doubleShot
    // every other ability id adds 0
    result[out] = floor(exp(s) + 0.5)                       // round half up to an integer
  return result

AI = { C0: 2.0363, DMG: 0.3960, HP: 0.5955, ATT: 0.0308, DEF: 0.0057, SPD: 0.4844 }
FV = { C0: 2.4841, DMG: 0.3390, HP: 0.6431, ATT: 0.0329, DEF: 0.0065, SPD: 0.1770 }
```

`ln` is the natural logarithm and `exp` its inverse. The 141 rows are the inputs and least squares is the rule. In stage 0 our creatures carry no ability list, so `abilities = []`. The method then uses stats alone, and only `shooter` (from `shots > 0`) can apply.

### Ability reference table

Each ability's weight is the fitted term added to `s`. Its multiplier is `exp(weight)`, shown here for reading only. The code adds the weight.

| ability | AI weight (add) | AI multiplier | fight weight (add) | fight multiplier | rows with the flag |
|---|---|---|---|---|---|
| `flying` | 0.0154 | 1.0155 | -0.0461 | 0.9549 | 42 |
| `shooter` (`shots > 0`) | 0.2068 | 1.2297 | -0.0236 | 0.9767 | 29 |
| `noRetaliation` | 0.2343 | 1.2640 | 0.2065 | 1.2294 | 13 |
| `doubleStrike` | 0.2 | 1.2214 | 0.2 | 1.2214 | — (`our value`) |
| `doubleShot` | 0.32 | 1.3771 | 0.32 | 1.3771 | — (`our value`) |

The last two are not fitted on the rows, which do not record them. They follow what `TRAIT_VALUE_PERCENT` says of the same traits when a path brings them: a creature with two strikes is worth about a fifth more, one with two shots about two fifths more, by [duels of equal value](creature-growth-paths.md#the-duels-of-the-traits). One weight serves creatures of all levels.

The fight weights of `flying` and `shooter` come out slightly negative. They are fitted results, not design rules. They agree with the rule for fliers and shooters (step 6 of *Design method*): in the reference rows, fliers and shooters pay for the ability with lower health and attack (see *Pure-fighter medians*).

**Fit error over the 141 reference rows**, measured as the relative error `|computed − listed| / listed` with the rounded coefficients:

| value | median error | worst error (row) | rows within 10 % | rows within 25 % |
|---|---|---|---|---|
| aiValue | 8.70 % | 55.66 % (`0/7/false/1`) | 78 | 133 |
| fightValue | 7.69 % | 59.62 % (`0/7/false/1`) | 86 | 131 |

The rows are computed without the two weights of our own. The worst row is the tier-7 neutral spellcaster dragon. Its value comes mostly from abilities the method does not weigh. The next-largest errors are also on rows whose worth rests partly on abilities the method does not weigh, for example `1/7/true/1` and `3/7/true/1`. This is why the corridor test bounds AI and fight value by the tier's min and max rather than by a tight band.

### Creatures valued by battles

`VALUE_BY_BATTLES` (`our value`): the creatures whose `aiValue` and `fightValue` are the values of the method times a factor. Everything else about them follows the general rules: the corridors, the ratio of the stages, the difference of the directions, the price. None of these limits is widened for them.

| creature | factor | reason |
|---|---|---|
| `unbreakable` | 0.86 | At the value of the method it loses to `duellist` with its two strikes: the method weighs its health too high for a creature this small. |
| `giantLion` | 0.89 | Level 7 stands alone or in twos in an army. It runs ahead and is struck first, and its aura takes nothing from a lone enemy. |
| `fireManeLion` | 0.90 | It runs ahead and is struck first. |
| `skyLion` | 0.93 | It runs ahead and is struck first. |
| `guardianLion` | 1.46 | `regeneration` gives back 50 health a turn, a fifth of a lone creature. In a stack of fifty it is worth nothing. |
| `stoneManeLion` | 1.30 | A lone creature of this health outlasts what the method expects of it. |
| `bulwarkLion` | 1.42 | A lone creature of this health outlasts what the method expects of it. |
| `moonWerewolf` | 1.19 | `lifeDrain` gives it back its fallen, and the method does not weigh it. |
| `eternitySerpent` | 1.32 | `regeneration`, as for `guardianLion`. |

The lions and the serpent are set by battles of whole armies, `npm run sim -- battles --stage N --direction onslaught`, the others by duels. The two kinds disagree at level 7: in a duel of fifty creatures a side the lions of Onslaught win nearly always at these values, see [the lions in duels](creature-growth-paths.md#the-lions-in-duels). The armies were chosen because nobody has fifty lions.

### Strong abilities

These abilities are strong enough to let **one** of the six stats `attack`, `defense`, `hp`, `minDamage`, `maxDamage`, `speed` sit up to `STAT_TOLERANCE` outside its tier corridor. Each entry links a reference creature that shows the pattern: it carries the ability and sits at the edge of its tier and group for a stat, as the reference rows show.

| id | reason (the trade-off it pays for) | example |
|---|---|---|
| `noRetaliation` | Attacks that take no retaliation are paid for with speed. This creature is the slowest of tier-6 base (`3/6/false/1`, speed 5). | [Naga](https://heroes.thelazy.net/index.php/Naga) |
| `attackAllAdjacent` | Hitting every adjacent enemy is paid for with attack and speed. This creature has the lowest attack (18) and speed (7) of tier-7 upgraded (`8/7/true/1`). | [Chaos Hydra](https://heroes.thelazy.net/index.php/Chaos_Hydra) |
| `breathAttack` | Damage that passes through to a second hex is paid for with health. This creature has the lowest health of tier-7 base (`9/7/false/1`, hp 150). | [Firebird](https://heroes.thelazy.net/index.php/Firebird) |
| `doubleAttack` | Two strikes per turn are paid for with defense and health. This creature has the lowest defense (3) and health (10) of tier-2 upgraded (`1/2/true/1`). | [Marksman](https://heroes.thelazy.net/index.php/Marksman) |
| `regeneration` | Healing every round is paid for with defense. This creature has the lowest defense of tier-5 base (`0/5/false/1`, defense 7) and the highest attack. | [Troll](https://heroes.thelazy.net/index.php/Troll) |
| `spellcaster` | Casting spells in battle is paid for with damage. This creature has the lowest damage of tier-7 base (`0/7/false/1`, 20–30). | [Faerie Dragon](https://heroes.thelazy.net/index.php/Faerie_Dragon) |
| `binding` | Holding the target in place is paid for with attack and speed. This creature has the lowest attack (9) and speed (3) of tier-5 base (`2/5/false/1`). | [Dendroid Guard](https://heroes.thelazy.net/index.php/Dendroid_Guard) |
| `strikeAndReturn` | Returning to its start hex after attacking is paid for with damage. This creature has the lowest minimum damage of tier-2 base (`6/2/false/1`, 1). | [Harpy](https://heroes.thelazy.net/index.php/Harpy) |
| `deathBlow` | A chance of double damage goes with the top stats of the tier. This creature has the highest attack (18), defense (18) and health (120) of tier-6 upgraded (`5/6/true/1`). | [Dread Knight](https://heroes.thelazy.net/index.php/Dread_Knight) |

`breathAttack` is the ability `breath` of the library. The breath along a line (`lineBreath`, [line-breath](line-breath.md)) is not on this list either: it came to creatures whose stats and `aiValue` were set before it, and both stay as they are. Whether it makes a stack clearly stronger than its value is measured by duels together with the growth of stacks; the balance of whole armies is in *Bench* of that brief.

`flying` and `shooter` are deliberately not on this list. The pure-fighter rule makes them pay in health or attack below the pure-fighter median, not with a stat outside the corridor. These ids are mechanic words. The stage-2 ability library (`creature-abilities.md`) uses the same words or renames them in one place.

### Design method for our creatures

Every creature of ours follows these steps: the eight prototype creatures in stage 0, then the faction creatures of stages 3 and 6, and the neutrals.

1. Pick the tier (1–7) and whether the creature is base or upgraded.
2. Choose `attack`, `defense`, `minDamage`, `maxDamage`, `hp`, `speed` and `shots` inside `CREATURE_CORRIDORS[tier][group]`. At most one of the six stats `attack`, `defense`, `hp`, `minDamage`, `maxDamage`, `speed` may lie outside, by at most `STAT_TOLERANCE` (lower bound `min × (1 − 0.15)`, upper bound `max × (1 + 0.15)`), and only if the creature has an ability from `STRONG_ABILITIES`. Aim near the median: the corridor's min and max are set by single extreme creatures.
3. Compute `{ aiValue, fightValue } = weightedValue(def, abilities)`, times the factor of [Creatures valued by battles](#creatures-valued-by-battles) when the creature is named there, and check that both lie inside the tier's corridor `[min, max]` for those two characteristics.
4. Set `cost.gold ≈ COST_PER_AI_VALUE[tier] × aiValue`, within `COST_TOLERANCE` (±10 %).
5. Set `growth = TIER_GROWTH[tier]`.
6. If the creature flies, shoots (`shots > 0`) or takes no retaliation, its `hp` **or** its `attack` must be below the tier's pure-fighter median (`PURE_FIGHTER_MEDIANS[tier]`).
7. The stat row (`attack, defense, minDamage, maxDamage, hp, speed, shots`) must differ from every reference row in at least one field.
8. For a faction, Σ `aiValue × growth` over its seven tiers must be within `FACTION_STRENGTH_TOLERANCE` (±10 %) of `FACTION_STRENGTH_AVERAGE`, separately for base creatures and those of stage I. A tier counts one of its two directions, and the limit holds for **every combination** of directions (`our value`: whichever a player takes, the faction stays comparable). This check becomes active in stage 6.
9. The creature of the second direction is a row of its own: steps 1–7 hold for it, and its price is within **10 %** of the first one's (`our value`). The creatures of the later stages and their ratios are in [creature-growth-paths](creature-growth-paths.md); the first four second forms, with the reason of each number, in [upgrade-variants](upgrade-variants.md).

## config.ts keys

| key | value | where in this brief |
|---|---|---|
| `Corridor` (type) | `Record<"attack"\|"defense"\|"hp"\|"minDamage"\|"maxDamage"\|"speed"\|"cost"\|"growth"\|"fightValue"\|"aiValue", { min: number; median: number; max: number }>` | *Formula → Corridor rule* |
| `CREATURE_CORRIDORS` | `Record<Tier, { base: Corridor; upgraded: Corridor }>` | *Content tables → Corridor table* |
| `TIER_GROWTH` | `{ 1: 14, 2: 8, 3: 7, 4: 4, 5: 3, 6: 2, 7: 1 }` | *Content tables → Tier growth* |
| `FACTION_STRENGTH_AVERAGE` | `{ base: 16024, upgraded: 21956.375 }` | *Content tables → Faction strength* |
| `COST_PER_AI_VALUE` | `{ 1: 0.6909, 2: 0.7908, 3: 0.7371, 4: 0.6140, 5: 0.6111, 6: 0.5732, 7: 0.5303 }` | *Content tables → Cost per AI value* |
| `PURE_FIGHTER_MEDIANS` | `{ 1: { attack: 4, hp: 6 }, 2: { attack: 7, hp: 15 }, 3: { attack: 8.5, hp: 30 }, 4: { attack: 11, hp: 35 }, 5: { attack: 11, hp: 50 }, 6: { attack: 15, hp: 100 }, 7: { attack: 19, hp: 230 } }` | *Content tables → Pure-fighter medians* |
| `STAT_TOLERANCE` | `0.15` — `fixed by the user` | *What we change and why* |
| `COST_TOLERANCE` | `0.10` — `fixed by the user` | *What we change and why* |
| `STAGE_VALUE_RATIOS` | `[1.25, 1.2]` — `fixed by the user` | *Formula → Corridors of the stages II and III* |
| `STAGE_VALUE_TOLERANCE` | `0.10` — `fixed by the user` | *Formula → Corridors of the stages II and III* |
| `DIRECTION_VALUE_TOLERANCE` | `0.08` — `fixed by the user` | *Formula → Corridors of the stages II and III* |
| `FACTION_STRENGTH_TOLERANCE` | `0.10` — `fixed by the user` | *What we change and why* |

Outside `config.ts`: `REFERENCE_FACTION_TOWNS = [1, 2, 3, 4, 5, 6, 7, 8]` and the reference rows go to `src/game/testing/referenceCreatures.ts`, `weightedValue` with the coefficients of *Formula* goes to `src/game/testing/balanceMethod.ts`, `VALUE_BY_BATTLES`, the factors and reasons of *Formula → Creatures valued by battles*, stands in `src/game/content/creatureValues.ts`, and `STRONG_ABILITIES` goes to `src/game/content/abilities.ts`.

## Content tables

### Reference rows

There is one row per reference creature, 141 in total: town 1: 14, town 2: 14, town 3: 14, town 4: 14, town 5: 14, town 6: 14, town 7: 14, town 8: 14, town 9: 14, neutrals (0): 15. The numbers come from the town and neutral list pages (*Town numbering*). `aiValue` and `fightValue` come from the [value table](https://heroes.thelazy.net/index.php/Template:AIFightTable). The two sources agree on `aiValue` for every row once the edition switch is read as in *Edge cases*. The source column links each creature's own page.

| town | tier | upgraded | n | attack | defense | minDamage | maxDamage | hp | speed | shots | cost | growth | aiValue | fightValue | flying | shooter | noRetaliation | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | false | 1 | 4 | 5 | 1 | 3 | 10 | 4 | 0 | 60 | 14 | 80 | 100 | false | false | false | [Pikeman](https://heroes.thelazy.net/index.php/Pikeman) |
| 1 | 1 | true | 1 | 6 | 5 | 2 | 3 | 10 | 5 | 0 | 75 | 14 | 115 | 115 | false | false | false | [Halberdier](https://heroes.thelazy.net/index.php/Halberdier) |
| 1 | 2 | false | 1 | 6 | 3 | 2 | 3 | 10 | 4 | 12 | 100 | 9 | 126 | 115 | false | true | false | [Archer](https://heroes.thelazy.net/index.php/Archer) |
| 1 | 2 | true | 1 | 6 | 3 | 2 | 3 | 10 | 6 | 24 | 150 | 9 | 184 | 115 | false | true | false | [Marksman](https://heroes.thelazy.net/index.php/Marksman) |
| 1 | 3 | false | 1 | 8 | 8 | 3 | 6 | 25 | 6 | 0 | 200 | 7 | 351 | 324 | true | false | false | [Griffin](https://heroes.thelazy.net/index.php/Griffin) |
| 1 | 3 | true | 1 | 9 | 9 | 3 | 6 | 25 | 9 | 0 | 240 | 7 | 448 | 364 | true | false | false | [Royal Griffin](https://heroes.thelazy.net/index.php/Royal_Griffin) |
| 1 | 4 | false | 1 | 10 | 12 | 6 | 9 | 35 | 5 | 0 | 300 | 4 | 445 | 445 | false | false | false | [Swordsman](https://heroes.thelazy.net/index.php/Swordsman) |
| 1 | 4 | true | 1 | 12 | 12 | 7 | 10 | 35 | 6 | 0 | 400 | 4 | 588 | 588 | false | false | false | [Crusader](https://heroes.thelazy.net/index.php/Crusader) |
| 1 | 5 | false | 1 | 12 | 7 | 10 | 12 | 30 | 5 | 12 | 400 | 3 | 485 | 485 | false | true | false | [Monk](https://heroes.thelazy.net/index.php/Monk) |
| 1 | 5 | true | 1 | 12 | 10 | 10 | 12 | 30 | 7 | 24 | 450 | 3 | 750 | 500 | false | true | false | [Zealot](https://heroes.thelazy.net/index.php/Zealot) |
| 1 | 6 | false | 1 | 15 | 15 | 15 | 25 | 100 | 7 | 0 | 1000 | 2 | 1946 | 1668 | false | false | false | [Cavalier](https://heroes.thelazy.net/index.php/Cavalier) |
| 1 | 6 | true | 1 | 16 | 16 | 20 | 25 | 100 | 9 | 0 | 1200 | 2 | 2100 | 1800 | false | false | false | [Champion](https://heroes.thelazy.net/index.php/Champion) |
| 1 | 7 | false | 1 | 20 | 20 | 50 | 50 | 200 | 12 | 0 | 3000 | 1 | 5019 | 3585 | true | false | false | [Angel](https://heroes.thelazy.net/index.php/Angel) |
| 1 | 7 | true | 1 | 30 | 30 | 50 | 50 | 250 | 18 | 0 | 5000 | 1 | 8776 | 6033 | true | false | false | [Archangel](https://heroes.thelazy.net/index.php/Archangel) |
| 2 | 1 | false | 1 | 5 | 3 | 2 | 3 | 8 | 6 | 0 | 70 | 14 | 100 | 100 | false | false | false | [Centaur](https://heroes.thelazy.net/index.php/Centaur) |
| 2 | 1 | true | 1 | 6 | 3 | 2 | 3 | 10 | 8 | 0 | 90 | 14 | 138 | 115 | false | false | false | [Centaur Captain](https://heroes.thelazy.net/index.php/Centaur_Captain) |
| 2 | 2 | false | 1 | 6 | 7 | 2 | 4 | 20 | 3 | 0 | 120 | 8 | 138 | 194 | false | false | false | [Dwarf](https://heroes.thelazy.net/index.php/Dwarf) |
| 2 | 2 | true | 1 | 7 | 7 | 2 | 4 | 20 | 5 | 0 | 150 | 8 | 209 | 209 | false | false | false | [Battle Dwarf](https://heroes.thelazy.net/index.php/Battle_Dwarf) |
| 2 | 3 | false | 1 | 9 | 5 | 3 | 5 | 15 | 6 | 24 | 200 | 7 | 234 | 195 | false | true | false | [Wood Elf](https://heroes.thelazy.net/index.php/Wood_Elf) |
| 2 | 3 | true | 1 | 9 | 5 | 3 | 5 | 15 | 7 | 24 | 225 | 7 | 331 | 195 | false | true | false | [Grand Elf](https://heroes.thelazy.net/index.php/Grand_Elf) |
| 2 | 4 | false | 1 | 9 | 8 | 5 | 9 | 30 | 8 | 0 | 250 | 5 | 518 | 407 | true | false | false | [Pegasus](https://heroes.thelazy.net/index.php/Pegasus) |
| 2 | 4 | true | 1 | 9 | 10 | 5 | 9 | 30 | 12 | 0 | 275 | 5 | 532 | 418 | true | false | false | [Silver Pegasus](https://heroes.thelazy.net/index.php/Silver_Pegasus) |
| 2 | 5 | false | 1 | 9 | 12 | 10 | 14 | 55 | 3 | 0 | 350 | 3 | 517 | 690 | false | false | false | [Dendroid Guard](https://heroes.thelazy.net/index.php/Dendroid_Guard) |
| 2 | 5 | true | 1 | 9 | 12 | 10 | 14 | 65 | 4 | 0 | 425 | 3 | 803 | 765 | false | false | false | [Dendroid Soldier](https://heroes.thelazy.net/index.php/Dendroid_Soldier) |
| 2 | 6 | false | 1 | 15 | 14 | 18 | 22 | 90 | 7 | 0 | 850 | 2 | 1806 | 1548 | false | false | false | [Unicorn](https://heroes.thelazy.net/index.php/Unicorn) |
| 2 | 6 | true | 1 | 15 | 14 | 18 | 22 | 110 | 9 | 0 | 950 | 2 | 2030 | 2030 | false | false | false | [War Unicorn](https://heroes.thelazy.net/index.php/War_Unicorn) |
| 2 | 7 | false | 1 | 18 | 18 | 40 | 50 | 180 | 10 | 0 | 2400 | 1 | 4872 | 3654 | true | false | false | [Green Dragon](https://heroes.thelazy.net/index.php/Green_Dragon) |
| 2 | 7 | true | 1 | 27 | 27 | 40 | 50 | 250 | 16 | 0 | 4000 | 1 | 8613 | 6220 | true | false | false | [Gold Dragon](https://heroes.thelazy.net/index.php/Gold_Dragon) |
| 3 | 1 | false | 1 | 3 | 3 | 1 | 2 | 4 | 4 | 0 | 30 | 16 | 44 | 55 | false | false | false | [Gremlin](https://heroes.thelazy.net/index.php/Gremlin) |
| 3 | 1 | true | 1 | 4 | 4 | 1 | 2 | 4 | 5 | 8 | 40 | 16 | 66 | 55 | false | true | false | [Master Gremlin](https://heroes.thelazy.net/index.php/Master_Gremlin) |
| 3 | 2 | false | 1 | 6 | 6 | 2 | 3 | 16 | 6 | 0 | 130 | 9 | 165 | 150 | true | false | false | [Stone Gargoyle](https://heroes.thelazy.net/index.php/Stone_Gargoyle) |
| 3 | 2 | true | 1 | 7 | 7 | 2 | 3 | 16 | 9 | 0 | 160 | 9 | 201 | 155 | true | false | false | [Obsidian Gargoyle](https://heroes.thelazy.net/index.php/Obsidian_Gargoyle) |
| 3 | 3 | false | 1 | 7 | 10 | 4 | 5 | 30 | 3 | 0 | 150 | 6 | 250 | 339 | false | false | false | [Stone Golem](https://heroes.thelazy.net/index.php/Stone_Golem) |
| 3 | 3 | true | 1 | 9 | 10 | 4 | 5 | 35 | 5 | 0 | 200 | 6 | 412 | 412 | false | false | false | [Iron Golem](https://heroes.thelazy.net/index.php/Iron_Golem) |
| 3 | 4 | false | 1 | 11 | 8 | 7 | 9 | 25 | 5 | 24 | 350 | 4 | 570 | 418 | false | true | false | [Mage](https://heroes.thelazy.net/index.php/Mage) |
| 3 | 4 | true | 1 | 12 | 9 | 7 | 9 | 30 | 7 | 24 | 450 | 4 | 680 | 467 | false | true | false | [Arch Mage](https://heroes.thelazy.net/index.php/Arch_Mage) |
| 3 | 5 | false | 1 | 12 | 12 | 13 | 16 | 40 | 7 | 0 | 550 | 3 | 884 | 680 | true | false | false | [Genie](https://heroes.thelazy.net/index.php/Genie) |
| 3 | 5 | true | 1 | 12 | 12 | 13 | 16 | 40 | 11 | 0 | 600 | 3 | 942 | 748 | true | false | false | [Master Genie](https://heroes.thelazy.net/index.php/Master_Genie) |
| 3 | 6 | false | 1 | 16 | 13 | 20 | 20 | 110 | 5 | 0 | 1100 | 2 | 2016 | 2016 | false | false | true | [Naga](https://heroes.thelazy.net/index.php/Naga) |
| 3 | 6 | true | 1 | 16 | 13 | 30 | 30 | 110 | 7 | 0 | 1600 | 2 | 2840 | 2840 | false | false | true | [Naga Queen](https://heroes.thelazy.net/index.php/Naga_Queen) |
| 3 | 7 | false | 1 | 19 | 16 | 40 | 60 | 150 | 7 | 0 | 2000 | 1 | 3718 | 3146 | false | false | false | [Giant](https://heroes.thelazy.net/index.php/Giant) |
| 3 | 7 | true | 1 | 24 | 24 | 40 | 60 | 300 | 11 | 24 | 5000 | 1 | 7500 | 5000 | false | true | false | [Titan](https://heroes.thelazy.net/index.php/Titan) |
| 4 | 1 | false | 1 | 2 | 3 | 1 | 2 | 4 | 5 | 0 | 50 | 15 | 50 | 50 | false | false | false | [Imp](https://heroes.thelazy.net/index.php/Imp) |
| 4 | 1 | true | 1 | 4 | 4 | 1 | 2 | 4 | 7 | 0 | 60 | 15 | 60 | 60 | false | false | false | [Familiar](https://heroes.thelazy.net/index.php/Familiar) |
| 4 | 2 | false | 1 | 6 | 4 | 2 | 4 | 13 | 4 | 12 | 125 | 8 | 159 | 145 | false | true | false | [Gog](https://heroes.thelazy.net/index.php/Gog) |
| 4 | 2 | true | 1 | 7 | 4 | 2 | 4 | 13 | 6 | 24 | 175 | 8 | 240 | 210 | false | true | false | [Magog](https://heroes.thelazy.net/index.php/Magog) |
| 4 | 3 | false | 1 | 10 | 6 | 2 | 7 | 25 | 7 | 0 | 200 | 5 | 357 | 275 | false | false | false | [Hell Hound](https://heroes.thelazy.net/index.php/Hell_Hound) |
| 4 | 3 | true | 1 | 10 | 8 | 2 | 7 | 25 | 8 | 0 | 250 | 5 | 392 | 308 | false | false | true | [Cerberus](https://heroes.thelazy.net/index.php/Cerberus) |
| 4 | 4 | false | 1 | 10 | 10 | 7 | 9 | 35 | 5 | 0 | 250 | 4 | 445 | 445 | false | false | false | [Demon](https://heroes.thelazy.net/index.php/Demon) |
| 4 | 4 | true | 1 | 10 | 10 | 7 | 9 | 40 | 6 | 0 | 270 | 4 | 480 | 480 | false | false | false | [Horned Demon](https://heroes.thelazy.net/index.php/Horned_Demon) |
| 4 | 5 | false | 1 | 13 | 13 | 13 | 17 | 45 | 6 | 0 | 500 | 3 | 765 | 765 | false | false | false | [Pit Fiend](https://heroes.thelazy.net/index.php/Pit_Fiend) |
| 4 | 5 | true | 1 | 13 | 13 | 13 | 17 | 45 | 7 | 0 | 700 | 3 | 1224 | 1071 | false | false | false | [Pit Lord](https://heroes.thelazy.net/index.php/Pit_Lord) |
| 4 | 6 | false | 1 | 16 | 12 | 16 | 24 | 90 | 9 | 0 | 900 | 2 | 1670 | 1413 | true | false | false | [Efreeti](https://heroes.thelazy.net/index.php/Efreeti) |
| 4 | 6 | true | 1 | 16 | 14 | 16 | 24 | 90 | 13 | 0 | 1100 | 2 | 1848 | 1584 | true | false | false | [Efreet Sultan](https://heroes.thelazy.net/index.php/Efreet_Sultan) |
| 4 | 7 | false | 1 | 19 | 21 | 30 | 40 | 160 | 11 | 0 | 2700 | 1 | 5101 | 3759 | true | false | true | [Devil](https://heroes.thelazy.net/index.php/Devil) |
| 4 | 7 | true | 1 | 26 | 28 | 30 | 40 | 200 | 17 | 0 | 4500 | 1 | 7115 | 5243 | true | false | true | [Arch Devil](https://heroes.thelazy.net/index.php/Arch_Devil) |
| 5 | 1 | false | 1 | 5 | 4 | 1 | 3 | 6 | 4 | 0 | 60 | 12 | 60 | 75 | false | false | false | [Skeleton](https://heroes.thelazy.net/index.php/Skeleton) |
| 5 | 1 | true | 1 | 6 | 6 | 1 | 3 | 6 | 5 | 0 | 70 | 12 | 85 | 85 | false | false | false | [Skeleton Warrior](https://heroes.thelazy.net/index.php/Skeleton_Warrior) |
| 5 | 2 | false | 1 | 5 | 5 | 2 | 3 | 15 | 3 | 0 | 100 | 8 | 98 | 140 | false | false | false | [Walking Dead](https://heroes.thelazy.net/index.php/Walking_Dead) |
| 5 | 2 | true | 1 | 5 | 5 | 2 | 3 | 20 | 4 | 0 | 125 | 8 | 128 | 160 | false | false | false | [Zombie](https://heroes.thelazy.net/index.php/Zombie) |
| 5 | 3 | false | 1 | 7 | 7 | 3 | 5 | 18 | 5 | 0 | 200 | 7 | 252 | 231 | true | false | false | [Wight](https://heroes.thelazy.net/index.php/Wight) |
| 5 | 3 | true | 1 | 7 | 7 | 3 | 5 | 18 | 7 | 0 | 230 | 7 | 315 | 252 | true | false | false | [Wraith](https://heroes.thelazy.net/index.php/Wraith) |
| 5 | 4 | false | 1 | 10 | 9 | 5 | 8 | 30 | 6 | 0 | 360 | 4 | 555 | 518 | true | false | true | [Vampire](https://heroes.thelazy.net/index.php/Vampire) |
| 5 | 4 | true | 1 | 10 | 10 | 5 | 8 | 40 | 9 | 0 | 500 | 4 | 783 | 652 | true | false | true | [Vampire Lord](https://heroes.thelazy.net/index.php/Vampire_Lord) |
| 5 | 5 | false | 1 | 13 | 10 | 11 | 13 | 30 | 6 | 12 | 550 | 3 | 848 | 742 | false | true | false | [Lich](https://heroes.thelazy.net/index.php/Lich) |
| 5 | 5 | true | 1 | 13 | 10 | 11 | 15 | 40 | 7 | 24 | 600 | 3 | 1079 | 889 | false | true | false | [Power Lich](https://heroes.thelazy.net/index.php/Power_Lich) |
| 5 | 6 | false | 1 | 16 | 16 | 15 | 30 | 120 | 7 | 0 | 1200 | 2 | 2087 | 1753 | false | false | false | [Black Knight](https://heroes.thelazy.net/index.php/Black_Knight) |
| 5 | 6 | true | 1 | 18 | 18 | 15 | 30 | 120 | 9 | 0 | 1500 | 2 | 2382 | 2029 | false | false | false | [Dread Knight](https://heroes.thelazy.net/index.php/Dread_Knight) |
| 5 | 7 | false | 1 | 17 | 15 | 25 | 50 | 150 | 9 | 0 | 1800 | 1 | 3388 | 2420 | true | false | false | [Bone Dragon](https://heroes.thelazy.net/index.php/Bone_Dragon) |
| 5 | 7 | true | 1 | 19 | 17 | 25 | 50 | 200 | 14 | 0 | 3000 | 1 | 4696 | 3228 | true | false | false | [Ghost Dragon](https://heroes.thelazy.net/index.php/Ghost_Dragon) |
| 6 | 1 | false | 1 | 4 | 3 | 1 | 3 | 5 | 4 | 0 | 50 | 14 | 59 | 73 | false | false | false | [Troglodyte](https://heroes.thelazy.net/index.php/Troglodyte) |
| 6 | 1 | true | 1 | 5 | 4 | 1 | 3 | 6 | 5 | 0 | 65 | 14 | 84 | 84 | false | false | false | [Infernal Troglodyte](https://heroes.thelazy.net/index.php/Infernal_Troglodyte) |
| 6 | 2 | false | 1 | 6 | 5 | 1 | 4 | 14 | 6 | 0 | 130 | 8 | 154 | 140 | true | false | false | [Harpy](https://heroes.thelazy.net/index.php/Harpy) |
| 6 | 2 | true | 1 | 6 | 6 | 1 | 4 | 14 | 9 | 0 | 170 | 8 | 238 | 196 | true | false | true | [Harpy Hag](https://heroes.thelazy.net/index.php/Harpy_Hag) |
| 6 | 3 | false | 1 | 9 | 7 | 3 | 5 | 22 | 5 | 12 | 250 | 7 | 336 | 240 | false | true | false | [Beholder](https://heroes.thelazy.net/index.php/Beholder) |
| 6 | 3 | true | 1 | 10 | 8 | 3 | 5 | 22 | 7 | 24 | 280 | 7 | 367 | 245 | false | true | false | [Evil Eye](https://heroes.thelazy.net/index.php/Evil_Eye) |
| 6 | 4 | false | 1 | 9 | 9 | 6 | 8 | 25 | 5 | 4 | 300 | 4 | 517 | 379 | false | true | false | [Medusa](https://heroes.thelazy.net/index.php/Medusa) |
| 6 | 4 | true | 1 | 10 | 10 | 6 | 8 | 30 | 6 | 8 | 330 | 4 | 577 | 423 | false | true | false | [Medusa Queen](https://heroes.thelazy.net/index.php/Medusa_Queen) |
| 6 | 5 | false | 1 | 14 | 12 | 12 | 20 | 50 | 6 | 0 | 500 | 3 | 835 | 835 | false | false | false | [Minotaur](https://heroes.thelazy.net/index.php/Minotaur) |
| 6 | 5 | true | 1 | 15 | 15 | 12 | 20 | 50 | 8 | 0 | 575 | 3 | 1068 | 890 | false | false | false | [Minotaur King](https://heroes.thelazy.net/index.php/Minotaur_King) |
| 6 | 6 | false | 1 | 15 | 13 | 14 | 20 | 80 | 7 | 0 | 850 | 2 | 1547 | 1215 | true | false | false | [Manticore](https://heroes.thelazy.net/index.php/Manticore) |
| 6 | 6 | true | 1 | 16 | 14 | 14 | 20 | 80 | 11 | 0 | 1050 | 2 | 1589 | 1248 | true | false | false | [Scorpicore](https://heroes.thelazy.net/index.php/Scorpicore) |
| 6 | 7 | false | 1 | 19 | 19 | 40 | 50 | 180 | 11 | 0 | 2500 | 1 | 4702 | 3762 | true | false | false | [Red Dragon](https://heroes.thelazy.net/index.php/Red_Dragon) |
| 6 | 7 | true | 1 | 25 | 25 | 40 | 50 | 300 | 15 | 0 | 4000 | 1 | 8721 | 6783 | true | false | false | [Black Dragon](https://heroes.thelazy.net/index.php/Black_Dragon) |
| 7 | 1 | false | 1 | 4 | 2 | 1 | 2 | 5 | 5 | 0 | 40 | 15 | 60 | 60 | false | false | false | [Goblin](https://heroes.thelazy.net/index.php/Goblin) |
| 7 | 1 | true | 1 | 5 | 3 | 1 | 2 | 5 | 7 | 0 | 50 | 15 | 78 | 65 | false | false | false | [Hobgoblin](https://heroes.thelazy.net/index.php/Hobgoblin) |
| 7 | 2 | false | 1 | 7 | 5 | 2 | 4 | 10 | 6 | 0 | 100 | 9 | 130 | 130 | false | false | false | [Wolf Rider](https://heroes.thelazy.net/index.php/Wolf_Rider) |
| 7 | 2 | true | 1 | 8 | 5 | 3 | 4 | 10 | 8 | 0 | 140 | 9 | 203 | 174 | false | false | false | [Wolf Raider](https://heroes.thelazy.net/index.php/Wolf_Raider) |
| 7 | 3 | false | 1 | 8 | 4 | 2 | 5 | 15 | 4 | 12 | 150 | 7 | 192 | 175 | false | true | false | [Orc](https://heroes.thelazy.net/index.php/Orc) |
| 7 | 3 | true | 1 | 8 | 4 | 2 | 5 | 20 | 5 | 24 | 165 | 7 | 240 | 200 | false | true | false | [Orc Chieftain](https://heroes.thelazy.net/index.php/Orc_Chieftain) |
| 7 | 4 | false | 1 | 13 | 7 | 6 | 12 | 40 | 4 | 0 | 300 | 4 | 416 | 520 | false | false | false | [Ogre](https://heroes.thelazy.net/index.php/Ogre) |
| 7 | 4 | true | 1 | 13 | 7 | 6 | 12 | 60 | 5 | 0 | 400 | 4 | 672 | 672 | false | false | false | [Ogre Mage](https://heroes.thelazy.net/index.php/Ogre_Mage) |
| 7 | 5 | false | 1 | 13 | 11 | 11 | 15 | 60 | 7 | 0 | 600 | 3 | 1027 | 790 | true | false | false | [Roc](https://heroes.thelazy.net/index.php/Roc) |
| 7 | 5 | true | 1 | 13 | 11 | 11 | 15 | 60 | 11 | 0 | 700 | 3 | 1106 | 869 | true | false | false | [Thunderbird](https://heroes.thelazy.net/index.php/Thunderbird) |
| 7 | 6 | false | 1 | 15 | 12 | 16 | 20 | 70 | 6 | 16 | 750 | 2 | 1266 | 1055 | false | true | false | [Cyclops](https://heroes.thelazy.net/index.php/Cyclops) |
| 7 | 6 | true | 1 | 17 | 13 | 16 | 20 | 70 | 8 | 24 | 1100 | 2 | 1443 | 1110 | false | true | false | [Cyclops King](https://heroes.thelazy.net/index.php/Cyclops_King) |
| 7 | 7 | false | 1 | 17 | 17 | 30 | 50 | 160 | 6 | 0 | 1500 | 1 | 3162 | 3162 | false | false | false | [Behemoth](https://heroes.thelazy.net/index.php/Behemoth) |
| 7 | 7 | true | 1 | 19 | 19 | 30 | 50 | 300 | 9 | 0 | 3000 | 1 | 6168 | 5397 | false | false | false | [Ancient Behemoth](https://heroes.thelazy.net/index.php/Ancient_Behemoth) |
| 8 | 1 | false | 1 | 3 | 5 | 2 | 3 | 6 | 4 | 0 | 50 | 12 | 56 | 70 | false | false | false | [Gnoll](https://heroes.thelazy.net/index.php/Gnoll) |
| 8 | 1 | true | 1 | 4 | 6 | 2 | 3 | 6 | 5 | 0 | 70 | 12 | 90 | 90 | false | false | false | [Gnoll Marauder](https://heroes.thelazy.net/index.php/Gnoll_Marauder) |
| 8 | 2 | false | 1 | 5 | 6 | 2 | 3 | 14 | 4 | 12 | 110 | 9 | 126 | 115 | false | true | false | [Lizardman](https://heroes.thelazy.net/index.php/Lizardman) |
| 8 | 2 | true | 1 | 6 | 8 | 2 | 5 | 15 | 5 | 24 | 140 | 9 | 156 | 130 | false | true | false | [Lizard Warrior](https://heroes.thelazy.net/index.php/Lizard_Warrior) |
| 8 | 3 | false | 1 | 7 | 9 | 2 | 5 | 20 | 9 | 0 | 220 | 8 | 268 | 215 | true | false | false | [Serpent Fly](https://heroes.thelazy.net/index.php/Serpent_Fly) |
| 8 | 3 | true | 1 | 8 | 10 | 2 | 5 | 20 | 13 | 0 | 240 | 8 | 312 | 250 | true | false | false | [Dragon Fly](https://heroes.thelazy.net/index.php/Dragon_Fly) |
| 8 | 4 | false | 1 | 11 | 11 | 6 | 10 | 35 | 5 | 0 | 325 | 4 | 552 | 506 | false | false | false | [Basilisk](https://heroes.thelazy.net/index.php/Basilisk) |
| 8 | 4 | true | 1 | 12 | 12 | 6 | 10 | 40 | 7 | 0 | 400 | 4 | 714 | 561 | false | false | false | [Greater Basilisk](https://heroes.thelazy.net/index.php/Greater_Basilisk) |
| 8 | 5 | false | 1 | 10 | 14 | 12 | 16 | 70 | 5 | 0 | 525 | 3 | 890 | 890 | false | false | false | [Gorgon](https://heroes.thelazy.net/index.php/Gorgon) |
| 8 | 5 | true | 1 | 11 | 16 | 12 | 16 | 70 | 6 | 0 | 600 | 3 | 1028 | 1028 | false | false | false | [Mighty Gorgon](https://heroes.thelazy.net/index.php/Mighty_Gorgon) |
| 8 | 6 | false | 1 | 14 | 14 | 14 | 18 | 70 | 7 | 0 | 800 | 2 | 1350 | 1050 | true | false | false | [Wyvern](https://heroes.thelazy.net/index.php/Wyvern) |
| 8 | 6 | true | 1 | 14 | 14 | 18 | 22 | 70 | 11 | 0 | 1100 | 2 | 1518 | 1518 | true | false | false | [Wyvern Monarch](https://heroes.thelazy.net/index.php/Wyvern_Monarch) |
| 8 | 7 | false | 1 | 16 | 18 | 25 | 45 | 175 | 5 | 0 | 2200 | 1 | 4120 | 4120 | false | false | true | [Hydra](https://heroes.thelazy.net/index.php/Hydra) |
| 8 | 7 | true | 1 | 18 | 20 | 25 | 45 | 250 | 7 | 0 | 3500 | 1 | 5931 | 5272 | false | false | true | [Chaos Hydra](https://heroes.thelazy.net/index.php/Chaos_Hydra) |
| 9 | 1 | false | 1 | 2 | 2 | 1 | 2 | 3 | 7 | 0 | 25 | 20 | 55 | 40 | true | false | false | [Pixie](https://heroes.thelazy.net/index.php/Pixie) |
| 9 | 1 | true | 1 | 2 | 2 | 1 | 3 | 3 | 9 | 0 | 30 | 20 | 95 | 70 | true | false | true | [Sprite](https://heroes.thelazy.net/index.php/Sprite) |
| 9 | 2 | false | 1 | 9 | 9 | 2 | 8 | 25 | 7 | 0 | 250 | 6 | 356 | 324 | false | false | false | [Air Elemental](https://heroes.thelazy.net/index.php/Air_Elemental) |
| 9 | 2 | true | 1 | 9 | 9 | 2 | 8 | 25 | 8 | 24 | 275 | 6 | 486 | 324 | false | true | false | [Storm Elemental](https://heroes.thelazy.net/index.php/Storm_Elemental) |
| 9 | 3 | false | 1 | 8 | 10 | 3 | 7 | 30 | 5 | 0 | 300 | 6 | 315 | 315 | false | false | false | [Water Elemental](https://heroes.thelazy.net/index.php/Water_Elemental) |
| 9 | 3 | true | 1 | 8 | 10 | 3 | 7 | 30 | 6 | 24 | 375 | 6 | 380 | 315 | false | true | false | [Ice Elemental](https://heroes.thelazy.net/index.php/Ice_Elemental) |
| 9 | 4 | false | 1 | 10 | 8 | 4 | 6 | 35 | 6 | 0 | 350 | 5 | 345 | 345 | false | false | false | [Fire Elemental](https://heroes.thelazy.net/index.php/Fire_Elemental) |
| 9 | 4 | true | 1 | 12 | 8 | 4 | 6 | 35 | 8 | 0 | 400 | 5 | 470 | 360 | true | false | false | [Energy Elemental](https://heroes.thelazy.net/index.php/Energy_Elemental) |
| 9 | 5 | false | 1 | 10 | 10 | 4 | 8 | 40 | 4 | 0 | 400 | 4 | 330 | 415 | false | false | false | [Earth Elemental](https://heroes.thelazy.net/index.php/Earth_Elemental) |
| 9 | 5 | true | 1 | 11 | 11 | 6 | 10 | 40 | 6 | 0 | 500 | 4 | 490 | 490 | false | false | false | [Magma Elemental](https://heroes.thelazy.net/index.php/Magma_Elemental) |
| 9 | 6 | false | 1 | 15 | 13 | 10 | 20 | 75 | 7 | 0 | 750 | 2 | 1669 | 1431 | false | false | true | [Psychic Elemental](https://heroes.thelazy.net/index.php/Psychic_Elemental) |
| 9 | 6 | true | 1 | 15 | 13 | 15 | 25 | 80 | 9 | 0 | 800 | 2 | 2012 | 1724 | false | false | true | [Magic Elemental](https://heroes.thelazy.net/index.php/Magic_Elemental) |
| 9 | 7 | false | 1 | 18 | 18 | 30 | 40 | 150 | 15 | 0 | 1500 | 2 | 4547 | 3248 | true | false | false | [Firebird](https://heroes.thelazy.net/index.php/Firebird) |
| 9 | 7 | true | 1 | 21 | 18 | 30 | 40 | 200 | 21 | 0 | 2000 | 2 | 6721 | 4929 | true | false | false | [Phoenix](https://heroes.thelazy.net/index.php/Phoenix) |
| 0 | 1 | false | 1 | 1 | 1 | 1 | 1 | 1 | 3 | 0 | 10 | 25 | 15 | 15 | false | false | false | [Peasant](https://heroes.thelazy.net/index.php/Peasant) |
| 0 | 1 | false | 2 | 4 | 2 | 1 | 3 | 4 | 5 | 24 | 40 | 15 | 75 | 60 | false | true | false | [Halfling](https://heroes.thelazy.net/index.php/Halfling) |
| 0 | 2 | false | 1 | 6 | 5 | 2 | 3 | 15 | 6 | 0 | 150 | 8 | 145 | 145 | false | false | false | [Boar](https://heroes.thelazy.net/index.php/Boar) |
| 0 | 2 | false | 2 | 8 | 3 | 2 | 4 | 10 | 6 | 0 | 100 | 8 | 135 | 135 | false | false | false | [Rogue](https://heroes.thelazy.net/index.php/Rogue) |
| 0 | 3 | false | 1 | 7 | 7 | 3 | 5 | 30 | 5 | 0 | 300 | 7 | 270 | 270 | false | false | false | [Mummy](https://heroes.thelazy.net/index.php/Mummy) |
| 0 | 3 | false | 2 | 9 | 8 | 2 | 6 | 30 | 7 | 0 | 200 | 7 | 345 | 415 | false | false | false | [Nomad](https://heroes.thelazy.net/index.php/Nomad) |
| 0 | 4 | false | 1 | 12 | 10 | 8 | 10 | 15 | 9 | 32 | 400 | 4 | 585 | 415 | false | true | false | [Sharpshooter](https://heroes.thelazy.net/index.php/Sharpshooter) |
| 0 | 5 | false | 1 | 14 | 7 | 10 | 15 | 40 | 7 | 0 | 500 | 3 | 1024 | 1024 | false | false | false | [Troll](https://heroes.thelazy.net/index.php/Troll) |
| 0 | 5 | false | 2 | 11 | 12 | 8 | 10 | 50 | 5 | 0 | 500 | 3 | 600 | 600 | false | false | false | [Gold Golem](https://heroes.thelazy.net/index.php/Gold_Golem) |
| 0 | 6 | false | 1 | 13 | 12 | 10 | 14 | 60 | 5 | 0 | 750 | 2 | 775 | 775 | false | false | false | [Diamond Golem](https://heroes.thelazy.net/index.php/Diamond_Golem) |
| 0 | 6 | false | 2 | 17 | 12 | 14 | 14 | 30 | 9 | 32 | 750 | 2 | 1210 | 805 | false | true | false | [Enchanter](https://heroes.thelazy.net/index.php/Enchanter) |
| 0 | 7 | false | 1 | 20 | 20 | 20 | 30 | 500 | 15 | 0 | 10000 | 1 | 19580 | 16317 | true | false | false | [Faerie Dragon](https://heroes.thelazy.net/index.php/Faerie_Dragon) |
| 0 | 7 | false | 2 | 30 | 30 | 50 | 50 | 750 | 17 | 0 | 15000 | 1 | 26433 | 24030 | true | false | false | [Rust Dragon](https://heroes.thelazy.net/index.php/Rust_Dragon) |
| 0 | 7 | false | 3 | 40 | 40 | 60 | 75 | 800 | 16 | 0 | 20000 | 1 | 39338 | 30260 | false | false | false | [Crystal Dragon](https://heroes.thelazy.net/index.php/Crystal_Dragon) |
| 0 | 7 | false | 4 | 50 | 50 | 70 | 80 | 1000 | 19 | 0 | 30000 | 1 | 78845 | 56315 | true | false | false | [Azure Dragon](https://heroes.thelazy.net/index.php/Azure_Dragon) |

Other resources (not in `cost`), by key. Each amount comes from the list page linked in its row; the creature link is the same row of the reference table above.

| key | resource | amount | source |
|---|---|---|---|
| `1/7/false/1` | gems | 1 | [Castle list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) — [Angel](https://heroes.thelazy.net/index.php/Angel) |
| `1/7/true/1` | gems | 3 | [Castle list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) — [Archangel](https://heroes.thelazy.net/index.php/Archangel) |
| `2/7/false/1` | crystal | 1 | [Rampart list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) — [Green Dragon](https://heroes.thelazy.net/index.php/Green_Dragon) |
| `2/7/true/1` | crystal | 2 | [Rampart list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) — [Gold Dragon](https://heroes.thelazy.net/index.php/Gold_Dragon) |
| `3/7/false/1` | gems | 1 | [Tower list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) — [Giant](https://heroes.thelazy.net/index.php/Giant) |
| `3/7/true/1` | gems | 2 | [Tower list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) — [Titan](https://heroes.thelazy.net/index.php/Titan) |
| `4/7/false/1` | mercury | 1 | [Inferno list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) — [Devil](https://heroes.thelazy.net/index.php/Devil) |
| `4/7/true/1` | mercury | 2 | [Inferno list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) — [Arch Devil](https://heroes.thelazy.net/index.php/Arch_Devil) |
| `5/7/true/1` | mercury | 1 | [Necropolis list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) — [Ghost Dragon](https://heroes.thelazy.net/index.php/Ghost_Dragon) |
| `6/7/false/1` | sulfur | 1 | [Dungeon list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) — [Red Dragon](https://heroes.thelazy.net/index.php/Red_Dragon) |
| `6/7/true/1` | sulfur | 2 | [Dungeon list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) — [Black Dragon](https://heroes.thelazy.net/index.php/Black_Dragon) |
| `7/7/true/1` | crystal | 1 | [Stronghold list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) — [Ancient Behemoth](https://heroes.thelazy.net/index.php/Ancient_Behemoth) |
| `8/7/true/1` | sulfur | 1 | [Fortress list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) — [Chaos Hydra](https://heroes.thelazy.net/index.php/Chaos_Hydra) |
| `9/7/true/1` | mercury | 1 | [Conflux list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) — [Phoenix](https://heroes.thelazy.net/index.php/Phoenix) |
| `0/7/false/1` | gems | 8 | [Neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) — [Faerie Dragon](https://heroes.thelazy.net/index.php/Faerie_Dragon) |
| `0/7/false/2` | sulfur | 14 | [Neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) — [Rust Dragon](https://heroes.thelazy.net/index.php/Rust_Dragon) |
| `0/7/false/3` | crystal | 10 | [Neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) — [Crystal Dragon](https://heroes.thelazy.net/index.php/Crystal_Dragon) |
| `0/7/false/4` | mercury | 20 | [Neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) — [Azure Dragon](https://heroes.thelazy.net/index.php/Azure_Dragon) |

### Corridor table

Each cell is `min / median / max`. The values are derived from the reference rows of that tier and group by the rules of *Formula → Corridor rule* and *Median rule*. `rows` is the population size. A row maps 1:1 onto `CREATURE_CORRIDORS[tier][group]`.

| tier | group | rows | attack | defense | hp | minDamage | maxDamage | speed | cost | growth | fightValue | aiValue |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | base | 11 | 1 / 4 / 5 | 1 / 3 / 5 | 1 / 5 / 10 | 1 / 1 / 2 | 1 / 3 / 3 | 3 / 4 / 7 | 10 / 50 / 70 | 12 / 15 / 25 | 15 / 60 / 100 | 15 / 59 / 100 |
| 1 | upgraded | 9 | 2 / 5 / 6 | 2 / 4 / 6 | 3 / 6 / 10 | 1 / 1 / 2 | 2 / 3 / 3 | 5 / 5 / 9 | 30 / 65 / 90 | 12 / 14 / 20 | 55 / 84 / 115 | 60 / 85 / 138 |
| 2 | base | 11 | 5 / 6 / 9 | 3 / 5 / 9 | 10 / 14 / 25 | 1 / 2 / 2 | 3 / 4 / 8 | 3 / 6 / 7 | 100 / 120 / 250 | 6 / 8 / 9 | 115 / 140 / 324 | 98 / 138 / 356 |
| 2 | upgraded | 9 | 5 / 7 / 9 | 3 / 6 / 9 | 10 / 15 / 25 | 1 / 2 / 3 | 3 / 4 / 8 | 4 / 6 / 9 | 125 / 150 / 275 | 6 / 8 / 9 | 115 / 174 / 324 | 128 / 203 / 486 |
| 3 | base | 11 | 7 / 8 / 10 | 4 / 7 / 10 | 15 / 25 / 30 | 2 / 3 / 4 | 5 / 5 / 7 | 3 / 5 / 9 | 150 / 200 / 300 | 5 / 7 / 8 | 175 / 270 / 415 | 192 / 270 / 357 |
| 3 | upgraded | 9 | 7 / 9 / 10 | 4 / 8 / 10 | 15 / 22 / 35 | 2 / 3 / 4 | 5 / 5 / 7 | 5 / 7 / 13 | 165 / 240 / 375 | 5 / 7 / 8 | 195 / 252 / 412 | 240 / 367 / 448 |
| 4 | base | 10 | 9 / 10 / 13 | 7 / 9 / 12 | 15 / 32.5 / 40 | 4 / 6 / 8 | 6 / 9 / 12 | 4 / 5 / 9 | 250 / 312.5 / 400 | 4 / 4 / 5 | 345 / 431.5 / 520 | 345 / 517.5 / 585 |
| 4 | upgraded | 9 | 9 / 12 / 13 | 7 / 10 / 12 | 30 / 35 / 60 | 4 / 6 / 7 | 6 / 9 / 12 | 5 / 7 / 12 | 270 / 400 / 500 | 4 / 4 / 5 | 360 / 480 / 672 | 470 / 588 / 783 |
| 5 | base | 11 | 9 / 12 / 14 | 7 / 12 / 14 | 30 / 45 / 70 | 4 / 11 / 13 | 8 / 15 / 20 | 3 / 6 / 7 | 350 / 500 / 600 | 3 / 3 / 4 | 415 / 742 / 1024 | 330 / 835 / 1027 |
| 5 | upgraded | 9 | 9 / 12 / 15 | 10 / 12 / 16 | 30 / 45 / 70 | 6 / 11 / 13 | 10 / 15 / 20 | 4 / 7 / 11 | 425 / 600 / 700 | 3 / 3 / 4 | 490 / 869 / 1071 | 490 / 1028 / 1224 |
| 6 | base | 11 | 13 / 15 / 17 | 12 / 13 / 16 | 30 / 80 / 120 | 10 / 15 / 20 | 14 / 20 / 30 | 5 / 7 / 9 | 750 / 850 / 1200 | 2 / 2 / 2 | 775 / 1413 / 2016 | 775 / 1669 / 2087 |
| 6 | upgraded | 9 | 14 / 16 / 18 | 13 / 14 / 18 | 70 / 90 / 120 | 14 / 16 / 30 | 20 / 24 / 30 | 7 / 9 / 13 | 800 / 1100 / 1600 | 2 / 2 / 2 | 1110 / 1724 / 2840 | 1443 / 2012 / 2840 |
| 7 | base | 13 | 16 / 19 / 50 | 15 / 19 / 50 | 150 / 180 / 1000 | 20 / 40 / 70 | 30 / 50 / 80 | 5 / 11 / 19 | 1500 / 2500 / 30000 | 1 / 1 / 2 | 2420 / 3759 / 56315 | 3162 / 4872 / 78845 |
| 7 | upgraded | 9 | 18 / 24 / 30 | 17 / 24 / 30 | 200 / 250 / 300 | 25 / 30 / 50 | 40 / 50 / 60 | 7 / 15 / 21 | 2000 / 4000 / 5000 | 1 / 1 / 2 | 3228 / 5272 / 6783 | 4696 / 7115 / 8776 |

### Faction strength

`strength = Σ aiValue × growth` over the seven rows of the town and group, derived from the reference rows (*Formula → Faction strength rule*).

| town | base | upgraded |
|---|---|---|
| 1 | 16857 | 23980 |
| 2 | 16767 | 23663 |
| 3 | 16371 | 24063 |
| 4 | 16323 | 21183 |
| 5 | 15594 | 20078 |
| 6 | 16779 | 23060 |
| 7 | 13853 | 19737 |
| 8 | 15648 | 19887 |
| **average of towns 1–8** (`FACTION_STRENGTH_AVERAGE`) | **16024** (128192 / 8) | **21956.375** (175651 / 8) |
| town 9, for information only, not in the average | 20603 | 28872 |

`REFERENCE_FACTION_TOWNS = [1, 2, 3, 4, 5, 6, 7, 8]`.

### Cost per AI value

Derived from all rows of the tier (base and upgraded, towns and neutrals) by *Formula → Cost ratio rule*.

| tier | rows | median of cost / aiValue (unrounded) | `COST_PER_AI_VALUE` |
|---|---|---|---|
| 1 | 20 | 38/55 = 0.6909090909 | 0.6909 |
| 2 | 20 | 548/693 = 0.7907647907 | 0.7908 |
| 3 | 20 | 743/1008 = 0.7371031746 | 0.7371 |
| 4 | 19 | 35/57 = 0.6140350877 | 0.6140 |
| 5 | 20 | 2701/4420 = 0.6110859728 | 0.6111 |
| 6 | 20 | 8374/14609 = 0.5732082962 | 0.5732 |
| 7 | 22 | 2291175/4320547 = 0.5302974368 | 0.5303 |

### Pure-fighter medians

Derived from the rows of the tier with `flying`, `shooter` and `noRetaliation` all `false`, base and upgraded together (*Formula → Pure-fighter rule*).

| tier | rows | sorted attack | median attack | sorted hp | median hp |
|---|---|---|---|---|---|
| 1 | 16 | 1, 2, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6 | 4 | 1, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6, 8, 10, 10, 10 | 6 |
| 2 | 9 | 5, 5, 6, 6, 7, 7, 8, 8, 9 | 7 | 10, 10, 10, 15, 15, 20, 20, 20, 25 | 15 |
| 3 | 6 | 7, 7, 8, 9, 9, 10 | 8.5 | 25, 30, 30, 30, 30, 35 | 30 |
| 4 | 9 | 10, 10, 10, 10, 11, 12, 12, 13, 13 | 11 | 35, 35, 35, 35, 35, 40, 40, 40, 60 | 35 |
| 5 | 12 | 9, 9, 10, 10, 11, 11, 11, 13, 13, 14, 14, 15 | 11 | 40, 40, 40, 45, 45, 50, 50, 50, 55, 65, 70, 70 | 50 |
| 6 | 7 | 13, 15, 15, 15, 16, 16, 18 | 15 | 60, 90, 100, 100, 110, 120, 120 | 100 |
| 7 | 4 | 17, 19, 19, 40 | 19 | 150, 160, 300, 800 | 230 |

### Tier growth

Derived from the `growth` of the nine town base rows of each tier (*Formula → Tier growth rule*).

| tier | sorted growth of towns 1–9 | `TIER_GROWTH` |
|---|---|---|
| 1 | 12, 12, 14, 14, 14, 15, 15, 16, 20 | 14 |
| 2 | 6, 8, 8, 8, 8, 9, 9, 9, 9 | 8 |
| 3 | 5, 6, 6, 7, 7, 7, 7, 7, 8 | 7 |
| 4 | 4, 4, 4, 4, 4, 4, 4, 5, 5 | 4 |
| 5 | 3, 3, 3, 3, 3, 3, 3, 3, 4 | 3 |
| 6 | 2, 2, 2, 2, 2, 2, 2, 2, 2 | 2 |
| 7 | 1, 1, 1, 1, 1, 1, 1, 1, 2 | 1 |

`STRONG_ABILITIES = ["noRetaliation", "attackAllAdjacent", "breathAttack", "doubleAttack", "regeneration", "spellcaster", "binding", "strikeAndReturn", "deathBlow"]` (*Formula → Strong abilities*).

### Neutral section: prototype creatures

The eight prototype creatures stay neutral in stage 0, with `faction: "neutral"` and `upgraded: false`. Each one gets the tier whose base corridor its current stats fit best. The tiebreak order is: the most of the six stats inside the corridor, then the most of `aiValue` / `fightValue` inside, both computed by `weightedValue` with no abilities. The current stats are `our value`, and the computed values are derived by *Formula → Weighted value method*.

| id | current stats att/def/dmg/hp/spd/shots (`our value`) | weightedValue ai / fight | tier | why this tier | inside the tier-corridor? |
|---|---|---|---|---|---|
| `militia` | 4/5/1–3/10/4/0 | 90 / 100 | 1 | 6 of 6 stats and both values inside; at tier 2, attack and both values fall out | yes, but the stat row **equals reference row `1/1/false/1`** — step 7 fails, so the row had to change |
| `archer` | 6/3/2–3/10/4/12 | 128 / 112 | 2 | 6 of 6 stats inside; at tier 1, attack and both values fall out | stats yes; fightValue 112 is below the min 115; the stat row **equals reference row `1/2/false/1`** — step 7 fails |
| `swordsman` | 7/8/3–5/22/5/0 | 237 / 247 | 3 | 6 of 6 stats and both values inside | yes |
| `bandit` | 5/3/1–4/8/6/0 | 107 / 103 | 2 | 5 of 6 stats at both tier 1 and tier 2; aiValue is inside only at tier 2 | no: hp 8 is below the min 10, fightValue 103 is below the min 115 |
| `cultist` | 6/4/2–3/11/5/6 | 152 / 124 | 2 | 6 of 6 stats and both values inside | yes (shooter: hp 11 is below the pure-fighter median 15, so step 6 holds) |
| `sentinel` | 8/12/4–6/40/3/0 | 304 / 379 | 3 | 4 of 6 stats at tiers 3, 4 and 5; only tier 3 has both values inside | no: defense 12 is above the max 10, hp 40 is above the max 30 |
| `marauder` | 6/4/2–3/10/7/0 | 137 / 127 | 2 | 6 of 6 stats and both values inside | yes |
| `warden` | 7/8/3–5/24/5/0 | 249 / 261 | 3 | 6 of 6 stats and both values inside | yes |

Each prototype creature was then adjusted with the design method (cost, growth, the out-of-corridor stats, and the two rows that equal reference rows). The resulting stats and values are in `src/game/content/creatures.ts`, not in this table.

## Tests

The balance test (`src/game/content/balance.test.ts`) transcribes the reference rows into `referenceCreatures.ts`, recomputes the numbers below from them by the rules of *Formula*, and compares them with the config. Every literal below is a derived number. Its inputs and rule are given in *Content tables* and *Formula*. Expected literals:

- Row counts: 141 rows. Each town 1–9 has 14 rows, the neutrals have 15, and the base and upgraded groups hold 78 and 63 rows.
- `CREATURE_CORRIDORS`: every cell of *Corridor table*.
- `TIER_GROWTH = { 1: 14, 2: 8, 3: 7, 4: 4, 5: 3, 6: 2, 7: 1 }`. Tier 7 is `fixed by the user` and is also the value the rule gives.
- `FACTION_STRENGTH_AVERAGE = { base: 16024, upgraded: 21956.375 }`, over `REFERENCE_FACTION_TOWNS = [1, …, 8]`.
- `COST_PER_AI_VALUE = { 1: 0.6909, 2: 0.7908, 3: 0.7371, 4: 0.6140, 5: 0.6111, 6: 0.5732, 7: 0.5303 }`.
- `PURE_FIGHTER_MEDIANS` as in *Pure-fighter medians*.
- Three worked examples for `weightedValue`. The inputs are reference rows, and `exp(s)` is shown so the margin to the rounding point is visible:

| row (link) | inputs att/def/dmg/hp/spd/shots, abilities | AI: s → exp(s) → value (listed) | fight: s → exp(s) → value (listed) |
|---|---|---|---|
| `1/1/false/1` [Pikeman](https://heroes.thelazy.net/index.php/Pikeman) | 4/5/1–3/10/4/0, `[]` | 4.505197 → 90.4861 → **90** (80) | 4.609343 → 100.4182 → **100** (100) |
| `1/2/false/1` [Archer](https://heroes.thelazy.net/index.php/Archer) | 6/3/2–3/10/4/12, `[]` (shooter from shots) | 4.850562 → 127.8121 → **128** (126) | 4.714189 → 111.5183 → **112** (115) |
| `5/4/false/1` [Vampire](https://heroes.thelazy.net/index.php/Vampire) | 10/9/5–8/30/6/0, `["flying", "noRetaliation"]` | 6.279875 → 533.7219 → **534** (555) | 6.170992 → 478.6609 → **479** (518) |

- The two weights of our own: 13/10/6–10/38/6/0 is worth 573 / 566 with `[]`, 700 / 691 with `["doubleStrike"]` and 789 / 779 with `["doubleShot"]` (`example`).
- `VALUE_BY_BATTLES` names exactly the creatures of the table, each with a reason, and each of them really lies off the method; every other creature equals the method within 1.
- Fit error: recomputing over the 141 rows gives a median relative error of 8.70 % (ai) and 7.69 % (fight), and a worst of 55.66 % and 59.62 %. A test may assert median error < 10 % and worst < 60 % (thresholds: `our value`).
- Faction strength for every combination of the directions of stage I in each faction, and the price of the second direction against the first one's.
- Design-method checks on every creature of ours (corridors with the tolerance, cost ratio, growth, pure-fighter rule, stat row differs from all 141 rows). These checks belong to the balance test, using the rules of *Design method*.

## Sources

The study line of T-01 is `Creatures`, `AI_Value`, `Fight_value` and the creature pages by level. The pages below were all opened as raw wiki text (`?action=raw`):

- Creatures (redirects to the list): https://heroes.thelazy.net/index.php/Creatures
- List of creatures: https://heroes.thelazy.net/index.php/List_of_creatures
- AI_Value (redirect): https://heroes.thelazy.net/index.php/AI_Value
- Fight_value (redirect): https://heroes.thelazy.net/index.php/Fight_value
- AI and fight value: https://heroes.thelazy.net/index.php/AI/Fight_Value
- Value table: https://heroes.thelazy.net/index.php/Template:AIFightTable
- Creatures by level (the per-level comparison pages): https://heroes.thelazy.net/index.php/Comparison_of_Level_1_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_2_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_3_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_4_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_5_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_6_Creatures, https://heroes.thelazy.net/index.php/Comparison_of_Level_7_Creatures
- List table header: https://heroes.thelazy.net/index.php/Template:Creature_table
- Town and neutral list pages (the row sources): https://heroes.thelazy.net/index.php/Template:Castle_creature_table, https://heroes.thelazy.net/index.php/Template:Rampart_creature_table, https://heroes.thelazy.net/index.php/Template:Tower_creature_table, https://heroes.thelazy.net/index.php/Template:Inferno_creature_table, https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table, https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table, https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table, https://heroes.thelazy.net/index.php/Template:Fortress_creature_table, https://heroes.thelazy.net/index.php/Template:Conflux_creature_table, https://heroes.thelazy.net/index.php/Template:Neutral_creature_table
- Edition switch: https://heroes.thelazy.net/index.php/Template:Swh
- Single creature pages, opened for the spot checks and the edition reading: https://heroes.thelazy.net/index.php/Pikeman (→ Pikeman_and_Halberdier), https://heroes.thelazy.net/index.php/Hell_Hound (→ Hell_Hound_and_Cerberus), https://heroes.thelazy.net/index.php/Naga (redirect), and the creature data that the creature pages include: https://heroes.thelazy.net/index.php/Template:Creature/Pikeman, https://heroes.thelazy.net/index.php/Template:Creature/Lizardman, https://heroes.thelazy.net/index.php/Template:Creature/Hell_Hound, https://heroes.thelazy.net/index.php/Template:Creature/Vampire_Lord, https://heroes.thelazy.net/index.php/Template:Creature/Earth_Elemental, https://heroes.thelazy.net/index.php/Template:Creature/Psychic_Elemental, https://heroes.thelazy.net/index.php/Template:Creature/Firebird, https://heroes.thelazy.net/index.php/Template:Creature/Azure_Dragon, https://heroes.thelazy.net/index.php/Template:Creature/Naga_Queen, https://heroes.thelazy.net/index.php/Template:Creature/Troll
- Also opened while locating the per-level pages: https://heroes.thelazy.net/index.php/Level_1_creatures (does not exist) and the wiki's search page.
- `PROJECT.md` §9 sources: not used. VCMI documents and data files: not used.
