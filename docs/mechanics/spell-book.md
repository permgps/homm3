# Spell book: who has one, buying it, the four schools and five levels, mana costs and their reductions, and the book screen

> Roadmap stage 4 · T-40 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes what the spell book is and how a hero's spells are kept and priced: which heroes start with a book, where and for how much a hero buys one, the four schools and the five spell levels, spells of several schools, the mana cost of a spell at each school level and what lowers it, how the four school skills give a school level, and how the book sorts and filters spells. Its *Content tables* hold one row per spell of the game with its schools, level, kind and four costs. The battle spells' effects are in `battle-spells.md` and its four school files; the eight adventure spells' effects are task 22's `adventure-spells.md`; the guild roll and learning by Wisdom are in `mage-guild.md`. The last two sections study the reference book screen and spell targeting by function and give our own design (task 23 builds it). A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **What the book is.** A hero keeps its learned spells in a spell book and needs the book to cast any spell ([spell book](https://heroes.thelazy.net/index.php/Spell_Book); [spell](https://heroes.thelazy.net/index.php/Spell)). Without a book a hero neither learns nor casts.
- **Who starts with one.** Heroes of the magic classes start with a book; heroes of the might classes usually do not, with two might classes as exceptions that start with one ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)). The hero tables carry a starting-spell column for heroes whose class starts with a book: for example each hero of the knights' town's magic class holds one level-1 to level-3 spell ([hero table of that class](https://heroes.thelazy.net/index.php/Template:Cleric_hero_table); column layout in the [hero table](https://heroes.thelazy.net/index.php/Template:Hero_table)); a hero whose specialty is a spell starts with that spell (`specialties.md`, [hero specialty](https://heroes.thelazy.net/index.php/Hero_specialty)).
- **Buying a book.** A hero without one buys it at a mage guild for **500** gold ([spell book](https://heroes.thelazy.net/index.php/Spell_Book); [spell](https://heroes.thelazy.net/index.php/Spell)); the guild of any level sells it (`mage-guild.md`). The book cannot be passed to another hero and is never lost, not even in a defeat ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)).
- **Schools.** Every spell belongs to one of four schools — air, earth, fire, water — except two that belong to all four: the magic arrow and the visions spell ([schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)). Each school has a secondary skill of the same name ([schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)).
- **Levels.** Each spell has a level from **1** to **5** ([spell](https://heroes.thelazy.net/index.php/Spell); [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); the level decides the guild level that offers it (`mage-guild.md`) and the Wisdom a hero needs to learn it ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)).
- **School level.** A hero without the school's skill casts at the plain level, which has the effect of the basic level; the skill at basic, advanced and expert gives the basic, advanced and expert effects ([schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic); [spell](https://heroes.thelazy.net/index.php/Spell); [air magic](https://heroes.thelazy.net/index.php/Air_Magic), [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic), [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic), [water magic](https://heroes.thelazy.net/index.php/Water_Magic)). A spell of several schools is cast at the hero's best level among them ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)).
- **Cost.** Each spell costs spell points; its page gives the price without the school and the price with it ([spell](https://heroes.thelazy.net/index.php/Spell)). Holding the school's skill lowers the price by **1**, **2**, **3**, **4**, **5** points for spells of levels 1–5, the same at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction table; [schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)). One water spell of level 3 has four different prices (15 / 12 / 6 / 3, [teleport](https://heroes.thelazy.net/index.php/Teleport); `battle-spells-water.md`). A hero cannot cast a spell that costs more than the points it has ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Other cost changes.** In battle, two creature abilities change the price of one hero's battle spells by **2** points, down for the own hero and up for the enemy hero; they do not touch adventure spells ([mage](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage); `creature-abilities.md`, `spellCostModifier`). The two reductions — the school and the creatures — add up ([mage](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage)).
- **Two kinds.** The book lists spells by school and splits them into battle spells and adventure spells; a battle spell is cast only in battle, an adventure spell only on the map ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **The adventure spells.** Eight adventure spells exist besides the two boat spells: visions (all schools, level **2**, **4**/**2**), disguise (air, level **2**, **4**/**2**), view air (air, level **1**, **2**/**1**), view earth (earth, level **1**, **2**/**1**), fly (air, level **5**, **20**/**15**), water walk (water, level **4**, **12**/**8**), dimension door (air, level **5**, **25**/**20**) and town portal (earth, level **4**, **16**/**12**) ([visions](https://heroes.thelazy.net/index.php/Visions), [disguise](https://heroes.thelazy.net/index.php/Disguise), [view air](https://heroes.thelazy.net/index.php/View_Air), [view earth](https://heroes.thelazy.net/index.php/View_Earth), [fly](https://heroes.thelazy.net/index.php/Fly), [water walk](https://heroes.thelazy.net/index.php/Water_Walk), [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door), [town portal](https://heroes.thelazy.net/index.php/Town_Portal)). Their effects are task 22's brief; dimension door may be cast up to **2**, **3** or **4** times a day by school level ([dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)), the one per-day count the book keeps.

## Edge cases

- **No book**: the hero learns nothing in a guild and casts nothing; buying the book in a guild town lets it learn the guild's spells at once (`mage-guild.md`).
- **A second book**: a hero that has a book cannot buy another (derived: the book sits in its own slot of the paper doll, `artifacts.md`).
- **A book in the backpack does not count** (derived: the book has its own slot and cannot be moved out of it, `artifacts.md`); "has a book" means the book slot is filled.
- **Not enough gold**: the purchase is refused.
- **A spell of all schools** costs the reduced price with any one of the four school skills and is cast at the best of the four levels ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); [schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)).
- **Plain level = basic effect**, full price ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Cost after all reductions** cannot drop below **0** (`our value`, as `creature-abilities.md` already holds for the creatures' change); with the reference numbers no battle price reaches it (the cheapest reduced battle price is **4**, minus **2**).
- **Not enough mana**: the cast is refused (the cast commands of tasks 21 and 22 check it with `manaCost`).
- **A known spell** is not added twice to the book.

## Reference edition vs later edition

- The later edition adds town kinds whose heroes start with or without a book differently and adds new spells to some schools ([spell](https://heroes.thelazy.net/index.php/Spell); [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Not adopted.
- Disguise lasts until the caster's next turn in the later edition, one day here ([disguise](https://heroes.thelazy.net/index.php/Disguise)); an effect question for task 22. Not adopted.
- The later edition fixes bugs of fly and water walk ([fly](https://heroes.thelazy.net/index.php/Fly), [water walk](https://heroes.thelazy.net/index.php/Water_Walk)); effects are task 22's.
- The book's price, the four schools, the five levels, the cost reduction by level and the eight adventure spells' schools, levels and costs: no known differences on the pages read.

## What we adopt

Boundary: the book requirement, who starts with a book, the book's price and that it cannot be traded or lost, the four schools and five levels, the spells of all schools, the school level from the school skills, the cost pair of every spell and the reduction by level, the battle and adventure kinds and the eight adventure spells' schools, levels and costs are game rules and numbers adopted as facts; no spell description, in-game text, picture, screen layout or proper name of the reference game is copied — spell ids are generic English words of our own, Russian names and descriptions are ours in `src/i18n/ru.ts`, and the book screen is our own design.

- **A book is the `spellbook` artifact in the slot `spellbook`** (`artifacts.md`): `hasSpellBook(hero)` is `true` when `hero.artifacts.equipped.spellbook` is set.
- **Starting book**: a new hero whose class kind is in `STARTING_SPELLBOOK_CLASS_KINDS` = `["magic"]` gets the book (`our value` reading of [spell book](https://heroes.thelazy.net/index.php/Spell_Book): magic classes start with one; no class of ours copies the two might exceptions). The rule reads the class's `kind`, never a class or hero id.
- **Starting spells**: a hero definition may list `startingSpells` (spell ids, data); a new hero with a book knows them from the start ([hero table of that class](https://heroes.thelazy.net/index.php/Template:Cleric_hero_table): one spell per such hero; a spell specialist's own spell, `specialties.md`). The provisional magic heroes of `HEROES` get one level-1 spell each (`our value`, which one: `orderChaplainCrane` `bless`, `forestSeerVane` `slow`); the final hero table (task 28) fills it for every hero.
- **Buying**: `buySpellBook { townId, heroId }` — the town's visiting hero or its garrison hero (both are in the town), a town with a built guild of any level, a hero without a book, `SPELL_BOOK_PRICE` = **500** gold ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)); the book is put in the hero's `spellbook` slot and the hero learns the guild's spells it may learn at once (`mage-guild.md`). The garrison hero may buy too (`our value`: it stands in the same town; the reference window serves the visiting hero).
- **Schools** `School = "air" | "earth" | "fire" | "water"`; `SpellDef.schools` lists one school, or all four for `magicArrow` and `visions` ([schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)).
- **School level** of a hero for a spell = the best over the spell's schools of the `schoolLevel` bonus total with that school as subtype, at most **3** (0 none, 1 basic, 2 advanced, 3 expert); the four school skills give `schoolLevel` **1**, **2**, **3** at basic, advanced and expert (`secondary-skills.md`, effect table; [air magic](https://heroes.thelazy.net/index.php/Air_Magic)). Artifacts that raise a school level use the same bonus type (`artifacts.md`).
- **Cost** = `SpellDef.cost[schoolLevel]`, four numbers per spell: the page's full price at none and its reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)), except the one spell with four prices; then minus the hero's `spellCostReduction` total (the best over the spell's schools, a bonus without subtype counting for every school) — the bonus type through which artifacts of ours and, in battle, the creatures' cost change (`creature-abilities.md`, task 21) reach the price; never below `SPELL_COST_MIN` = **0** (`our value`).
- **Kinds**: `SpellDef.kind` `"battle"` or `"adventure"`; the book filters by it.
- **Uses per day**: `Hero.spellUsesToday: Record<spellId, number>` counts adventure casts of the current day for spells with a daily limit (dimension door, [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door)); it is emptied when the hero's day starts. Task 22 reads and writes it.
- **The book's spells**: `Hero.spells: string[]`, spell ids in the order learned; learning adds a spell only once.

## What we change and why

- **Starting book by class kind** (`our value`): the reference gives books to the magic classes and to two might classes by name; our classes are our own, and a rule on the class kind keeps the data the only place to decide.
- **The garrison hero may buy the book** (`our value`, above): it stands in the town like the visiting hero; the buy command already serves both for war machines (`blacksmith.md`).
- **Cost floor 0** (`our value`): the pages read give no floor; `creature-abilities.md` already fixed "never below 0" for the creatures' change.
- **A general cost reduction bonus** (R04): the reference has no artifact that lowers a hero's spell price; the bonus type `spellCostReduction` (with or without a school subtype) exists in `bonus-system.md` so that one of our artifacts or a creature can lower it as data.
- **Spell ids of our own words**: the summon spells' wiki names hold a creature word of the reference; our ids are `summonAirSpirit`, `summonEarthSpirit`, `summonFireSpirit`, `summonWaterSpirit` (the battle-spell briefs); the level-4 fire area spell is `fireBlast` (`battle-spells-fire.md`, stopped there for its proper-name wiki title).
- **No boat spells** (`fixed by the user (CL-12)`: «кроме двух корабельных»): the two boat spells are not in `SPELLS`.

No part of this brief was stopped. The spell `fireBlast` keeps the provisional id that `battle-spells-fire.md` recorded as a stopped part.

## Formula

```
hasSpellBook(hero) = hero.artifacts.equipped.spellbook is set

schoolLevel(state, heroId, spell):                       // 0 none … 3 expert
    hb = heroBonuses(state, heroId)
    return min(3, max over s in SPELLS[spell].schools of total(hb, "schoolLevel", s))

manaCost(state, heroId, spell):
    lvl = schoolLevel(state, heroId, spell)
    reduction = max over s in SPELLS[spell].schools of total(hb, "spellCostReduction", s)   // no-subtype bonuses count for every school
    // battle: + the battle side's cost change (task 21, spellCostModifier)
    return max(SPELL_COST_MIN, SPELLS[spell].cost[lvl] − reduction)

buySpellBook(state, townId, heroId):
    refuse "invalid": unknown town or hero
    refuse "rule": hero is neither the town's visiting nor its garrison hero; no built guildLevel building; hasSpellBook(hero)
    refuse "resources": owner's gold < SPELL_BOOK_PRICE
    gold −= SPELL_BOOK_PRICE; giveArtifact(hero, "spellbook")    // lands in the free spellbook slot
    events: spellBookBought, then learnGuildSpells(…) (mage-guild.md)

createHero(def): book if class kind ∈ STARTING_SPELLBOOK_CLASS_KINDS; spells = def.startingSpells if the hero has a book, else []
day start: hero.spellUsesToday = {}
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `SPELL_BOOK_PRICE` | 500 | [spell book](https://heroes.thelazy.net/index.php/Spell_Book) (`mage-guild.md` names it `SPELL_BOOK_COST`; one key, this name) |
| `SPELL_COST_MIN` | 0 | `our value` (as `creature-abilities.md`) |
| `SCHOOL_LEVEL_MAX` | 3 | [schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic): none, basic, advanced, expert |
| `STARTING_SPELLBOOK_CLASS_KINDS` | `["magic"]` | exists (task 06); [spell book](https://heroes.thelazy.net/index.php/Spell_Book) |

The guild keys (`GUILD_SPELLS_PER_LEVEL`, the spells per level) are `mage-guild.md`'s. The four costs of each spell live in `SPELLS`, not in `config.ts`.

## Content tables

One row per spell of the game: 59 battle spells (every hero-castable battle spell of `battle-spells.md` and its four school files) and the eight adventure spells; no boat spell (`fixed by the user (CL-12)`), no creature-only spell (`battle-spells.md` → *Creature-only spells*). Costs are for school level none, basic, advanced, expert. The battle rows are cross-checked against the school files' *Content tables*; the adventure rows are read from each spell's page (school, level and the cost pair only).

| Id | Schools | Level | Kind | None | Basic | Advanced | Expert | Source |
|---|---|---|---|---|---|---|---|---|
| `magicArrow` | air, earth, fire, water | 1 | battle | 5 | 4 | 4 | 4 | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); `battle-spells.md` → *Content tables* (cross-checked) |
| `haste` | air | 1 | battle | 6 | 5 | 5 | 5 | [haste](https://heroes.thelazy.net/index.php/Haste); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `disruptingRay` | air | 2 | battle | 10 | 8 | 8 | 8 | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `fortune` | air | 2 | battle | 7 | 5 | 5 | 5 | [fortune](https://heroes.thelazy.net/index.php/Fortune); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `lightningBolt` | air | 2 | battle | 10 | 8 | 8 | 8 | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `precision` | air | 2 | battle | 8 | 6 | 6 | 6 | [precision](https://heroes.thelazy.net/index.php/Precision); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `protectionFromAir` | air | 2 | battle | 7 | 5 | 5 | 5 | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `airShield` | air | 3 | battle | 12 | 9 | 9 | 9 | [air shield](https://heroes.thelazy.net/index.php/Air_Shield); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `destroyUndead` | air | 3 | battle | 15 | 12 | 12 | 12 | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `hypnotize` | air | 3 | battle | 18 | 15 | 15 | 15 | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `chainLightning` | air | 4 | battle | 24 | 20 | 20 | 20 | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `counterstrike` | air | 4 | battle | 24 | 20 | 20 | 20 | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `magicMirror` | air | 5 | battle | 25 | 20 | 20 | 20 | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `summonAirSpirit` | air | 5 | battle | 25 | 20 | 20 | 20 | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); `battle-spells-air.md` → *Content tables* (cross-checked) |
| `bloodlust` | fire | 1 | battle | 5 | 4 | 4 | 4 | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `curse` | fire | 1 | battle | 6 | 5 | 5 | 5 | [curse](https://heroes.thelazy.net/index.php/Curse); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `protectionFromFire` | fire | 1 | battle | 5 | 4 | 4 | 4 | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `blind` | fire | 2 | battle | 10 | 8 | 8 | 8 | [blind](https://heroes.thelazy.net/index.php/Blind); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `fireWall` | fire | 2 | battle | 8 | 6 | 6 | 6 | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `fireball` | fire | 3 | battle | 15 | 12 | 12 | 12 | [fireball](https://heroes.thelazy.net/index.php/Fireball); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `landMine` | fire | 3 | battle | 18 | 15 | 15 | 15 | [land mine](https://heroes.thelazy.net/index.php/Land_Mine); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `misfortune` | fire | 3 | battle | 12 | 9 | 9 | 9 | [misfortune](https://heroes.thelazy.net/index.php/Misfortune); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `armageddon` | fire | 4 | battle | 24 | 20 | 20 | 20 | [armageddon](https://heroes.thelazy.net/index.php/Armageddon); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `berserk` | fire | 4 | battle | 20 | 16 | 16 | 16 | [berserk](https://heroes.thelazy.net/index.php/Berserk); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `fireShield` | fire | 4 | battle | 16 | 12 | 12 | 12 | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `frenzy` | fire | 4 | battle | 16 | 12 | 12 | 12 | [frenzy](https://heroes.thelazy.net/index.php/Frenzy); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `fireBlast` | fire | 4 | battle | 16 | 12 | 12 | 12 | [the level-4 fire area spell](https://heroes.thelazy.net/index.php/Inferno_%28spell%29); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `slayer` | fire | 4 | battle | 16 | 12 | 12 | 12 | [slayer](https://heroes.thelazy.net/index.php/Slayer); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `sacrifice` | fire | 5 | battle | 25 | 20 | 20 | 20 | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `summonFireSpirit` | fire | 5 | battle | 25 | 20 | 20 | 20 | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); `battle-spells-fire.md` → *Content tables* (cross-checked) |
| `slow` | earth | 1 | battle | 6 | 5 | 5 | 5 | [slow](https://heroes.thelazy.net/index.php/Slow); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `stoneSkin` | earth | 1 | battle | 5 | 4 | 4 | 4 | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `shield` | earth | 1 | battle | 5 | 4 | 4 | 4 | [shield](https://heroes.thelazy.net/index.php/Shield); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `quicksand` | earth | 2 | battle | 8 | 6 | 6 | 6 | [quicksand](https://heroes.thelazy.net/index.php/Quicksand); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `deathRipple` | earth | 2 | battle | 10 | 8 | 8 | 8 | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `animateDead` | earth | 3 | battle | 15 | 12 | 12 | 12 | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `antiMagic` | earth | 3 | battle | 15 | 12 | 12 | 12 | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `earthquake` | earth | 3 | battle | 20 | 17 | 17 | 17 | [earthquake](https://heroes.thelazy.net/index.php/Earthquake); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `forceField` | earth | 3 | battle | 12 | 9 | 9 | 9 | [force field](https://heroes.thelazy.net/index.php/Force_Field); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `protectionFromEarth` | earth | 3 | battle | 12 | 9 | 9 | 9 | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `meteorShower` | earth | 4 | battle | 16 | 12 | 12 | 12 | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `resurrection` | earth | 4 | battle | 20 | 16 | 16 | 16 | [resurrection](https://heroes.thelazy.net/index.php/Resurrection); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `sorrow` | earth | 4 | battle | 16 | 12 | 12 | 12 | [sorrow](https://heroes.thelazy.net/index.php/Sorrow); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `implosion` | earth | 5 | battle | 30 | 25 | 25 | 25 | [implosion](https://heroes.thelazy.net/index.php/Implosion); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `summonEarthSpirit` | earth | 5 | battle | 25 | 20 | 20 | 20 | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); `battle-spells-earth.md` → *Content tables* (cross-checked) |
| `bless` | water | 1 | battle | 5 | 4 | 4 | 4 | [bless](https://heroes.thelazy.net/index.php/Bless); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `cure` | water | 1 | battle | 6 | 5 | 5 | 5 | [cure](https://heroes.thelazy.net/index.php/Cure); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `dispel` | water | 1 | battle | 5 | 4 | 4 | 4 | [dispel](https://heroes.thelazy.net/index.php/Dispel); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `protectionFromWater` | water | 1 | battle | 5 | 4 | 4 | 4 | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `iceBolt` | water | 2 | battle | 8 | 6 | 6 | 6 | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `removeObstacle` | water | 2 | battle | 7 | 5 | 5 | 5 | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `weakness` | water | 2 | battle | 8 | 6 | 6 | 6 | [weakness](https://heroes.thelazy.net/index.php/Weakness); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `forgetfulness` | water | 3 | battle | 12 | 9 | 9 | 9 | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `frostRing` | water | 3 | battle | 12 | 9 | 9 | 9 | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `mirth` | water | 3 | battle | 12 | 9 | 9 | 9 | [mirth](https://heroes.thelazy.net/index.php/Mirth); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `teleport` | water | 3 | battle | 15 | 12 | 6 | 3 | [teleport](https://heroes.thelazy.net/index.php/Teleport); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `clone` | water | 4 | battle | 24 | 20 | 20 | 20 | [clone](https://heroes.thelazy.net/index.php/Clone); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `prayer` | water | 4 | battle | 16 | 12 | 12 | 12 | [prayer](https://heroes.thelazy.net/index.php/Prayer); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `summonWaterSpirit` | water | 5 | battle | 25 | 20 | 20 | 20 | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); `battle-spells-water.md` → *Content tables* (cross-checked) |
| `visions` | air, earth, fire, water | 2 | adventure | 4 | 2 | 2 | 2 | [visions](https://heroes.thelazy.net/index.php/Visions); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `disguise` | air | 2 | adventure | 4 | 2 | 2 | 2 | [disguise](https://heroes.thelazy.net/index.php/Disguise); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `viewAir` | air | 1 | adventure | 2 | 1 | 1 | 1 | [view air](https://heroes.thelazy.net/index.php/View_Air); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `viewEarth` | earth | 1 | adventure | 2 | 1 | 1 | 1 | [view earth](https://heroes.thelazy.net/index.php/View_Earth); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `fly` | air | 5 | adventure | 20 | 15 | 15 | 15 | [fly](https://heroes.thelazy.net/index.php/Fly); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `waterWalk` | water | 4 | adventure | 12 | 8 | 8 | 8 | [water walk](https://heroes.thelazy.net/index.php/Water_Walk); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `dimensionDoor` | air | 5 | adventure | 25 | 20 | 20 | 20 | [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| `townPortal` | earth | 4 | adventure | 16 | 12 | 12 | 12 | [town portal](https://heroes.thelazy.net/index.php/Town_Portal); cost pair read from the page, reduced price at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell)) |

Spell ids sorted by school (a spell of all schools counted once): air 13 battle + 4 adventure (`disguise`, `viewAir`, `fly`, `dimensionDoor`), earth 15 + 2, fire 16 + 0, water 14 + 1, all schools `magicArrow`, `visions`. Total **67** (derived: 59 + 8).

## Tests

The user's acceptance: a mana-cost test (CL-126). Expected values are literals with `// brief: docs/mechanics/spell-book.md#…`; inputs marked `example` are ours.

- **Cost at each school level** (rows of *Content tables*): `magicArrow` **5**, **4**, **4**, **4**; `haste` (air, level 1) **6**, **5**, **5**, **5**; `fireball` (fire, level 3) **15**, **12**, **12**, **12**; `meteorShower` (earth, level 4) **16**, **12**, **12**, **12**; `iceBolt` (water, level 2) **8**, **6**, **6**, **6**; `implosion` (earth, level 5) **30**, **25**, **25**, **25**; `teleport` **15**, **12**, **6**, **3**.
- **School level from the skills**: basic, advanced and expert of each of the four school skills give school level **1**, **2**, **3** for a spell of that school and **0** for a spell of another school ([air magic](https://heroes.thelazy.net/index.php/Air_Magic) and the three others; `secondary-skills.md`).
- **Best of several schools**: a hero with basic fire and expert water casts `magicArrow` at level **3** and pays **4** ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)).
- **A cost-reducing skill**: basic air lowers `lightningBolt` from **10** to **8** ([lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt)).
- **A cost-reducing artifact** (a test artifact, `example`): `spellCostReduction` **2** without a subtype lowers `haste` at basic from **5** to **3**; with subtype `fire` it lowers `fireball` and not `haste`; a reduction of **50** (`example`) gives **0**, not below.
- **Buying the book**: a hero without a book in its own guild town with **600** gold (`example`) pays **500** and keeps **100**; the book is in its `spellbook` slot; it learns the guild's spells it may learn. Refused with `"rule"` for a hero that has a book or stands outside the town, or in a town without a guild; with `"resources"` at **499** gold (`example`); a refusal leaves the state unchanged.
- **Starting book and spells**: a new hero of a magic class has the book and its `startingSpells`; a might-class hero has neither.
- **Uses per day**: `spellUsesToday` is `{}` after the day starts.

## Reference layout (by function)

Described by function only, from the pages read ([spell](https://heroes.thelazy.net/index.php/Spell): "listed by the school and divided into combat spells and adventure spells"; the targeting rules on [dimension door](https://heroes.thelazy.net/index.php/Dimension_Door), [town portal](https://heroes.thelazy.net/index.php/Town_Portal), [fireball](https://heroes.thelazy.net/index.php/Fireball)); no picture is stored or copied.

- **The book.** An open two-page book over the current screen. Tabs along the edge choose a school (and a tab for all schools); two corner tabs switch between battle spells and adventure spells. Each page shows a grid of spells; an entry shows the spell's picture, its name, its level and its cost for this hero, and the school level at which this hero casts it. Pages turn when the list is longer than a spread. The hero's spell points are shown on the book. Spells the hero cannot pay for are still listed.
- **Choosing and casting.** Clicking a spell casts it (closing the book); a right-click shows the spell's description at the hero's school level. A battle spell in the adventure book or the reverse cannot be cast there.
- **Battle targeting.** After choosing a spell in battle the book closes and the cursor becomes a spell cursor over valid targets; the area of an area spell is not drawn in advance, the cursor shows only whether the hex is a valid target; one click casts; a right-click or the cancel key leaves targeting. A spell with no target (all units, a summon) is cast at once from the book. The cast button sits in the battle's command bar; a creature that casts has its own action through its cursor.
- **Map targeting.** Dimension door asks for a destination tile within its range, with a cursor that shows valid tiles. Town portal at the lower school level goes to the nearest own town at once; at the higher levels it opens a list of own towns to choose from ([town portal](https://heroes.thelazy.net/index.php/Town_Portal)). Other adventure spells act at once on the hero or the map.

## Our design

Our own look (book frame and tabs from the stained-wood and gilt-frame textures, F-14); every value here is `our value`.

- **Layouts.** `desktop`: a two-page book over the screen, left page the list, right page the selected spell's card. `compact-landscape`: full screen, two columns of spell cards, the selected card's details in a bottom strip. `portrait`: full screen, one page as a vertical list of cards, the details expand under the selected card.
- **Filters.** Tabs by school — «Воздух», «Земля», «Огонь», «Вода» — plus «Все»; a toggle «Бой / Карта» (defaults to the context: battle in a battle, map on the map). A spell of all schools shows under every school tab. Sorted by level, then by name.
- **Spell card.** Icon (the spell's frame), name, level, cost for this hero (red when the hero has too few points), school level badge and a one-line effect summary at the hero's school level (damage or effect value from `spellEffectValue`); a spell of the other kind is shown dimmed and cannot be cast here.
- **Choosing and casting.** Tap selects a card; a second tap on the same card or the button «Колдовать» casts. No long-press is needed for any action; the description is part of the selected card, never only on hover.
- **Battle targeting.** After «Колдовать» the book closes and valid targets are highlighted; the first tap on a hex previews: the affected units are outlined (the whole area for an area spell) and the status line shows the estimate (damage and creatures killed per unit, or the effect); a second tap on the same hex casts; «Отмена» leaves targeting. A spell without a target asks for one confirmation tap. The battle panel holds «Колдовать» (disabled with its reason when the hero already cast this round or has no book) and, for an acting creature caster, «Колдовать (N)» with its casts left.
- **Map targeting.** Dimension door and similar: valid tiles are highlighted, the first tap previews with a status-line hint, the second tap casts, «Отмена» leaves. Town portal with a choice opens a list of own towns (name, distance in days) as cards; with no choice the cast goes to the town the rule picks after one confirmation.
- **Touch and safety.** Every tab, card and button is at least 44 × 44 px; the book respects the safe areas (`env(safe-area-inset-*)`); nothing is shown only on hover; keyboard shortcuts (if any) have the same tap path.

## Sources

Study line of T-40: `Spell_book`, `Spells`, `Magic_school` (CL-668). On the wiki these three names are redirects; each was opened and followed to its page.

- https://heroes.thelazy.net/index.php/Spell_book — redirect to the spell book page.
- https://heroes.thelazy.net/index.php/Spell_Book — the book's purpose, who starts with one, the price, no trade, never lost.
- https://heroes.thelazy.net/index.php/Spells — redirect to the list of spells.
- https://heroes.thelazy.net/index.php/List_of_spells — every spell with school, level, cost and area; the damage equations.
- https://heroes.thelazy.net/index.php/Magic_school — redirect to the schools page.
- https://heroes.thelazy.net/index.php/Schools_of_magic — the four schools, the two spells of all schools, plain level = basic effect, the reduction the same at every skill level.
- https://heroes.thelazy.net/index.php/Spell — the cost reduction by level, casting needs points, battle and adventure kinds, how the book sorts spells.
- https://heroes.thelazy.net/index.php/Air_Magic, https://heroes.thelazy.net/index.php/Earth_Magic, https://heroes.thelazy.net/index.php/Fire_Magic, https://heroes.thelazy.net/index.php/Water_Magic — the school skills: reduced cost and stronger effects by level.
- https://heroes.thelazy.net/index.php/Visions, https://heroes.thelazy.net/index.php/Disguise, https://heroes.thelazy.net/index.php/View_Air, https://heroes.thelazy.net/index.php/View_Earth, https://heroes.thelazy.net/index.php/Fly, https://heroes.thelazy.net/index.php/Water_Walk, https://heroes.thelazy.net/index.php/Dimension_Door, https://heroes.thelazy.net/index.php/Town_Portal — school, level and cost pair of the eight adventure spells; the daily casts of dimension door; the town list of town portal.
- https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage — the creatures' cost change of 2 points, battle spells only, adding to the school reduction.
- https://heroes.thelazy.net/index.php/Hero, https://heroes.thelazy.net/index.php/List_of_heroes, https://heroes.thelazy.net/index.php/Template:Castle_hero_table, https://heroes.thelazy.net/index.php/Template:Cleric_hero_table, https://heroes.thelazy.net/index.php/Template:Hero_table — heroes' starting spells.

Project files read: `docs/mechanics/battle-spells.md` and its four school files (the battle rows), `docs/mechanics/mage-guild.md` (the price, buying, learning), `docs/mechanics/secondary-skills.md` (school levels, Wisdom), `docs/mechanics/specialties.md` (a spell specialist's starting spell), `docs/mechanics/creature-abilities.md` (the creatures' cost change), `docs/mechanics/artifacts.md` (the book's slot), `src/game/content/skills.ts`, `src/game/hero/create.ts`.
