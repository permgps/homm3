# Battle spells: general rules of casting, power, damage, resistance, immunity and duration

> Roadmap stage 4 (wall damage in stage 5) · T-41, general part · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes the rules every battle spell shares: what a school level changes, how spell power turns into damage and rounds, which modifiers touch spell damage and in what order, who resists and who is immune, which spells act on the mind, the one hero cast per round, mass versions, areas on hexes, summoning, raising the dead, mind control, obstacles made by spells, dispelling, stacking and the siege spells. It also holds the one battle spell that belongs to every school (`magicArrow`), the shapes `SpellDef`, `SpellTarget` and `SpellEffectSpec` that task 20 transcribes, the bonus types the spell briefs need, and the list of creature-only spells that stay out of our spell table. The spells of one school are in `battle-spells-air.md` and `battle-spells-fire.md` (this task) and `battle-spells-earth.md` and `battle-spells-water.md` (task 19); each spell is described in exactly one file. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### Schools, levels and costs

- **Four schools, five levels.** Each spell has a school (fire, air, water or earth), or all four at once; each has a level from 1 to 5 ([spell](https://heroes.thelazy.net/index.php/Spell), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Spells are split into battle spells and adventure spells; a battle spell is cast only in battle ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **School level.** A hero with no skill in a spell's school still casts it, with the effect of the basic level ([spell](https://heroes.thelazy.net/index.php/Spell)). The skill of the school raises the effect at basic, advanced and expert ([spell template](https://heroes.thelazy.net/index.php/Template:Spell): every spell page gives a basic, an advanced and an expert effect). So every spell has four rows — none, basic, advanced, expert — and the none row equals the basic row.
- **Cost.** A spell page gives two prices, without and with the school ([spell](https://heroes.thelazy.net/index.php/Spell), e.g. [haste](https://heroes.thelazy.net/index.php/Haste) 6/5). The reduction is **1**, **2**, **3**, **4**, **5** spell points for levels 1–5 and is the same at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction table). So the four costs are `[full, reduced, reduced, reduced]`. One water spell of level 3 is the exception with four different prices (15/12/6/3, [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); it belongs to `battle-spells-water.md`.
- **A spell of several schools.** `magicArrow` belongs to all four schools; the hero casts it at its best level among them, and a resistance or vulnerability of a creature to any school reaches it ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)).

### Spell power, damage and its modifiers

- **Power.** The strength of damage, healing, summoning and control thresholds is `base + power × factor`, where base depends on the school level and the factor is fixed per spell ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells), damage equation column; every damage spell page, e.g. [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt)). Power is the hero's power skill, at least **1** (`primary-skills.md`, [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)). Some spells ignore power entirely: in our two schools `disruptingRay`, `frenzy`, `berserk` ([spell](https://heroes.thelazy.net/index.php/Spell), "spells unaffected by spell power").
- **No separate damage page.** The study line names a `Spell_damage` page; the wiki has none (both spellings answer "not found"; its search offers only reduction pages and the list of direct damage spells, [direct damage spells](https://heroes.thelazy.net/index.php/Direct_damage_spells)). The damage rules below are read from the spell pages and the pages they link.
- **What raises spell damage.** The Sorcery skill: **+5 %**, **+10 %**, **+15 %** at basic, advanced, expert ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)). An orb artifact of the spell's school: **+50 %** (`artifacts.md`, [artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)); several orbs on a spell of all schools do not stack ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)). A hero's specialty in the spell (`specialties.md`). An elemental creature's vulnerability: **double** damage from the listed spells ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **How the raisers combine.** The armageddon page gives the largest damage a hero can deal, **375154**, for power **99**, expert fire, expert Sorcery as a specialty at hero level **6424** and the fire orb ([armageddon](https://heroes.thelazy.net/index.php/Armageddon)). Derived: the spell's own damage is 120 + 99 × 50 = **5070** (expert base and factor, [armageddon](https://heroes.thelazy.net/index.php/Armageddon)); Sorcery with its specialty is 15 % × (1 + 0.05 × 6424) = 4833 % (the page's 5 % per level); 5070 × 1.5 × 49.33 = 375154.6, which rounds down to the page's number, while adding the two (5070 × (1 + 0.5 + 48.33)) gives 252638. So the orb and Sorcery multiply, and the result is rounded down.
- **What lowers spell damage.** The protection spell of the spell's school: **30 %** at none and basic, **50 %** at advanced and expert ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air), [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire)); several protections against a spell of all schools do not stack ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)). The golems' spell damage reduction: **50**, **75**, **85**, **95 %** ([spell damage reduction](https://heroes.thelazy.net/index.php/Spell_damage_reduction)); it lowers damage and does not stop other spell effects (same page).

### Duration

- A buff or debuff lasts one round per point of power ([haste](https://heroes.thelazy.net/index.php/Haste), "1 rnd/sp"; `bonus-system.md`). Duration artifacts add rounds (`artifacts.md`: `spellDuration` +1, +2, +3), but not to a spell with a fixed duration: the wall of fire keeps its **2** rounds ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).
- Other durations: until the battle ends (the defense-lowering ray, [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray); summoned creatures, [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)); until one attack (berserk, [berserk](https://heroes.thelazy.net/index.php/Berserk)); until the target's turn in the next round ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)); until touched (mines, [land mine](https://heroes.thelazy.net/index.php/Land_Mine)); instant (damage).
- The minimum: power is at least 1, so a power-scaled duration is at least **1** round (derived from the power floor, [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)).

### Resistance

- **Magic resistance** is a creature's chance to shrug off a hostile spell's effect; it is not immunity, and the creature may still be targeted by any spell ([magic resistance](https://heroes.thelazy.net/index.php/Magic_resistance)). Sources: the creature's own ability, an aura of a neighbour, artifacts, and the hero's Resistance skill, **5 %**, **10 %**, **20 %** for the hero's creatures ([resistance](https://heroes.thelazy.net/index.php/Resistance)), which adds to what the creatures have ([magic resistance](https://heroes.thelazy.net/index.php/Magic_resistance)).
- **Per stack.** A chain of lightning that is resisted by one stack goes on to the next one ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)); the pages read give no other per-stack rule.

### Immunity and vulnerability

- Each spell page lists who is immune: creatures immune to every spell up to level 3, 4 or 5, creatures immune to a school, creatures immune to that one spell, and creatures immune to mind spells ([spell](https://heroes.thelazy.net/index.php/Spell), "things affecting most spells"; e.g. [blind](https://heroes.thelazy.net/index.php/Blind), [armageddon](https://heroes.thelazy.net/index.php/Armageddon)). The library of `creature-abilities.md` expresses these as `spellImmunity` (`maxLevel`, `schools`, `spells`), `mindImmunity` and `undead`.
- A spell that hits a kind only: destroying undead hurts only `undead` ([destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead)); the curse does not take on undead ([curse](https://heroes.thelazy.net/index.php/Curse)); sacrifice takes neither undead nor non-living units ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).
- Vulnerability: the four elementals take double damage from listed spells ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)); `creature-abilities.md` writes it as `elementVulnerability` with a `spells` list.
- Artifacts can grant immunity to one spell or to levels of spells ([spell](https://heroes.thelazy.net/index.php/Spell); `artifacts.md`, bonus type `immunity`).

### Mind spells

The mind spells are berserk, blind, forgetfulness, frenzy, hypnotize, mirth and sorrow ([mind spells](https://heroes.thelazy.net/index.php/Template:Mind_spells), [mind spell](https://heroes.thelazy.net/index.php/Mind_spell)). Creatures immune to the mind ignore them; in the reference edition one undead pair is still hit by forgetfulness ([mind spell](https://heroes.thelazy.net/index.php/Mind_spell)).

### One cast per round

A hero casts at most one spell per battle round (`fixed by the user (CL-127)`: «Один каст героя за раунд»). The pages read do not say whether the cast uses the turn of the creature that is acting.

### Mass versions at expert

Most buffs and debuffs that take one unit at none, basic and advanced take every allied or every enemy unit at expert (e.g. [haste](https://heroes.thelazy.net/index.php/Haste), [curse](https://heroes.thelazy.net/index.php/Curse), [misfortune](https://heroes.thelazy.net/index.php/Misfortune)). Some never do (the defense ray, the mirror, the frenzy, [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray), [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror), [frenzy](https://heroes.thelazy.net/index.php/Frenzy)). The mirror does not turn back a spell cast on all units ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)).

### Area damage on hexes

- Sizes from the list page: one hex, a 7-hex area ("3-wide", the target hex and its neighbours), a 19-hex area ("5-wide", everything within two hexes), a 6-hex ring without its centre, a wall of 2 or 3 hexes, and spells that hit every unit ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells), area column; [fireball](https://heroes.thelazy.net/index.php/Fireball), [inferno](https://heroes.thelazy.net/index.php/Inferno_%28spell%29)).
- Areas hit every unit in them, the caster's own included ([fireball](https://heroes.thelazy.net/index.php/Fireball): "troops within"; [armageddon](https://heroes.thelazy.net/index.php/Armageddon): the caster's own troops too).
- A two-hex creature: the pages read do not say whether it is hit when only one of its hexes is in the area.

### Summoning

The summoned stack appears in the first column on the caster's side, stays to the end of the battle and is gone afterwards; only one kind of elemental may be summoned in one battle; a side that has only summoned creatures left when the other side is destroyed loses too ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental), [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental)). The number summoned is `power × 2 / 3 / 4` at basic, advanced, expert ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

### Animating, resurrecting and sacrificing

The raising spells restore a number of hit points to a dead or damaged own stack, `base + power × factor`; one raises only undead and lasts, another raises the living for the battle or for good, depending on the level ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells), the earth rows). Sacrifice destroys an own living stack and raises another by `(power + base health of the destroyed creature + 3 / 6 / 10) × number destroyed`, for good; the raised stack must be one the resurrection spell may raise ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)). The earth spells' numbers are in `battle-spells-earth.md`; sacrifice is in `battle-spells-fire.md`.

### Mind control

- **Berserk-like**: the unit attacks the nearest unit, friend or foe, war machines included, and the spell ends with that attack; a unit that can reach nobody stays under it for at most **255** turns ([berserk](https://heroes.thelazy.net/index.php/Berserk)). Berserk removes a hypnosis ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **Hypnotize-like**: an enemy stack whose full health (count × health per creature, wounds ignored) is below a threshold fights for the caster for the spell's rounds; it still retaliates and no longer blocks the shooters of its new side's enemy ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **Blind-like**: the unit loses its turns until something hits it, a dispel clears it or the rounds run out; the blow that frees it gets a weakened retaliation; a freed unit acts in the same round if its turn has not passed, otherwise at once ([blind](https://heroes.thelazy.net/index.php/Blind)).
- **Forgetfulness-like**: shooters lose the ability to shoot (water, `battle-spells-water.md`; [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

### Obstacles created by spells

- **Wall of fire**: 2 or 3 hexes at a chosen place; units passing through it or ending a turn in it take damage; it lasts **2** rounds; advanced or expert obstacle removal and expert dispel remove it ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)). It does not block movement (units pass through it, same page).
- **Mines**: 4, 6 or 8 random hexes; the first enemy unit entering a mine hex takes damage and the mine is spent; the caster's side crosses them safely and the enemy does not see them; the spell cannot be cast when the enemy began the battle with a non-immune unit on its native terrain ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)).
- **Force field** (blocks movement through 2 or 3 hexes) and **quicksand** (4, 6 or 8 random hexes) are earth spells ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); `battle-spells-earth.md` holds their numbers.

### Dispelling, counters and stacking

- Dispelling removes spell effects; the water brief holds the levels ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). The defense ray cannot be dispelled or cured and survives the target's death and raising ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)).
- **Counters**: casting haste on a slowed unit removes the slow ([haste](https://heroes.thelazy.net/index.php/Haste)); the curse is the counter of the blessing ([curse](https://heroes.thelazy.net/index.php/Curse)). Berserk removes hypnosis ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **Stacking**: casting a spell again on a stack replaces the old effect; the defense ray is the only spell that adds up with itself ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray); `bonus-system.md`). Of a natural fire shield and the spell, only the stronger works ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)).

### Siege spells

In a siege the earthquake takes **1** point off each of **2**, **3** or **4** wall parts chosen at random ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Its code belongs to stage 5 (F-25); its numbers are in `battle-spells-earth.md`.

### Creature-only spells

Some effects of the reference game are spells that only creatures cast: no hero learns or casts them (*Content tables → Creature-only spells*). The two creature pages that cast normal spells (e.g. a dragon that casts damage spells) use spells of the hero table.

## Edge cases

- **None equals basic.** A hero without the school casts with the basic effect and pays the full price ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Magic arrow's school.** The arrow is cast at the best of the caster's four school levels and costs the reduced price with any school skill ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow), [spell](https://heroes.thelazy.net/index.php/Spell)). A creature immune to fire is immune to it ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow), immunity list).
- **Fixed durations** ignore the duration artifacts ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).
- **Defense below zero.** After several rays the defense used in damage stays at zero; once other defense buffs expire, the stored value may be negative ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)). The damage formula uses `max(0, defense)` (the reference's floor; `core-numbers.md` holds the formula).
- **Hypnosis threshold** reads the stack as if every creature were unhurt ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **The mirror** reflects only hostile spells aimed at one unit; it never reflects a spell cast by a creature, an area spell or a spell cast on all units ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)).
- **The chain** may jump to the caster's own units; equal distances are broken at random; a stack is never hit twice ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)).
- **Summoned units and sacrifice.** A summoned, hypnotized or cloned stack cannot be sacrificed ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice), "additional information").
- **Two-part immunity of sacrifice.** In the reference edition the raising part of sacrifice counts as a level-4 spell, so a creature immune to levels 1–4 may be sacrificed but not raised ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).
- **Summoning and victory.** If only summoned creatures are left on the side that destroyed the enemy, both sides lose ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)).
- **Counterstrike after dispel.** Extra retaliations already granted stay until the round ends; a dispel does not take them back ([counterstrike](https://heroes.thelazy.net/index.php/Counterstrike)).
- **Fire shield** reflects only when the damage taken is greater than **3**; against a stack that dies, only the part of the damage that finished it counts; fire-immune attackers take nothing; creatures immune to spell levels but not to fire still take it ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)).
- **War machines** are immune to some buffs (haste, bloodlust, counterstrike; [haste](https://heroes.thelazy.net/index.php/Haste), [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust), [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike)) — see the stopped part below.

## Reference edition vs later edition

- Sorcery: **5 / 10 / 15 %** here, **10 / 20 / 30 %** later ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)). Not adopted.
- Resistance: banned by default in the later edition and replaced by another skill ([resistance](https://heroes.thelazy.net/index.php/Resistance)). Not adopted.
- Protection spells of the four schools: **30 / 30 / 50 / 50 %** here, **50 / 50 / 75 / 75 %** later ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air)). Not adopted.
- Summoning: one kind of elemental per battle here; the later edition lifts the limit ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)). Not adopted.
- Sacrifice: the raising part is level 4 here and level 5 later ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)). Not adopted.
- Forgetfulness hits one undead pair here; they are immune later ([mind spell](https://heroes.thelazy.net/index.php/Mind_spell)). Not adopted.
- The artifact that makes a whole army immune to mind spells exists in both, under different names and slots ([mind spell](https://heroes.thelazy.net/index.php/Mind_spell)); our artifacts are our own (stage 6).
- `magicArrow`: no known differences on the page read.

## What we adopt

Boundary: the schools, levels, costs and their reduction, the damage equations and every per-level number, the order in which damage raisers and reducers apply, the rules of resistance, immunity, mind spells, mass versions, areas, summoning, raising, control, obstacles, dispelling, counters and stacking are game rules and numbers adopted as facts; no spell description, in-game text, picture or proper name of the reference game is copied — the generic English spell names give our ids, the Russian names are written by us, every description is ours, and spells whose wiki name holds a proper name get ids of our own words.

- **Schools and levels** as the reference: `School = "air" | "earth" | "fire" | "water"`; a spell has `schools` (one, or all four for `magicArrow`) and `level` 1–5 ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Four rows per spell**, indexed by the caster's school level 0–3 (none, basic, advanced, expert); row 0 equals row 1 except for the cost ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Cost** `[full, full − r, full − r, full − r]` with r = the level (1–5) ([spell](https://heroes.thelazy.net/index.php/Spell)); every spell's four numbers are in its school file.
- **Power** = the hero's total spell power, at least 1 (`primary-skills.md`, [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); a creature caster uses its ability's power (`creature-abilities.md`, task 22).
- **Damage order** (*Formula → Damage*): spell equation, specialty, school orb × Sorcery, then the target's protection, spell damage reduction and vulnerability, rounded down once.
- **Duration**: rounds = power + `spellDuration` for power-scaled effects, at least 1 (derived from the power floor, [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); fixed durations stay fixed; the other kinds as the reference (*Formula → Duration*).
- **Resistance**: one roll per affected stack against its `magicResistance` total, for hostile spells of the other side only (*Formula → Resistance*).
- **Immunity** through `spellImmunity`, `mindImmunity`, `undead`, `nonLiving` and the bonus type `immunity`; vulnerability through `elementVulnerability` with percent **100** ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability): double damage).
- **Mind spells**: the seven of the reference list; our `mind: true` flag on each.
- **One hero cast per round** (`fixed by the user (CL-127)`); stage 4: `BattleState.heroCast: [boolean, boolean]`, reset in `startRound` (F-25).
- **Mass at expert** per spell, as each school file gives it.
- **Areas, summoning, raising, control, obstacles, dispelling, counters, stacking** as in *How the reference game does it* and *Formula*.
- **Siege spell** (`wallDamage`) as a rule now, code in stage 5 (F-25).
- **Creature-only spells** stay out of the hero spell table (`fixed by the user (CL-127)`: «кроме доступных только существам»).

### magicArrow

- Wiki: [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow) · Russian name «Магическая стрела» · schools `air`, `earth`, `fire`, `water` · level **1** · mind spell: no · tags `damage`, `negative`.
- The arrow hurts one enemy stack. It is cast at the caster's best level among the four schools and costs the reduced price if the caster has any of the four school skills ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)).

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | one enemy | `damage` 10 + 10 × power | instant | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow): 5/4, basic 10 + power × 10; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | one enemy | `damage` 10 + 10 × power | instant | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow) |
| advanced | 4 | one enemy | `damage` 20 + 10 × power | instant | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow) |
| expert | 4 | one enemy | `damage` 30 + 10 × power | instant | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1, or with `schools` holding any of the four schools (the page lists the fire-immune creatures) ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)). Vulnerability: an `elementVulnerability` that lists `magicArrow` (none in the reference, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Protection: the strongest of the four school protections on the target counts, not their sum ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)); an orb of any school raises it, several orbs do not stack (same page).
- Reflected by the mirror (a hostile spell aimed at one unit, [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)).

Edition difference: none on the page read.

## What we change and why

- **One rounding point for spell damage** (`our value`): the pages show that the result is rounded down ([armageddon](https://heroes.thelazy.net/index.php/Armageddon), derivation above) but not whether the intermediate steps are. A single floor at the end keeps it like the creature damage formula of `core-numbers.md`. The specialty step keeps its own floor (`specialties.md`).
- **Order of the target's reducers** (`our value`): protection, then spell damage reduction, then vulnerability, all as factors. The pages name the reducers but not their order; with factors the order changes nothing but rounding, and we round once.
- **Resistance per stack, own side never** (`our value`, as `creature-abilities.md` already holds): one roll per affected stack and spell; a stack never resists its own side's spells, mass and area spells included.
- **Resistance and Resistance skill add** (`our value`): the page says the skill raises the creatures' resistance ([magic resistance](https://heroes.thelazy.net/index.php/Magic_resistance)) without the arithmetic; `total(…, "magicResistance")` adds the sources and the chance is held within 0…100.
- **A cast does not end the acting unit's turn** (`our value`): the pages read are silent; the hero casts during the turn of one of its units, and that unit then acts.
- **Two-hex units in an area** (`our value`): a unit is hit once when any of its hexes lies in the area, as the area shot of `creature-abilities.md`.
- **Frenzy's end** (`our value`): the reference ends it when the target's turn comes in the next round ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)); our rounds count from round start (`bonus-system.md`), so it lasts to the end of the round of the cast. The unit still attacks with the raised attack in that round; it is spared the zero defense between the next round's start and its turn.
- **Summoning details** (`our value`): the pages give the first column on the caster's side but not the hex; we take the free hex of that column closest to its middle row, and refuse the cast when the column has no free hex. A second cast of the same kind adds its creatures to the summoned stack while it lives, otherwise it makes a new stack; a summon of another kind in the same battle is refused ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental): one kind per battle).
- **Wall of fire placement** (`our value`): the page says only that the caster picks the place; the wall runs from the chosen hex down its column (two or three hexes).
- **New effect parameters and bonus types** (R04, generic, never one spell's rule): the `control` kind gains `retaliationPercent?`, `hpLimitBase?`, `hpLimitPerPower?`; the `hexObstacle` kind gains `hexes`, `placement`, `damageBase?`, `damagePerPower?` and a `durationBase` that may be `null` (until touched); the `sacrifice` kind gains `base` and `perPower`; `SpellDef` gains `counters?`; `SpellTarget` has the kinds `field` (no choice: random hexes, a summon) and `sacrifice` (an own living stack, then a dead own stack). The ten new bonus types are listed in *Content tables → Bonus types proposed by the spell briefs*; task 20 declares them in `BONUS_TYPES` and, for the unit ones, in `UNIT_BONUS_TYPES`.
- **Filled numbers of `creature-abilities.md`** (that brief stopped them for T-41): `elementVulnerability.percent` = **100** ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)); `spellReflection.chance` = **20**, the mirror's basic level the natural carrier has ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)); `damageReflect.percent` = **20**, the fire shield's basic level the natural carrier has ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)). Task 20/21 use these values; `creature-abilities.md` is not edited here.

Stopped: war-machine immunities (haste, bloodlust, counterstrike and others on their spell pages) — no AbilityId in creature-abilities.md; war machines are units with `BattleUnit.machine` (stage 5), and the stage-5 brief decides whether that flag carries these immunities.

## Formula

### Cost and school level

```
lvl(caster, spell) = max over s in spell.schools of schoolLevel(caster, s)    // 0 none … 3 expert; bonus schoolLevel (highest)
manaCost(caster, spell) = spell.cost[lvl] − spell cost reductions of the hero  // spell-book.md (task 20) owns the reductions
```

### Duration

```
rounds(effect, caster):
  if effect.durationPerPower > 0:                              // power-scaled
      return max(SPELL_DURATION_MIN_ROUNDS,
                 effect.durationBase + effect.durationPerPower × power + total(hb, "spellDuration"))
  if effect.durationBase != 0: return effect.durationBase      // fixed (wall of fire 2); duration artifacts do not apply
  return the bonus's own duration                              // untilEndOfBattle (ray), summon: the battle
```

`power` = `max(1, total(hb, "spellPower"))` for a hero (`primary-skills.md`, [primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); a rounds effect added in round r with N rounds is active in rounds r … r + N − 1 (`bonus-system.md`).

### Damage

```
spellDamage(spell, lvl, caster, target):
  D = e.base + e.perPower × power                               // the spell's row
  D = specialty(D, spell, caster, target.tier)                  // specialties.md, floored there
  sorcery = total(hb, "spellDamagePercent")                     // no subtype: Sorcery and the like
  orb = max over s in spell.schools of (total(hb, "spellDamagePercent", s) − sorcery)   // school orbs, never summed
  D = D × (100 + orb) / 100 × (100 + sorcery) / 100
  prot = max over s in spell.schools of total(ub, "spellSchoolProtectionPercent", s)
  D = D × (100 − prot) / 100
  D = D × (100 − spellDamageReduction(target)) / 100           // ability percent, 0 if none
  if target's elementVulnerability lists spell.id: D = D × (100 + percent) / 100      // 100
  return floor(D)                                               // our value: one floor
```

Numbers: Sorcery 5 / 10 / 15 ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)); orb 50 (`artifacts.md`); multiplication of orb and Sorcery derived from [armageddon](https://heroes.thelazy.net/index.php/Armageddon) (*How the reference game does it*); protection 30 / 30 / 50 / 50 ([protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire)); reduction 50 / 75 / 85 / 95 ([spell damage reduction](https://heroes.thelazy.net/index.php/Spell_damage_reduction)); vulnerability 100 ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).

### Resistance

```
resistChance(unit) = min(100, max(0, total(ub, "magicResistance")))   // abilities, aura, Resistance skill, artifacts
resists(unit, spell, casterSide):
  hostile = spell has tag "damage" or "negative"
  return hostile and unit.side != casterSide and rng.int(0, 99) < resistChance(unit)   // one roll per stack and spell
```

A resisted stack takes nothing from that cast; the other stacks of a mass or area cast are rolled on their own; a chain goes on past a resisting stack ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)).

### Immunity

```
isImmune(unit, spell):
  for A in unit's spellImmunity abilities:
     if spell.level ≤ A.maxLevel or (A.schools ∩ spell.schools ≠ ∅) or spell.id in A.spells: return true
  if spell.mind and (hasAbility(unit, "mindImmunity") or hasAbility(unit, "undead")): return true   // water file: forgetfulness exception
  if total(ub, "immunity", spell.id) > 0: return true
  if any s in spell.schools with total(ub, "immunity", s) > 0: return true
  return not targetFilter(spell, lvl).accepts(unit)      // undead only, ranged only, living only, …
```

An immune unit can be neither chosen as a target nor affected by a mass or area cast; this holds for friendly casts too (`creature-abilities.md`).

### Targets and mass casts

```
validTargets(caster, spell, lvl):
  t = spell.target[lvl]
  "ally" | "enemy" | "anyUnit": living units of that side (any side) that are not immune and pass t.filter
  "allAllies" | "allEnemies" | "allUnits": no choice; affected = every such unit not immune and passing t.filter
  "area": any hex; affected = units with a hex at distance ≤ t.radius from it (both sides), not immune
  "obstacle": a hex where t.hexes free hexes fit along its column (our value)
  "chain": an enemy unit (our value: the first target is an enemy); the chain effect picks the rest
  "field": no choice
  "sacrifice": an own living stack, then a dead own stack
```

### Chain

```
targets = [first]; while targets.length ≤ jumps:
   next = the unit nearest (hex distance) to the last target, not yet hit, either side; ties by rng
damage of the k-th target (k = 0 for the first) = floor(D × (100 − falloffPercent)^k / 100^k)   // halving: 50
```

### Summon

```
count = floor(perPower × power)            // 2 / 3 / 4 per point (list of spells)
place in the free hex of the caster's first column nearest to its middle row (our value); refuse if none
one summoned creature kind per side per battle; same kind again: add to the living summoned stack, else a new stack
the summoned stack is removed when the battle ends (unit.summoned)
```

### Sacrifice and raising

```
sacrifice(victim, dead):
  victim: own, alive, not undead, not nonLiving, not summoned, not hypnotized, not a clone, not immune at the spell's level
  dead: own stack with dead creatures that resurrection may raise; immune when its spellImmunity.maxLevel ≥ 4 (raising part)
  hp = (e.perPower × power + baseHp(victim) + e.base) × victim.count
  victim is removed (no corpse); dead regains hp, up to its starting count (pool rule of creature-abilities.md), for good
resurrect(dead, e): hp = e.base + e.perPower × power; same pool rule; permanent per e.permanent (earth brief)
```

### Control

```
berserk:   on its turn the unit attacks the nearest unit of either side (war machines too); the effect ends after
           that attack; if it can reach nobody it waits; at most BERSERK_MAX_TURNS turns; removes hypnotize
hypnotize: allowed when count × maxHp < hpLimitBase + hpLimitPerPower × power; the unit fights for the caster for its rounds
blind:     the unit skips its turns; the first attack on it ends the effect and is retaliated at retaliationPercent
           of normal damage; when freed before its turn passed it acts this round, else at once
```

### Obstacles

```
fireWall: hexes in a column from the chosen hex; every unit that enters one of them or ends its turn there takes
          damage (once per entry); lasts durationBase rounds; removed by advanced or expert obstacle removal
          and expert dispel; does not block movement; both sides see it
mines:    `hexes` random free hexes; invisible to the enemy; the first enemy unit entering one takes the damage and
          the mine is gone; own units cross freely; refused when an enemy unit that is not immune stood on its
          native terrain at battle start
```

### Stacking and counters

```
add a spell effect to a unit:
  remove the unit's effects listed in spell.counters        // haste removes slow; curse removes bless
  if spell is disruptingRay: source id = "disruptingRay:" + cast number   // adds up
  else: source id = spell.id; an existing effect with that source is replaced (bonus-system.md)
highest-only types: meleeDamageReflectPercent, spellSchoolProtectionPercent (read as a maximum over schools)
```

### Siege

`wallDamage { segments }`: in a siege, `segments` random intact wall parts lose **1** point each ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); stage 5 (F-25).

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `HERO_CASTS_PER_ROUND` | 1 | `fixed by the user (CL-127)` |
| `SPELL_DURATION_MIN_ROUNDS` | 1 | derived: power ≥ 1 ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)) |
| `BERSERK_MAX_TURNS` | 255 | [berserk](https://heroes.thelazy.net/index.php/Berserk) |
| `SPELL_VULNERABILITY_PERCENT` | 100 | [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability) (the `elementVulnerability.percent` of every elemental) |
| `MAGIC_RESISTANCE_MAX_PERCENT` | 100 | `our value` (a chance cannot pass 100) |

The per-spell numbers (costs, equations, durations, counts) live in `SPELLS` (`content/spells.ts`), not in `config.ts`. Sorcery and Resistance are rows of `SKILLS` (`secondary-skills.md`); the school orb is an artifact bonus (`artifacts.md`).

## Content tables

### Shapes

```
School = "air" | "earth" | "fire" | "water"                          // core/types.ts
SpellDef = {
  id: SpellId;
  schools: School[];                       // one school, or all four (magicArrow)
  level: 1 | 2 | 3 | 4 | 5;
  kind: "battle";                          // task 22's adventure spells use "adventure"
  cost: [number, number, number, number];  // school level none, basic, advanced, expert
  target: [SpellTarget, SpellTarget, SpellTarget, SpellTarget];
  effects: [SpellEffectSpec[], SpellEffectSpec[], SpellEffectSpec[], SpellEffectSpec[]];
  mind: boolean;
  tags: SpellTag[];
  counters?: SpellId[];                    // proposed: effects this spell removes from its target
}
SpellTag = "damage" | "positive" | "negative" | "summon" | "obstacle" | "control" | "area"
SpellTarget =
  | { kind: "ally" | "enemy" | "anyUnit"; filter?: "ranged" | "living" | "undead" }
  | { kind: "allAllies" | "allEnemies" | "allUnits"; filter?: "ranged" | "living" | "undead" }
  | { kind: "area"; radius: number }                  // 0 = the hex itself, 1 = 7 hexes, 2 = 19 hexes
  | { kind: "obstacle"; hexes: number }
  | { kind: "chain" }
  | { kind: "field" }                                 // no choice: random hexes, a summon
  | { kind: "sacrifice" }                             // own living stack, then a dead own stack
SpellEffectSpec =
  | { kind: "damage"; base: number; perPower: number; element?: School }
  | { kind: "bonus"; bonus: BonusSpec; durationBase: number; durationPerPower: number }
  | { kind: "heal"; base: number; perPower: number }
  | { kind: "resurrect"; base: number; perPower: number; permanent: boolean; undeadOnly?: boolean }
  | { kind: "summon"; creature: CreatureId; perPower: number }
  | { kind: "dispel"; which: "all" | "positive" | "negative" }
  | { kind: "control"; mode: "berserk" | "hypnotize" | "blind" | "forgetful"; durationBase: number;
      durationPerPower: number; retaliationPercent?: number; hpLimitBase?: number; hpLimitPerPower?: number }
  | { kind: "hexObstacle"; obstacle: "fire" | "mine" | "force" | "quicksand"; hexes: number;
      placement: "line" | "random"; durationBase: number | null; damageBase?: number; damagePerPower?: number }
  | { kind: "teleport" }
  | { kind: "sacrifice"; base: number; perPower: number }
  | { kind: "wallDamage"; segments: number }
  | { kind: "chain"; jumps: number; falloffPercent: number }
  | { kind: "clone" }
```

Notation in the school files' tables: `damage(b + f×P)` = `{ kind: "damage", base: b, perPower: f }`; `bonus(type[subtype] v, a + b×P)` = `{ kind: "bonus", bonus: { type, subtype, value: v, mode: "add", duration: { kind: "rounds" } }, durationBase: a, durationPerPower: b }`; `bonus(type v, battle)` = the same with `duration: { kind: "untilEndOfBattle" }` and both duration numbers 0. `element` is left out: the spell's `schools` give it.

### Bonus types proposed by the spell briefs

None of these exists in `bonus-system.md` or `BONUS_TYPES`; each is generic (R04). "Unit" marks a type for `UNIT_BONUS_TYPES`.

| Type | Subtype | Value means | Mode | First spell | Unit |
|---|---|---|---|---|---|
| `meleeAttack` | — | attack points used only in melee strikes | add | `bloodlust` | yes |
| `rangedAttack` | — | attack points used only in ranged strikes | add | `precision` | yes |
| `spellSchoolProtectionPercent` | school | percent less damage from spells of that school; a multi-school spell reads the largest | add | `protectionFromAir`, `protectionFromFire` (task 19: earth, water) | yes |
| `strikeDamageReductionPercent` | `"melee"` or `"ranged"` | percent less damage from that kind of strike, a reducer of its own beside Armorer's `damageReductionPercent` | add | `airShield` (task 19: the melee shield) | yes |
| `retaliationsPerRound` | — | extra retaliations per round | add | `counterstrike` | yes |
| `spellReflectChance` | — | percent chance that an enemy hero's spell aimed at this one unit goes to a random unit of the caster's side | add | `magicMirror` | yes |
| `meleeDamageReflectPercent` | — | percent of the melee damage the unit takes that strikes back at the attacker as fire spell damage; the largest counts | add (highest) | `fireShield` | yes |
| `damageRoll` | `"min"` or `"max"` | every creature's damage roll is fixed at that end of its range plus the value (never below 1, [curse](https://heroes.thelazy.net/index.php/Curse)) | add | `curse` (subtype `min`, 0 or −1; task 19: the blessing, `max`) | yes |
| `defenseToAttackPercent` | — | attack raised by this percent of the unit's defense, and its defense counts as 0 ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)) | add | `frenzy` | yes |
| `attackAgainstClass` | `"1"`, `"2"` or `"3"` | attack points against a defender whose creature class is at most the subtype | add | `slayer` | yes |

### Content table row of the spell of all schools

| Id | Schools | Level | Cost | Target (none / basic / advanced / expert) | Effects (none / basic / advanced / expert) | Mind | Tags | Source |
|---|---|---|---|---|---|---|---|---|
| `magicArrow` | air, earth, fire, water | 1 | 5, 4, 4, 4 | enemy / enemy / enemy / enemy | damage(10 + 10×P) / damage(10 + 10×P) / damage(20 + 10×P) / damage(30 + 10×P) | no | damage, negative | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow), [spell](https://heroes.thelazy.net/index.php/Spell) |

### Creature-only spells

Spells that only creatures cast; no hero learns them and none is in the hero spell table (`fixed by the user (CL-127)`). Task 21's absence test copies these ids. They are the spells that `spellOnHit` of `creature-abilities.md` names; their numbers belong to the creature brief and task 22. Each link is the casting creature's wiki page, as `creature-abilities.md` gives it.

| Id | What it does (our words) | Wiki link |
|---|---|---|
| `petrify` | Turns the struck stack to stone: it cannot act, and the next blow on it is weakened. | [medusa](https://heroes.thelazy.net/index.php/Medusa), [basilisk](https://heroes.thelazy.net/index.php/Basilisk) |
| `poison` | Lowers the struck stack's maximum health each round for a few rounds. | [poisonous](https://heroes.thelazy.net/index.php/Poisonous) |
| `paralyze` | Holds the struck stack in place: it stays still until the effect ends or a blow lands on it. | [scorpion-tailed flyer](https://heroes.thelazy.net/index.php/Scorpicore) |
| `aging` | Lowers the struck stack's health per creature for a few rounds. | [bone dragon, upgraded](https://heroes.thelazy.net/index.php/Ghost_Dragon) |
| `disease` | Lowers the struck stack's attack and defense for a few rounds. | [walking corpse, upgraded](https://heroes.thelazy.net/index.php/Zombie) |
| `acidBreath` | Lowers the struck stack's defense, with a chance of extra damage. | [neutral dragon](https://heroes.thelazy.net/index.php/Rust_Dragon) |
| `lightningStrike` | Strikes the target with extra lightning damage per attacking creature. | [storm bird](https://heroes.thelazy.net/index.php/Thunderbird) |
| `dispelBeneficial` | Removes every positive spell effect from the struck stack. | [swamp fly](https://heroes.thelazy.net/index.php/Serpent_Fly) |

`binding`, `deathStare`, `fear` and the living-only area shot are abilities of `creature-abilities.md`, not spells. The lightning bolt that only a proper-named combination artifact casts is stopped in `battle-spells-air.md`.

## Tests

The user's acceptance: a test for every spell — damage or effect at every school level, the number from the brief (CL-129). Expected values are literals with `// brief: docs/mechanics/battle-spells.md#tests`; spell power **5** is the reference input of all spell briefs (`example`), no other modifier unless stated.

### Rule cases

- **Cost by school level**: `magicArrow` costs **5** with no school and **4** with basic, advanced or expert of any school ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow)); a level-4 spell of cost 24/20 ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)) costs **24**, **20**, **20**, **20**.
- **Best school for magicArrow**: a caster with basic fire and expert water casts it at expert: 30 + 10 × 5 = **80** ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); power 5 `example`).
- **Resistance, forced roll**: a target with `magicResistance` total **20** (`example`); a forced roll of **19** resists (no damage, no effect), a roll of **20** does not. A unit of the caster's own side with resistance **100** (`example`) is never rolled for an own `armageddon`.
- **Resistance in a mass cast**: expert `curse` on three enemy stacks, one with resistance 100 (`example`): two stacks cursed, one not.
- **Resistance in a chain**: a resisting second target takes nothing and the chain still reaches the third ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)).
- **Immunity by `spellImmunity.maxLevel`**: `maxLevel` 3 blocks `fireball` (level 3) and not `armageddon` (level 4) ([fireball](https://heroes.thelazy.net/index.php/Fireball), [armageddon](https://heroes.thelazy.net/index.php/Armageddon)); the immune unit is neither a valid target nor in the affected list of an area cast.
- **Immunity by `spellImmunity.schools`**: `schools` [fire] blocks `fireball`, `curse` (a debuff) and `magicArrow`, and not `lightningBolt` ([magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow), immunity list).
- **Immunity by `spellImmunity.spells`**: `spells` [chainLightning] blocks it and not `lightningBolt`.
- **Immunity of friendly casts**: a unit with `maxLevel` 5 (`example`) cannot receive `haste` from its own hero ([haste](https://heroes.thelazy.net/index.php/Haste), immunity list).
- **Mind spells against `mindImmunity` and `undead`**: `blind`, `berserk`, `hypnotize`, `frenzy` are refused on a unit with `mindImmunity` and on an `undead` unit; `haste` is accepted ([mind spells](https://heroes.thelazy.net/index.php/Template:Mind_spells)).
- **Undead-only and living-only**: `destroyUndead` damages only `undead` units, both sides; `curse` is refused on `undead` ([curse](https://heroes.thelazy.net/index.php/Curse)); `sacrifice` refuses an `undead` or `nonLiving` victim ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).
- **Vulnerability**: a unit whose `elementVulnerability` lists `lightningBolt` takes 135 × 2 = **270** from a basic bolt at power 5 (base 10 + 25 × 5, [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); ×2, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Spell damage reduction**: the same bolt on a unit with `spellDamageReduction` 50 → floor(135 × 50 / 100) = **67** ([spell damage reduction](https://heroes.thelazy.net/index.php/Spell_damage_reduction)).
- **Protection**: the same bolt on a unit under basic `protectionFromAir` → floor(135 × 70 / 100) = **94** ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air): 30 %).
- **Second hero cast in a round refused**: after one cast in round 1 (`example`) the next `cast` in round 1 is refused and leaves the state unchanged; in round 2 it is accepted (`fixed by the user (CL-127)`).
- **The cast keeps the turn**: after the hero casts during its unit's turn, the same unit is still the active unit (`our value`).
- **Mass at expert**: expert `haste` gives +5 speed to every own unit that is not immune and to none of the enemy ([haste](https://heroes.thelazy.net/index.php/Haste)).
- **Area including own units**: a `fireball` on a hex next to an own unit damages that unit with the same amount as the enemies in the area ([fireball](https://heroes.thelazy.net/index.php/Fireball)); a two-hex unit with one hex in the area is hit once (`our value`).
- **Obstacle blocking and expiry**: a `fireWall` cast in round 1 is present in rounds 1 and 2 and gone at the start of round 3 ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)); an enemy unit moving through it takes its damage once and still reaches its hex; a `landMine` hex is not in the enemy's visible obstacle list, and the first enemy unit entering it takes the damage and the mine disappears ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)).
- **Duration with an artifact**: a power-scaled buff at power 5 with `spellDuration` +2 lasts **7** rounds; `fireWall` still lasts **2** ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).
- **Stacking**: `disruptingRay` twice at basic on one target → defense −6 ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)); `haste` twice → one effect, the newer one; `haste` on a slowed unit removes the slow ([haste](https://heroes.thelazy.net/index.php/Haste)).
- **Sorcery at each level**: a spell damage of **100** (`example`) with Sorcery basic, advanced, expert → **105**, **110**, **115** ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)).
- **Orb and Sorcery multiply**: damage 100 (`example`), a fire orb (+50, `artifacts.md`) and expert Sorcery (+15) on a fire spell → floor(100 × 1.5 × 1.15) = **172**, not 165 (derived from [armageddon](https://heroes.thelazy.net/index.php/Armageddon), *How the reference game does it*).
- **Summon limit**: a second summon of another kind in the same battle is refused ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)).
- **Wall damage** (stage 5, F-25): `wallDamage` with 2 segments lowers two intact wall parts by 1 each ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

### magicArrow at power 5

| School level | Expected | Derivation | Inputs |
|---|---|---|---|
| none | damage **60**, instant | 10 + 10 × 5 | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow) basic row, none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)); power 5 `example` |
| basic | damage **60**, instant | 10 + 10 × 5 | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); power 5 `example` |
| advanced | damage **70**, instant | 20 + 10 × 5 | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); power 5 `example` |
| expert | damage **80**, instant | 30 + 10 × 5 | [magic arrow](https://heroes.thelazy.net/index.php/Magic_Arrow); power 5 `example` |

## Sources

Study line of T-41 (CL-671): «`List_of_spells` (SoD) и страницу каждого заклинания, `Spell_damage`, `Magic_resistance`». Pages read as raw wiki text (`?action=raw`), one at a time; this task (air, fire, general rules) made 45 distinct requests in all (51 with retries of the missing page) — see the budget note at the end.

- https://heroes.thelazy.net/index.php/List_of_spells — every spell's school, level, cost, damage equation, area and short effect; read first.
- https://heroes.thelazy.net/index.php/Spell_damage — requested raw (also as `Spell_Damage`); the page does not exist (HTTP 404).
- Wiki search "spell damage" (`api.php?action=query&list=search`) — found only reduction pages and the direct damage list.
- https://heroes.thelazy.net/index.php/Direct_damage_spell → redirect to https://heroes.thelazy.net/index.php/Direct_damage_spells — the list of single-target damage spells.
- https://heroes.thelazy.net/index.php/Magic_resistance — what resistance is, its sources, that it is not immunity.
- https://heroes.thelazy.net/index.php/Spell — schools, none acts as basic, the cost reduction table, things that affect most spells, spells unaffected by power.
- https://heroes.thelazy.net/index.php/Template:Spell — the basic / advanced / expert rows of every spell page.
- https://heroes.thelazy.net/index.php/Mind_spell and https://heroes.thelazy.net/index.php/Template:Mind_spells — the mind spells and the undead exception.
- https://heroes.thelazy.net/index.php/Vulnerability — double damage, the elementals' lists.
- https://heroes.thelazy.net/index.php/Spell_damage_reduction — the golems' percentages.
- https://heroes.thelazy.net/index.php/Sorcery — 5 / 10 / 15 %, later 10 / 20 / 30 %.
- https://heroes.thelazy.net/index.php/Resistance — 5 / 10 / 20 %, banned later.
- https://heroes.thelazy.net/index.php/Magic_Arrow — the spell of all schools.
- Air spell pages (their numbers are in `battle-spells-air.md`): https://heroes.thelazy.net/index.php/Haste, https://heroes.thelazy.net/index.php/Disrupting_Ray, https://heroes.thelazy.net/index.php/Fortune, https://heroes.thelazy.net/index.php/Lightning_Bolt, https://heroes.thelazy.net/index.php/Precision, https://heroes.thelazy.net/index.php/Protection_from_Air, https://heroes.thelazy.net/index.php/Air_Shield, https://heroes.thelazy.net/index.php/Destroy_Undead, https://heroes.thelazy.net/index.php/Hypnotize, https://heroes.thelazy.net/index.php/Chain_Lightning, https://heroes.thelazy.net/index.php/Counterstrike, https://heroes.thelazy.net/index.php/Magic_Mirror, https://heroes.thelazy.net/index.php/Summon_Air_Elemental.
- Fire spell pages (their numbers are in `battle-spells-fire.md`): https://heroes.thelazy.net/index.php/Bloodlust, https://heroes.thelazy.net/index.php/Curse, https://heroes.thelazy.net/index.php/Protection_from_Fire, https://heroes.thelazy.net/index.php/Blind, https://heroes.thelazy.net/index.php/Fire_Wall, https://heroes.thelazy.net/index.php/Fireball, https://heroes.thelazy.net/index.php/Land_Mine, https://heroes.thelazy.net/index.php/Misfortune, https://heroes.thelazy.net/index.php/Armageddon, https://heroes.thelazy.net/index.php/Berserk, https://heroes.thelazy.net/index.php/Fire_Shield, https://heroes.thelazy.net/index.php/Frenzy, https://heroes.thelazy.net/index.php/Inferno_%28spell%29, https://heroes.thelazy.net/index.php/Slayer, https://heroes.thelazy.net/index.php/Sacrifice, https://heroes.thelazy.net/index.php/Summon_Fire_Elemental.
- Links carried from earlier briefs, not reopened here: the creature pages of *Creature-only spells* (`creature-abilities.md`), [primary skills](https://heroes.thelazy.net/index.php/Primary_skill) (`primary-skills.md`), [artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) (`artifacts.md`).

Budget note: the T-41 budget is about 30 loads per task (F-2); the study line alone asks for 29 spell pages of these two schools plus `magicArrow`, `List_of_spells`, `Spell_damage` and `Magic_resistance`. The other 12 requests (the second spelling of the missing damage page, one search, one redirect, `Spell`, `Template:Spell`, `Mind_spell`, `Template:Mind_spells`, `Vulnerability`, `Spell_damage_reduction`, `Direct_damage_spells`, `Sorcery`, `Resistance`) fill rules no spell page states. The summoned creatures' data came from the summon pages; their tiers from `creature-balance.md`.

Project files read: `docs/mechanics/bonus-system.md`, `docs/mechanics/creature-abilities.md`, `docs/mechanics/specialties.md`, `docs/mechanics/secondary-skills.md`, `docs/mechanics/artifacts.md`, `docs/mechanics/primary-skills.md`, `docs/mechanics/core-numbers.md`, `docs/mechanics/mage-guild.md`, `docs/mechanics/creature-balance.md`, `src/game/core/types.ts` (`BONUS_TYPES`), `src/game/bonus/collect.ts` (`UNIT_BONUS_TYPES`).
