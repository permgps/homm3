# Primary skills and hero classes: starting values, level-up rolls and skill weights

> Roadmap stage 1 · T-11 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

A hero has four primary skills. Its class sets their starting values, the chance of each one growing at a level-up and the weight of each secondary skill being offered. This brief gives the rules and the numbers of our four classes, each taken from one class of the reference game (assumption A4). The damage formula, the level table and battle experience are in `core-numbers.md`; this brief refers to them and does not repeat them. Every number from the reference game sits next to a link to its wiki page. A number fixed by the user is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### The four primary skills

- **Attack, defense, spell power, knowledge.** Attack and defense are the might skills, power and knowledge the magic skills. Every level-up raises exactly one of the four by 1 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill), [experience](https://heroes.thelazy.net/index.php/Experience)).
- **Attack and defense reach the army.** A hero's attack is added to the attack of every creature stack it leads, and its defense to their defense. The damage formula then compares the two sums: +5 % damage per point of attack above defense (at most +300 %), −2.5 % per point of defense above attack (at most −70 %) ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); the full formula with its rounding is `core-numbers.md` → *Formula → Damage formula*.
- **Spell power** sets the duration of many battle spells (1 round per point) and the strength of damage, healing and summoning spells; most adventure-map spells ignore it ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)).
- **Knowledge** sets the maximum spell points: knowledge × **10**. A secondary skill raises this maximum by a percentage, and two map locations and one town building fill the points to twice the maximum for a while ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill), [spell point](https://heroes.thelazy.net/index.php/Spell_Point)). Daily regeneration and the doubling are in `mana-and-experience.md`.
- **Limits.** Every hero has at least **1** point of power and of knowledge: a value of 0 set by a map acts as 1, and the first point gained leaves it at 1. The upper limit is **99**; at **129** a skill wraps to 0 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). Some classes start with 0 attack or 0 defense ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).

### Hero classes

- Each town has one might class and one magic class; the reference edition has **18** classes ([hero class](https://heroes.thelazy.net/index.php/Hero_class), [heroes](https://heroes.thelazy.net/index.php/Hero)).
- **Starting primary skills** come from the class, between 0 and 4 per skill ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).
- **Primary growth.** For each class the wiki gives four percentages for level-ups to levels **2–9** and four for levels **10 and above**; each set sums to 100. Might classes lean to attack and defense in the low band, magic classes to power and knowledge, and from level 10 all classes are more balanced ([hero class](https://heroes.thelazy.net/index.php/Hero_class); the same table is in the original manual: [manual page 34](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_34), with the band boundary after level 9 on [manual page 33](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33)).
- **Secondary skill weights.** For each class, each of the 28 secondary skills has a whole-number weight from 0 to 10, and every class's weights sum to **112**. A skill's chance to fill an offer is its weight divided by the sum of the weights of the skills that may be offered ([hero class](https://heroes.thelazy.net/index.php/Hero_class), [template note on the 112 total](https://heroes.thelazy.net/index.php/Template:Secondary_skill_chance_explanation), [secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). A weight of 0 bans the skill from level-ups for that class; the raising-the-dead skill has weight **10** for the two classes of the undead town and 0 for every other class. A hero who owns a banned skill (learned elsewhere) counts its weight as **1** ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- The other offer rules — the left offer upgrading an owned skill, the forced magic school and wisdom offers every few levels, the eight-skill limit — are the secondary-skill brief's (`secondary-skills.md`, task 04) ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).

## Edge cases

- **Zero power or knowledge** acts as 1, and the first point gained keeps it at 1 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). None of our four classes starts with 0 power or knowledge (*Content tables*); the floor still applies to every total (*Formula*).
- **The wrap at 129** is an overflow of the original program ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). Not copied: totals stop at 99.
- **Negative totals.** An artifact can lower a skill (one reference weapon gives −3 defense; [artifact table, weapons](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon)). The pages read do not say what a total below the floor shows. We clamp the total to the floor (`our value`); the bonuses themselves stay as they are, so removing the artifact restores the old value. The clamp is on the total the hero shows and uses for spell points; a unit of its army adds the hero's bonuses as they are (`bonus-system.md` → *Propagation*, `our value`).
- **Band boundary.** The level-up that reaches level 9 uses the 2–9 band; the one that reaches level 10 uses the 10+ band ([hero class](https://heroes.thelazy.net/index.php/Hero_class)). Several levels gained at once roll one by one, each with the band of the level it reaches (`mana-and-experience.md`).
- **An owned banned skill** counts with weight 1 ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). With our four classes this concerns skills of weight 0, for example fire magic for the hunter, learned from a map object (stage 7).
- **Map-maker changes** of starting skills ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) do not exist for us: our maps are generated.

## Reference edition vs later edition

- The later edition adds 6 classes for its 3 new towns ([hero class](https://heroes.thelazy.net/index.php/Hero_class)). Not adopted.
- The later edition adds 2 secondary skills, so a class's weights sum to 112 plus their two weights instead of 112 ([template note](https://heroes.thelazy.net/index.php/Template:Secondary_skill_chance_explanation)). We keep the 28 skills of the reference edition.
- The knowledge-percentage skill doubles the maximum at its top level in the reference edition and adds 50 % in the later one ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). The numbers belong to `secondary-skills.md`.
- In the later edition one magic class of the reference follows the magic rules for forced school and wisdom offers ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). Not relevant to our four classes.
- Starting values, the two growth bands and the 28 weights of the four source classes: no known differences on the pages read ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).

## What we adopt

Boundary: we take as facts the four primary skills, their floors and cap, the rule that a hero's attack and defense are added to its creatures, knowledge × 10 spell points ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)), the two growth bands with their boundary, and the starting values, growth percentages and skill weights of four reference classes, transcribed by hand. We copy no text and no class name: our classes have our own ids, names and descriptions, and the reference classes are named only in this brief's body as the source of the numbers.

- Primary skills `attack`, `defense`, `power`, `knowledge`; floors 0, 0, 1, 1 and the cap 99 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)) ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).
- One primary roll per level-up by the class's band; the high band from level 10 (`fixed by the user (CL-64)`).
- Maximum spell points = knowledge × 10 (`fixed by the user (CL-64)`), then the skill and artifact bonuses of `mana-and-experience.md`.
- Skill offers weighted by the class weights over the skills that may be offered, with weight 1 for an owned weight-0 skill ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).

### Our classes and their source classes

Each of our classes takes all its numbers — starting primary skills, both growth bands and all 28 weights ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) — from one class of the reference edition of the same archetype (A4):

| Our class | Name | Kind | Faction | Source class | Why this one |
|---|---|---|---|---|---|
| `marshal` | «Маршал» | might | `order` | Knight ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) | The might class of the reference's knightly human town of the grasslands, the same archetype as our order: leadership-first (weight 10), balanced attack and defense. |
| `chaplain` | «Капеллан» | magic | `order` | Cleric ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) | The magic class of the same town: a healer-priest (first aid weight 10, wisdom 7), the order's clergy. |
| `hunter` | «Охотник» | might | `forest` | Ranger ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) | The woodland might class: archery and armor 8, pathfinding and scouting 7, resistance 9 — a forest hunter and tracker. The swamp town's might class was the other candidate; its 50 % defense in the low band and armor 10 make a wall-builder, not a hunter. |
| `seer` | «Ведун» | magic | `forest` | Druid ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) | Our forest faction includes druids by its description, and the druid is the magic class of the same woodland town: luck 9, scholar and wisdom 8 — a wise man of nature. Taking both forest classes from one reference town keeps the pair complementary, as the reference designed them. |

The class names «Маршал», «Капеллан», «Охотник», «Ведун» are ours and live in `src/i18n/ru.ts`.

## What we change and why

- **Our own classes on reference numbers** (A4). Our factions are our own, so their classes are too; the numbers are the reference's, so the balance between might and magic stays the tested one.
- **No raising-the-dead skill for our classes.** The `necromancy` weight is **0** for all four classes (R35), whatever the source class says; the four source classes have 0 there anyway ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).
- **Totals stop at 99 and never wrap** ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill); *Edge cases*). Totals below the floor are clamped (`our value`).
- **Roll order.** The primary roll walks the four skills in the order attack, defense, power, knowledge over the cumulative percentages (`our value`; the pages do not give an order, and only the percentages matter).

No part of this brief was stopped.

## Formula

### Hero primary skills

```
primary(state, hero, k) = clamp(total(heroBonuses(state, hero.id), bonusType(k)),
                                PRIMARY_SKILL_MIN[k], PRIMARY_SKILL_MAX)
   k ∈ { attack, defense, power, knowledge };  bonusType(power) = "spellPower"
   the hero's own values are base bonuses (bonus-system.md), raised by level-ups
```

### Level-up primary roll

```
rollPrimary(state, hero):                              // hero.level is already the new level L
  band = L >= PRIMARY_CHANCE_HIGH_FROM_LEVEL ? cls.primaryChances.high : cls.primaryChances.low
  r = floor(rng() × 100)                               // 0…99, the game RNG (GameState.rngState)
  acc = 0
  for k in [attack, defense, power, knowledge]:
    acc += band[k];  if r < acc: return k              // that skill +1
```

### Unit attack and defense

```
unit attack  = total(unitBonuses(unit), attack)     // creature attack + the hero's attack bonuses, each passed once
unit defense = total(unitBonuses(unit), defense)    // (bonus-system.md → Formula → Propagation)
   = creature attack / defense + primary(hero, attack / defense) while the hero's total is at or above its floor
damage: core-numbers.md → Formula → Damage formula, with these two values
```

([primary skills](https://heroes.thelazy.net/index.php/Primary_skill))

### Maximum spell points

```
maxMana(state, hero) = floor(primary(hero, knowledge) × MANA_PER_KNOWLEDGE
                             × (100 + total(heroBonuses, "manaMaxPercent")) / 100)
                       + total(heroBonuses, "manaMax")
```

Knowledge × 10 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); the percentage is the knowledge-percentage skill of `secondary-skills.md`. With no other bonus the result is knowledge × 10.

### Secondary skill weight

```
weight(hero, s) = cls.skillWeights[s] == 0 and hero owns s ? 1 : cls.skillWeights[s]
P(offer = s) = weight(hero, s) / Σ weight(hero, e) over the skills e that may be offered
```

([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)); which skills may be offered, and the forced offers, are `secondary-skills.md`'s.

## config.ts keys

| Key | Value | Mark |
|---|---|---|
| `PRIMARY_CHANCE_HIGH_FROM_LEVEL` | `10` | `fixed by the user (CL-64)`; the reference's band boundary ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `MANA_PER_KNOWLEDGE` | `10` | `fixed by the user (CL-64)`; the reference's ratio ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)) |
| `PRIMARY_SKILL_MIN` | `{ attack: 0, defense: 0, power: 1, knowledge: 1 }` | power and knowledge 1 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); attack and defense 0, the lowest starting value of the class table ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `PRIMARY_SKILL_MAX` | `99` | ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)) |

## Content tables

### Hero classes

`HeroClassDef = { faction; kind: "might" | "magic"; startPrimary: { attack; defense; power; knowledge }; primaryChances: { low: { attack; defense; power; knowledge }; high: { … } }; skillWeights: Record<SkillId, number> }`. Chances are percentages; each set sums to 100. `low` is used for level-ups to levels 2–9, `high` from level 10.

| Class | faction | kind | startPrimary (A/D/P/K) | low (A/D/P/K) | high (A/D/P/K) | Source |
|---|---|---|---|---|---|---|
| `marshal` | `order` | might | 2 / 2 / 1 / 1 | 35 / 45 / 10 / 10 | 30 / 30 / 20 / 20 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) (Knight) |
| `chaplain` | `order` | magic | 1 / 0 / 2 / 2 | 20 / 15 / 30 / 35 | 20 / 20 / 30 / 30 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) (Cleric) |
| `hunter` | `forest` | might | 1 / 3 / 1 / 1 | 35 / 45 / 10 / 10 | 30 / 30 / 20 / 20 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) (Ranger) |
| `seer` | `forest` | magic | 0 / 2 / 1 / 2 | 10 / 20 / 35 / 35 | 20 / 20 / 30 / 30 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) (Druid) |

The two growth bands of the four source classes match the original manual's table ([manual page 34](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_34)).

### Skill weights

`skillWeights` per class, in the order of our 28 skill ids. Every value is transcribed from the class table of the wiki, which lists each class's weights twice (by class and by skill) with the same values ([hero class](https://heroes.thelazy.net/index.php/Hero_class)). `necromancy` is 0 for all four (R35).

| SkillId | `marshal` | `chaplain` | `hunter` | `seer` | Source |
|---|---|---|---|---|---|
| `pathfinding` | 4 | 2 | 7 | 5 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `archery` | 5 | 3 | 8 | 5 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `logistics` | 5 | 4 | 5 | 5 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `scouting` | 4 | 3 | 7 | 2 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `diplomacy` | 4 | 7 | 4 | 4 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `navigation` | 8 | 5 | 3 | 2 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `leadership` | 10 | 2 | 6 | 2 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `wisdom` | 3 | 7 | 3 | 8 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `mysticism` | 2 | 4 | 3 | 6 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `luck` | 3 | 5 | 6 | 9 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `ballistics` | 8 | 4 | 4 | 4 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `eagleEye` | 2 | 6 | 2 | 7 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `necromancy` | 0 | 0 | 0 | 0 | R35; the source classes also 0 ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `estates` | 6 | 3 | 2 | 3 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `fireMagic` | 1 | 2 | 0 | 1 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `airMagic` | 3 | 4 | 1 | 2 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `waterMagic` | 4 | 4 | 3 | 4 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `earthMagic` | 2 | 3 | 3 | 4 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `scholar` | 1 | 6 | 1 | 8 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `tactics` | 7 | 2 | 5 | 1 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `artillery` | 5 | 2 | 6 | 1 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `learning` | 4 | 4 | 4 | 4 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `offense` | 7 | 4 | 5 | 1 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `armorer` | 5 | 3 | 8 | 3 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `intelligence` | 1 | 6 | 2 | 7 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `sorcery` | 1 | 5 | 2 | 6 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `resistance` | 5 | 2 | 9 | 1 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| `firstAid` | 2 | 10 | 3 | 7 | [hero class](https://heroes.thelazy.net/index.php/Hero_class) |
| **sum** | **112** | **112** | **112** | **112** | derived: the column sums; equal to the reference total of 112 ([template note](https://heroes.thelazy.net/index.php/Template:Secondary_skill_chance_explanation)) |

## Tests

Hand-computed values; inputs marked `example`. Rolls use a fixed seed (`example`).

**Primary roll distribution** (`src/game/hero/*.test.ts`, through `rollPrimary`, 10 000 rolls per class and band; each observed share within **±2 percentage points** of the expected one):

| Class | level reached 2–9 (A/D/P/K %) | level reached 10+ (A/D/P/K %) | Source |
|---|---|---|---|
| `marshal` | 35 / 45 / 10 / 10 | 30 / 30 / 20 / 20 | ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `chaplain` | 20 / 15 / 30 / 35 | 20 / 20 / 30 / 30 | ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `hunter` | 35 / 45 / 10 / 10 | 30 / 30 / 20 / 20 | ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |
| `seer` | 10 / 20 / 35 / 35 | 20 / 20 / 30 / 30 | ([hero class](https://heroes.thelazy.net/index.php/Hero_class)) |

(the class table, [hero class](https://heroes.thelazy.net/index.php/Hero_class))

- **Band boundary**: a `marshal` whose new level is **9** rolls with the low band (defense share ≈ 45 %); one whose new level is **10** rolls with the high band (defense share ≈ 30 %).
- **Table checks**: each class's `low` and `high` sum to 100; each class's 28 weights sum to **112** ([template note](https://heroes.thelazy.net/index.php/Template:Secondary_skill_chance_explanation)); `necromancy` is 0 for all four.
- **Starting values**: a new `marshal` has 2 / 2 / 1 / 1, a `seer` 0 / 2 / 1 / 2 ([hero class](https://heroes.thelazy.net/index.php/Hero_class)).

**Floors and cap** (through `primary`):

- `seer` attack 0 with no bonus → **0**; a `seer` with power base 1 and an artifact −2 power (`example`) → **1**.
- attack base 2 and an artifact −3 (`example`) → **0**; unequipped → **2**.
- attack base 98 and an artifact +5 (`example`) → **99**.

**Maximum spell points** (through `maxMana`):

- knowledge 3, no other bonus → **30**; knowledge 1 → **10**; a `seer` with knowledge 2 → **20**.
- knowledge 3 and an artifact +2 knowledge (`example`) → **50**.

**Hero attack in damage** (one worked example; stacks of 10 creatures with attack 7, defense 8, damage 3–5, the prototype `swordsman`, `example`; the target has defense 3; rule of `core-numbers.md`):

- no hero: 7 vs 3 → +4 → ×1.20 → **[36, 60]**.
- attacker's hero with attack **2** (`example`): 9 vs 3 → +6 → ×1.30 → **[39, 65]**.
- and the defender's hero with defense **4** (`example`): 9 vs 7 → +2 → ×1.10 → **[33, 55]**.

**Skill weights** (through the offer roll of `secondary-skills.md`): with all 28 skills eligible and none owned, a `marshal` is offered `leadership` with probability 10 / 112 ≈ **8.93 %** (derived from the weight table) and never `necromancy`; a `hunter` who owns `fireMagic` (weight 0) counts it with weight **1**.

## Sources

The study line of T-11 (CL-605) is `Primary_skill`, `Hero_class`, `Level_up`. Pages were opened as raw wiki text (`?action=raw`), 15 loads:

- Primary skills: https://heroes.thelazy.net/index.php/Primary_skill
- Hero class: https://heroes.thelazy.net/index.php/Hero_class
- Level_up: https://heroes.thelazy.net/index.php/Level_up — no page (empty answer); also tried Level_Up, Level-up and Leveling_up (no pages) and Level (a redirect to https://heroes.thelazy.net/index.php/Experience). The level-up rules were read from the class, skill and experience pages and the manual pages below.
- Experience: https://heroes.thelazy.net/index.php/Experience
- Secondary skill (offer rules, weights out of 112): https://heroes.thelazy.net/index.php/Secondary_skill
- Template note on the 112 total: https://heroes.thelazy.net/index.php/Template:Secondary_skill_chance_explanation
- Template of the weight table rows (column order): https://heroes.thelazy.net/index.php/Template:Secondary_skill_probability_table_row
- Heroes: https://heroes.thelazy.net/index.php/Hero
- Spell point: https://heroes.thelazy.net/index.php/Spell_Point
- Artifact table, weapons (a negative primary skill): https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon
- Original manual, level advancement and primary skills: https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33
- Original manual, primary skill advancement by class: https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_34
- `core-numbers.md` (damage formula, level table, battle experience) at the base of this task.
