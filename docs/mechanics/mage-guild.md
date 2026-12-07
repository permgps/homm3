# Mage guild: spells per level, the roll by faction weights, learning by Wisdom, the spell book and mana in a guild town

> Roadmap stage 3 (learning and the roll's spells in stage 4) · T-35 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes what a mage guild does: how many spells each level offers, how they are rolled and with which weights for each of our factions, which spells never appear, when the roll happens, which spell levels a hero may learn by Wisdom, the spell book's role and price, and when a hero's mana is restored in a guild town. The guild levels' costs and requirements are in `town-buildings.md` (rows `mageGuild1`…`mageGuild5`) and are not restated here. Task 16 builds the guild buildings with `TownObject.guild` empty per level and the full mana restore through `restoreMana`; the spell table, the roll and learning follow with the spells of stage 4 (task 20); task 17 builds the guild dialog with level shelves from `town-screen.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Levels and their spells.** A guild grows one level at a time, at most to the fifth in most town kinds; the knights' town stops at level **4**, two town kinds at level **3** ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)). Each built level makes a fixed number of spells of that spell level available: **5** of level 1, **4** of level 2, **3** of level 3, **2** of level 4 and **1** of level 5 ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild); the same counts per level in the [guild table](https://heroes.thelazy.net/index.php/Template:Mage_Guilds)). One town kind with a special building gets one more spell per level, and another gets every spell; neither concerns our trees ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **The roll.** The spells of a level are random, drawn with the town kind's own odds for each spell ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)). The wiki gives, per town kind and spell, the chance that one slot of that level holds the spell; the chances of one level add up to **100** per town kind, and a spell with chance **0** never appears in that town kind ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table), section "Spell Slot Probabilities"; the sums are derived from its columns). A spell is not drawn twice in one guild: once a slot holds a spell, the next slot draws among the others, so the remaining odds grow ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table), notes on the formula). When the map has fewer allowed spells than slots, a slot stays empty ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **When the roll happens.** As each level is built ([manual, mage guild](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)); a guild level standing at the start of the game is rolled then (derived: it is built when the game starts).
- **Learning.** A hero who visits a town with a guild learns at once every guild spell it may learn, provided it owns a spell book ([manual, magic system](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_55); [manual, visiting towns](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17)). Which levels it may learn depends on Wisdom: without it, spells of levels 1 and 2; basic Wisdom adds level **3**, advanced level **4**, expert level **5** ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)). Wisdom limits learning only, not casting ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)).
- **Spell book.** A hero needs a spell book to record and cast spells; a hero lacking one buys it in a guild town for **500** gold ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild); [spell book](https://heroes.thelazy.net/index.php/Spell_Book)); the visiting hero buys it from the guild window ([manual, mage guild](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)). The book never passes from one hero to another and is never lost ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)).
- **Mana in a guild town.** A hero regains **1** spell point a day normally, and all of them when its day begins inside a town whose guild has at least one level ([spell points](https://heroes.thelazy.net/index.php/Spell_Point); [manual, magic system](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_55)); the guild page words it as staying overnight ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)). Entering the town does not refill at once; the town screen's text says the refill comes after a day ([manual, town screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49); [manual, visiting towns](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17)).

## Edge cases

- **A guild level above the town's maximum** does not exist (no row in the tree, `town-buildings.md`).
- **Spells that never appear in a town kind**: those with chance **0** in its column ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table)); for the knights' town that is, for example, the level-4 spell `Armageddon` and the level-1 spells `Bloodlust` and `Curse`.
- **Excluded spells.** The two boat spells (`Summon Boat`, level 1; `Scuttle Boat`, level 2) are not in our game (`fixed by the user (CL-12)`: «все заклинания SoD (кроме двух корабельных)»); they are never drawn, and the other spells of their level are drawn with their own unchanged weights.
- **Fewer spells than slots** at a level (possible after exclusions only if the table were short; with our weights every level has more candidates than slots): a slot stays empty ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **No spell book**: the hero learns nothing; after buying the book in the guild it learns at once (derived: learning happens whenever a hero with a book is in the town, [manual, magic system](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_55)).
- **Wisdom too low**: the hero learns the spells of the levels it may learn and leaves the rest; it learns them on a later visit after improving Wisdom.
- **A spell the hero already knows** is not learned again.
- **Mana above the maximum** (a map object may raise mana over it, stage 7): a restore never lowers it (`our value`).
- **A hero in the garrison row** is in the town too; the start-of-day refill reaches it (derived: it starts the day in the town, [spell points](https://heroes.thelazy.net/index.php/Spell_Point)).

## Reference edition vs later edition

- The later edition adds three town kinds with their own guild maxima and weight columns ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild); [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table)). Not adopted.
- The later edition changes at which level one magic class is guaranteed a Wisdom offer ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)); that is a level-up rule (`secondary-skills.md`), not a guild rule.
- The spells per level, the knights' town and woodland town columns, the spell book price and the mana refill: no known differences on the pages read.

## What we adopt

Boundary: the number of spells per guild level, the weighted roll without repeats, the per-town-kind weights as numbers, the roll at construction, the Wisdom levels for learning, the spell book requirement and price, and the start-of-day refill are game rules and numbers adopted as facts; no spell description, picture, window or proper name of the reference game is copied — spell names are generic words, their Russian names and descriptions are our own in `src/i18n/ru.ts`, and the guild dialog's look is ours.

- **Guild maxima**: `order` up to level **4** (`fixed by the user (CL-211)`), `forest` up to level **5** (`fixed by the user (CL-214)`) — the same maxima as the reference trees each faction follows ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **Spells per level** `SPELLS_PER_GUILD_LEVEL` = **5**, **4**, **3**, **2**, **1** for levels 1–5 ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **Faction weights** (assumption A5): `order` takes the weight column of the knights' town, `forest` that of the woodland town ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table)) — the same reference towns whose building trees our factions follow (`town-buildings.md`). The two columns are under *Content tables*.
- **The roll**: for each slot of the level, draw one spell of that spell level among those with weight above zero ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table)), not yet in this guild level and not excluded, with probability weight / sum of the remaining weights, using the game's stored RNG; the result is stored in `TownObject.guild[level - 1]`. It happens when the level is built (the `build` command) and, for a guild level a town has when the game is created, at game creation. Same seed, same spells.
- **Learning**: a hero with a spell book learns every spell of `TownObject.guild` whose spell level is at most its learnable level, when it enters a town of its owner with a guild (a visit), when it stands in the town and a new guild level is built or it buys a spell book there (`our value`: the reference shows learning on a visit; these two cases follow from "every spell the hero may learn" while it is in the town). Learnable level: **2** without Wisdom, **3**, **4**, **5** with basic, advanced, expert Wisdom ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)); in code `max(SPELL_LEVEL_WITHOUT_WISDOM, total(learnSpellLevel))` (`secondary-skills.md`).
- **Spell book** `SPELL_BOOK_COST` **500** gold, bought by the visiting hero at a guild of any level ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)); it cannot be traded and is never lost (as `artifacts.md` already holds).
- **Mana restoration** — the amount is the user's: **the hero's mana is restored in full, to its maximum** (`fixed by the user (CL-112)`, assumption A34). The edge conditions:
  - **on every visit**: when a hero enters a town of its owner that has a guild of any level — moving onto its entrance, or capturing it and standing there — its mana is restored in full at once (`fixed by the user (CL-112)`: «при посещении города с гильдией»);
  - **at day start**: a hero that starts a day in such a town, as the visiting hero or as the garrison hero, is restored in full too ([spell points](https://heroes.thelazy.net/index.php/Spell_Point));
  - no limit per day: leaving and entering again restores again (`our value`);
  - the restore never lowers mana that is above the maximum;
  - a town without a guild restores nothing; a spell book is not needed for the restore.

## What we change and why

- **The refill also happens on entering**, not only after a night in the town: the user's rule says the mana returns on a visit (CL-112); the reference's start-of-day refill is kept as well, so a hero resting in a town is never worse off than in the reference.
- **No daily limit on the refill.** Leaving and re-entering a town costs movement; in stage 3 no adventure spell exists to profit from it. The adventure-spell brief of stage 4 revisits this if a spell makes it cheap.
- **Boat spells are excluded** (CL-12); the other weights of their levels stay unchanged, which keeps each spell's relative odds as in the reference.
- **Learning on building a level or buying the book while in town** (`our value`, above): the pages read describe only the visit, and waiting for the next visit would only add a step.
- **Stage split.** In stage 3 the guild levels exist with `TownObject.guild` empty per level and the mana restore works; the spell table, the roll and learning come with the spells in stage 4 (task 20), using this brief.

No part of this brief was stopped.

## Formula

```
rollGuildLevel(state, townId, level):               // on build of mageGuild<level>, and at game creation for built levels
    faction = town's faction; weights = GUILD_SPELL_WEIGHTS[faction]
    pool = spells s with SPELLS[s].level == level and weights[s] > 0           // boat spells are not in SPELLS
    chosen = []
    repeat SPELLS_PER_GUILD_LEVEL[level] times:
        candidates = pool minus chosen; if empty: stop                          // slot stays empty
        pick s from candidates with probability weights[s] / Σ weights(candidates), stored RNG
        chosen += s
    town.guild[level - 1] = chosen

learnableLevel(state, hero) = max(SPELL_LEVEL_WITHOUT_WISDOM, total(heroBonuses, "learnSpellLevel"))

learnGuildSpells(state, heroId, townId):            // on a visit; on a new guild level or a bought book while in the town
    if hero has no spell book: nothing
    for each level L of town.guild, for each s in town.guild[L-1]:
        if SPELLS[s].level <= learnableLevel and s not in hero.spells: hero.spells += s

guildManaRestore(state, heroId, townId):            // on a visit; at each day start for heroes in the town (both rows)
    if town has a built guild level: restoreMana(state, heroId, "full")       // never lowers mana above the maximum
```

## config.ts keys

- `SPELLS_PER_GUILD_LEVEL = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1 }` ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- `SPELL_BOOK_COST = 500` ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild); [guild table](https://heroes.thelazy.net/index.php/Template:Mage_Guilds)).
- `SPELL_LEVEL_WITHOUT_WISDOM = 2` (derived from [wisdom](https://heroes.thelazy.net/index.php/Wisdom): basic Wisdom is what allows level 3), the key `secondary-skills.md` names.
- The guild maxima are the factions' `mageGuildMax` (`FactionDef`, task 15): `order` **4**, `forest` **5** (`fixed by the user (CL-211, CL-214)`).
- No key for the amount restored: it is always the maximum (`restoreMana(state, heroId, "full")`).

## Content tables

`GUILD_SPELL_WEIGHTS` (task 20, next to `SPELLS`): per faction, the weight of each spell in one slot of its level. Columns: `order` = the knights' town, `forest` = the woodland town, every cell from the [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) (section "Spell Slot Probabilities"). "—" means the guild has no such level. The two boat spells are listed with their reference weights and marked excluded. Each level's weights add up to **100** (derived from the same table).

| Level | Spell (wiki name) | `order` | `forest` | School | Source |
|---|---|---|---|---|---|
| 1 | Bless | 10 | 5 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Bloodlust | 0 | 0 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Cure | 10 | 10 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Curse | 0 | 0 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Dispel | 10 | 10 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Haste | 5 | 10 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Magic Arrow | 30 | 30 | all | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Protection from Fire | 3 | 3 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Protection from Water | 3 | 3 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Shield | 10 | 3 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Slow | 5 | 10 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Stone Skin | 5 | 5 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | Summon Boat (excluded) | 3 | 5 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | View Air | 3 | 3 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 1 | View Earth | 3 | 3 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Blind | 4 | 6 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Death Ripple | 0 | 0 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Disguise | 2 | 2 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Disrupting Ray | 6 | 4 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Fire Wall | 4 | 4 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Fortune | 4 | 6 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Ice Bolt | 50 | 50 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Lightning Bolt | 4 | 4 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Precision | 6 | 6 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Protection from Air | 2 | 2 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Quicksand | 4 | 4 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Remove Obstacle | 4 | 4 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Scuttle Boat (excluded) | 6 | 4 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Visions | 2 | 2 | all | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 2 | Weakness | 2 | 2 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Air Shield | 4 | 8 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Animate Dead | 0 | 0 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Anti-Magic | 12 | 8 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Destroy Undead | 12 | 8 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Earthquake | 4 | 8 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Fireball | 8 | 8 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Force Field | 4 | 4 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Forgetfulness | 8 | 8 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Frost Ring | 16 | 16 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Hypnotize | 4 | 4 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Land Mine | 8 | 8 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Mirth | 4 | 4 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Misfortune | 4 | 4 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Protection from Earth | 4 | 4 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 3 | Teleport | 8 | 8 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Armageddon | 0 | 0 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Berserk | 5 | 5 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Chain Lightning | 10 | 10 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Clone | 5 | 5 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Counterstrike | 5 | 10 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Fire Shield | 5 | 5 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Frenzy | 5 | 5 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Inferno | 5 | 5 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Meteor Shower | 10 | 10 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Prayer | 10 | 5 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Resurrection | 10 | 10 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Slayer | 5 | 5 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Sorrow | 5 | 5 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Town Portal | 10 | 10 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 4 | Water Walk | 10 | 10 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Summon Air Elemental | — | 0 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Dimension Door | — | 20 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Summon Earth Elemental | — | 16 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Summon Fire Elemental | — | 0 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Fly | — | 16 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Implosion | — | 16 | Earth | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Magic Mirror | — | 16 | Air | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Sacrifice | — | 0 | Fire | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |
| 5 | Summon Water Elemental | — | 16 | Water | [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table) |

Task 20 keys this table by its `SpellId`s; the wiki names above are for finding each row on the source page.

## Tests

The user's acceptance: roll tests deterministic from the seed, learning and mana restoration (CL-114). Mana restoration is task 16's (`src/game/town/guild.test.ts` or the town tests), the roll and learning task 20's; expected values are literals with `// brief: docs/mechanics/mage-guild.md#…`.

- **Spells per level**: building `mageGuild1` … `mageGuild5` in a `forest` town fills `guild` with **5**, **4**, **3**, **2**, **1** distinct spells of levels 1–5 ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)); an `order` town has no fifth level (the build is refused, `town-buildings.md`).
- **Weights respected**: no rolled spell has weight **0** in its faction's column ([spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table)) (an `order` guild never holds `Bloodlust`, `Curse` or `Armageddon`; a `forest` guild never holds `Summon Fire Elemental`); no boat spell is ever rolled; no spell repeats within a level.
- **Deterministic**: the same seed and the same build order give the same `guild` lists; a different seed (`example`) gives a different list for at least one level over **20** seeds (`example`).
- **Distribution (seeded, **2000** rolls, `example`)**: at level 2 of either faction `Ice Bolt` appears in most guilds (its weight is **50** of **94** for `order` and of **96** for `forest` once the excluded boat spell is gone; see the note below); this is a smoke check, not an exact frequency.
- **Learning**: a hero with a spell book and no Wisdom learns the level 1–2 spells of a level-3 guild and not its level-3 spells; with basic Wisdom it also learns the level-3 spells; a hero without a book learns nothing and learns at once after buying the book for **500** gold ([wisdom](https://heroes.thelazy.net/index.php/Wisdom), [mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)); a known spell is not added twice.
- **Mana on a visit**: a hero with **3** of **20** mana (`example`) entering an own town with `mageGuild1` has **20** at once; entering an own town without a guild leaves **3**; a hero with **25** of **20** (`example`) keeps **25**.
- **Mana at day start**: a hero standing in the town (visiting row) and another in its garrison row both have full mana after the day advances; a hero next to the town (not in it) gets only the normal daily regeneration.

Note on the distribution test: the excluded boat spell of level 2 (`Scuttle Boat`) has weight **6** for `order` and **4** for `forest`, so the remaining level-2 weights add up to **94** and **96** (derived from the column sums of the [spell slot table](https://heroes.thelazy.net/index.php/Template:Spell_probability_table): 100 − 6 = 94, 100 − 4 = 96), and `Ice Bolt` holds **50** of them in the first slot. The test asserts only "most guilds".

## Sources

Study line of T-35: `Mage_Guild`, `Wisdom`.

- https://heroes.thelazy.net/index.php/Mage_Guild — levels per town kind, spells per level, the weighted roll, the spell book price, the overnight refill.
- https://heroes.thelazy.net/index.php/Wisdom — spell levels learnable per Wisdom level; Wisdom needed only to learn.
- https://heroes.thelazy.net/index.php/Template:Spell_probability_table — the per-slot weights of every spell in every town kind and the notes on drawing without repeats.
- https://heroes.thelazy.net/index.php/Template:Unavailable_spells_by_town — spells never offered by a town kind (the zero weights above).
- https://heroes.thelazy.net/index.php/Template:Mage_Guilds — the guild table: spells per level and the spell book with level 1.
- https://heroes.thelazy.net/index.php/Spell_Point — daily regeneration and the full refill when a day starts in a guild town.
- https://heroes.thelazy.net/index.php/Spell_Book — what the book is for, its price, it cannot be traded or lost.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17 — entering a town: learning at once, the refill after a day.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49 — the town screen's summary of what towns do for heroes.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52 — the guild window and buying the book.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_55 — learning on a visit, the book requirement, the refill at day start.

Project files read: `docs/mechanics/town-buildings.md` (guild rows and maxima), `src/game/content/skills.ts` (`learnSpellLevel` of Wisdom), `src/game/hero/mana.ts` (`restoreMana`).
