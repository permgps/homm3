# Battle spells of the air school: speed, luck, lightning, shields, control and the summoned air spirit

> Roadmap stage 4 · T-41, air part · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief gives every hero-castable battle spell of the air school: its cost, target, effect and duration at each school level (none, basic, advanced, expert), its immunities as ability ids, its edge cases and its `SpellDef` row, and the expected values for a caster with spell power 5 (`example`). The rules all spells share — damage modifiers, resistance, immunity, durations, mass casts, areas, summoning, control — are in `battle-spells.md`, which also holds the spell of all four schools (`magicArrow`) and the shapes and bonus types used below. The air school's adventure spells belong to `adventure-spells.md` (task 22). A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **The air spells for battle.** The list page names, for the air school, the damage spells of levels 2, 3, 4 and one level-5 bolt cast only through an artifact, and ten other battle spells: a speed buff (level 1), a defense-lowering ray, a luck buff, a ranged-attack buff and the air protection (level 2), a ranged-damage shield and a mind control (level 3), extra retaliations (level 4), a spell mirror and a summoning (level 5) ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). The spell of all schools belongs to air too and is described in `battle-spells.md`. Counted off the list page: **14** air-only battle spells, of which **13** a hero casts from the spell book; the fifteenth air battle spell is the one of all schools.
- **Per level.** Each spell page gives a basic, an advanced and an expert effect ([spell template](https://heroes.thelazy.net/index.php/Template:Spell)); with no air skill the hero casts the basic effect at the full price, and any air level pays the reduced price ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **What the school does.** Buffs of speed, luck and ranged attack; protection from air spells and from missiles; two lightning damage spells, one that jumps between stacks; damage to undead only; taking over a weak enemy stack; more retaliations; turning hostile spells back; calling an air elemental stack ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

## Edge cases

- **The defense ray adds up**: each cast lowers defense again, lasts until the battle ends, cannot be dispelled or cured, and survives death and raising; the defense used in damage does not go below zero while the stored value can ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)).
- **Haste removes slow** when cast on a slowed unit ([haste](https://heroes.thelazy.net/index.php/Haste)); war machines cannot be hasted (same page).
- **Precision** is for shooters only: the target must be a friendly unit with ranged attacks, and only its ranged strikes gain ([precision](https://heroes.thelazy.net/index.php/Precision)).
- **The missile shield** protects from ranged attacks only; in the reference edition a bug made the town's arrow towers hit harder against a shielded stack ([air shield](https://heroes.thelazy.net/index.php/Air_Shield)) — the towers come in stage 5, and the bug is not copied.
- **Destroying undead** hits every undead stack on the field, the caster's own included; living stacks are untouched ([destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead)).
- **Hypnosis**: the threshold compares the stack's full health (count × health per creature), not its wounded health; the stack retaliates as usual; it does not block the shooters of its new side's enemy, while its own shots can be blocked by its old side; berserk ends it; a stack under the mirror cannot be hypnotized ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **The chain** starts on the chosen stack and jumps each time to the nearest stack not yet hit, friend or foe; ties are random; each jump halves the damage; a resisted jump still passes on ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)). Four stacks are hit at none and basic, five at advanced and expert (same page).
- **Extra retaliations** granted for the round stay until the round ends, and a dispel does not take them back; a stack that already retaliates without limit gains nothing; war machines are immune ([counterstrike](https://heroes.thelazy.net/index.php/Counterstrike)).
- **The mirror** turns back only hostile spells aimed at the one protected stack, never area spells, spells cast on all units or spells cast by creatures; the reflected spell lands on a random stack of the caster's side; the protected stack is also immune to hypnosis ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)). The mirror itself never becomes a mass spell.
- **Summoning** places the stack in the first column of the caster's side; it stays to the end of the battle; only one elemental kind per battle; if only summoned creatures are left on the winning side, both sides lose ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)).
- **Lightning immunities**: the earth elementals are immune to both lightning spells, the air elementals take double damage from them ([lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt), [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).

## Reference edition vs later edition

- `protectionFromAir`: **30 / 30 / 50 / 50 %** here, **50 / 50 / 75 / 75 %** later ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air)). Not adopted.
- `airShield`: the later edition fixes the arrow-tower bug ([air shield](https://heroes.thelazy.net/index.php/Air_Shield)). We do not copy the bug either.
- `summonAirSpirit`: the later edition allows more than one elemental kind per battle ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)). Not adopted.
- `hypnotize`: the artifact that makes an army immune to mind spells differs between editions ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)); our artifacts are our own.
- The other air spells: no known differences on the pages read.

## What we adopt

Boundary: the air spells' schools, levels, costs, targets, effects, numbers per school level, durations, immunities and edge-case rules are adopted as facts; no spell description, in-game text, picture or proper name is copied — ids come from the generic English spell names, the summon spell takes the id of our own creature, the Russian names and every description are ours, and the reference creature the summon creates is named only in body text and links.

Every spell below follows `battle-spells.md` for damage, resistance, immunity and duration. The table of each spell gives the four school levels; the none row equals the basic row except the cost ([spell](https://heroes.thelazy.net/index.php/Spell)). Effect notation as in `battle-spells.md` → *Content tables*; P = spell power.

### haste

- Wiki: [haste](https://heroes.thelazy.net/index.php/Haste) · Russian name «Ускорение» · school `air` · level **1** · mind spell: no · tags `positive` · counters: `slow`.
- Raises a friendly stack's speed; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 6 | ally | bonus(speed +3, 0 + 1×P) | P rounds | [haste](https://heroes.thelazy.net/index.php/Haste) 6/5, +3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | ally | bonus(speed +3, 0 + 1×P) | P rounds | [haste](https://heroes.thelazy.net/index.php/Haste) |
| advanced | 5 | ally | bonus(speed +5, 0 + 1×P) | P rounds | [haste](https://heroes.thelazy.net/index.php/Haste) |
| expert | 5 | allAllies | bonus(speed +5, 0 + 1×P) | P rounds | [haste](https://heroes.thelazy.net/index.php/Haste) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([haste](https://heroes.thelazy.net/index.php/Haste), immunity list); war machines (stopped part of `battle-spells.md`).
- Edge cases: removes `slow` from its target ([haste](https://heroes.thelazy.net/index.php/Haste)).

Edition difference: none on the page read.

### disruptingRay

- Wiki: [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) · Russian name «Луч уязвимости» · school `air` · level **2** · mind spell: no · tags `negative` (never dispelled).
- Lowers one enemy stack's defense for the rest of the battle; casts add up. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 10 | enemy | bonus(defense −3, battle) | battle | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) 10/8, −3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 8 | enemy | bonus(defense −3, battle) | battle | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| advanced | 8 | enemy | bonus(defense −4, battle) | battle | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| expert | 8 | enemy | bonus(defense −5, battle) | battle | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2 ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)).
- Edge cases: each cast is its own source (`battle-spells.md` → *Stacking and counters*); dispel and cure leave it; it stays on a stack that is killed and raised; power does not change it ([spell](https://heroes.thelazy.net/index.php/Spell)).

Edition difference: none on the page read.

### fortune

- Wiki: [fortune](https://heroes.thelazy.net/index.php/Fortune) · Russian name «Удача» · school `air` · level **2** · mind spell: no · tags `positive`.
- Raises a friendly stack's luck; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 7 | ally | bonus(luck +1, 0 + 1×P) | P rounds | [fortune](https://heroes.thelazy.net/index.php/Fortune) 7/5, +1; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | ally | bonus(luck +1, 0 + 1×P) | P rounds | [fortune](https://heroes.thelazy.net/index.php/Fortune) |
| advanced | 5 | ally | bonus(luck +2, 0 + 1×P) | P rounds | [fortune](https://heroes.thelazy.net/index.php/Fortune) |
| expert | 5 | allAllies | bonus(luck +2, 0 + 1×P) | P rounds | [fortune](https://heroes.thelazy.net/index.php/Fortune) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2 ([fortune](https://heroes.thelazy.net/index.php/Fortune)).
- Edge cases: luck stays within −3…+3 (`morale-luck.md`, from [luck](https://heroes.thelazy.net/index.php/Luck)). The reference's specialists of this spell always give +3 ([fortune](https://heroes.thelazy.net/index.php/Fortune)); unique spell specialties are not adopted (`specialties.md`).

Edition difference: none on the page read.

### lightningBolt

- Wiki: [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) · Russian name «Молния» · school `air` · level **2** · mind spell: no · tags `damage`, `negative`.
- Strikes one stack with lightning.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 10 | enemy | damage(10 + 25×P) | instant | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) 10/8, 10 + 25 × P; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 8 | enemy | damage(10 + 25×P) | instant | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) |
| advanced | 8 | enemy | damage(20 + 25×P) | instant | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) |
| expert | 8 | enemy | damage(50 + 25×P) | instant | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2, or `spells` holding `lightningBolt` (the earth elementals) ([lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt)). Vulnerable: `elementVulnerability` listing `lightningBolt` (the air elementals, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: the page lets the bolt aim at any unit; we let it target enemies only, as all our direct damage spells (`our value`, *What we change and why*). Reflected by the mirror.

Edition difference: none on the page read.

### precision

- Wiki: [precision](https://heroes.thelazy.net/index.php/Precision) · Russian name «Меткость» · school `air` · level **2** · mind spell: no · tags `positive`.
- Raises a friendly shooter's attack for its ranged strikes; at expert every friendly shooter.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 8 | ally (ranged) | bonus(rangedAttack +3, 0 + 1×P) | P rounds | [precision](https://heroes.thelazy.net/index.php/Precision) 8/6, +3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 6 | ally (ranged) | bonus(rangedAttack +3, 0 + 1×P) | P rounds | [precision](https://heroes.thelazy.net/index.php/Precision) |
| advanced | 6 | ally (ranged) | bonus(rangedAttack +6, 0 + 1×P) | P rounds | [precision](https://heroes.thelazy.net/index.php/Precision) |
| expert | 6 | allAllies (ranged) | bonus(rangedAttack +6, 0 + 1×P) | P rounds | [precision](https://heroes.thelazy.net/index.php/Precision) |

- Immunities: the page lists none; the general rule applies — `spellImmunity` with `maxLevel` ≥ 2, the spell's level ([precision](https://heroes.thelazy.net/index.php/Precision); `battle-spells.md` → *Immunity*).
- Edge cases: target filter `ranged` (a unit with shots); the bonus is the new type `rangedAttack`, so the shooter's melee strikes do not gain ([precision](https://heroes.thelazy.net/index.php/Precision): "for ranged attacks").

Edition difference: none on the page read.

### protectionFromAir

- Wiki: [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) · Russian name «Защита от воздуха» · school `air` · level **2** · mind spell: no · tags `positive`.
- A friendly stack takes less damage from air spells; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 7 | ally | bonus(spellSchoolProtectionPercent[air] +30, 0 + 1×P) | P rounds | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) 7/5, 30 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | ally | bonus(spellSchoolProtectionPercent[air] +30, 0 + 1×P) | P rounds | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) |
| advanced | 5 | ally | bonus(spellSchoolProtectionPercent[air] +50, 0 + 1×P) | P rounds | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) |
| expert | 5 | allAllies | bonus(spellSchoolProtectionPercent[air] +50, 0 + 1×P) | P rounds | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2 ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air)).
- Edge cases: on `magicArrow` it counts like any other school's protection, the largest only (`battle-spells.md`).

Edition difference: 30 / 30 / 50 / 50 % here, 50 / 50 / 75 / 75 % in the later edition ([protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air)).

### airShield

- Wiki: [air shield](https://heroes.thelazy.net/index.php/Air_Shield) · Russian name «Воздушный щит» · school `air` · level **3** · mind spell: no · tags `positive`.
- A friendly stack suffers less from shots; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | ally | bonus(strikeDamageReductionPercent[ranged] +25, 0 + 1×P) | P rounds | [air shield](https://heroes.thelazy.net/index.php/Air_Shield) 12/9, 25 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | ally | bonus(strikeDamageReductionPercent[ranged] +25, 0 + 1×P) | P rounds | [air shield](https://heroes.thelazy.net/index.php/Air_Shield) |
| advanced | 9 | ally | bonus(strikeDamageReductionPercent[ranged] +50, 0 + 1×P) | P rounds | [air shield](https://heroes.thelazy.net/index.php/Air_Shield) |
| expert | 9 | allAllies | bonus(strikeDamageReductionPercent[ranged] +50, 0 + 1×P) | P rounds | [air shield](https://heroes.thelazy.net/index.php/Air_Shield) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3 ([air shield](https://heroes.thelazy.net/index.php/Air_Shield)).
- Edge cases: a reducer of its own in the strike damage formula, `× (1 − value / 100)`, beside Armorer's (`core-numbers.md`: reducers are separate factors). The arrow-tower bug is not copied.

Edition difference: the later edition fixes the arrow-tower bug ([air shield](https://heroes.thelazy.net/index.php/Air_Shield)); the numbers are equal.

### destroyUndead

- Wiki: [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) · Russian name «Изгнание нежити» · school `air` · level **3** · mind spell: no · tags `damage`, `negative`.
- Damages every undead stack on the field, of both sides.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 15 | allUnits (undead) | damage(10 + 10×P) | instant | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) 15/12, 10 + 10 × P; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | allUnits (undead) | damage(10 + 10×P) | instant | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) |
| advanced | 12 | allUnits (undead) | damage(20 + 10×P) | instant | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) |
| expert | 12 | allUnits (undead) | damage(50 + 10×P) | instant | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) |

- Immunities: every unit without `undead` (target filter `undead`) ([destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead)); the general level rule applies to undead units with `spellImmunity` `maxLevel` ≥ 3.
- Edge cases: the caster's own undead are hit too; an artifact immunity (`immunity` bonus for `destroyUndead`) protects a stack (same page).

Edition difference: none on the page read.

### hypnotize

- Wiki: [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) · Russian name «Гипноз» · school `air` · level **3** · mind spell: **yes** · tags `negative`, `control`.
- Takes over an enemy stack whose full health is below a threshold, for the spell's rounds.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 18 | enemy | control(hypnotize, 0 + 1×P, hpLimit 10 + 25×P) | P rounds | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) 18/15, 10 + 25 × P; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 15 | enemy | control(hypnotize, 0 + 1×P, hpLimit 10 + 25×P) | P rounds | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) |
| advanced | 15 | enemy | control(hypnotize, 0 + 1×P, hpLimit 20 + 25×P) | P rounds | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) |
| expert | 15 | enemy | control(hypnotize, 0 + 1×P, hpLimit 50 + 25×P) | P rounds | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) |

- Immunities: `mindImmunity`, `undead`, `spellImmunity` with `maxLevel` ≥ 3 ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)); a stack under `magicMirror` (same page); artifact immunity through the `immunity` bonus.
- Edge cases: the stack is valid only while count × maxHp < hpLimit (strictly below; "less than", [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)); it retaliates as usual; `berserk` removes it; cure (basic or advanced water), dispel and anti-magic remove it (same page; water and earth files).

Edition difference: none for the spell's numbers ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).

### chainLightning

- Wiki: [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) · Russian name «Цепная молния» · school `air` · level **4** · mind spell: no · tags `damage`, `negative`.
- Strikes the chosen stack and jumps to the nearest stacks, halving each time.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 24 | chain | damage(25 + 40×P), chain(jumps 3, falloff 50) | instant | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) 24/20, 25 + 40 × P, four stacks; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | chain | damage(25 + 40×P), chain(jumps 3, falloff 50) | instant | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) |
| advanced | 20 | chain | damage(50 + 40×P), chain(jumps 4, falloff 50) | instant | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) five stacks |
| expert | 20 | chain | damage(100 + 40×P), chain(jumps 4, falloff 50) | instant | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) five stacks |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4, or `spells` holding `chainLightning` (the earth elementals) ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)). Vulnerable: `elementVulnerability` listing `chainLightning` ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: jumps = stacks hit − 1; falloff 50 = each next stack takes half of what the one before it took ([chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning)); the page's check of its own numbers: basic total 25 × 1.875 + P × 40 × 1.875 = 46 + 75 × P (derived, same page); the first target is an enemy (`our value`); jumps may hit the caster's own stacks; an immune stack is skipped by the jump (`our value`: it is not a valid next target); a resisting stack takes nothing and the chain passes on.

Edition difference: none on the page read.

### counterstrike

- Wiki: [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) · Russian name «Ответный удар» · school `air` · level **4** · mind spell: no · tags `positive`.
- A friendly stack may retaliate more times per round; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 24 | ally | bonus(retaliationsPerRound +1, 0 + 1×P) | P rounds | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) 24/20, one more; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | ally | bonus(retaliationsPerRound +1, 0 + 1×P) | P rounds | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) |
| advanced | 20 | ally | bonus(retaliationsPerRound +2, 0 + 1×P) | P rounds | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) |
| expert | 20 | allAllies | bonus(retaliationsPerRound +2, 0 + 1×P) | P rounds | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4; war machines (stopped part of `battle-spells.md`) ([counterstrike](https://heroes.thelazy.net/index.php/Counterstrike)).
- Edge cases: a stack with unlimited retaliations (`retaliations` ability) gains nothing; retaliations granted this round stay until the round ends after a dispel (same page).

Edition difference: none on the page read.

### magicMirror

- Wiki: [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) · Russian name «Зеркало чар» · school `air` · level **5** · mind spell: no · tags `positive`.
- Hostile spells aimed at the protected stack may bounce to a random stack of the caster's side. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | ally | bonus(spellReflectChance +20, 0 + 1×P) | P rounds | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) 25/20, 20 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | ally | bonus(spellReflectChance +20, 0 + 1×P) | P rounds | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) |
| advanced | 20 | ally | bonus(spellReflectChance +30, 0 + 1×P) | P rounds | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) |
| expert | 20 | ally | bonus(spellReflectChance +40, 0 + 1×P) | P rounds | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) |

- Immunities: `spellImmunity` with `maxLevel` 5 ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)).
- Edge cases: reflects only an enemy hero's hostile spell aimed at this one stack; never an area spell, a spell on all units, or a creature's spell; the protected stack is immune to `hypnotize` ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)). The roll comes before resistance (`our value`): a reflected spell then rolls resistance against its new target. The natural carrier of `spellReflection` has the basic **20** (same page: basic level).

Edition difference: none on the page read.

### summonAirSpirit

- Wiki: [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) · Russian name «Призыв духа воздуха» · school `air` · level **5** · mind spell: no · tags `summon`, `positive`.
- Calls a stack of our air spirits to the caster's side for the rest of the battle.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | field | summon(airSpirit, 2 per P) | battle | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) 25/20, power × 2; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | field | summon(airSpirit, 2 per P) | battle | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) |
| advanced | 20 | field | summon(airSpirit, 3 per P) | battle | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) |
| expert | 20 | field | summon(airSpirit, 4 per P) | battle | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) |

- Immunities: none (no target).
- Edge cases: `battle-spells.md` → *Summon* (placement, one kind per battle, removal after the battle, both sides lose when only summoned creatures are left on the winning side).
- **The reference creature.** The spell creates the reference air elemental ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental), infobox): attack **9**, defense **9**, damage **2–8**, health **25**, speed **7**, moves on the ground, one hex, growth **6**, AI value **356**, fight value **324**, cost **250** gold. Tier **2**: the elemental town's tier-2 creature (`creature-balance.md`, row `9/2/false/1`, from the [town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) and the [air elemental](https://heroes.thelazy.net/index.php/Air_Elemental) page). Abilities as ids of `creature-abilities.md`: `fearless`, `nonLiving` (elementals), `spellImmunity(spells=[meteorShower])`, `elementVulnerability(spells=[armageddon, lightningBolt, chainLightning], percent=100)`, `hatred(creatures=[the earth elementals], percent=100)` ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) abilities line; [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Our creature** `airSpirit`, Russian name «Дух воздуха» (ours): tier **2** ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) via `creature-balance.md`), the tier whose corridor applies; its numbers come from the corridor method (task 21); it carries the elemental's ability ids, with `mindImmunity` as every elemental has it (`creature-abilities.md` → *Kinds expressed by abilities*): `fearless`, `nonLiving`, `mindImmunity`, `spellImmunity(spells=[meteorShower])`, `elementVulnerability(spells=[armageddon, lightningBolt, chainLightning], percent=100)`, `hatred(creatures=[earthSpirit], percent=100)`, and is `summonOnly` (never recruited).
- Number at power 5 (`example`): 2 × 5, 2 × 5, 3 × 5, 4 × 5 = 10 / 10 / 15 / 20 ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); *Tests*).

Edition difference: the later edition lifts the one-kind-per-battle limit ([summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental)); the numbers per level are equal.

## What we change and why

- **Direct damage on enemies only** (`our value`): the pages word the targets differently (an enemy for the arrow, any unit for the bolt). One rule for all single-target damage spells keeps the targeting preview simple; the chain may still reach own stacks by jumping, as the reference.
- **The arrow-tower bug** of the missile shield is not copied (stage 5): the shield always lowers ranged damage.
- **Summoned creature** is our own `airSpirit` (project rule: creatures are ours); the reference creature's tier sets its corridor.
- **The mirror's roll before resistance** (`our value`): the page does not order them.
- **New bonus types** used here (`battle-spells.md` → *Bonus types proposed by the spell briefs*): `rangedAttack`, `spellSchoolProtectionPercent`, `strikeDamageReductionPercent`, `retaliationsPerRound`, `spellReflectChance`.

Stopped: the air bolt cast only through a combination artifact (wiki name "Titan's Lightning Bolt", [list of spells](https://heroes.thelazy.net/index.php/List_of_spells), level 5, cost 0, damage 600) — proper name: its wiki name holds a reference creature's name and it exists only through a proper-named artifact; no hero casts it from a spell book. Whether one of our stage-6 artifacts casts a bolt like it, and under which id, is for the user and the artifact brief.

## Formula

All air spells use `battle-spells.md` → *Formula*. Per kind:

```
damage  (lightningBolt, destroyUndead, chainLightning): spellDamage(spell, lvl, caster, target) per affected stack
chain   (chainLightning): k-th stack (k = 0…jumps) takes floor(D_k), D_k = D × 50^k / 100^k, D = spellDamage
bonus   (haste, disruptingRay, fortune, precision, protectionFromAir, airShield, counterstrike, magicMirror):
        one Bonus with source spell (disruptingRay: one source per cast), rounds(effect, caster)
control (hypnotize): valid when count × maxHp < 10|20|50 + 25 × power; the stack changes side for its rounds
summon  (summonAirSpirit): count = 2|3|4 × power airSpirit
```

## config.ts keys

None. Every air number is per spell and lives in `SPELLS`; the general keys are in `battle-spells.md`.

## Content tables

Rows of `SPELLS` for the air school (notation of `battle-spells.md` → *Content tables*; targets and effects for none / basic / advanced / expert).

| Id | Schools | Level | Cost | Target | Effects | Mind | Tags | Source |
|---|---|---|---|---|---|---|---|---|
| `haste` | air | 1 | 6, 5, 5, 5 | ally / ally / ally / allAllies | bonus(speed +3, 0 + 1×P) / bonus(speed +3, 0 + 1×P) / bonus(speed +5, 0 + 1×P) / bonus(speed +5, 0 + 1×P); counters `slow` | no | positive | [haste](https://heroes.thelazy.net/index.php/Haste) |
| `disruptingRay` | air | 2 | 10, 8, 8, 8 | enemy ×4 | bonus(defense −3, battle) / bonus(defense −3, battle) / bonus(defense −4, battle) / bonus(defense −5, battle) | no | negative | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| `fortune` | air | 2 | 7, 5, 5, 5 | ally / ally / ally / allAllies | bonus(luck +1, 0 + 1×P) / bonus(luck +1, 0 + 1×P) / bonus(luck +2, 0 + 1×P) / bonus(luck +2, 0 + 1×P) | no | positive | [fortune](https://heroes.thelazy.net/index.php/Fortune) |
| `lightningBolt` | air | 2 | 10, 8, 8, 8 | enemy ×4 | damage(10 + 25×P) / damage(10 + 25×P) / damage(20 + 25×P) / damage(50 + 25×P) | no | damage, negative | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt) |
| `precision` | air | 2 | 8, 6, 6, 6 | ally ranged / ally ranged / ally ranged / allAllies ranged | bonus(rangedAttack +3, 0 + 1×P) / bonus(rangedAttack +3, 0 + 1×P) / bonus(rangedAttack +6, 0 + 1×P) / bonus(rangedAttack +6, 0 + 1×P) | no | positive | [precision](https://heroes.thelazy.net/index.php/Precision) |
| `protectionFromAir` | air | 2 | 7, 5, 5, 5 | ally / ally / ally / allAllies | bonus(spellSchoolProtectionPercent[air] +30, 0 + 1×P) / +30 / +50 / +50 (same form) | no | positive | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air) |
| `airShield` | air | 3 | 12, 9, 9, 9 | ally / ally / ally / allAllies | bonus(strikeDamageReductionPercent[ranged] +25, 0 + 1×P) / +25 / +50 / +50 (same form) | no | positive | [air shield](https://heroes.thelazy.net/index.php/Air_Shield) |
| `destroyUndead` | air | 3 | 15, 12, 12, 12 | allUnits undead ×4 | damage(10 + 10×P) / damage(10 + 10×P) / damage(20 + 10×P) / damage(50 + 10×P) | no | damage, negative | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead) |
| `hypnotize` | air | 3 | 18, 15, 15, 15 | enemy ×4 | control(hypnotize, 0 + 1×P, hpLimitBase 10, hpLimitPerPower 25) / the same / hpLimitBase 20 / hpLimitBase 50 | yes | negative, control | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize) |
| `chainLightning` | air | 4 | 24, 20, 20, 20 | chain ×4 | damage(25 + 40×P) + chain(3, 50) / damage(25 + 40×P) + chain(3, 50) / damage(50 + 40×P) + chain(4, 50) / damage(100 + 40×P) + chain(4, 50) | no | damage, negative | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning) |
| `counterstrike` | air | 4 | 24, 20, 20, 20 | ally / ally / ally / allAllies | bonus(retaliationsPerRound +1, 0 + 1×P) / +1 / +2 / +2 (same form) | no | positive | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike) |
| `magicMirror` | air | 5 | 25, 20, 20, 20 | ally ×4 | bonus(spellReflectChance +20, 0 + 1×P) / +20 / +30 / +40 (same form) | no | positive | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror) |
| `summonAirSpirit` | air | 5 | 25, 20, 20, 20 | field ×4 | summon(airSpirit, 2) / summon(airSpirit, 2) / summon(airSpirit, 3) / summon(airSpirit, 4) | no | summon, positive | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental) |

Costs: the first number of each page's pair at none, the second at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction by level).

## Tests

Caster spell power **5** (`example`), no other modifier; expected values are literals for task 21 with `// brief: docs/mechanics/battle-spells-air.md#tests`. "P rounds" at power 5 is **5** rounds (1 round per point, [haste](https://heroes.thelazy.net/index.php/Haste) "1 rnd/sp"; power 5 `example`). Every row's numbers come from the page linked in its last column; none equals basic ([spell](https://heroes.thelazy.net/index.php/Spell)).

| Spell | Level | Expected at power 5 | Derivation | Inputs |
|---|---|---|---|---|
| `haste` | none | speed **+3**, **5** rounds | +3; 1 × 5 | [haste](https://heroes.thelazy.net/index.php/Haste); power 5 `example` |
| `haste` | basic | speed **+3**, **5** rounds | +3; 1 × 5 | [haste](https://heroes.thelazy.net/index.php/Haste); power 5 `example` |
| `haste` | advanced | speed **+5**, **5** rounds | +5; 1 × 5 | [haste](https://heroes.thelazy.net/index.php/Haste); power 5 `example` |
| `haste` | expert | speed **+5** on every own stack, **5** rounds | +5; 1 × 5 | [haste](https://heroes.thelazy.net/index.php/Haste); power 5 `example` |
| `disruptingRay` | none | defense **−3** until the battle ends | −3, power unused | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| `disruptingRay` | basic | defense **−3** until the battle ends | −3 | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| `disruptingRay` | advanced | defense **−4** until the battle ends | −4 | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| `disruptingRay` | expert | defense **−5** until the battle ends | −5 | [disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray) |
| `fortune` | none | luck **+1**, **5** rounds | +1; 1 × 5 | [fortune](https://heroes.thelazy.net/index.php/Fortune); power 5 `example` |
| `fortune` | basic | luck **+1**, **5** rounds | +1; 1 × 5 | [fortune](https://heroes.thelazy.net/index.php/Fortune); power 5 `example` |
| `fortune` | advanced | luck **+2**, **5** rounds | +2; 1 × 5 | [fortune](https://heroes.thelazy.net/index.php/Fortune); power 5 `example` |
| `fortune` | expert | luck **+2** on every own stack, **5** rounds | +2; 1 × 5 | [fortune](https://heroes.thelazy.net/index.php/Fortune); power 5 `example` |
| `lightningBolt` | none | damage **135** | 10 + 25 × 5 | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); power 5 `example` |
| `lightningBolt` | basic | damage **135** | 10 + 25 × 5 | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); power 5 `example` |
| `lightningBolt` | advanced | damage **145** | 20 + 25 × 5 | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); power 5 `example` |
| `lightningBolt` | expert | damage **175** | 50 + 25 × 5 | [lightning bolt](https://heroes.thelazy.net/index.php/Lightning_Bolt); power 5 `example` |
| `precision` | none | ranged attack **+3**, **5** rounds; melee attack unchanged | +3; 1 × 5 | [precision](https://heroes.thelazy.net/index.php/Precision); power 5 `example` |
| `precision` | basic | ranged attack **+3**, **5** rounds | +3; 1 × 5 | [precision](https://heroes.thelazy.net/index.php/Precision); power 5 `example` |
| `precision` | advanced | ranged attack **+6**, **5** rounds | +6; 1 × 5 | [precision](https://heroes.thelazy.net/index.php/Precision); power 5 `example` |
| `precision` | expert | ranged attack **+6** on every own shooter (not on non-shooters), **5** rounds | +6; 1 × 5 | [precision](https://heroes.thelazy.net/index.php/Precision); power 5 `example` |
| `protectionFromAir` | none | air spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air); power 5 `example` |
| `protectionFromAir` | basic | air spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air); power 5 `example` |
| `protectionFromAir` | advanced | air spell damage **−50 %**, **5** rounds | 50; 1 × 5 | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air); power 5 `example` |
| `protectionFromAir` | expert | air spell damage **−50 %** on every own stack, **5** rounds | 50; 1 × 5 | [protection from air](https://heroes.thelazy.net/index.php/Protection_from_Air); power 5 `example` |
| `airShield` | none | ranged damage taken **−25 %**, **5** rounds | 25; 1 × 5 | [air shield](https://heroes.thelazy.net/index.php/Air_Shield); power 5 `example` |
| `airShield` | basic | ranged damage taken **−25 %**, **5** rounds | 25; 1 × 5 | [air shield](https://heroes.thelazy.net/index.php/Air_Shield); power 5 `example` |
| `airShield` | advanced | ranged damage taken **−50 %**, **5** rounds | 50; 1 × 5 | [air shield](https://heroes.thelazy.net/index.php/Air_Shield); power 5 `example` |
| `airShield` | expert | ranged damage taken **−50 %** on every own stack, **5** rounds | 50; 1 × 5 | [air shield](https://heroes.thelazy.net/index.php/Air_Shield); power 5 `example` |
| `destroyUndead` | none | damage **60** to every undead stack, both sides; living stacks untouched | 10 + 10 × 5 | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead); power 5 `example` |
| `destroyUndead` | basic | damage **60** to every undead stack | 10 + 10 × 5 | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead); power 5 `example` |
| `destroyUndead` | advanced | damage **70** to every undead stack | 20 + 10 × 5 | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead); power 5 `example` |
| `destroyUndead` | expert | damage **100** to every undead stack | 50 + 10 × 5 | [destroy undead](https://heroes.thelazy.net/index.php/Destroy_Undead); power 5 `example` |
| `hypnotize` | none | threshold **135**: 13 × 10 hp (130, `example`) taken over for **5** rounds; 14 × 10 (140) refused | 10 + 25 × 5; 1 × 5 | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize); power 5, stacks `example` |
| `hypnotize` | basic | threshold **135**, **5** rounds | 10 + 25 × 5 | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize); power 5 `example` |
| `hypnotize` | advanced | threshold **145**: 14 × 10 (140) taken over; **5** rounds | 20 + 25 × 5 | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize); power 5, stack `example` |
| `hypnotize` | expert | threshold **175**, **5** rounds | 50 + 25 × 5 | [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize); power 5 `example` |
| `chainLightning` | none | **4** stacks: **225**, **112**, **56**, **28** | D = 25 + 40 × 5 = 225; floor(225/2), floor(225/4), floor(225/8) | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning); power 5 `example` |
| `chainLightning` | basic | **4** stacks: **225**, **112**, **56**, **28** | as none | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning); power 5 `example` |
| `chainLightning` | advanced | **5** stacks: **250**, **125**, **62**, **31**, **15** | D = 50 + 40 × 5 = 250; halved 4 times, floored | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning); power 5 `example` |
| `chainLightning` | expert | **5** stacks: **300**, **150**, **75**, **37**, **18** | D = 100 + 40 × 5 = 300; halved 4 times, floored | [chain lightning](https://heroes.thelazy.net/index.php/Chain_Lightning); power 5 `example` |
| `counterstrike` | none | **+1** retaliation per round (2 in all), **5** rounds | 1 + 1 (`creature-abilities.md`: `RETALIATIONS_PER_ROUND` 1); 1 × 5 | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike); power 5 `example` |
| `counterstrike` | basic | **+1** retaliation per round, **5** rounds | 1 × 5 | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike); power 5 `example` |
| `counterstrike` | advanced | **+2** retaliations per round (3 in all), **5** rounds | 1 + 2; 1 × 5 | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike); power 5 `example` |
| `counterstrike` | expert | **+2** on every own stack, **5** rounds | 1 × 5 | [counterstrike](https://heroes.thelazy.net/index.php/Counterstrike); power 5 `example` |
| `magicMirror` | none | reflect chance **20 %** (forced roll 19 reflects, 20 does not), **5** rounds | 20; 1 × 5 | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror); power 5, rolls `example` |
| `magicMirror` | basic | reflect chance **20 %**, **5** rounds | 20; 1 × 5 | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror); power 5 `example` |
| `magicMirror` | advanced | reflect chance **30 %**, **5** rounds | 30; 1 × 5 | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror); power 5 `example` |
| `magicMirror` | expert | reflect chance **40 %**, one stack only, **5** rounds | 40; 1 × 5 | [magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror); power 5 `example` |
| `summonAirSpirit` | none | **10** `airSpirit` until the battle ends | 2 × 5 | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); power 5 `example` |
| `summonAirSpirit` | basic | **10** `airSpirit` | 2 × 5 | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); power 5 `example` |
| `summonAirSpirit` | advanced | **15** `airSpirit` | 3 × 5 | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); power 5 `example` |
| `summonAirSpirit` | expert | **20** `airSpirit` | 4 × 5 | [summon air elemental](https://heroes.thelazy.net/index.php/Summon_Air_Elemental); power 5 `example` |

Further cases for task 21: the `disruptingRay` twice at basic gives **−6** ([disrupting ray](https://heroes.thelazy.net/index.php/Disrupting_Ray)); `haste` on a slowed stack removes the slow ([haste](https://heroes.thelazy.net/index.php/Haste)); a basic `lightningBolt` on an `airSpirit` (vulnerable) deals 135 × 2 = **270** ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)); `hypnotize` on an `undead` stack is refused (mind spell, [hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)); a hypnotized stack under the caster's control for 5 rounds returns to its owner at the start of round 6 (cast in round 1).

## Sources

Study line of T-41 (CL-671): `List_of_spells`, every spell page, `Spell_damage`, `Magic_resistance`. Read as raw wiki text, one page at a time:

- https://heroes.thelazy.net/index.php/List_of_spells — the air battle spells, levels, costs and short effects (read first).
- https://heroes.thelazy.net/index.php/Spell_damage — requested; the page does not exist (the damage rules are in `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Magic_resistance — resistance (used through `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Haste
- https://heroes.thelazy.net/index.php/Disrupting_Ray
- https://heroes.thelazy.net/index.php/Fortune
- https://heroes.thelazy.net/index.php/Lightning_Bolt
- https://heroes.thelazy.net/index.php/Precision
- https://heroes.thelazy.net/index.php/Protection_from_Air
- https://heroes.thelazy.net/index.php/Air_Shield
- https://heroes.thelazy.net/index.php/Destroy_Undead
- https://heroes.thelazy.net/index.php/Hypnotize
- https://heroes.thelazy.net/index.php/Chain_Lightning
- https://heroes.thelazy.net/index.php/Counterstrike
- https://heroes.thelazy.net/index.php/Magic_Mirror
- https://heroes.thelazy.net/index.php/Summon_Air_Elemental — also the reference creature's infobox.
- https://heroes.thelazy.net/index.php/Spell — none acts as basic, cost reduction by level.
- https://heroes.thelazy.net/index.php/Template:Spell — the three effect rows of a spell page.
- https://heroes.thelazy.net/index.php/Vulnerability — the double damage of the air elementals from the lightning spells.
- Not reopened, carried from `creature-balance.md`: the tier of the reference creature ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [air elemental](https://heroes.thelazy.net/index.php/Air_Elemental)).

The whole page budget of this task is accounted in `battle-spells.md` → *Sources*.
