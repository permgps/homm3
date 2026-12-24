# Hero specialties: the six kinds and the bonuses they become

> Roadmap stage 1 · T-13 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

Every hero has one specialty: a bonus of its own that often grows with its level. This brief gives the specialty kinds of the reference game as mechanics, their formulas, and the rule that turns a specialty into bonuses of the bonus system (`bonus-system.md`) at hero level L — the rule task 08's `specialtyBonuses(hero)` implements. Concrete heroes and their specialties are stage 6 content (T-62). Every number from the reference game sits next to a link to its wiki page. A number fixed by the user is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

The reference game groups specialties into five kinds — secondary skill, spell, creature, war machine and resource — plus one hero whose specialty raises the speed of all creatures ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty), [specialty table template](https://heroes.thelazy.net/index.php/Template:Hs_table_row)).

### Secondary skill

- The common form raises the effect of one secondary skill by **5 %** per hero level: effect = A × (1 + 0.05 × L), where A is the skill's own effect and L the hero's level. Worked example of the wiki: a level-**20** specialist with the expert attack skill, whose effect is **30 %**, deals **60 %** more damage ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- A skill specialist starts with its skill: the skill pages list such heroes as having the skill both as specialty and as a starting skill ([mysticism](https://heroes.thelazy.net/index.php/Mysticism), [learning](https://heroes.thelazy.net/index.php/Learning)). With the skill absent, A = 0 and the specialty gives nothing.
- A few unique skill specialties follow other rules (a fixed extra, a starting expert level) ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Not adopted.

### Spell

- The common form raises the effect of one spell, after spell power and the school skill are applied, by **3 %** per hero level divided by the level of the target creature: effect = C × (1 + 0.03 × L / n), with C the spell's effect and n the target's tier ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty), [specialty table template](https://heroes.thelazy.net/index.php/Template:Hs_table_row)). The wiki's worked example of the same shape: at hero level **18** a blessing specialist adds **54 %** damage to a tier-1 target and **13.5 %** to a tier-4 one ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- Every spell specialist starts with its spell ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- Unique spell specialties add fixed points by tier band (+3 for tiers 1–2, +2 for 3–4, +1 for 5–6), or a flat +50 % damage, regardless of level ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Not adopted.

### Creature

- The standard form gives the chosen creature and its upgrade **+1** speed at every level, and raises their attack and defense by **5 %** per completed step of n hero levels, n being the tier of that creature; the stat bonus is rounded up ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty), [specialty table template](https://heroes.thelazy.net/index.php/Template:Hs_table_row)).
- The speed bonus also counts on the adventure map, so it can raise the hero's daily movement ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- The wiki's level-**60** comparison shows the rounding: the upgraded tier-3 flyer with **9** attack and **9** defense gets **18** points in total, the upgraded tier-2 shooter with **6** attack and **3** defense gets **14** ([creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties), [tier-3 flyer stats](https://heroes.thelazy.net/index.php/Template:Creature/Royal_Griffin), [tier-2 shooter stats](https://heroes.thelazy.net/index.php/Template:Creature/Marksman)).
- Fixed-stat creature specialties (a flat +2…+5 attack, defense or damage regardless of level) and creature-upgrade specialties exist only for heroes banned by default ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Not adopted.

### Speed

- One hero's specialty gives **+2** speed to all creatures of its army ([specialty table template](https://heroes.thelazy.net/index.php/Template:Hs_table_row), [hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).

### War machine

- A war-machine specialty raises the attack and defense of one machine by **5 %** for every **5** hero levels, rounded up. In the reference edition only the ballista has specialists ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty), [list of hero specialties](https://heroes.thelazy.net/index.php/List_of_hero_specialties)).

### Resource

- A resource specialty adds **+1** of one rare resource (mercury, sulfur, crystal or gems) or **+350** gold to the kingdom every day, independent of the hero's level, also while the hero sits in a town garrison ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).

## Edge cases

- **Steps, not a slope.** "Per step of n levels" counts whole steps: floor(L / n). The level-60 comparison is chosen because 60 is the first level at which every creature specialist has just gained a step ([creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties)), and the doubling levels of tier-2 and tier-3 creatures (**40** and **60**; [hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) fit floor(L / n) × 5 % = 100 %.
- **A conflicting number.** The same page puts the doubling of a tier-1 creature at level **21**, while 20 steps of 5 % already double it at level 20 ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). We follow the formula that matches the tier-2, tier-3 and level-60 numbers (floor(L / n)); a tier-1 creature doubles at level 20.
- **Rounding up** applies to the stat bonus of creature and war-machine specialties (0.5 → 1) ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Derived from rounding up: a step that gives less than 1 point still gives 1, and zero steps give 0.
- **Every upgrade included.** A creature specialty covers the base creature and every variant of its upgrade (`CreatureDef.upgradeOf`), each with its own base stats. The reference game has one upgrade and covers it ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)); that a second variant is strengthened like the first is `our value` (`upgrade-variants.md`).
- **Starting army.** Specialists in tier-1 or tier-2 creatures start with three stacks of them, tier-3 specialists with one stack in place of the tier-2 one ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Hero creation and starting armies are content (stage 6, T-62).
- **No resource of the top dwelling.** No resource specialist produces the resource its own town's tier-7 creature needs ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). A design note for T-62.
- **Skill specialty without the skill** gives nothing until the skill is learned (A = 0).
- **Spell specialty on a target without a tier** (a war machine, stage 5) is not covered by the pages read. We use tier 7 for such targets (the smallest gain; `our value`).

## Reference edition vs later edition

- Creature specialty: +5 % per step in the reference edition, +20 % in the later one (tier-1 creatures +10 % every level from level 2) ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- Spell specialty: +3 % × L / n in the reference edition, +10 % × L / n in the later one, with 5 % for four spells ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- Ballista specialty: +5 % per 5 levels in the reference edition, +30 % in the later one; the later edition adds a cannon specialty ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- Unique spell specialties: different point values by tier in the later edition ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- The later edition adds unique skill specialties, creature-ability specialties and more specialists of existing kinds ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). Not adopted.
- Skill specialty (+5 % per level) and resource specialty: no known differences ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).

## What we adopt

Boundary: we take as facts the specialty kinds and their formulas — the skill effect × (1 + 0.05 × L), the spell effect × (1 + 0.03 × L / n), the creature's +1 speed and +5 % attack and defense per n levels rounded up, the machine's +5 % per 5 levels, the fixed daily resource and the speed bonus to all creatures ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)). We copy no hero, no hero name and no specialty text: our heroes and their specialties are our own content (T-62), and every rule here is written in our words.

- Six kinds: `creature`, `resource`, `skill`, `spell`, `speed`, `warMachine`.
- The common form of each kind with its reference numbers; the skill rate `fixed by the user (CL-70)`.
- The conversion to bonuses at the hero's current level, recomputed whenever the list is collected.

## What we change and why

- **Only the common form of each kind.** Unique, fixed-stat and upgrade specialties are left out: our heroes are our own, and one rule per kind is what the tests can pin (one test per kind, CL-72).
- **War machine: the ballista only.** The reference has no specialist for the other machines, so a `warMachine` specialty names `ballista`; a content test of stage 6 refuses another machine (`our value`). The machine's stats come from `war-machines.md` (stage 5).
- **Spell rounding.** The pages read do not say how the spell formula rounds. We round the final effect down (`our value`), as the damage formula does.
- **Skill effect not rounded here.** The specialty multiplies the skill's own value (for example a percentage); the formula that uses it rounds where its brief says (`secondary-skills.md`).
- **Gold uses `goldPerDay`.** A gold specialty becomes `goldPerDay`, any other resource `resourcePerDay` with the resource as subtype, the same two types artifacts use (`artifacts.md`).

No part of this brief was stopped.

## Formula

The conversion of `specialtyBonuses(hero)` at hero level L. Every bonus has source `{ kind: "specialty", id: <hero id> }`, duration `permanent` and mode `add`.

```
creature c:      steps = floor(L / tier(c))
                 for x in [c] + (every variant of the upgrade of c, upgrade-variants.md):
                   a = ceil(attack(x)  × SPECIALTY_CREATURE_PERCENT_PER_STEP × steps / 100)
                   d = ceil(defense(x) × SPECIALTY_CREATURE_PERCENT_PER_STEP × steps / 100)
                   { type: attack,  value: a, limiter: { side: own, creature: x } }   if a > 0
                   { type: defense, value: d, limiter: { side: own, creature: x } }   if d > 0
                   { type: speed,   value: SPECIALTY_CREATURE_SPEED, limiter: { side: own, creature: x } }
resource r, N:   r == gold ? { type: goldPerDay, value: N }
                           : { type: resourcePerDay, subtype: r, value: N }
skill s:         { type: skillEffectPercent, subtype: s, value: SPECIALTY_SKILL_PERCENT_PER_LEVEL × L }
spell s:         { type: spellSpecialtyPercent, subtype: s, value: SPECIALTY_SPELL_PERCENT_PER_LEVEL × L }
speed v:         { type: speed, value: v, limiter: { side: own } }
warMachine m:    steps = floor(L / SPECIALTY_WAR_MACHINE_LEVEL_STEP)
                 a = ceil(attack(m)  × SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP × steps / 100)
                 d = ceil(defense(m) × SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP × steps / 100)
                 { type: attack,  value: a, limiter: { side: own, creature: m } }   if a > 0
                 { type: defense, value: d, limiter: { side: own, creature: m } }   if d > 0
```

How the consumers read the two specialty types:

```
skill effect   A' = A × (100 + total(heroBonuses, "skillEffectPercent", s)) / 100        // not rounded here
spell effect   C' = floor(C × (100 + total(heroBonuses, "spellSpecialtyPercent", s) / n) / 100)
                    n = target tier (7 for a target without a tier); C after power and school
```

`A × (1 + 0.05 × L)` and `C × (1 + 0.03 × L / n)` ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) written as percentage points. The creature and machine stat values are computed here as whole numbers because the reference rounds them up, while `total` rounds down (`bonus-system.md` → *Edge cases*). The creature's movement effect follows from its speed bonus once `heroMovementPoints` reads unit speed through the bonus system.

## config.ts keys

| Key | Value | Mark |
|---|---|---|
| `SPECIALTY_SKILL_PERCENT_PER_LEVEL` | `5` | `fixed by the user (CL-70)`; the reference rate ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |
| `SPECIALTY_SPELL_PERCENT_PER_LEVEL` | `3` | ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |
| `SPECIALTY_CREATURE_PERCENT_PER_STEP` | `5` | ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |
| `SPECIALTY_CREATURE_SPEED` | `1` | ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |
| `SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP` | `5` | ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |
| `SPECIALTY_WAR_MACHINE_LEVEL_STEP` | `5` | ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)) |

The step of a creature specialty is the creature's tier, read from `CreatureDef.tier`; no key.

## Content tables

### Specialty spec

```
SpecialtySpec = { kind: "creature"; creature: string }
              | { kind: "resource"; resource: ResourceId; perDay: number }
              | { kind: "skill"; skill: SkillId }
              | { kind: "spell"; spell: SpellId }
              | { kind: "speed"; value: number }
              | { kind: "warMachine"; machine: WarMachineId }
```

`HeroDef.specialty` (task 06) holds one `SpecialtySpec`. `spell` and `warMachine` specialties are written once their ids exist (stage 4 spells, stage 5 machines).

### Bonuses per kind at hero level L

| Kind | Bonus type | Subtype | Value at level L | Mode | Limiter |
|---|---|---|---|---|---|
| `creature` | `attack` | — | ceil(attack × `SPECIALTY_CREATURE_PERCENT_PER_STEP` × floor(L / tier) / 100), per creature (base, upgrade) | add | side own, creature |
| `creature` | `defense` | — | ceil(defense × `SPECIALTY_CREATURE_PERCENT_PER_STEP` × floor(L / tier) / 100), per creature | add | side own, creature |
| `creature` | `speed` | — | `SPECIALTY_CREATURE_SPEED` | add | side own, creature |
| `resource` (gold) | `goldPerDay` | — | perDay | add | — |
| `resource` (other) | `resourcePerDay` | resource | perDay | add | — |
| `skill` | `skillEffectPercent` | skill | `SPECIALTY_SKILL_PERCENT_PER_LEVEL` × L | add | — |
| `spell` | `spellSpecialtyPercent` | spell | `SPECIALTY_SPELL_PERCENT_PER_LEVEL` × L (read ÷ target tier) | add | — |
| `speed` | `speed` | — | value | add | side own |
| `warMachine` | `attack`, `defense` | — | ceil(stat × `SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP` × floor(L / `SPECIALTY_WAR_MACHINE_LEVEL_STEP`) / 100) | add | side own, creature = machine |

### Reference values for content design (T-62)

| Kind | Reference value | Source |
|---|---|---|
| resource, rare | +1 a day (mercury, sulfur, crystal or gems) | [hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty) |
| resource, gold | +350 a day | [hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty) |
| speed | +2 to all creatures | [specialty table template](https://heroes.thelazy.net/index.php/Template:Hs_table_row) |
| creature | tiers 1–6 (no standard specialist for tier 7) | [creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties) |

## Tests

One test per kind (CL-72), in `src/game/hero/*.test.ts` through `specialtyBonuses` and the totals of `bonus-system.md`. Creature stats are those of our prototype creatures (`src/game/content/creatures.ts`), test inputs (`example`).

**creature** — specialty `swordsman` (tier 3, attack 7, defense 8, speed 5; `example`):

| Hero level | steps | attack bonus | defense bonus | `swordsman` unit attack / defense / speed |
|---|---|---|---|---|
| 1 | 0 | 0 | 0 | 7 / 8 / **6** |
| 3 | 1 | ceil(0.35) = 1 | ceil(0.40) = 1 | **8 / 9 / 6** |
| 12 | 4 | ceil(1.4) = 2 | ceil(1.6) = 2 | **9 / 10 / 6** |
| 60 | 20 | 7 | 8 | **14 / 16 / 6** |

A `militia` unit of the same hero keeps 4 / 5 / 4: the bonus reaches the named creature only. Reference check of the rounding (stats of the reference, [creature specialties compared](https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties)): a tier-3 creature with 9 / 9 at level 60 gets +9 / +9 = **18**; a tier-2 creature with 6 / 3 at level 60 gets ceil(9) / ceil(4.5) = +9 / +5 = **14**.

**resource** — `{ resource: "crystal", perDay: 1 }` (`example`): an owner with 10 crystal, no mines and no towns, has **11** after its next day start; `{ resource: "gold", perDay: 350 }`: 1000 gold → **1350**.

**skill** — specialty `offense`, a skill effect A = 10 (`example`): level 4 → value 20 → A' = **12**; level 1 → **10.5**. Reference check: A = 30, level 20 → **60** ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).

**spell** — a spell effect C = 20 (`example`), hero level 10 (value 30): target tier 1 → floor(20 × 130 / 100) = **26**; tier 2 → floor(20 × 115 / 100) = **23**; tier 7 → floor(20 × (100 + 30 / 7) / 100) = floor(20.86) = **20**. Reference check of the rate: level 18 on a tier-4 target → 3 × 18 / 4 = **13.5 %** ([hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).

**speed** — `{ value: 2 }` (`example`): an own unit with speed 5 → **7**; the enemy's unit with speed 5 → **5**.

**warMachine** — `ballista` with attack 10 and defense 10 (`example`; the machine's numbers come with `war-machines.md`): level 4 → **+0 / +0**; level 5 → ceil(0.5) = **+1 / +1**; level 25 → ceil(2.5) = **+3 / +3**.

## Sources

The study line of T-13 (CL-611) is `Specialty`. Pages were opened as raw wiki text (`?action=raw`), 12 loads:

- Specialty (redirect): https://heroes.thelazy.net/index.php/Specialty → https://heroes.thelazy.net/index.php/Hero_specialty
- List of hero specialties: https://heroes.thelazy.net/index.php/List_of_hero_specialties
- Specialty table template (the effect formulas per kind): https://heroes.thelazy.net/index.php/Template:Hs_table_row
- Comparison of creature specialties (level-60 values): https://heroes.thelazy.net/index.php/Comparison_of_Creature_Specialties
- One creature specialist's page (the formula as the hero card states it): https://heroes.thelazy.net/index.php/Edric
- The tier-3 creature of the level-60 check (redirects and stat template): https://heroes.thelazy.net/index.php/Royal_Griffin → https://heroes.thelazy.net/index.php/Griffin_and_Royal_Griffin, https://heroes.thelazy.net/index.php/Template:Creature/Royal_Griffin
- The tier-2 creature of the level-60 check: https://heroes.thelazy.net/index.php/Marksman → https://heroes.thelazy.net/index.php/Archer_and_Marksman, https://heroes.thelazy.net/index.php/Template:Creature/Marksman
- Two skill pages (opened for `mana-and-experience.md`; they list skill specialists with their starting skill): https://heroes.thelazy.net/index.php/Mysticism, https://heroes.thelazy.net/index.php/Learning
