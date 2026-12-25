# Bonus system: sources, totals, stacking, limiters and durations

> Roadmap stage 1 · T-10 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

Every modifier of a hero, a creature stack or a kingdom in stage 1 and later goes through one mechanism: a list of bonuses and a pure function that adds them up. Skills, artifacts, specialties, spells, buildings, terrain and map objects only produce bonuses; no rule changes a characteristic around this system. This brief fixes the model, the arithmetic of totals, the stacking and propagation rules, the durations and the list of bonus types the stage-1 briefs need. Every number from the reference game sits next to a link to its wiki page. A number of our own is marked `our value`, and a test input is marked `example`.

## How the reference game does it

The reference game has no single published "bonus system". Its rules are spread over the pages of each skill, artifact, spell and object. Read together, they show a common shape, and the engine documentation of a reimplementation (VCMI, read for its ideas only) names that shape.

### What a modifier is in the reference rules

- **A source, a target and a value.** A hero's attack and defense are added to every creature of its army ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). Artifacts raise a hero's primary skills, movement, morale, luck or skills, give spell immunities, or add kingdom income ([artifact](https://heroes.thelazy.net/index.php/Artifact)). A specialty raises a single creature's attack and defense, or one skill's effect, by hero level ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Morale is the sum of many sources: skills, artifacts, spells, objects, buildings and the army's mix ([morale](https://heroes.thelazy.net/index.php/Morale)).
- **Kinds of value.** Most modifiers add a flat amount (+2 attack, +1 morale). Some are a percentage of a base value: a skill specialty multiplies the skill's effect by `1 + 0.05 × level` ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)); a creature specialty adds a percentage of the creature's own attack and defense, not of the total ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty), [creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties)). The movement page shows the order: the movement skill adds a percentage of the army's base points, and artifact and object points are added after it, unscaled ([movement](https://heroes.thelazy.net/index.php/Movement)).
- **Limits on who receives it.** A creature specialty reaches only that creature and its upgrade ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Some modifiers act on the enemy army (a creature that lowers the enemy's morale by 1; [morale](https://heroes.thelazy.net/index.php/Morale)). Some depend on terrain: creatures on their native terrain get +1 attack, +1 defense and +1 speed ([native terrain](https://heroes.thelazy.net/index.php/Native_terrain)). Some depend on the creature's town or alignment ([morale](https://heroes.thelazy.net/index.php/Morale)), on its level (the growth artifacts of creature levels 2–6; [artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)), on being alive (a combination artifact's health bonus skips undead and non-living units; [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)), or on defending a besieged town (a town building gives the defenders +1 morale, another +2 luck; [morale](https://heroes.thelazy.net/index.php/Morale), [luck](https://heroes.thelazy.net/index.php/Luck)).
- **Durations.** Battle spells last a number of rounds equal to the caster's power, 1 round per point ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill), [bless](https://heroes.thelazy.net/index.php/Bless)). Some battle effects last until the battle ends ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)). Many map objects give +1 morale or luck until the hero's next battle ([morale](https://heroes.thelazy.net/index.php/Morale)). A stable's movement bonus expires when the current week does ([stables](https://heroes.thelazy.net/index.php/Stables)). Skills, equipped artifacts and specialties last as long as the hero has them.

### Stacking in the reference rules

- **Different sources add up.** Morale from a skill, from several different artifacts and from an object visit is summed, then held within −3…+3 ([morale](https://heroes.thelazy.net/index.php/Morale)).
- **The same source does not add to itself.** Two copies of the same artifact do not stack, except one ring and the resource-producing artifacts ([artifact](https://heroes.thelazy.net/index.php/Artifact)). A second stable visit in the same week gives nothing more ([stables](https://heroes.thelazy.net/index.php/Stables)).
- **The same spell replaces.** Casting a spell again on a stack renews it instead of adding a second copy: the wiki names one spell as the only cumulative spell of the game ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)).
- **A combination artifact adds to its parts.** The parts keep giving their own bonuses, and the combination's bonuses are added on top ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).

### The engine idea of a reimplementation (idea only)

The VCMI document describes bonuses held by nodes (player, town, hero, army, unit, artifact). A bonus flows down an inheritance graph (artifact → hero → creatures of its army) unless a **limiter** stops it; all limiters of a bonus must pass. A **propagator** pushes a bonus the other way (a creature on the field cheapening its hero's spells). An **updater** rescales a value on the way, typically by hero level. Several creature-type limiters on one bonus match nothing, so one bonus per creature type is used instead ([VCMI Bonus_System.md](https://github.com/vcmi/vcmi/blob/develop/docs/developers/Bonus_System.md)). The document does not describe value aggregation, durations or a type catalogue.

## Edge cases

- **Same type, same source.** Two equal artifacts equipped (two rings of one kind) count once. A resource-producing artifact is the reference's exception and stacks ([artifact](https://heroes.thelazy.net/index.php/Artifact)). We keep both rules: the always-stacking types are `goldPerDay` and `resourcePerDay` (*Formula*).
- **Recast spell.** The second cast replaces the first: one effect, the new value and the new duration. The one cumulative spell of the reference ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)) belongs to the spell briefs (stage 4); it can give each cast its own source id.
- **Several limiters on one bonus.** All must pass (VCMI idea). A field that is a list passes any of its entries. The specialty conversion still writes one bonus per creature, because each has a value of its own.
- **A limiter field the context lacks.** A bonus limited to a terrain does not apply where no terrain is known (on the adventure map, in a hero's own total). This keeps creature-only bonuses out of the hero's own attack.
- **Negative totals.** The system returns them as they are. Callers apply their own floors and caps: primary skills (`primary-skills.md`), morale and luck within −3…+3 ([morale](https://heroes.thelazy.net/index.php/Morale)), magic resistance and damage caps in their briefs.
- **Percent with no base.** Types whose value is itself a percentage (`magicResistance`, `necromancyPercent`, `spellDamagePercent`, …) use mode `add`; the `percent` mode scales a base and gives 0 when there is none.
- **Highest, not sum.** A school level comes from a skill or an artifact, and the better one counts; two sources of level 3 do not make 6 ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). `schoolLevel` takes the highest value instead of the sum.
- **Rounding where the reference rounds up.** A creature specialty rounds its stat bonus up ([creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties)). The specialty conversion computes such values as whole `add` bonuses itself (`specialties.md`), so `total` rounds only once, always down.
- **Effects that end on events.** A battle effect counted in rounds also ends when the battle ends; an `untilNextBattle` effect taken before a battle is removed after it, win or lose.

## Reference edition vs later edition

- Stables: +400 movement points in the reference edition, +300 in the later one; the until-end-of-week duration is the same ([stables](https://heroes.thelazy.net/index.php/Stables)). The value belongs to `map-objects.md` (stage 7).
- Two morale and luck sources differ only in the later edition (artifacts that lower the enemy's morale or luck exist only there; [morale](https://heroes.thelazy.net/index.php/Morale), [luck](https://heroes.thelazy.net/index.php/Luck)). Not adopted.
- Stacking, limiter and duration rules: no known differences on the pages read.

## What we adopt

Boundary: we take as facts the reference rules of how modifiers combine: different sources add, the same source counts once, a recast spell replaces, a hero's attack and defense reach its creatures, percentages scale a base and flat values come after, and battle spells last one round per point of power. The node, limiter and updater model is taken as an engine idea from the VCMI documentation, implemented in our own code. We copy no text, code or data file: every rule here is written in our words and cited by link.

- One `Bonus` record per modifier: type, optional subtype, value, mode, source, duration, optional limiter.
- One pure function `total(bonuses, type, subtype?, ctx?)` computes every characteristic from a list of bonuses.
- Stacking by source: different sources add, the same source counts once, a recast replaces.
- Limiters as plain data, all of which must pass.
- Propagation from hero to its army's units and from a town building to the defenders of that town in a siege.
- Durations: permanent, rounds, days, until the next battle, until the end of the battle, to the close of the day, to the close of the week.

## What we change and why

- **No graph of nodes.** The reference reimplementation keeps a graph with caches. We collect a flat list on demand (`heroBonuses`, `unitBonuses`, `creatureBonuses`) from the JSON state, so nothing derived is saved and the core stays pure. The lists are short (a hero has at most 8 skills ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)), 19 slots (`artifacts.md`, `fixed by the user`) and one specialty).
- **No updaters.** A value that grows with hero level (specialties) is computed when the list is collected, from the hero's current level. The same result, one mechanism less.
- **One rounding point.** `total` rounds down once, after the percentage step. Rules that round otherwise compute whole values before they become bonuses.
- **Own/enemy is a collection rule.** The `side` limiter is applied when `unitBonuses` gathers bonuses from both heroes; `total` evaluates the other limiter fields against the unit's context.
- **Stacking exceptions as type lists** (`goldPerDay`, `resourcePerDay` always sum; `schoolLevel` takes the highest) instead of per-artifact exceptions: our artifacts are our own, and the one artifact-specific exception of the reference is not needed.

No part of this brief was stopped.

## Formula

### Total of one type

```
total(bonuses, type, subtype?, ctx?):
  live = [b in bonuses where b.type == type
                        and (subtype is absent ? b.subtype is absent
                                               : b.subtype is absent or b.subtype == subtype)
                        and limiterPasses(b.limiter, ctx)]
  live = dedupe(live)                                   // stacking, below
  if type in HIGHEST_TYPES: return max(0, max(b.value for b in live))
  B = Σ b.value for b in live where b.mode == "base"     // the base value (0 if none)
  P = Σ b.value for b in live where b.mode == "percent"  // percentage points of the base
  A = Σ b.value for b in live where b.mode == "add"      // flat additions
  return floor(B × (100 + P) / 100) + A
```

- **`base`**: the value the type starts from — a creature's own stat (`creatureBonuses`), a hero's own primary skills, the base of a derived number given by its brief. Several base bonuses add.
- **`percent`**: percentage points applied to the base only. +50 doubles nothing that was added flat. This is the reference's movement order: the skill's percentage of the base, artifacts added after ([movement](https://heroes.thelazy.net/index.php/Movement)).
- **`add`**: a flat amount added after the percentage step. For a type whose value is itself a percentage (*Edge cases*), every bonus is `add`.
- **Order and rounding**: base, then percent, then round down once, then add. The result may be negative; callers clamp.
- **Subtype rule**: a bonus without a subtype applies to every subtype (all schools, all resources); `total(type)` without a subtype counts only bonuses without one.

### Stacking

```
key(b) = (b.type, b.subtype, b.source.kind, b.source.id)
dedupe(live):
  if type in ALWAYS_STACKING_TYPES: return live                    // goldPerDay, resourcePerDay
  for each key keep one bonus: the one with the largest |value|; ties: the first in list order
```

Two equal artifacts, two visits of one stable, two casts of one spell: one key, one bonus. Two different artifacts with +2 attack: two keys, +4. A recast also replaces the stored effect itself: the function that stores a timed effect (`addEffect`, the implementation; battle effects in stage 4) removes an effect with the same source before adding the new one, so the new value and the new duration hold.

`HIGHEST_TYPES = [schoolLevel]`, `ALWAYS_STACKING_TYPES = [goldPerDay, resourcePerDay]` (`our value`).

### Limiters

```
limiterPasses(limiter, ctx):
  if limiter is absent: return true
  for each field f set in limiter except "side" and "radius":        // both are the collector's
    if ctx[f] is absent or it is not limiter[f] (for a list: not in the list): return false
  return true
```

`BonusContext` fields: `tier`, `creature`, `faction`, `terrain`, `ranged` (the unit has shots), `living`, `siegeDefender` — the same names as the limiter. A hero's own total passes an empty context, so a bonus limited to a creature never counts in the hero's own attack.

### Radius

A bonus with a source on the battlefield can reach only so far: `limiter.radius = { hexes, self }` names the greatest distance in hexes and whether the source unit has the bonus itself; the collector knows which unit the source is. The distance is that between the nearest hexes of the two stacks, so a large stack counts with either of its hexes. The collector (`unitBonuses`) decides it, where the stacks stand at that moment, and leaves out a bonus that does not reach; `total` never sees it. Nothing is stored. Two rules use it:

- the aura of a creature ([creature-abilities](creature-abilities.md)): **1** hex, not the source; auras of one ability are one source, so the greatest counts once however many carriers stand near;
- the banner of a hero ([battle-banner](battle-banner.md)): `BANNER_RADIUS` hexes, the bearer included, attack and defense for every creature stack that fights for the side.

### Propagation

```
heroBonuses(state, heroId) =
    hero's own primary skills as base bonuses        (source hero)
  + skills, equipped artifacts (and the parts of an assembled combination), specialty
  + the hero's timed effects (untilNextBattle, untilEndOfDay, untilEndOfWeek)
  + kingdom-wide building bonuses of the owner's towns (stage 3)

unitBonuses(state, battle, unitId) =
    creatureBonuses(unit.creature)                   (base stats; abilities from stage 2)
  + if the unit's side has a hero H:
        H's bonuses of a UNIT_BONUS_TYPES type with no side limiter or side "own", each passed once as it is
            (mode, source and limiter kept; the primary skills arrive as base bonuses, so they join the creature's base)
  + if the other side has a hero E: E's bonuses of a UNIT_BONUS_TYPES type with side "enemy"
  + the unit's battle effects (spells, stage 4)
  + terrain bonuses of the battlefield (native terrain, stage 2)
  + in a siege, the town's building bonuses with siegeDefender (stage 5)
```

A hero's bonuses reach each unit of its army one at a time, and each of them only once. The hero's own attack and defense are `base` bonuses, so they add to the creature's base value; an artifact's or a skill's `add` comes after the percentage step, as on the hero. The unit's attack is therefore the creature's attack plus the hero's attack, which is the reference rule ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)), and no part of the hero's attack is counted twice (*Tests → Propagation*: 7 + 2 + 1 = **10**). Every limiter (creature, tier, faction, terrain, ranged, living) is evaluated against the unit: a creature-limited bonus reaches that creature only, an unlimited one (a morale bonus, say) reaches every unit of the army. The hero's bonuses reach the unit unclamped: `primary-skills.md` clamps the hero's own total to its floor for what the hero shows and for spell points, and the two agree whenever that total is at or above the floor (`our value`). `UNIT_BONUS_TYPES` is the list of types that act on a battle unit (the last column of *Content tables → Bonus types*).

### Durations

```
tickRounds(effects):   at the start of every battle round from the second:
                       rounds.count −= 1; remove when count == 0
tickDays(effects):     at every day start:
                       days.days −= 1; remove when days == 0
expire(effects, event):
  "battleEnd"  removes untilEndOfBattle, untilNextBattle and every rounds effect
  "dayStart"   removes untilEndOfDay
  "weekStart"  removes untilEndOfWeek (the first day of a new week; also a day start)
permanent      never expires; it disappears with its source (skill lost, artifact unequipped)
```

An effect added in round r with `rounds` N is active in rounds r … r + N − 1: N rounds counting the round of the cast, one per point of power ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). Ticking from the second round is `our value`; the pages read do not say at which moment of a round a duration is counted down.

An effect added at the start of day d, or during it, with `days` N is active on days d … d + N − 1 (`our value`, first needed by the wound of an errand, [errands](errands.md)). It counts down wherever the hero is: on the map, away on a task, or saved in the pool, where no other timed effect runs.

## config.ts keys

None. The bonus system holds no balance number. The two type lists (`HIGHEST_TYPES`, `ALWAYS_STACKING_TYPES`) and `UNIT_BONUS_TYPES` are rule constants of the `bonus` module, next to `total`, because they are lists of types, not numbers.

## Content tables

### Shapes

```
Bonus      = { type: BonusType; subtype?: string; value: number; mode: "add" | "percent" | "base";
               source: BonusSource; duration: BonusDuration; limiter?: BonusLimiter }
BonusSpec  = { type: BonusType; subtype?: string; value: number; mode: "add" | "percent" | "base";
               duration: BonusDuration; limiter?: BonusLimiter }     // what content tables write;
                                                                      // the collector adds the source
BonusSource   = { kind: "skill" | "artifact" | "specialty" | "spell" | "building" | "terrain"
                       | "object" | "creature" | "hero" | "faction" | "ability" | "captivity" | "errand"
                       | "rank" | "veteran" | "bond" | "banner"; id: string }
BonusDuration = { kind: "permanent" } | { kind: "rounds"; rounds: number } | { kind: "untilNextBattle" }
              | { kind: "untilEndOfBattle" } | { kind: "untilEndOfDay" } | { kind: "untilEndOfWeek" }
              | { kind: "days"; days: number }
BonusLimiter  = { side?: "own" | "enemy"; tier?: Tier[]; creature?: string[]; faction?: string[];
                  terrain?: TerrainId[]; ranged?: boolean; living?: boolean; siegeDefender?: boolean;
                  radius?: { hexes: number; self: boolean } }           // of the unit the bonus comes from
```

`source.id` is a string: a skill, artifact, spell, building, object, creature or faction id, or the hero id written as a string for `hero` and `specialty`.

### Bonus types

The minimum list of the specification, then the types this task's other briefs add. The implementation (`secondary-skills.md`) lists its own additions, and the implementation merges both lists into `BONUS_TYPES`. "Unit" marks a type that acts on a battle unit (`UNIT_BONUS_TYPES`).

| Type | Subtype | Value means | Mode used | First brief | Unit |
|---|---|---|---|---|---|
| `attack` | — | attack points | base (creature, hero), add | `primary-skills.md` | yes |
| `defense` | — | defense points | base, add | `primary-skills.md` | yes |
| `spellPower` | — | spell power points | base, add | `primary-skills.md` | no |
| `knowledge` | — | knowledge points | base, add | `primary-skills.md` | no |
| `speed` | — | speed (hexes per turn) | base, add | `specialties.md` | yes |
| `hp` | — | hit points of one creature | base, add, percent | `artifacts.md` | yes |
| `morale` | — | morale points (caps in `morale-luck.md`) | add | `artifacts.md` | yes |
| `luck` | — | luck points | add | `artifacts.md` | yes |
| `manaMax` | — | flat spell points on top of knowledge × `MANA_PER_KNOWLEDGE` | add | `mana-and-experience.md` | no |
| `manaMaxPercent` | — | percent of knowledge × `MANA_PER_KNOWLEDGE` | add | `mana-and-experience.md` | no |
| `manaRegen` | — | extra spell points per day | add | `mana-and-experience.md` | no |
| `movementLand` | — | movement points on land | add | `artifacts.md` | no |
| `movementLandPercent` | — | percent of the army's base land points | add | `secondary-skills.md` | no |
| `movementSea` | — | movement points at sea | add | `artifacts.md` | no |
| `magicResistance` | — | percent chance to resist a hostile spell | add | `artifacts.md` | yes |
| `spellDamagePercent` | school or — | percent more spell damage | add | `artifacts.md` | no |
| `meleeDamagePercent` | — | percent more melee damage | add | `secondary-skills.md` | yes |
| `rangedDamagePercent` | — | percent more ranged damage | add | `artifacts.md` | yes |
| `damageReductionPercent` | — | percent less damage taken | add | `secondary-skills.md` | yes |
| `schoolLevel` | school | 1 basic, 2 advanced, 3 expert ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)) | add (highest counts) | `secondary-skills.md` | no |
| `spellCostReduction` | school or — | spell points less per cast | add | `secondary-skills.md` | no |
| `spellDuration` | — | extra rounds of the hero's spells | add | `artifacts.md` | no |
| `scoutingRadius` | — | extra tiles of sight | add | `artifacts.md` | no |
| `experiencePercent` | — | percent more experience gained | add | `mana-and-experience.md` | no |
| `goldPerDay` | — | gold per day to the owner | add (always stacks) | `artifacts.md` | no |
| `resourcePerDay` | resource | units of the resource per day | add (always stacks) | `specialties.md` | no |
| `necromancyPercent` | — | percent of killed enemies raised | add | `artifacts.md` | no |
| `eagleEyeChance` | — | percent chance to learn a seen spell | add | `artifacts.md` | no |
| `surrenderCostPercent` | — | percent change of the surrender price (negative = cheaper) | add | `artifacts.md` | no |
| `neutralJoin` | — | diplomacy level for neutral stacks | add | `secondary-skills.md` | no |
| `terrainPenaltyReduction` | — | movement penalty points removed | add | `secondary-skills.md` | no |
| `tacticsColumns` | — | columns of the tactics phase | add | `secondary-skills.md` | no |
| `firstAidHeal` | — | hit points healed by the tent | add | `secondary-skills.md` | yes |
| `artilleryControl` | — | artillery skill level | add | `secondary-skills.md` | yes |
| `ballisticsControl` | — | ballistics skill level | add | `secondary-skills.md` | yes |
| `immunity` | spell or school | > 0 means immune | add | `artifacts.md` | yes |
| `skillEffectPercent` | skill | percent more effect of that skill (skill specialty) | add | `specialties.md` | no |
| `spellSpecialtyPercent` | spell | percent per hero level and tier, read as value ÷ target tier (spell specialty) | add | `specialties.md` | no |

**Types this brief adds beyond the specification's minimum: `skillEffectPercent` and `spellSpecialtyPercent`** (both from `specialties.md`). The reference artifact effects that have no type here — creature growth, negating positive luck or morale, no range penalty, a whole school of spells, flight, water walking, casting bans, negated immunity, full mana every day — are listed in `artifacts.md`; stage 6 (T-63) adds a type only if one of our artifacts uses one.

## Tests

Inputs are `example` values. Expected values follow from *Formula*. Bonuses are `permanent` with no limiter unless stated; "artifact X" means source `{ kind: "artifact", id: "x" }`.

**Totals** (`src/game/bonus/*.test.ts`, through `total`):

- Two additive sources sum: base 3 (hero), artifact X +2 add, skill `offense` +1 add → `total(…, "attack")` = **6**.
- Same artifact twice: base 3, artifact X +2, artifact X +2 → **5** (one copy counts). Two different artifacts X +2 and Y +2 → **7**.
- Same spell twice: base 5, spell S +3 and spell S +3 → **8**, not 11. Spell S +3 and spell S +5 → **10** (the larger counts). After `addEffect` with spell S +3 and then spell S +5 (rounds 2), the stored list holds **one** S effect, value 5, rounds 2.
- Always-stacking type: artifact X `goldPerDay` +500 twice → **1000**.
- Highest type: skill `schoolLevel` subtype fire 2 and artifact X `schoolLevel` subtype fire 3 → **3**.
- Percent after base, add after percent: base 10, percent +50, add +4 → floor(10 × 150 / 100) + 4 = **19** (adding before the percentage would give 21).
- Rounding down once: base 7, percent +25, add +1 → floor(8.75) + 1 = **9**.
- Percent with no base: percent +50 only → **0**.
- Subtype rule: `spellDamagePercent` +10 with no subtype and +50 subtype fire → `total(…, "spellDamagePercent", "fire")` = **60**, `total(…, "spellDamagePercent", "water")` = **10**, `total(…, "spellDamagePercent")` = **10**.
- Negative total kept: base 2, add −3 → **−1**.

**Limiters** (bonus `attack` +2 with the limiter, base 5):

- tier 3: ctx `{ tier: 3 }` → **7**; ctx `{ tier: 2 }` → **5**; empty ctx → **5**.
- terrain `grass`: ctx `{ terrain: "grass" }` → **7**; `{ terrain: "sand" }` → **5**; no terrain → **5**.
- faction `order`: ctx `{ faction: "order" }` → **7**; `{ faction: "forest" }` → **5**.
- ranged true: ctx `{ ranged: true }` → **7**; `{ ranged: false }` → **5**.
- two limiter fields, tier 3 and ranged true: `{ tier: 3, ranged: true }` → **7**; `{ tier: 3, ranged: false }` → **5**.
- own/enemy (through `unitBonuses`): hero A has `morale` −1 with side `enemy` and `morale` +1 with side `own`. A unit of A's army gets **+1**; a unit of the hero B fighting A gets **−1**.

**Propagation** (through `unitBonuses`): hero A, primary attack 2 and defense 1, artifact X +1 attack; A's unit of a creature with attack 7, defense 8 → unit attack **10**, defense **9**; the enemy unit with the same creature and no hero → attack **7**, defense **8**. A creature-limited hero bonus (attack +3, creature `swordsman`) reaches A's `swordsman` unit (**13** with the above) and not A's `militia` unit, and is not in A's own total attack (**3**).

**Durations** (`tickRounds`, `tickDays`, `expire`):

- `rounds` 3 added in round 1: present in rounds **1, 2 and 3**, gone at the start of round **4**.
- `rounds` 1 added in round 2: present in round 2, gone at the start of round 3.
- `days` 3 added on day 5: present on days **5, 6 and 7**, gone at the start of day **8**.
- `untilNextBattle`: present before a battle, present during it, gone after `battleEnd` (win or loss).
- `untilEndOfBattle` and every `rounds` effect: gone after `battleEnd`.
- `untilEndOfDay` added on day 3: present on day 3, gone at the start of day 4.
- `untilEndOfWeek` added on day 2: present on days 2–7, gone at the start of day 8 (the first day of week 2).
- `permanent`: present after `battleEnd`, `dayStart` and `weekStart`.

## Sources

The study line of T-10 is the VCMI document `Bonus_System.md`, read for its ideas only. Wiki pages were opened as raw wiki text (`?action=raw`); 18 loads plus 3 searches:

- VCMI, idea source only (no code or data copied): https://github.com/vcmi/vcmi/blob/develop/docs/developers/Bonus_System.md (read raw: https://raw.githubusercontent.com/vcmi/vcmi/develop/docs/developers/Bonus_System.md)
- Primary skills: https://heroes.thelazy.net/index.php/Primary_skill
- Morale: https://heroes.thelazy.net/index.php/Morale
- Luck: https://heroes.thelazy.net/index.php/Luck
- Bless (duration per power): https://heroes.thelazy.net/index.php/Bless
- Spell: https://heroes.thelazy.net/index.php/Spell
- Spells (redirect): https://heroes.thelazy.net/index.php/Spells → https://heroes.thelazy.net/index.php/List_of_spells
- Disrupting Ray (the one cumulative spell): https://heroes.thelazy.net/index.php/Disrupting_Ray
- Stables (until the end of the week, not cumulative): https://heroes.thelazy.net/index.php/Stables
- Native terrain: https://heroes.thelazy.net/index.php/Native_terrain
- Movement (order of percent and flat terms): https://heroes.thelazy.net/index.php/Movement
- Artifact (same artifact does not stack): https://heroes.thelazy.net/index.php/Artifact
- Combination artifact: https://heroes.thelazy.net/index.php/Combination_artifact
- Hero specialty: https://heroes.thelazy.net/index.php/Hero_specialty
- Comparison of creature specialties: https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties
- Artifact table, miscellaneous: https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous
- Manual page on spell durations (opened, nothing used): https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_63
- Wiki full-text searches for "recast", "cast again duration" and "does not stack" (to find the stacking rules).
