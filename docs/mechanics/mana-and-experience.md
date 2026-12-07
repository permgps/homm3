# Spell points and experience: daily regeneration, gains and multi-level level-ups

> Roadmap stage 1 · T-14 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief covers a hero's spell points from day to day and a hero's experience from gain to level-up: the daily regeneration and its sources, what happens above the maximum, where experience comes from, the experience bonus of the learning skill, and what happens when one gain crosses several levels. The maximum itself (knowledge × 10) is in `primary-skills.md`; the level table and battle experience are owned by `core-numbers.md`; the level values of the regeneration and learning skills are owned by `secondary-skills.md` (task 04, written after this brief). This brief cites them and restates none of their numbers. Every number from the reference game sits next to a link to its wiki page. A number of our own is marked `our value`, and a test input `example`.

## How the reference game does it

### Spell points

- **Maximum.** Knowledge × 10, raised by a secondary skill by a percentage ([spell point](https://heroes.thelazy.net/index.php/Spell_Point), [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); see `primary-skills.md` → *Formula → Maximum spell points*.
- **Daily regeneration.** A hero normally gets back **1** spell point a day. A secondary skill raises the daily amount, and three artifacts add **1**, **2** or **3** points a day ([spell point](https://heroes.thelazy.net/index.php/Spell_Point), [mysticism](https://heroes.thelazy.net/index.php/Mysticism), [artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)). The skill's level values are in `secondary-skills.md`. A combination of those three artifacts restores all spell points every day ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).
- **Full restore.** A hero whose day begins inside a town that has built a mage guild is refilled to its full spell points ([spell point](https://heroes.thelazy.net/index.php/Spell_Point), [mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)). A map well restores all points once a day per hero; a second well the same day does nothing ([magic well](https://heroes.thelazy.net/index.php/Magic_Well)).
- **Above the maximum.** A map spring refills and doubles the points: a hero with a maximum of **40** and **14** points left has **80** afterwards; each spring works once a week ([magic spring](https://heroes.thelazy.net/index.php/Magic_Spring)). A town building of one reference faction also fills the points to twice the maximum, once a week ([mana vortex](https://heroes.thelazy.net/index.php/Mana_Vortex)). So the points can stand above the maximum; the pages read do not say what the daily regeneration does then.

### Experience

- **A newly hired hero** starts with a random amount from **40** to **90** experience points ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **Sources.** Battles won (1 point per hit point of the enemy creatures killed, **500** more for a defeated hero or a captured town; `core-numbers.md` → *Battle experience formula*), treasure chests (gold or experience, the player's choice), boxes, events and quests, a stone that gives **1000** points, a tree that grants a level, and an altar that converts creatures or artifacts into experience ([experience](https://heroes.thelazy.net/index.php/Experience), [manual page 33](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33)). A hero who retreats or surrenders gets nothing. The map objects belong to `map-objects.md` (stage 7).
- **Learning skill.** It raises all experience a hero earns by a percentage ([learning](https://heroes.thelazy.net/index.php/Learning)); its level values are in `secondary-skills.md`.
- **Levels.** The level table up to level **74** is `core-numbers.md` → *Content tables → Experience table* ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **What a level gives.** Each level raises one primary skill by 1, chosen by the class's chances, and offers two secondary skills to choose from (one to learn or improve); the choice screen appears at each new level ([experience](https://heroes.thelazy.net/index.php/Experience), [manual page 33](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33)). With nothing left to offer, the level gives only the primary skill ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **Several levels at once.** Levels are gained one after another: the reference edition's overflow bug, for example, gives **13** level-ups in a row when a hero passes level 75 ([experience](https://heroes.thelazy.net/index.php/Experience)). Each level-up has its own primary roll with the band of the level it reaches (`primary-skills.md`) and its own skill choice.

## Edge cases

- **Points above the maximum.** Our rule: at the start of a day a hero at or above the maximum gets no regeneration, and the extra points are kept, not cut (`our value`; the doubling of the spring and the town building would be pointless if the next day cut it, and the well gives nothing to a hero already full, [magic well](https://heroes.thelazy.net/index.php/Magic_Well)). A full restore never lowers the points either.
- **The maximum falls.** Unequipping a knowledge artifact lowers the maximum below the current points; the points stay, as above.
- **Regeneration capped.** Regeneration fills up to the maximum and not past it: 29 of 30 with +3 a day ends at 30 (`example`).
- **Guild day.** A hero starting the day in its own town with a mage guild gets the full restore instead of the regeneration (towns: stage 3).
- **Learning rounding.** The pages do not say how the bonus rounds. We round the gain down after the percentage (`our value`).
- **Learning covers every gain.** It applies to experience from battles and from objects alike: the page speaks of all earned experience ([learning](https://heroes.thelazy.net/index.php/Learning)).
- **Level cap.** At level 74 (`our value`, `core-numbers.md`) experience still accumulates, and no further level is gained (`core-numbers.md` → *Level overflow*).
- **Starting experience** is below the level-2 threshold of 1000 ([experience](https://heroes.thelazy.net/index.php/Experience)), so a new hero is always level 1.
- **Offers after a choice.** When one gain crosses several levels, the skill offer of each level is rolled only after the choice of the level before, so it sees the skills already taken (`our value`; the pages read do not say how the reference prepares later offers).
- **Retreat and surrender** give no experience ([experience](https://heroes.thelazy.net/index.php/Experience)); the rule is applied with retreat in stage 5 (`retreat-surrender.md`).

## Reference edition vs later edition

- The regeneration skill gives a fixed number of points a day in the reference edition and a percentage of the maximum, with a minimum, in the later one ([mysticism](https://heroes.thelazy.net/index.php/Mysticism)). The numbers belong to `secondary-skills.md`.
- The learning skill: a small percentage in the reference edition, a larger one plus instant extra levels in the later one ([learning](https://heroes.thelazy.net/index.php/Learning)). The numbers belong to `secondary-skills.md`.
- The knowledge-percentage skill: double the maximum at its top level in the reference edition, +50 % in the later one ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)).
- Level overflow past 75 in the reference edition; a cap at 74 in the later one ([experience](https://heroes.thelazy.net/index.php/Experience)). We cap at 74 (`core-numbers.md`).
- The doubling town building is activated by hand and only for a visiting hero in the later edition ([mana vortex](https://heroes.thelazy.net/index.php/Mana_Vortex)). Town briefs, stage 3.
- Base regeneration, the well, the spring, starting experience: no known differences.

## What we adopt

Boundary: we take as facts the rules and numbers of spell points and experience — 1 spell point a day ([spell point](https://heroes.thelazy.net/index.php/Spell_Point)), the full restore of a guild town and a well, points above the maximum from doubling sources, 40–90 starting experience ([experience](https://heroes.thelazy.net/index.php/Experience)), the experience sources, the learning skill as a percentage of earned experience, one primary roll and one skill choice per level, and consecutive level-ups. We copy no text: the rules are written in our own words, object names are generic, and the reference's messages are not used.

- Daily regeneration: base 1 ([spell point](https://heroes.thelazy.net/index.php/Spell_Point)) plus the regeneration bonuses of skills and artifacts, up to the maximum.
- Full restore (guild town, well) and doubling (spring, town building) as separate operations, owned by the briefs of those objects and buildings.
- Starting experience 40–90 ([experience](https://heroes.thelazy.net/index.php/Experience)).
- Experience bonus as a percentage of every gain.
- Several levels from one gain: one level-up after another, each with its own primary roll and its own skill choice, shown as several dialogs one after another (F-64).

## What we change and why

- **Above-maximum rule written down** (*Edge cases*): no regeneration, nothing cut. The pages are silent; this is the rule that keeps the doubling sources meaningful.
- **Level cap 74** instead of the overflow (`core-numbers.md`, ([experience](https://heroes.thelazy.net/index.php/Experience))).
- **Rounding of the experience bonus down** (`our value`).
- **Starting experience is a uniform whole number from 40 to 90 inclusive**, rolled with the game RNG when the hero is created (`our value` for the distribution; the page gives only the range, [experience](https://heroes.thelazy.net/index.php/Experience)).
- **Offers rolled one level at a time** (*Edge cases*).

No part of this brief was stopped.

## Formula

### Daily spell points

```
at the start of each day of the hero's owner (startNewDay):
  max = maxMana(state, hero)                                  // primary-skills.md
  if hero.mana >= max:            unchanged                   // above or at the maximum
  else if restoresFullyToday(hero): hero.mana = max           // own town with a mage guild (stage 3)
  else: hero.mana = min(max, hero.mana + MANA_REGEN_BASE + total(heroBonuses, "manaRegen"))

restoreMana(hero):  hero.mana = max(hero.mana, maxMana(state, hero))        // guild, well
doubleMana(hero):   hero.mana = max(hero.mana, 2 × maxMana(state, hero))    // spring, town building
```

`MANA_REGEN_BASE` is the reference's 1 a day ([spell point](https://heroes.thelazy.net/index.php/Spell_Point)). The regeneration skill and the regeneration artifacts give `manaRegen` bonuses on top of it; the skill's page reads its level values as the total a day, so `secondary-skills.md` writes each level's `manaRegen` bonus as that total minus `MANA_REGEN_BASE`. `doubleMana` is listed for the briefs that use it (`map-objects.md`, the town briefs).

### Experience gain and level-ups

```
addExperience(state, heroId, amount):
  gained = floor(amount × (100 + total(heroBonuses, "experiencePercent")) / 100)
  hero.exp += gained
  while hero.level < 74 and hero.exp >= LEVEL_EXP[hero.level + 1]:
    hero.level += 1
    k = rollPrimary(state, hero)            // primary-skills.md, band of the new level
    hero.primary[k] += 1
    queue a pending level-up { level: hero.level, primary: k }
  the first pending level-up without an offer gets its skill offer now (rollSkillOffers, secondary-skills.md)

chooseLevelUpSkill(hero, choice):
  apply the choice to the first pending level-up, remove it
  the next pending level-up, if any, gets its skill offer now
```

The table `LEVEL_EXP` and the cap 74 are `core-numbers.md`'s. While a level-up is pending the hero has a pending choice, and commands naming that hero are refused until it is made (F-4, task 07).

### Starting experience

```
createHero: hero.exp = HERO_START_EXP_MIN + floor(rng() × (HERO_START_EXP_MAX − HERO_START_EXP_MIN + 1))
            hero.level = 1
```

## config.ts keys

| Key | Value | Mark |
|---|---|---|
| `MANA_REGEN_BASE` | `1` | ([spell point](https://heroes.thelazy.net/index.php/Spell_Point)) |
| `HERO_START_EXP_MIN` | `40` | ([experience](https://heroes.thelazy.net/index.php/Experience)) |
| `HERO_START_EXP_MAX` | `90` | ([experience](https://heroes.thelazy.net/index.php/Experience)) |

`LEVEL_EXP` (with the cap 74), `EXP_PER_KILLED_HP` and `EXP_FOR_DEFEATED_HERO` stay `core-numbers.md`'s. `MANA_PER_KNOWLEDGE` is `primary-skills.md`'s. The regeneration and learning skills' level values are `secondary-skills.md`'s.

## Content tables

### Sources of spell points and experience, by owning brief

| Source | Effect | Reference number | Owning brief |
|---|---|---|---|
| a new day | +1 spell point | 1 ([spell point](https://heroes.thelazy.net/index.php/Spell_Point)) | this brief |
| regeneration skill | more spell points a day | ([mysticism](https://heroes.thelazy.net/index.php/Mysticism)) | `secondary-skills.md` |
| regeneration artifacts | +1, +2, +3 a day | ([artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)) | `artifacts.md` (corridor), stage 6 |
| guild town at day start | full restore | ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)) | town briefs, stage 3 |
| well | full restore, once a day | ([magic well](https://heroes.thelazy.net/index.php/Magic_Well)) | `map-objects.md`, stage 7 |
| spring | twice the maximum, once a week | ([magic spring](https://heroes.thelazy.net/index.php/Magic_Spring)) | `map-objects.md`, stage 7 |
| doubling town building | twice the maximum, once a week | ([mana vortex](https://heroes.thelazy.net/index.php/Mana_Vortex)) | not in our two factions |
| battle won | 1 per enemy hit point killed, +500 per hero | ([experience](https://heroes.thelazy.net/index.php/Experience)) | `core-numbers.md` |
| experience stone | +1000 | ([experience](https://heroes.thelazy.net/index.php/Experience)) | `map-objects.md`, stage 7 |
| tree of knowledge | one level | ([experience](https://heroes.thelazy.net/index.php/Experience)) | `map-objects.md`, stage 7 |
| treasure chest | gold or experience | ([experience](https://heroes.thelazy.net/index.php/Experience)) | `map-objects.md`, stage 7 |
| learning skill | more of every gain | ([learning](https://heroes.thelazy.net/index.php/Learning)) | `secondary-skills.md` |
| new hero | 40–90 at hire | ([experience](https://heroes.thelazy.net/index.php/Experience)) | this brief |

## Tests

Hand-computed; inputs `example`. Tests in `src/game/hero/*.test.ts` (functions) and `src/game/commands.test.ts` (the level-up flow through `dispatch`). A hero with knowledge 3 has a maximum of 30.

**Regeneration** (a day start, no regeneration skill, no artifact, not in a town):

- 10 of 30 → **11**.
- 30 of 30 → **30** (no regeneration beyond the maximum).
- 45 of 30 (after a doubling) → **45** (kept, not cut).
- 29 of 30 with a `manaRegen` +2 artifact (`example`) → **30** (capped at the maximum); 20 of 30 with the same → **23**.

**Full restore** (`restoreMana`): from **0** → **30**; from **7** → **30**; from **45** → **45**.

**Experience and levels** (`addExperience`, `core-numbers.md` thresholds 1000 / 2000 / 3200 ([experience](https://heroes.thelazy.net/index.php/Experience))):

- Level 1 with 0 experience gains **3200** → level **4**, three pending level-ups in order for levels **2, 3, 4**, the hero's primary skills raised by **3** in total, and only the level-2 entry holds a skill offer. After `chooseLevelUpSkill` the level-3 entry gets its offer, then level 4; after the third choice nothing is pending. Through `dispatch`, a move command for that hero is refused while a level-up is pending.
- Level 1 with **999** experience gains **1** → level **2**, one pending level-up.
- Level 74 gains **10 000** → experience grows by 10 000, level stays **74**, nothing pending.
- A gain with an `experiencePercent` +10 bonus (`example`): 1005 → floor(1105.5) = **1105** added.

**Starting experience**: 1000 heroes created with a fixed seed (`example`) all have experience in **40…90** and level **1**; both ends of the range occur.

The test values of the regeneration at each level of the regeneration skill and of the learning skill's bonus are in `secondary-skills.md` (task 04 writes them, with this file's base rule).

## Sources

The study line of T-14 (CL-614) is `Spell_points`, `Experience`. Pages were opened as raw wiki text (`?action=raw`), 9 loads:

- Spell_points (redirect): https://heroes.thelazy.net/index.php/Spell_points → https://heroes.thelazy.net/index.php/Spell_Point
- Experience: https://heroes.thelazy.net/index.php/Experience
- Mysticism (the regeneration skill): https://heroes.thelazy.net/index.php/Mysticism
- Learning (the experience skill): https://heroes.thelazy.net/index.php/Learning
- Magic well: https://heroes.thelazy.net/index.php/Magic_Well
- Magic spring: https://heroes.thelazy.net/index.php/Magic_Spring
- Mana vortex (the doubling town building): https://heroes.thelazy.net/index.php/Mana_Vortex
- Mage guild: https://heroes.thelazy.net/index.php/Mage_Guild
- Also used, opened for the other briefs of this task: https://heroes.thelazy.net/index.php/Primary_skill, https://heroes.thelazy.net/index.php/Secondary_skill, https://heroes.thelazy.net/index.php/Combination_artifact, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33
- `core-numbers.md` (level table, battle experience, level cap) at the base of this task.
