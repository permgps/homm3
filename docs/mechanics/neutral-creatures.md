# Neutral stacks: disposition, reactions to a hero, growth, size and threat

> Roadmap stage 2 · T-24, T-175…T-177 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how a wandering stack on the adventure map reacts when a hero comes at it — it joins for free, offers to join for gold, runs away or fights — and what decides it: the stack's disposition, the strength of the two armies, the hero's diplomacy and creatures of the same kind in the hero's army. It also fixes the one army-strength estimate both the reaction and the threat shown for a stack use, the weekly growth of wandering stacks, their size when the map is generated, and the encounter dialog by function and in our own design. In the code these are `armyStrength` (`src/game/hero/strength.ts`), `predictNeutralReaction`, `rollNeutralReaction`, `threatLevel` and the commands `acceptJoin`, `declineJoin`, `letFlee` (`src/game/adventure/encounter.ts`), the `MonsterObject` fields, the generator's stacks and the encounter dialog. Every number from the reference game sits next to a link to its wiki page. A derived number names its inputs; a number of our own is marked `our value`, and a test input `example`.

## How the reference game does it

- **What a wandering stack is.** A stack of one creature kind standing on one map tile; it never moves and usually guards a passage or an object. A hero who steps next to it starts a fight ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). Creatures that belong to no town are neutral creatures; in the morale make-up they count as a town of their own ([neutral creature](https://heroes.thelazy.net/index.php/Neutral_creature)).
- **Three ways out of a fight.** When a hero attacks it, the stack may offer to join the hero for free, offer to join for gold, or run away. The hero may turn any of these down and fight ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **Mood (the disposition).** Every stack has a mood value M set by the map maker as a disposition: compliant **−4**; friendly **1–7**; aggressive **1–10**; hostile **4–10**; savage **10**. A range means a random value in that range. Aggressive is the default; stacks of the random map generator get **4–10** ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **Charisma.** C = St + D + Sy ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)):
  - St, the strength factor, from k = hero army strength ÷ stack strength: **11** when k ≥ **7**; **2 × (k − 1)** rounded down when **1** ≤ k < 7; **−1** when **0.5** ≤ k < 1; **−2** when **0.333** ≤ k < 0.5; **−3** below 0.333;
  - D, the diplomacy factor: **1** without the diplomacy skill, **2**, **3**, **4** at its basic, advanced and expert levels ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature), [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy));
  - Sy, sympathy: **0** with no creature of the stack's kind in the hero's army, **1** with at least one, **2** when they are more than **50 %** of the hero's creatures; the base creature and its upgrade count as one kind ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **The decision.** C < M: the stack fights. Otherwise it avoids the fight: it joins when Sy + D ≥ M, offers to join for gold when Sy + D + **2** ≥ M, and runs away when Sy + D + 2 < M ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **Army strength.** A stack's strength is the sum of the AI values of its creatures; a hero's army strength is that sum times the hero factor H = √((1 + **0.05** × attack) × (1 + **0.05** × defense)) of the hero's attack and defense skills ([AI value, army strength](https://heroes.thelazy.net/index.php/AI/Fight_Value), [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). A forum analysis of the game's code rounds the product down ([diplomacy internals](http://heroescommunity.com/viewthread.php3?TID=28341)).
- **The price of joining for gold.** The hero must be able to buy all of them, and no resource but gold is asked ([diplomacy internals](http://heroescommunity.com/viewthread.php3?TID=28341)): the price is the stack's count times the creature's gold recruit cost. The diplomacy skill raises the chances to join or to flee and lowers the price of surrender by **20 %**, **40 %**, **60 %** ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)); the pages read name no effect of it on the joining price.
- **Flags.** A stack may be set never to flee; it can still offer to join ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **After a refused offer.** A stack whose offer is turned down tries to run away, but fights when C = M ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **Growth.** A wandering stack grows by **10 %** on the first day of every week except week **1**, never above **4000** (first release) or **9999** (this edition and the one before it); the fraction is kept and rounded down when the stack is met ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)).
- **Size when generated.** A map maker may leave the count open: it is then drawn per creature kind between **1** and **99**. The random map generator matches the stack's value with the value of what it guards ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). Map dwellings of tiers **5–7** are guarded by their creature, **three** weeks of its growth ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Where new stacks come from.** After the start new wandering stacks come only with a month of a creature: a month is special with 40 % chance, and then every free tile but water has a chance of 0.5 % to get a stack of the month's creature; the dwellings of the towns hold twice as many of it that week ([growth](https://heroes.thelazy.net/index.php/Growth), *Special Weeks & Months*). Their mood is drawn from 1–10, not the generator's 4–10 ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). A month has four weeks ([time](https://heroes.thelazy.net/index.php/Time)), so in most months nothing new appears. The page gives no distance to towns and no limit to their number.
- **What the player sees.** Information on a stack gives its creature and a vague size word, not the exact count (the existing `STACK_SIZE_TIERS` words, `docs/mechanics/core-numbers.md`). The pages read show no threat rating in this edition.

## Edge cases

- **Compliant stacks always join.** M = −4, and the lowest charisma is −3 + 1 + 0 = −2 ≥ −4, so C ≥ M and Sy + D ≥ 1 ≥ M (derived from the [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) tables).
- **Savage stacks never join.** M = 10, and Sy + D is at most 2 + 4 = 6, so a savage stack either fights or, when C ≥ 10, runs away (derived, same page).
- **Never flees.** Where the rule says "run away", such a stack fights (same page); it may still join or offer to join.
- **Ratio edges.** Each band includes its lower edge: k = 7 gives 11, k = 1 gives 0, k = 0.5 gives −1, k = 0.333 gives −2. The forum analysis reads 0.333 as 333/1000, not one third ([diplomacy internals](http://heroescommunity.com/viewthread.php3?TID=28341)).
- **A hero with no creatures** has strength 0, so k = 0 and St = −3. A stack of strength 0 (`our value`: a creature without an AI value) gives k = ∞ and St = 11.
- **The forum analysis differs from the wiki** in two places: its diplomacy level runs 0–3 inside the charisma, and its gold check is Sy + 2 × level + 1 ≥ M ([diplomacy internals](http://heroescommunity.com/viewthread.php3?TID=28341)). The wiki's rule is the reference here; the forum is used only for the rounding and the price.
- **When the mood is drawn.** The wiki says the mood range is drawn at the start of a game, and in its table note at the start of the battle ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). We draw it once per hero and day (*What we change and why*).
- **Several stacks next to the hero.** Only one fight happens, chosen by a fixed tile order ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). Our occupancy keeps one guarding stack per tile, so the encounter names one stack.
- **No gold.** A player who cannot pay may turn the offer down (and fight) or leave.
- **Easiest difficulty.** Diplomacy acts one level higher there, and no skill acts as basic ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)). Difficulty comes in stage 8; not adopted now.
- **Upgraded stack in battle and the number of battle stacks.** In battle a non-upgraded wandering stack may field one upgraded stack, and it splits into fewer stacks the stronger the hero is; a one-kind army also has +1 morale unless the creature ignores morale ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). These are battle-setup and morale rules, not reactions: this brief does not adopt them (the existing `NEUTRAL_SPLIT` and the morale brief stay as they are).
- **Weeks, not days.** Growth happens only on the first day of a week (`state.day % 7 == 0` in our calendar), never in week 1.

## Reference edition vs later edition

- The later edition's random-map templates let stacks join only for gold, and only half of the stack for the price of the whole ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)). Not adopted.
- The later edition adds two map-maker flags: join only for money, and a partial join for the full price ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). Not adopted.
- Growth cap: 4000 in the first release, 9999 since the second ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)). We take 9999.
- Reactions, mood ranges, strength factor, diplomacy and sympathy: no other known differences on the pages read.

## What we adopt

Boundary: the dispositions with their mood ranges, the charisma formula with its strength, diplomacy and sympathy factors, the decision rule, the army-strength formula with its hero factor, the joining price rule, the never-flee flag and weekly growth with its cap are game rules and numbers adopted as facts. No text, picture or proper name of the reference game is copied: the descriptions and the dialog texts are ours, the dispositions have plain English ids and the pages are cited by link.

- **Dispositions** `compliant`, `friendly`, `aggressive`, `hostile`, `savage` with the mood ranges above (`NEUTRAL_DISPOSITIONS` in `core/types.ts`, `NEUTRAL_MOOD_RANGE`). A stack nothing else decides is `aggressive`, the reference default (`DEFAULT_NEUTRAL_DISPOSITION`; the test fixture `addMonster` uses it).
- **Reaction** by the decision rule, with every mood of the range equally likely: the chance of a reaction is the share of mood values that give it. A `neverFlees` stack fights where it would run away.
- **Army strength** Σ aiValue × count, times H for a leading hero, rounded down — the one estimate of the core (`armyStrength`), also for the threat and the adventure AI.
- **A part joins** ([creature-growth-paths](creature-growth-paths.md), from 2026-12-29): a pack of stage I or later weighs, and as many join as the hero's Authority allows; the rest leave, and the offer names both numbers. When not one may join, there is no offer and the pack fights. A base pack weighs nothing and joins whole.
- **Joining price** = the number that joins × gold cost of the creature (`NEUTRAL_JOIN_GOLD_SHARE` = 1, the whole price); diplomacy does not change it.
- **Growth** of 10 % a week from week 2, rounded down, capped at 9999, none for a stack marked `noGrowth`.
- **The encounter** offers what the reaction allows: join — accept or turn down; join for gold — pay or turn down; flee — let go or fight; fight — fight. Turning an offer down leads to a battle; leaving needs no decision.

## What we change and why

- **The mood is drawn once per hero and day**, from the game's RNG, when the hero steps onto or next to the stack, and stored on the stack (`pendingReaction`) until resolved or until the day ends. The same hero meets the same answer all day; another hero, or the next day, draws again. The reference fixes the mood once; we keep the stack's data to its disposition so the saved state stays small and the prediction shown to the player (`predictNeutralReaction`) is an honest chance, not a hidden fixed value.
- **A refused offer leads straight to the battle.** The reference lets the stack try to run away after a refusal (unless C = M). One dialog per encounter is simpler on a phone; the player who wants the stack gone without a fight can leave it.
- **Weekly growth rounds down every week.** `MonsterObject.count` is an integer, so the fraction the reference keeps is dropped each week; stacks under 10 do not grow. The rate (10 %) and the cap (9999) are the same as in `core-numbers.md`; there is no difference in the rate, and this brief is the one the growth code cites (`NEUTRAL_WEEKLY_GROWTH`, `NEUTRAL_MAX_COUNT`).
- **Generated stack sizes by tier.** Our generator has no object values to match yet. A generated stack holds its tier's weekly growth (`TIER_GROWTH`, [creature balance](creature-balance.md)) times a number of weeks drawn from **1–2** (`our value`) times the spot's guard strength **1–3** (the generator's existing strength, `our value`): tier 1 (14 a week) gives 14–28 at strength 1 and 42–84 at strength 3; tier 3 (7 a week) gives 7–14 and 21–42. The reference's dwelling guards hold three weeks of growth ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)), the upper end of our strength-3 range. This replaces the stage-0 budget formula (`NEUTRAL_BUDGET_SCALE`, removed).
- **Generated dispositions** are drawn from `GENERATED_DISPOSITION_WEIGHTS`, which gives all weight to `hostile`, the reference generator's 4–10 range. The table lets a later map generator (stage 7) mix dispositions by zone without a code change.
- **`neverFlees` and `noGrowth`** are optional flags of a stack. The guards of mines are `savage` and `neverFlees`, so they always fight ([map-generator](map-generator.md#guards-of-mines)); nothing sets `noGrowth` now.
- **New stacks come every week, not with a month of a creature** (*New packs*): the user wants battles for the experience of the stacks all through the game, and a chance of 40 % once in four weeks, of one creature only, does not give them. Ours are a fixed number a week, of any creature, stronger the later they come and the further they stand from a town, with a limit for the map. Towns get no extra growth from them.
- **Threat bands are ours.** The reference edition shows only a size word. The threat line on a long-press compares stack strength with the selected hero's army strength in six bands; their edges are the strength-factor edges turned around (stack ÷ hero = 1/7, 1/2, 1, 2, 3, from k = 7, 2, 1, 0.5 and 0.333 ≈ 1/3 of the [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) table; k = 2 is where St = 2). This is how the user's «размер по силе героя» is read, which departs from the letter of those words: the stack's generated size is by tier, and its size relative to the hero is the threat shown.
- **Sympathy across upgrades** uses `CreatureDef.line`: all creatures of a line are one kind.
- **Not adopted here:** the easy-difficulty diplomacy bonus (stage 8 decides), the battle-side rules of *Edge cases* (upgraded stack, number of battle stacks, one-kind morale), and the later edition's joining rules.
- **Prototype creatures as neutrals.** The eight prototype creatures and `boneWarrior` are the neutral line-up of this stage (`NEUTRAL_CREATURES`, all with `faction: "neutral"`); each carries one or two stage-2 abilities of `creature-abilities.md` chosen for its role (*Content tables*). None of them is weighted by the value method (flying, shooter, no retaliation are the only weighted abilities, and the shooters already had `shooter`), so no stored `aiValue`, `fightValue` or cost changes.

No part of this brief was stopped.

### New packs

At the start of every week but the first, after the old stacks have grown and the guards of ownerless mines have come back ([map-generator](map-generator.md#guards-of-mines)), new wandering stacks appear (`spawnWeeklyPacks`, `src/game/adventure/weeklyPacks.ts`; all numbers `our value`):

| Map | New a week | None while the map holds |
|---|---|---|
| S | 16 | 80 stacks |
| M | 40 | 200 stacks |
| L | 72 | 370 stacks |

These are the numbers of the default density of a map, «Обычно». The other four levels a new game can choose have their own, from half of these to one and a half times ([map-generator](map-generator.md#density-of-the-map)).

- Every stack of the map counts for the limit, the guards too: with 79 on S one more comes.
- **Place:** a free land tile that a hero can walk to from a town, at least 4 tiles (the greater of the two coordinate differences) from every town, not beside a hero, an object or another stack, and 4 tiles from the other new ones. Woods and rocks are no objects here: a stack may stand in a passage, because it can be beaten. When fewer places fit, fewer come.
- **Strength:** (800 + slope × (distance to the nearest town − 4)) × 1.35 for every week after the second. The slope is 250 on S and is divided by how much longer the side of the map is: 125 on M, 83 on L.
- **Creatures** by the guard rule of [map-artifacts](map-artifacts.md#formula), from all seven levels: a map does not keep its zones, so there is no band of levels, and the count rule alone leaves out what is too strong or too weak. The generator and the near stacks draw basic and upgraded creatures only (stages 0 and I); the later stages come only in stacks at least 10 tiles from a town on S (20 on M, 30 on L) and not before week 5.
- **Disposition** is drawn as the generator does. They never move and never attack by themselves.
- Tiles, creatures and counts come from the game's own random state, last of all that the week draws, so the rest of the week is what it would be without them.
- The window of the new week says that new monsters came. Those on explored land are seen at once, the others stay in the fog.
- The card of a stack says besides the threat whether a victory brings the hero's stacks experience: not when the stack is below a quarter of the army's strength ([stack-experience](stack-experience.md)). The core answers by the same rule (`packExperience`).
- The regions mode has no open map: no stacks, no guards and no message there.

## Formula

### Army strength

```
armyStrength(state, army, heroId):
    S = Σ CREATURES[slot.creature].aiValue × slot.count   over slots with count > 0
    if heroId is null: return S
    A = max(0, attack total of the hero), D = max(0, defense total)        // total(heroBonuses, type, ctx side "own")
    H = sqrt((1 + ARMY_STRENGTH_SKILL_STEP × A) × (1 + ARMY_STRENGTH_SKILL_STEP × D))
    return floor(S × H)
```

### Reaction

```
strengthFactor(k):
    k ≥ NEUTRAL_STRENGTH_CAP_RATIO (7)     → NEUTRAL_STRENGTH_CAP (11)
    k ≥ 1                                  → floor(NEUTRAL_STRENGTH_SLOPE (2) × (k − 1))
    first band of NEUTRAL_STRENGTH_BANDS with k ≥ minRatio → its factor   // 0.5 → −1, 0.333 → −2
    otherwise                              → NEUTRAL_STRENGTH_FLOOR (−3)

predictNeutralReaction(state, hero, monster):
    if monster.pendingReaction is for this hero and state.day: return [{ that reaction, chance 1 }]
    k   = armyStrength(hero army, hero) / armyStrength([monster stack], null)       // ∞ when the stack is 0
    D   = NEUTRAL_DIPLOMACY_BASE (1) + total(heroBonuses, "neutralJoin")            // skill level 0…3
    Sy  = 0 | NEUTRAL_SYMPATHY_SOME (1) | NEUTRAL_SYMPATHY_MOST (2)                 // same kind: > MOST_SHARE (0.5) of the creatures
    C   = strengthFactor(k) + D + Sy
    for each mood M in NEUTRAL_MOOD_RANGE[disposition] (both ends):
        C < M                                        → fight
        Sy + D ≥ M                                   → join
        Sy + D + NEUTRAL_JOIN_FOR_GOLD_MARGIN (2) ≥ M → joinForGold(cost)
        otherwise                                    → neverFlees ? fight : flee
    chance of a reaction = (moods giving it) / (moods in the range); order join, joinForGold, flee, fight

rollNeutralReaction(state, hero, monster):          // only from the hero's step
    stored for this hero today → return it (no draw)
    outcomes = predictNeutralReaction(...)
    one outcome → it (no draw); else r = rollState(state), walk the cumulative chances
    monster.pendingReaction = { heroId, day: state.day, reaction }
```

The answer (`acceptJoin`, `declineJoin`, `letFlee`) needs the hero where it met the stack (`metStack`): beside it, or beside a mine not its player's own that the stack holds from beyond the entrance ([map-generator](map-generator.md#guards-of-mines)).

### Join price

```
joins = the most of monster.count that the hero's Authority allows; 0 → fight in place of join and joinForGold
cost = floor(joins × CREATURES[monster.creature].cost.gold × NEUTRAL_JOIN_GOLD_SHARE (1))
```

### Threat

```
ratio = armyStrength([monster stack], null) / armyStrength(hero army, hero)    // ∞ for a hero of strength 0
threatLevel = number of THREAT_BANDS thresholds ≤ ratio                         // 0 … 5
THREAT_BANDS = [1/7, 1/2, 1, 2, 3]                                              // our value, see What we change and why
```

### Weekly growth

```
on the first day of a week (state.day % DAYS_PER_WEEK == 0), week 1 excluded:
    for each monster with !noGrowth and count < NEUTRAL_MAX_COUNT (9999):
        count = min(NEUTRAL_MAX_COUNT, floor(count × (1 + NEUTRAL_WEEKLY_GROWTH (0.1))))
```

### New packs of a week

```
on the first day of week w ≥ 2 (1 is the first), after growth and the guards of mines:
    { weeklyPacks, maxPacks } = MAP_DENSITY[density of the game]
    n        = min(weeklyPacks[size], maxPacks[size] − stacks on the map)
    n times, while a place fits:
        at       = pick(places)                                   // rollState
        d        = tiles to the nearest town
        strength = (WEEKLY_PACK_STRENGTH + WEEKLY_PACK_SLOPE[size] × (d − WEEKLY_PACK_DISTANCE)) × WEEKLY_PACK_WEEK_FACTOR^(w − 2)
        stages   = d ≥ FAR_FROM_TOWN[size] and w ≥ LATE_STAGE_WEEK ? all : 0 and I
        stack    = guardArmy(strength, levels 1–7, stages), disposition drawn
```

### Stack size

```
generated stack at a spot of guard strength s (1…3):
    creature    = one of NEUTRAL_CREATURES (generator RNG)
    perWeek     = TIER_GROWTH[creature tier] × s
    count       = randInt(perWeek × NEUTRAL_STACK_WEEKS[0] (1), perWeek × NEUTRAL_STACK_WEEKS[1] (2))
    disposition = weighted draw from GENERATED_DISPOSITION_WEIGHTS (all weight on hostile)
    pendingReaction = null; neverFlees and noGrowth unset
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `NEUTRAL_MOOD_RANGE` | compliant [−4, −4], friendly [1, 7], aggressive [1, 10], hostile [4, 10], savage [10, 10] | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `DEFAULT_NEUTRAL_DISPOSITION` | `aggressive` | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) (default level) |
| `GENERATED_DISPOSITION_WEIGHTS` | hostile 1, the others 0 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) (generator range 4–10) |
| `NEUTRAL_STRENGTH_CAP_RATIO`, `NEUTRAL_STRENGTH_CAP` | 7, 11 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_STRENGTH_SLOPE` | 2 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_STRENGTH_BANDS` | [{0.5, −1}, {0.333, −2}] | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_STRENGTH_FLOOR` | −3 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_DIPLOMACY_BASE` | 1 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) (D = 1…4) |
| `NEUTRAL_SYMPATHY_SOME`, `NEUTRAL_SYMPATHY_MOST`, `NEUTRAL_SYMPATHY_MOST_SHARE` | 1, 2, 0.5 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_JOIN_FOR_GOLD_MARGIN` | 2 | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_JOIN_GOLD_SHARE` | 1 | [diplomacy internals](http://heroescommunity.com/viewthread.php3?TID=28341) |
| `ARMY_STRENGTH_SKILL_STEP` | 0.05 | [AI value, army strength](https://heroes.thelazy.net/index.php/AI/Fight_Value) |
| `THREAT_BANDS` | [1/7, 1/2, 1, 2, 3] | `our value`, derived above |
| `NEUTRAL_WEEKLY_GROWTH` | 0.1 (unchanged; comment now cites this brief) | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_MAX_COUNT` | 9999 (unchanged; comment now cites this brief) | [wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature) |
| `NEUTRAL_STACK_WEEKS` | [1, 2] | `our value` |
| `MAP_DENSITY[…].weeklyPacks` | at the default level S 16, M 40, L 72 | `our value`, *New packs*; the other levels in [map-generator](map-generator.md#density-of-the-map) |
| `MAP_DENSITY[…].maxPacks` | at the default level S 80, M 200, L 370 | `our value` |
| `WEEKLY_PACK_DISTANCE` | 4 | `our value` |
| `WEEKLY_PACK_STRENGTH`, `WEEKLY_PACK_SLOPE` | 800; S 250, M 125, L 83 | `our value`; 250 × 36 ÷ 72 and ÷ 108 |
| `WEEKLY_PACK_WEEK_FACTOR` | 1.35 | `our value` |
| `FAR_FROM_TOWN` | S 10, M 20, L 30 | `our value` |
| `LATE_STAGE_WEEK` | 5; the highest stage is the last of `STAGES` ([creature-growth-paths](creature-growth-paths.md)) | `our value` |
| `NEUTRAL_BUDGET_SCALE` | removed | replaced by the stack size rule |

## Content tables

- `NEUTRAL_DISPOSITIONS` (`src/game/core/types.ts`): the five ids above, a closed vocabulary of persisted state.
- `MonsterObject` (`core/types.ts`, persisted under `SAVE_VERSION` 5): `disposition`, `neverFlees?`, `noGrowth?`, `pendingReaction: { heroId; day; reaction } | null`.
- `NEUTRAL_CREATURES` (`src/game/content/creatures.ts`): every creature with `faction: "neutral"` — the eight prototype creatures and `boneWarrior`. Their abilities (stage-2 ids of [creature-abilities.md](creature-abilities.md#coverage)):

| Creature | Tier | Abilities | Role |
|---|---|---|---|
| `militia` | 1 | `chargeImmunity` | pikemen who stop a charge |
| `archer` | 2 | `shooter` (held since stage 0) | plain bowmen |
| `swordsman` | 3 | `retaliations` (count 2) | drilled fighters who parry twice a round |
| `bandit` | 2 | `strikeAndReturn` | hit and run |
| `cultist` | 2 | `shooter`, `noMeleePenalty` | a caster as good hand to hand as at range |
| `sentinel` | 3 | `nonLiving`, `fearless` | a stone guard |
| `marauder` | 2 | `chargeBonus` | a mounted raider |
| `warden` | 3 | `regeneration` | a grove keeper whose wounds close |
| `boneWarrior` | 1 | `undead` (held since stage 1) | raised dead |

## Tests

Module tests in `src/game/adventure/neutrals.test.ts`, `src/game/hero/strength.test.ts` and `src/game/content/neutrals.test.ts`; flows in `src/game/commands.test.ts`. Hand-made worlds: a hero with attack 0 and defense 0 (H = 1, `example`), militia (aiValue 85) and a stack of 10 bandits (aiValue 123, strength 1230, gold cost 95; `example` inputs from `creatures.ts`).

- **Army strength:** 10 militia + 2 swordsmen, no hero → 85 × 10 + 237 × 2 = **1324**; 10 militia with a hero of attack 2 and defense 2 → floor(850 × 1.1) = **935**; with attack 4, defense 0 → floor(850 × √1.2) = **931** (`example`).
- **Reaction table** (no diplomacy, no sympathy; ratio k from the militia count):
  - aggressive, 102 militia (k ≈ 7.05, St 11): join **0.1**, joinForGold **0.2** (cost **950**), flee **0.7**;
  - aggressive, 29 militia (k ≈ 2.0, St 2): join **0.1**, joinForGold **0.2**, fight **0.7**;
  - aggressive, 10 militia (k ≈ 0.69, St −1): fight **1**;
  - aggressive, 5 militia (k ≈ 0.35, St −2) and 4 militia (k ≈ 0.28, St −3): fight **1**;
  - hostile, 102 militia: flee **1**; hostile, 44 militia (k ≈ 3.04, St 4): flee **2/7**, fight **5/7**;
  - friendly, 102 militia: join **1/7**, joinForGold **2/7**, flee **4/7**;
  - compliant, 4 militia: join **1**; savage, 102 militia: flee **1**; savage, 29 militia: fight **1**;
  - hostile with `neverFlees`, 102 militia: fight **1**.
- **Diplomacy** (aggressive, 102 militia): basic → join **0.2**, joinForGold **0.2**, flee **0.6**; advanced → **0.3**, **0.2**, **0.5**; expert → **0.4**, **0.2**, **0.4**; the price stays **950** at every level.
- **Sympathy:** 60 bandits against 10 bandits (k = 6, St 10, Sy 2), aggressive → join **0.3**, joinForGold **0.2**, flee **0.5**.
- **Same hero, same day** reuses the stored reaction without a draw (`rngState` unchanged); another hero or the next day draws again; every drawn reaction is one of the predicted ones; prediction and threat leave the state unchanged.
- **Met beyond a mine** (`src/game/monsters.test.ts`): a stack two tiles from the hero with a mine that is not the player's own between them can be answered; without such a mine it is refused (`invalid`).
- **Commands:** a free join merges into a stack of the same creature or takes the next cell; a paid join charges the price; paying without the gold is refused (`resources`) and a full army without that creature is refused (`rule`), both leaving the state unchanged; a command the stored reaction does not allow, or one for another hero, is refused (`invalid`); letting a stack flee removes it without a battle; the hero may walk away after an encounter; a pack too heavy for the hero joins in part, at the price of that part, and fights when nobody may join (`src/game/authorityPlaces.test.ts`).
- **Battles:** a battle runs with no stored reaction and with today's reaction of the same hero; it is refused while the stack holds today's reaction of another hero; starting it clears the stored reaction.
- **Weekly growth:** 20 → **22** at the start of week 2; 5 → **5**; a `noGrowth` stack of 20 stays **20**.
- **Threat:** 1 militia against 102 (ratio ≈ 0.0098) → **0**; equal armies (ratio 1) → **3**; 10 bandits against 1 militia (ratio ≈ 14.5) → **5**.
- **New packs** (`src/game/adventure/weeklyPacks.test.ts`): the number a week and the limit on each size and at each density; the place rules on generated maps, some of whose mines are owned and some bare, with every tile that could be reached before still reached; strength **800** at 4 tiles in week 2 on S, **3105** at 10 tiles in week 3, on M **3280.5** at 12 tiles in week 4; the old stacks grow and the new do not; the same game gives the same stacks, also through a save in the middle; none in the regions mode.
- **Experience told before the battle:** 12 militia (1020) against 3 (255) → yes, against 2 (170) → no.
- **Generation:** two seeds; every generated stack has a disposition of `NEUTRAL_DISPOSITIONS` and no stored reaction.
- **Content:** the eight prototype ids are neutral, with a tier and 1–2 abilities of the stage-2 library; no `CreatureDef` has a `neutral` field; `NEUTRAL_CREATURES` equals the neutral ids and includes `boneWarrior`.

### Bench

`npm run sim -- games --n 160 --seed 1` (S maps, two computer players, 112 days). The figure "battles with neutrals per player and week" (`src/game/bench/neutrals.ts`) counts the battles of players' heroes with any wandering stack or guard of a mine on days 14 to 56, not those with garrisons, guards of dwellings and artifacts or rivals, and divides them by the weeks of the players still in the game. The limits: 1.8 to 2.5 battles, and games without a winner by day 112 at most 5 points above the game before these stacks, so 17.5 %. **Both limits are met.** With 160 games the share is known to about ±4 points, less where it is small.

| Game | Without a winner | Battles |
|---|---|---|
| before the stacks and the guards | 12.50 % | 0.32 |
| the new stacks and guards, the gold mine's guard 11750 | 33.13 % | 0.85 |
| the same with the creatures as they are now | 28.13 % | 0.98 |
| the gold mine's guard 4500, and a computer hero leaves a threatened town for a sure victory of the same day | 3.13 % | 1.01 |
| **as built**: the computer develops its stacks, 16 new stacks a week and 80 on the map, 20 and 40 points of experience a battle | **8.13 %** | **2.17** |

"As built" is the map of before the setting of density. The default density of today has the same packs and twice the treasure groups: 5.63 % without a winner and 2.01 battles, both within the limits ([map-generator](map-generator.md#density-of-the-map), [battle-zones](battle-zones.md#the-limits-on-the-finished-version)).

Two things kept games open. A mine is not taken past its guard, and the guard of the gold mine, 11750, was too strong for weeks: before, a computer hero walked past it and owned the mine on day 7 in three games of four; with the rule nobody owned it on day 14, and the early gold that decides many games was gone. And the strongest hero of each side stood at a town that a rival could reach within a day, even when the rival's last town lay open beside it. The first is answered by the smaller guard ([map-generator](map-generator.md#what-we-change-and-why)), the second by the rule of [adventure-ai](adventure-ai.md#leaving-a-town-for-a-victory).

Tried at first, with the gold mine's guard at 11750 and the heroes staying (the runs that only compare were made while the code still had small changes):

| Game | Without a winner | Battles |
|---|---|---|
| half the strength (400, slope 125) | 27.50 % | 0.96 |
| half the number (2 a week) | 28.75 % | 0.65 |
| no new stacks at all | 32.50 % | 0.32 |
| half the strength, least guards of mines 300 at home and in between | 31.25 % | 0.75 |
| no new stacks and no new guards, only the rule that a guard holds its mine | 31.88 % | 0.21 |

**The number of stacks.** 4 a week and 30 on the map gave 1.01 battles, and neither fewer nor weaker ones more. When the computer player began to develop its stacks, their number was raised, the first measure for the pace of growth: 14 a week gave 2.16 battles, 1.92 with the greater experience of a battle, 16 with the same give 2.17 ([creature-growth-paths](creature-growth-paths.md#pace-and-balance-of-growth)). M and L keep the ratio to S that they had; they are not measured. The strength (800, slope 250) stays.

## Reference layout (by function)

The reference game's encounter with a wandering stack, studied by function only (no picture kept, nothing copied):

- **When it shows.** Only when the stack does not simply fight: a stack that fights starts the battle at once, with no dialog. A stack that wants to join, join for gold or run away shows a small modal message over the adventure map.
- **Areas.** One message box: a short line of text in the middle (what the stack offers, with the gold price for a paid join), a picture of the creature, and a row of two answer buttons at the bottom — accept and refuse. There is no title bar and no other control; the map behind cannot be used while it is open.
- **How the player acts.** One click on accept (join, pay, or let them go) or on refuse (fight). A refused join or paid join may be followed by a second message when the stack then runs away. The keyboard confirms or cancels.
- **Information on a stack.** A right click held on a stack shows a small pop-up with the creature's picture and a vague size word; it closes when the button is released. No threat rating, no count.
- **Animation.** None in the dialog: the creature picture is still; the map's own animations keep running behind it.

## Our design

Boundary: we keep the function of the reference dialog — the stack's offer stated in one line and one answer per choice — and draw it with our own interface pieces and texts; no picture, layout detail or wording of the reference is reused.

- **Always a dialog.** Our game shows the dialog for every reaction, the fight included, because a phone has no hover to warn of a fight and the player may want to back off: the existing encounter dialog (`DialogView` in `src/ui/Overlays.tsx`, opened by `ask(...)` from the adventure presenter) with the stained-wood background, gilt frame and bronze buttons of the other dialogs.
- **Content.** Title by reaction («Добровольцы», «Наёмники», «Отряд уходит», «Нападение!»), the battle or hero icon, one paragraph naming the creature with its size word and approximate count and what it offers (the price for a paid join; when the treasury is short, a second line says how much gold there is and the pay button is left out).
- **Buttons** (texts in `ru.events`): join — «Принять», «Отказаться», «Отступить»; join for gold — «Заплатить N», «Отказаться», «Отступить»; flee — «Отпустить», «В бой», «Быстрый бой», «Отступить»; fight — «В бой», «Быстрый бой», «Отступить». «Отказаться» starts the battle; «Отступить» closes the dialog and sends nothing. The first button is the primary one.
- **`desktop`:** the dialog is 440 px wide in the middle of the screen; the buttons sit in one row and wrap to a second when the labels do not fit; every button is at least 44 × 44 px.
- **`compact-landscape`:** the frame is thinner (12 px), the dialog takes at most the screen height minus the safe areas and scrolls inside; buttons wrap to as many rows as needed, each at least 44 px tall.
- **`portrait`:** the dialog is 92 % of the screen width; under 480 px each button stretches to fill its row, so the four flee buttons make two rows of two; everything is reachable by tap.
- **Threat on a long-press.** A long-press (about 0.5 s) on a stack, or a right click on desktop, opens the existing information card; with a hero of the player selected it adds one line from `ru.info.threat` by `threatLevel`. Without a selected hero the card has no threat line; the hover status line is unchanged.
- **Animation.** The dialog fades and scales in like every dialog; nothing else moves.

## Sources

Study line of T-24: `Neutral_creatures` / `Wandering_monsters`, `Diplomacy`, the encounter and join dialog by function.

- https://heroes.thelazy.net/index.php/Neutral_creatures — a redirect to the page below.
- https://heroes.thelazy.net/index.php/Neutral_creature — what a neutral creature is; it counts as its own town in the morale make-up.
- https://heroes.thelazy.net/index.php/Wandering_monsters — a redirect to the page below.
- https://heroes.thelazy.net/index.php/Wandering_creature — growth, generation, join / negotiate / flee, mood ranges, charisma, strength, diplomacy and sympathy tables, the decision rule, flags, refused offers, the battle-stack table.
- https://heroes.thelazy.net/index.php/Diplomacy — what the skill improves, surrender price, easy difficulty, later-edition joining rules.
- https://heroes.thelazy.net/index.php/AI/Fight_Value — army strength (the `AI_value` and `Army_strength` names redirect here).
- https://heroes.thelazy.net/index.php/Creature_dwelling — guards of tier 5–7 dwellings.
- https://heroes.thelazy.net/index.php/Growth — special weeks and months, the stacks a month of a creature brings, weekly growth of stacks (read 2026-12-29).
- https://heroes.thelazy.net/index.php/Time — the length of a month (read 2026-12-29).
- http://heroescommunity.com/viewthread.php3?TID=28341 — the forum analysis the diplomacy page links: rounding of army strength and the joining price.
- The reference encounter and join dialog and the stack information pop-up, studied by function from play (no image kept).

Project files read: `docs/mechanics/core-numbers.md` (stage-0 growth), `docs/mechanics/secondary-skills.md` (the `neutralJoin` bonus of diplomacy), `docs/mechanics/creature-abilities.md` (coverage), `docs/mechanics/creature-balance.md` (tier growth, the value method), `src/game/adventure/`, `src/game/mapgen/generate.ts`, `src/game/content/creatures.ts`, `src/game/bonus/total.ts`.
