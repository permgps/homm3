# Battle spells of the water school: blessing and healing, dispelling, cold damage, forgetting, moving and copying stacks and the summoned water spirit

> Roadmap stage 4 · T-41, water part · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief gives every hero-castable battle spell of the water school: its cost, target, effect and duration at each school level (none, basic, advanced, expert), its immunities as ability ids, its edge cases and its `SpellDef` row, and the expected values for a caster with spell power 5 (`example`). The rules all spells share — damage modifiers, resistance, immunity, durations, mass casts, areas, obstacles, summoning, control, dispelling — are in `battle-spells.md`, which also holds the spell of all four schools (`magicArrow`) and the shapes and bonus types used below. The water school's adventure spells belong to `adventure-spells.md`; its two boat spells are out of scope. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **The water spells for battle.** The list page names, for the water school, two damage spells — a cold bolt on one stack (level 2) and a cold ring round a hex (level 3) — and twelve other battle spells: a damage blessing, a cure, a dispel and the water protection (level 1), clearing an obstacle and an attack curse (level 2), forgetting how to shoot, a morale buff and moving a stack (level 3), copying a stack and a prayer that raises three skills (level 4), and a summoning (level 5) ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Counted off the list page: **14** water-only battle spells, all cast by heroes from the spell book; the fifteenth water battle spell is the one of all schools (`battle-spells.md`). The water school's other spells on the list are adventure spells, two of them for boats (out of scope).
- **Per level.** Each spell page gives a basic, an advanced and an expert effect ([spell template](https://heroes.thelazy.net/index.php/Template:Spell)); with no water skill the hero casts the basic effect at the full price, and any water level pays the reduced price ([spell](https://heroes.thelazy.net/index.php/Spell)). One spell has four prices, one per school level: moving a stack costs **15 / 12 / 6 / 3** ([teleport](https://heroes.thelazy.net/index.php/Teleport), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).
- **What the school does.** Fixes friendly damage at the top of the range; heals and clears harmful effects; strips spell effects and magic obstacles; protects from water spells; hurts with cold; lowers enemy attack; makes shooters forget their shots; raises morale; moves a friendly stack anywhere; makes a short-lived copy of a friendly stack; raises attack, defense and speed together; removes obstacles from the field; and calls a water elemental stack ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

## Edge cases

- **Blessing** fixes each creature's damage at the top of its range (basic) or one above it (advanced, expert); it is the counter of the curse; undead are immune ([bless](https://heroes.thelazy.net/index.php/Bless)).
- **Cure** clears the negative spell effects of a friendly stack and heals it; it leaves positive effects, the defense ray, the binding of a root creature and the acid breath, and poison yields to cure alone; in the reference it clears hypnosis at none, basic and advanced but not at expert ([cure](https://heroes.thelazy.net/index.php/Cure)).
- **Dispel** clears every spell effect of one friendly stack (basic), of one stack of either side (advanced), or of every unit on the field (expert); the expert cast also reaches war machines and creatures immune to magic and takes away walls of fire, blocking walls, mines and quicksand; only an artifact protects from it; the defense ray, the acid breath and poison stay ([dispel](https://heroes.thelazy.net/index.php/Dispel)). It passes through the earth spell barrier ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)).
- **Clearing obstacles** takes away one obstacle the caster picks: a natural one (basic), also a wall of fire (advanced), also a magic one (expert); walls, moats, cliffs and rifts that are part of the field stay; the computer player does not cast it ([remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle)).
- **Forgetfulness** is a mind spell for shooters only: at basic half the creatures of one enemy shooter stack can neither shoot nor strike; from advanced every enemy shooter stack cannot shoot at all and half of each stack cannot strike in melee. In the reference edition the advanced level already takes every enemy shooter, against its description; the later edition makes it one stack ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)). In the reference edition one undead shooter pair is still affected ([undead](https://heroes.thelazy.net/index.php/Undead), via `creature-abilities.md`); the shooting elementals and one titan pair are immune ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)).
- **The cold ring** hurts every stack on the six hexes round the target hex, both sides, and not the target hex itself ([frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)). The water elementals are immune to both cold spells and the fire elementals take double ([ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt), [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)).
- **Moving a stack** puts a friendly stack on any free hex; at basic it cannot cross castle walls or the moat, at advanced it can cross the moat but not walls, at expert there is no limit; it frees a stack from binding; war machines are immune ([teleport](https://heroes.thelazy.net/index.php/Teleport)).
- **The copy** is a duplicate of a friendly stack of tier 1–5, 1–6 or 1–7 that fights like the original for the spell's rounds; it vanishes when it takes any damage (no retaliation), when the original dies, or when its rounds end; one copy per stack at a time; war machines are immune ([clone](https://heroes.thelazy.net/index.php/Clone)).
- **Prayer** raises attack, defense and speed by the same amount ([prayer](https://heroes.thelazy.net/index.php/Prayer)).
- **Mirth** is a mind spell; morale stays within its range ([mirth](https://heroes.thelazy.net/index.php/Mirth)).
- **Summoning** as `battle-spells.md` → *Summoning* ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental)); the water elemental takes two hexes (same page, infobox).

## Reference edition vs later edition

- `protectionFromWater`: **30 / 30 / 50 / 50 %** here, **50 / 50 / 75 / 75 %** later ([protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water)). Not adopted.
- `forgetfulness`: at advanced every enemy shooter stack here, one stack later ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)); the later edition also makes one undead shooter pair immune ([undead](https://heroes.thelazy.net/index.php/Undead), via `creature-abilities.md`). Not adopted.
- `summonWaterSpirit`: the later edition lifts the one-kind-per-battle limit ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental)); the numbers are equal. Not adopted.
- `mirth`: the artifact that blocks it differs between editions ([mirth](https://heroes.thelazy.net/index.php/Mirth)); our artifacts are our own.
- `dispel`: the later edition has a terrain whose quicksand survives the expert dispel ([dispel](https://heroes.thelazy.net/index.php/Dispel)); that terrain does not exist here. Not adopted.
- The other water spells: no known differences on the pages read (the later edition adds creatures that cast or resist some of them, not rules of the spells).

## What we adopt

Boundary: the water spells' schools, levels, costs, targets, effects, numbers per school level, durations, immunities and edge-case rules are adopted as facts; no spell description, in-game text, picture or proper name is copied — ids come from the generic English spell names, the summon spell takes the id of our own creature, the Russian names and every description are ours, and the reference creature the summon creates is named only in body text and links.

Every spell below follows `battle-spells.md` for damage, resistance, immunity and duration. The table of each spell gives the four school levels; the none row equals the basic row except the cost ([spell](https://heroes.thelazy.net/index.php/Spell)). Effect notation as in `battle-spells.md` → *Content tables*; P = spell power.

### bless

- Wiki: [bless](https://heroes.thelazy.net/index.php/Bless) · Russian name «Благословение» · school `water` · level **1** · mind spell: no · tags `positive` · counters: `curse`.
- A friendly stack always strikes with the top of its damage range; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally notUndead | bonus(damageRoll[max] 0, 0 + 1×P) | P rounds | [bless](https://heroes.thelazy.net/index.php/Bless) 5/4, maximum damage; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally notUndead | bonus(damageRoll[max] 0, 0 + 1×P) | P rounds | [bless](https://heroes.thelazy.net/index.php/Bless) |
| advanced | 4 | ally notUndead | bonus(damageRoll[max] +1, 0 + 1×P) | P rounds | [bless](https://heroes.thelazy.net/index.php/Bless) (maximum + 1) |
| expert | 4 | allAllies notUndead | bonus(damageRoll[max] +1, 0 + 1×P) | P rounds | [bless](https://heroes.thelazy.net/index.php/Bless) |

- Immunities: `undead`; `spellImmunity` with `maxLevel` ≥ 1 ([bless](https://heroes.thelazy.net/index.php/Bless)).
- Edge cases: the `damageRoll` type of `battle-spells.md` with subtype `max`; removes `curse` from its target, and `curse` removes it ([bless](https://heroes.thelazy.net/index.php/Bless), [curse](https://heroes.thelazy.net/index.php/Curse)); `nonLiving` stacks may be blessed (only undead are listed).

Edition difference: none on the page read.

### cure

- Wiki: [cure](https://heroes.thelazy.net/index.php/Cure) · Russian name «Исцеление» · school `water` · level **1** · mind spell: no · tags `positive`.
- Clears a friendly stack's harmful effects and heals its wounded creature; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 6 | ally | dispel(negative, cure) + heal(10 + 5×P) | instant | [cure](https://heroes.thelazy.net/index.php/Cure) 6/5, 10 + power × 5; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | ally | dispel(negative, cure) + heal(10 + 5×P) | instant | [cure](https://heroes.thelazy.net/index.php/Cure) |
| advanced | 5 | ally | dispel(negative, cure) + heal(20 + 5×P) | instant | [cure](https://heroes.thelazy.net/index.php/Cure) |
| expert | 5 | allAllies | dispel(negative, cure) + heal(30 + 5×P) | instant | [cure](https://heroes.thelazy.net/index.php/Cure) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([cure](https://heroes.thelazy.net/index.php/Cure)).
- Edge cases: `dispel(negative, cure)` = `{ kind: "dispel", which: "negative", keep: ["disruptingRay", "acidBreath", "binding"] }`: the effects cure leaves ([cure](https://heroes.thelazy.net/index.php/Cure)); it removes `poison`, which `dispel` leaves (same page); `heal` restores health to the top creature only, never above its maximum, and raises no dead creature (`our value`: the page says "heals"; raising is the earth spells' work); it removes `hypnotize` at every level (*What we change and why*).

Edition difference: none on the page read.

### dispel

- Wiki: [dispel](https://heroes.thelazy.net/index.php/Dispel) · Russian name «Развеивание» · school `water` · level **1** · mind spell: no · tags none (it adds no effect of its own).
- Strips every spell effect from a friendly stack, from any stack at advanced, from the whole field at expert.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | dispel(all, dispel) | instant | [dispel](https://heroes.thelazy.net/index.php/Dispel) 5/4, one friendly stack; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | dispel(all, dispel) | instant | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| advanced | 4 | anyUnit | dispel(all, dispel) | instant | [dispel](https://heroes.thelazy.net/index.php/Dispel) (friendly or enemy) |
| expert | 4 | allUnits | dispel(all, dispel) + removeObstacle(fire, force, quicksand, mine; all) | instant | [dispel](https://heroes.thelazy.net/index.php/Dispel) (all units, spell obstacles) |

- Immunities: none from abilities (`piercesImmunity`: `spellImmunity`, `spellLevelImmunity` and `mindImmunity` do not block it); only an `immunity` bonus with subtype `dispel` (an artifact) protects ([dispel](https://heroes.thelazy.net/index.php/Dispel)).
- Edge cases: `dispel(all, dispel)` = `{ kind: "dispel", which: "all", keep: ["disruptingRay", "acidBreath", "poison"] }` ([dispel](https://heroes.thelazy.net/index.php/Dispel): unaffected list); the expert cast reaches war machines and units immune to magic, and removes every spell obstacle of both sides (same page); it removes `hypnotize` and the earth spell barrier ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)); never resisted (`our value`: it is tagged neither `damage` nor `negative`).

Edition difference: none in the rules (*Reference edition vs later edition*: a later terrain only).

### protectionFromWater

- Wiki: [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) · Russian name «Защита от воды» · school `water` · level **1** · mind spell: no · tags `positive`.
- A friendly stack takes less damage from water spells; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | bonus(spellSchoolProtectionPercent[water] +30, 0 + 1×P) | P rounds | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) 5/4, 30 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | bonus(spellSchoolProtectionPercent[water] +30, 0 + 1×P) | P rounds | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) |
| advanced | 4 | ally | bonus(spellSchoolProtectionPercent[water] +50, 0 + 1×P) | P rounds | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) |
| expert | 4 | allAllies | bonus(spellSchoolProtectionPercent[water] +50, 0 + 1×P) | P rounds | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water)).
- Edge cases: lowers `iceBolt`, `frostRing` and, as one school protection among four, `magicArrow` ([ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt), [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); `battle-spells.md`).

Edition difference: 30 / 30 / 50 / 50 % here, 50 / 50 / 75 / 75 % in the later edition ([protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water)).

### iceBolt

- Wiki: [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) · Russian name «Ледяной осколок» · school `water` · level **2** · mind spell: no · tags `damage`, `negative`.
- Strikes one enemy stack with cold.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 8 | enemy | damage(10 + 20×P) | instant | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) 8/6, 10 + power × 20; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 6 | enemy | damage(10 + 20×P) | instant | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) |
| advanced | 6 | enemy | damage(20 + 20×P) | instant | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) |
| expert | 6 | enemy | damage(50 + 20×P) | instant | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2, or `spells` holding `iceBolt` (the water elementals; our `waterSpirit`) ([ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt)). Vulnerable: `elementVulnerability` listing `iceBolt` (the fire elementals; our `fireSpirit`, `battle-spells-fire.md`) ([ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: reflected by the mirror (`battle-spells-air.md`).

Edition difference: none on the page read.

### removeObstacle

- Wiki: [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) · Russian name «Расчистка» · school `water` · level **2** · mind spell: no · tags `obstacle`.
- Takes one obstacle the caster picks off the field: natural ones first, magic ones at higher levels.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 7 | existingObstacle | removeObstacle(natural) | instant | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) 7/5, non-magic obstacle; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | existingObstacle | removeObstacle(natural) | instant | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| advanced | 5 | existingObstacle | removeObstacle(natural, fire) | instant | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) (also the wall of fire) |
| expert | 5 | existingObstacle | removeObstacle(natural, fire, force, quicksand, mine) | instant | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) (also magic obstacles) |

- Immunities: none (no unit target).
- Edge cases: walls, the moat and other parts of the field stay (same page; stage 5 for walls and moat); the chosen hex must hold an obstacle of an allowed kind that the caster's side can see (`our value`: an unrevealed enemy mine or pit cannot be picked); one obstacle per cast — a spell obstacle of several hexes (a wall of fire, a blocking wall) goes as a whole (`our value`); the reference lets an expert caster find hidden mines and pits by hovering (same page), which is not adopted (touch has no hover).

Edition difference: none on the page read.

### weakness

- Wiki: [weakness](https://heroes.thelazy.net/index.php/Weakness) · Russian name «Слабость» · school `water` · level **2** · mind spell: no · tags `negative`.
- Lowers an enemy stack's attack; at expert every enemy stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 8 | enemy | bonus(attack −3, 0 + 1×P) | P rounds | [weakness](https://heroes.thelazy.net/index.php/Weakness) 8/6, −3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 6 | enemy | bonus(attack −3, 0 + 1×P) | P rounds | [weakness](https://heroes.thelazy.net/index.php/Weakness) |
| advanced | 6 | enemy | bonus(attack −6, 0 + 1×P) | P rounds | [weakness](https://heroes.thelazy.net/index.php/Weakness) |
| expert | 6 | allEnemies | bonus(attack −6, 0 + 1×P) | P rounds | [weakness](https://heroes.thelazy.net/index.php/Weakness) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 2 ([weakness](https://heroes.thelazy.net/index.php/Weakness)).
- Edge cases: an ordinary attack bonus, melee and ranged alike; the attack used in damage is held at 0 or above (`our value`, the twin of the defense floor in `battle-spells.md` → *Edge cases*); the difference caps of `core-numbers.md` still bound the result.

Edition difference: none on the page read.

### forgetfulness

- Wiki: [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) · Russian name «Забвение» · school `water` · level **3** · mind spell: yes · tags `negative`, `control`.
- Enemy shooters forget their shots: half a stack at basic, every enemy shooter stack wholly at advanced and expert, and half of each such stack also cannot strike in melee.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | enemy ranged | control(forgetful, 0 + 1×P, shootPercent 50, meleePercent 50) | P rounds | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) 12/9, 50 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | enemy ranged | control(forgetful, 0 + 1×P, shootPercent 50, meleePercent 50) | P rounds | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) |
| advanced | 9 | allEnemies ranged | control(forgetful, 0 + 1×P, shootPercent 0, meleePercent 50) | P rounds | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) (reference edition: all enemy shooters) |
| expert | 9 | allEnemies ranged | control(forgetful, 0 + 1×P, shootPercent 0, meleePercent 50) | P rounds | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) |

- Immunities: units without shots (filter `ranged`); `mindImmunity` except on an `undead` unit (`mindAffectsUndead`); `spellImmunity` with `maxLevel` ≥ 3 (general rule; the page lists none) or `spells` holding `forgetfulness`; an artifact `immunity` bonus ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); the undead exception: [undead](https://heroes.thelazy.net/index.php/Undead), `creature-abilities.md`).
- Edge cases: `shootPercent` and `meleePercent` are the shares of the stack that still shoot and still strike; a share of 0 makes the action illegal (the stack cannot shoot), any other share scales the strike's damage before rounding (`our value`; *What we change and why*); the melee loss is in the reference as a side effect the page calls more like a bug ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)) — the reference behaviour is adopted.

Edition difference: advanced takes every enemy shooter here and one stack in the later edition, which also makes one undead shooter pair immune ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness), [undead](https://heroes.thelazy.net/index.php/Undead)).

### frostRing

- Wiki: [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) · Russian name «Морозный круг» · school `water` · level **3** · mind spell: no · tags `damage`, `negative`, `area`.
- Freezes the six hexes round a chosen hex, sparing the hex itself.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | area 1 ring | damage(15 + 10×P) | instant | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) 12/9, 15 + power × 10, centre unaffected; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | area 1 ring | damage(15 + 10×P) | instant | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) |
| advanced | 9 | area 1 ring | damage(30 + 10×P) | instant | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) |
| expert | 9 | area 1 ring | damage(60 + 10×P) | instant | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3, or `spells` holding `frostRing` (the water elementals; our `waterSpirit`) ([frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)). Vulnerable: `elementVulnerability` listing `frostRing` (the fire elementals; our `fireSpirit`) (same page, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: "area 1 ring" = `{ kind: "area", radius: 1, excludeCenter: true }` (*What we change and why*); a unit standing only on the centre hex is untouched; a two-hex unit with one hex on the ring is hit once even if its other hex is the centre (`battle-spells.md`, `our value`); own stacks on the ring are hit ([frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)).

Edition difference: none on the page read.

### mirth

- Wiki: [mirth](https://heroes.thelazy.net/index.php/Mirth) · Russian name «Воодушевление» · school `water` · level **3** · mind spell: yes · tags `positive`.
- Raises a friendly stack's morale; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | ally | bonus(morale +1, 0 + 1×P) | P rounds | [mirth](https://heroes.thelazy.net/index.php/Mirth) 12/9, +1; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | ally | bonus(morale +1, 0 + 1×P) | P rounds | [mirth](https://heroes.thelazy.net/index.php/Mirth) |
| advanced | 9 | ally | bonus(morale +2, 0 + 1×P) | P rounds | [mirth](https://heroes.thelazy.net/index.php/Mirth) |
| expert | 9 | allAllies | bonus(morale +2, 0 + 1×P) | P rounds | [mirth](https://heroes.thelazy.net/index.php/Mirth) |

- Immunities: `mindImmunity`, `undead` (mind spell); `spellImmunity` with `maxLevel` ≥ 3; an artifact `immunity` bonus ([mirth](https://heroes.thelazy.net/index.php/Mirth)).
- Edge cases: morale stays within −3…+3 (`morale-luck.md`, from [morale](https://heroes.thelazy.net/index.php/Morale)); a `fearless` stack keeps morale 0 (`creature-abilities.md`).

Edition difference: none in the rules; the artifact that blocks it differs ([mirth](https://heroes.thelazy.net/index.php/Mirth)).

### teleport

- Wiki: [teleport](https://heroes.thelazy.net/index.php/Teleport) · Russian name «Перенос» · school `water` · level **3** · mind spell: no · tags `positive`.
- Moves a friendly stack at once to a free hex; at higher levels across the siege moat and walls. Its price falls with every school level.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 15 | allyToHex | teleport(crossMoat no, crossWalls no) | instant | [teleport](https://heroes.thelazy.net/index.php/Teleport) 15/12/6/3, there not over walls or moats; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | allyToHex | teleport(crossMoat no, crossWalls no) | instant | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| advanced | 6 | allyToHex | teleport(crossMoat yes, crossWalls no) | instant | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| expert | 3 | allyToHex | teleport(crossMoat yes, crossWalls yes) | instant | [teleport](https://heroes.thelazy.net/index.php/Teleport) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3; war machines (stopped part of `battle-spells.md`) ([teleport](https://heroes.thelazy.net/index.php/Teleport)).
- Edge cases: the costs are the one exception to `[full, reduced, reduced, reduced]` ([teleport](https://heroes.thelazy.net/index.php/Teleport), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); the target hex must be free and inside the field, and for a two-hex stack both its hexes, the tail on the side away from where the stack looks now, whichever side it fights for (`our value`); no hex of it lands in a standing wall or in a gate closed to it (`our value`); it frees the stack from `binding` ([teleport](https://heroes.thelazy.net/index.php/Teleport)); every level reaches every free hex, in a siege too: what stands between is not asked, so a stack may be set down on the other side of a standing wall at any level, and a defender in its own intact gate (`our value`; the reference ties the crossing of moat and walls to the level of the school, and the parameters `crossMoat` and `crossWalls` keep that in the table, but no rule reads them; our towns have no moat); the move does not trigger mines, pits or a wall of fire on the way, only on the hex it lands on (`our value`).

Edition difference: none in the rules (the later edition adds a creature that casts it, [teleport](https://heroes.thelazy.net/index.php/Teleport)).

### clone

- Wiki: [clone](https://heroes.thelazy.net/index.php/Clone) · Russian name «Двойник» · school `water` · level **4** · mind spell: no · tags `positive`.
- Makes a fragile copy of a friendly stack that fights for a few rounds; higher levels copy higher tiers.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 24 | ally | clone(maxTier 5, 0 + 1×P) | P rounds | [clone](https://heroes.thelazy.net/index.php/Clone) 24/20, level 1–5, 1 rnd/sp; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | ally | clone(maxTier 5, 0 + 1×P) | P rounds | [clone](https://heroes.thelazy.net/index.php/Clone) |
| advanced | 20 | ally | clone(maxTier 6, 0 + 1×P) | P rounds | [clone](https://heroes.thelazy.net/index.php/Clone) |
| expert | 20 | ally | clone(maxTier 7, 0 + 1×P) | P rounds | [clone](https://heroes.thelazy.net/index.php/Clone) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4; war machines (stopped part of `battle-spells.md`) ([clone](https://heroes.thelazy.net/index.php/Clone)); a stack above `maxTier` cannot be chosen.
- Edge cases: the copy is a new unit of the caster's side with the original's creature, its current count and every ability, each creature at full health (`our value`: the page says an exact replica, [clone](https://heroes.thelazy.net/index.php/Clone)); it is placed on the free hex nearest to the original (`our value`; the cast is refused when none is free); it is removed, without retaliating, as soon as it takes any damage, when the original dies, when its rounds end, and when the battle ends; one copy per original at a time, so a second cast on the same original is refused while its copy lives (same page); a copy cannot be copied, sacrificed or raised (`battle-spells.md` → *Edge cases*; `our value` for copying and raising); for the victory rule a copy counts as a summoned unit (`our value`).

Edition difference: none on the page read.

### prayer

- Wiki: [prayer](https://heroes.thelazy.net/index.php/Prayer) · Russian name «Молитва» · school `water` · level **4** · mind spell: no · tags `positive`.
- Raises a friendly stack's attack, defense and speed together; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | ally | bonus(attack +2, 0 + 1×P) + bonus(defense +2, …) + bonus(speed +2, …) | P rounds | [prayer](https://heroes.thelazy.net/index.php/Prayer) 16/12, +2; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally | the same three, +2 each | P rounds | [prayer](https://heroes.thelazy.net/index.php/Prayer) |
| advanced | 12 | ally | the same three, +4 each | P rounds | [prayer](https://heroes.thelazy.net/index.php/Prayer) |
| expert | 12 | allAllies | the same three, +4 each | P rounds | [prayer](https://heroes.thelazy.net/index.php/Prayer) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4 ([prayer](https://heroes.thelazy.net/index.php/Prayer)).
- Edge cases: three bonuses with one source (the spell), stored and removed together; they add to other spells' bonuses of the same types (`stoneSkin`, `haste`), each a source of its own (`bonus-system.md` → *Stacking*).

Edition difference: none on the page read.

### summonWaterSpirit

- Wiki: [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) · Russian name «Призыв духа воды» · school `water` · level **5** · mind spell: no · tags `summon`, `positive`.
- Calls a stack of our water spirits to the caster's side until the battle ends.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | field | summon(waterSpirit, 2 per P) | battle | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) 25/20, power × 2; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | field | summon(waterSpirit, 2 per P) | battle | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) |
| advanced | 20 | field | summon(waterSpirit, 3 per P) | battle | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) |
| expert | 20 | field | summon(waterSpirit, 4 per P) | battle | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) |

- Immunities: none (no target).
- Edge cases: `battle-spells.md` → *Summon* (placement in the caster's first column, one kind per battle, removal after the battle, both sides lose when only summoned creatures are left on the winning side) ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental)); the stack takes two hexes, so both must be free (`our value` for the placement).
- **The reference creature.** The spell creates the reference water elemental ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental), infobox): attack **8**, defense **10**, damage **3–7**, health **30**, speed **5**, moves on the ground, two hexes, growth **6**, AI value **315**, fight value **315**, cost **300** gold. Tier **3**: the elemental town's tier-3 creature (`creature-balance.md`, row `9/3/false/1`, from the [town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) and the [water elemental](https://heroes.thelazy.net/index.php/Water_Elemental) page). Abilities as ids of `creature-abilities.md`: `fearless`, `nonLiving` (elementals), `spellImmunity(spells=[iceBolt, frostRing])`, `elementVulnerability(spells=[armageddon, fireball, fireBlast], percent=100)`, `hatred(creatures=[the fire elementals], percent=100)` ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) abilities line: immune to the two cold spells, vulnerable to the three fire spells, 200 % base damage to the fire elementals; [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)). `fireBlast` is the provisional id `battle-spells-fire.md` gives the level-4 fire burst (`creature-abilities.md` writes `inferno`).
- **Our creature** `waterSpirit`, Russian name «Дух воды» (ours): tier **3** ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) via `creature-balance.md`), the tier whose corridor applies; size 2; its numbers come from the corridor method; it carries the elemental's ability ids, with `mindImmunity` as every elemental has it (`creature-abilities.md` → *Kinds expressed by abilities*): `fearless`, `nonLiving`, `mindImmunity`, `spellImmunity(spells=[iceBolt, frostRing])`, `elementVulnerability(spells=[armageddon, fireball, fireBlast], percent=100)`, `hatred(creatures=[fireSpirit], percent=100)`, and is `summonOnly` (never recruited).
- Number at power 5 (`example`): 2 × 5, 2 × 5, 3 × 5, 4 × 5 = 10 / 10 / 15 / 20 ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); *Tests*).

Edition difference: the later edition lifts the one-kind-per-battle limit ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental)); the numbers per level are equal.

## What we change and why

- **Summoned creature** is our own `waterSpirit` (project rule: creatures are ours); the reference creature's tier sets its corridor.
- **Hypnosis and cure** (`our value`): the reference's expert cure does not clear hypnosis while the lower levels do ([cure](https://heroes.thelazy.net/index.php/Cure); the page itself doubts it is meant). We do not copy that gap: cure and dispel clear `hypnotize` at every level. A stack hypnotized by the enemy stays its owner's stack for the owner's `ally` targets, so the owner can cure it.
- **Forgetfulness shares** (`our value`): the page speaks of half the creatures ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)); we scale the strike's damage by the share instead of counting creatures, so one rounding (the damage formula's) applies. A share of 0 forbids the action.
- **The undead exception of forgetfulness** (generic): `SpellDef` gains `mindAffectsUndead?: boolean`; when set, `isImmune` does not count `undead` nor the `mindImmunity` that an `undead` unit carries; other `mindImmunity` carriers stay immune. This is the "water file" exception that `battle-spells.md` → *Immunity* points to; only `forgetfulness` sets it (the reference edition, [undead](https://heroes.thelazy.net/index.php/Undead) via `creature-abilities.md`).
- **Dispel goes through immunity** (generic): `SpellDef` gains `piercesImmunity?: boolean`; when set, `spellImmunity`, `spellLevelImmunity` and `mindImmunity` do not block the spell; an `immunity` bonus naming the spell still does ([dispel](https://heroes.thelazy.net/index.php/Dispel), [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)).
- **What a dispel leaves** (generic): the `dispel` kind gains `keep?: string[]`, the effect sources it does not remove (spell ids or ability ids). `dispel` keeps `disruptingRay`, `acidBreath`, `poison`; `cure` keeps `disruptingRay`, `acidBreath`, `binding`; `antiMagic` (`battle-spells-earth.md`) keeps what `dispel` keeps (`our value`: its page names no exception). Pages: [dispel](https://heroes.thelazy.net/index.php/Dispel), [cure](https://heroes.thelazy.net/index.php/Cure).
- **New effect kind `removeObstacle`** (generic; no existing kind removes an obstacle): `{ kind: "removeObstacle"; kinds: ("natural" | "fire" | "force" | "quicksand" | "mine")[]; all?: boolean }` — without `all`, the obstacle on the chosen hex goes if its kind is listed; with `all`, every spell obstacle of a listed kind on the field goes. Used by `removeObstacle` and expert `dispel`.
- **New target kinds** (generic): `{ kind: "existingObstacle" }` — a hex holding an obstacle the caster's side can see; `{ kind: "allyToHex" }` — an own unit, then a free hex; the `area` kind gains `excludeCenter?: boolean` (the cold ring). The filter `notUndead` of `battle-spells-earth.md` serves the blessing too.
- **New effect parameters**: `control` mode `forgetful` gains `shootPercent?` and `meleePercent?`; `teleport` gains `crossMoat` and `crossWalls` (kept in the table, read by no rule); `clone` gains `maxTier`, `durationBase` and `durationPerPower`; `heal` restores the top creature only.
- **Placement of the copy and the move** (`our value`): the pages do not place the copy or say what a teleported stack meets on its way; the copy goes next to the original, looks as its side does at the start and never stands in a wall; the move touches only its landing hexes.
- **New bonus types** used here from `battle-spells.md` → *Bonus types proposed by the spell briefs*: `spellSchoolProtectionPercent` (subtype `water`), `damageRoll` (subtype `max`).

## Formula

All water spells use `battle-spells.md` → *Formula*. Per kind:

```
damage   (iceBolt, frostRing): spellDamage per affected stack; frostRing: hexes at distance exactly 1 from the target hex
bonus    (bless, protectionFromWater, weakness, mirth, prayer): one Bonus per type with source the spell, rounds(effect, caster)
bless    each creature's damage roll = max + value                              // value 0 or +1
heal     (cure): top creature health = min(maxHp, topHp + e.base + e.perPower × P); no creature raised
dispel   remove every effect on the unit whose source spell is tagged `which` (all: any), except sources in e.keep
         cure: which negative also removes hypnotize and poison
removeObstacle: all ? remove every spell obstacle whose kind is in e.kinds
                    : remove the obstacle on the target hex if its kind is in e.kinds
control  (forgetfulness): while active, a shot deals damage × shootPercent / 100 (0: no shot allowed),
         a melee strike or retaliation deals damage × meleePercent / 100; floored once in the damage formula
teleport (teleport): unit moves to the free target hex, whatever stands between; siege: refuse when a hex of it lies in a
         standing wall, or in the intact gate unless it is of the defending side; removes binding
clone    (clone): target.tier ≤ e.maxTier and no living copy of it; new unit (clone: true, summoned: true),
         same creature, count = target.count, full health, nearest free hex; lifetime rounds(effect, caster);
         removed when damaged, when the original dies, when its rounds end, at battleEnd
summon   (summonWaterSpirit): count = 2|3|4 × P waterSpirit
```

Numbers in this block: 0 / +1 ([bless](https://heroes.thelazy.net/index.php/Bless)); the six hexes round the target ([frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)); the half shares, 50 and 0 ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)); 2 / 3 / 4 per point ([summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental)). Every spell's base and factor are in its section above.

## config.ts keys

None. Every water number is per spell and lives in `SPELLS`; the general keys are in `battle-spells.md`.

## Content tables

Rows of `SPELLS` for the water school (notation of `battle-spells.md` → *Content tables*; targets and effects for none / basic / advanced / expert).

| Id | Schools | Level | Cost | Target | Effects | Mind | Tags | Source |
|---|---|---|---|---|---|---|---|---|
| `bless` | water | 1 | 5, 4, 4, 4 | ally notUndead / ally notUndead / ally notUndead / allAllies notUndead | bonus(damageRoll[max] 0, 0 + 1×P) / 0 / +1 / +1 (same form); counters `curse` | no | positive | [bless](https://heroes.thelazy.net/index.php/Bless) |
| `cure` | water | 1 | 6, 5, 5, 5 | ally / ally / ally / allAllies | dispel(negative, keep disruptingRay, acidBreath, binding) + heal(10 + 5×P) / + heal(10 + 5×P) / + heal(20 + 5×P) / + heal(30 + 5×P) | no | positive | [cure](https://heroes.thelazy.net/index.php/Cure) |
| `dispel` | water | 1 | 5, 4, 4, 4 | ally / ally / anyUnit / allUnits | dispel(all, keep disruptingRay, acidBreath, poison) ×3 / the same + removeObstacle(fire, force, quicksand, mine; all); `piercesImmunity` | no | — | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| `protectionFromWater` | water | 1 | 5, 4, 4, 4 | ally / ally / ally / allAllies | bonus(spellSchoolProtectionPercent[water] +30, 0 + 1×P) / +30 / +50 / +50 (same form) | no | positive | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water) |
| `iceBolt` | water | 2 | 8, 6, 6, 6 | enemy ×4 | damage(10 + 20×P) / damage(10 + 20×P) / damage(20 + 20×P) / damage(50 + 20×P) | no | damage, negative | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt) |
| `removeObstacle` | water | 2 | 7, 5, 5, 5 | existingObstacle ×4 | removeObstacle(natural) / removeObstacle(natural) / removeObstacle(natural, fire) / removeObstacle(natural, fire, force, quicksand, mine) | no | obstacle | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| `weakness` | water | 2 | 8, 6, 6, 6 | enemy / enemy / enemy / allEnemies | bonus(attack −3, 0 + 1×P) / −3 / −6 / −6 (same form) | no | negative | [weakness](https://heroes.thelazy.net/index.php/Weakness) |
| `forgetfulness` | water | 3 | 12, 9, 9, 9 | enemy ranged / enemy ranged / allEnemies ranged / allEnemies ranged | control(forgetful, 0 + 1×P, shootPercent 50, meleePercent 50) / the same / shootPercent 0, meleePercent 50 / shootPercent 0, meleePercent 50; `mindAffectsUndead` | yes | negative, control | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness) |
| `frostRing` | water | 3 | 12, 9, 9, 9 | area 1 ring ×4 | damage(15 + 10×P) / damage(15 + 10×P) / damage(30 + 10×P) / damage(60 + 10×P) | no | damage, negative, area | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring) |
| `mirth` | water | 3 | 12, 9, 9, 9 | ally / ally / ally / allAllies | bonus(morale +1, 0 + 1×P) / +1 / +2 / +2 (same form) | yes | positive | [mirth](https://heroes.thelazy.net/index.php/Mirth) |
| `teleport` | water | 3 | 15, 12, 6, 3 | allyToHex ×4 | teleport(crossMoat false, crossWalls false) / the same / crossMoat true, crossWalls false / crossMoat true, crossWalls true | no | positive | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| `clone` | water | 4 | 24, 20, 20, 20 | ally ×4 | clone(maxTier 5, 0 + 1×P) / 5 / 6 / 7 (same form) | no | positive | [clone](https://heroes.thelazy.net/index.php/Clone) |
| `prayer` | water | 4 | 16, 12, 12, 12 | ally / ally / ally / allAllies | bonus(attack +2, 0 + 1×P) + bonus(defense +2, 0 + 1×P) + bonus(speed +2, 0 + 1×P) / +2 / +4 / +4 (same form) | no | positive | [prayer](https://heroes.thelazy.net/index.php/Prayer) |
| `summonWaterSpirit` | water | 5 | 25, 20, 20, 20 | field ×4 | summon(waterSpirit, 2) / summon(waterSpirit, 2) / summon(waterSpirit, 3) / summon(waterSpirit, 4) | no | summon, positive | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental) |

`heal(b + f×P)` = `{ kind: "heal", base: b, perPower: f }`; `dispel(which, keep …)` = `{ kind: "dispel", which, keep: […] }`; `clone(maxTier t, a + b×P)` = `{ kind: "clone", maxTier: t, durationBase: a, durationPerPower: b }`; `teleport(…)` = `{ kind: "teleport", crossMoat, crossWalls }`. Costs: the first number of each page's pair at none, the second at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction by level), except `teleport`'s four prices ([teleport](https://heroes.thelazy.net/index.php/Teleport)).

## Tests

Caster spell power **5** (`example`), no other modifier; expected values are literals with `// brief: docs/mechanics/battle-spells-water.md#tests`. "P rounds" at power 5 is **5** rounds (1 round per point, [bless](https://heroes.thelazy.net/index.php/Bless) "1 rnd/sp"; power 5 `example`). Every row's numbers come from the page linked in its last column; none equals basic ([spell](https://heroes.thelazy.net/index.php/Spell)).

| Spell | Level | Expected at power 5 | Derivation | Inputs |
|---|---|---|---|---|
| `bless` | none | a 2–8 creature (`example`) rolls **8** each, **5** rounds | maximum; 1 × 5 | [bless](https://heroes.thelazy.net/index.php/Bless); power 5, creature `example` |
| `bless` | basic | the 2–8 creature rolls **8**, **5** rounds | maximum | [bless](https://heroes.thelazy.net/index.php/Bless); power 5 `example` |
| `bless` | advanced | the 2–8 creature rolls **9**, **5** rounds | 8 + 1 | [bless](https://heroes.thelazy.net/index.php/Bless); power 5 `example` |
| `bless` | expert | **9** on every own stack of that creature that is not undead, **5** rounds | 8 + 1 | [bless](https://heroes.thelazy.net/index.php/Bless); power 5 `example` |
| `cure` | none | heals **35**; negative effects removed | 10 + 5 × 5 | [cure](https://heroes.thelazy.net/index.php/Cure); power 5 `example` |
| `cure` | basic | heals **35**; negative effects removed | 10 + 5 × 5 | [cure](https://heroes.thelazy.net/index.php/Cure); power 5 `example` |
| `cure` | advanced | heals **45**; negative effects removed | 20 + 5 × 5 | [cure](https://heroes.thelazy.net/index.php/Cure); power 5 `example` |
| `cure` | expert | heals **55** on every own stack; their negative effects removed | 30 + 5 × 5 | [cure](https://heroes.thelazy.net/index.php/Cure); power 5 `example` |
| `dispel` | none | every spell effect of the chosen own stack removed, except the kept three | — | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| `dispel` | basic | the same; an enemy stack cannot be chosen | — | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| `dispel` | advanced | every spell effect of the chosen stack of either side removed | — | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| `dispel` | expert | every spell effect of every unit removed, and every wall of fire, blocking wall, mine and pit gone | — | [dispel](https://heroes.thelazy.net/index.php/Dispel) |
| `protectionFromWater` | none | water spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); power 5 `example` |
| `protectionFromWater` | basic | water spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); power 5 `example` |
| `protectionFromWater` | advanced | water spell damage **−50 %**, **5** rounds | 50; 1 × 5 | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); power 5 `example` |
| `protectionFromWater` | expert | water spell damage **−50 %** on every own stack, **5** rounds | 50; 1 × 5 | [protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); power 5 `example` |
| `iceBolt` | none | damage **110** | 10 + 20 × 5 | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt); power 5 `example` |
| `iceBolt` | basic | damage **110** | 10 + 20 × 5 | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt); power 5 `example` |
| `iceBolt` | advanced | damage **120** | 20 + 20 × 5 | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt); power 5 `example` |
| `iceBolt` | expert | damage **150** | 50 + 20 × 5 | [ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt); power 5 `example` |
| `removeObstacle` | none | the natural obstacle on the target hex removed; a wall of fire there refused | — | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| `removeObstacle` | basic | the natural obstacle removed; a wall of fire refused | — | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| `removeObstacle` | advanced | a natural obstacle or a wall of fire removed; a blocking wall refused | — | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| `removeObstacle` | expert | a natural obstacle, a wall of fire, a blocking wall, a visible pit or mine removed | — | [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle) |
| `weakness` | none | attack **−3**, **5** rounds | −3; 1 × 5 | [weakness](https://heroes.thelazy.net/index.php/Weakness); power 5 `example` |
| `weakness` | basic | attack **−3**, **5** rounds | −3; 1 × 5 | [weakness](https://heroes.thelazy.net/index.php/Weakness); power 5 `example` |
| `weakness` | advanced | attack **−6**, **5** rounds | −6; 1 × 5 | [weakness](https://heroes.thelazy.net/index.php/Weakness); power 5 `example` |
| `weakness` | expert | attack **−6** on every enemy stack, **5** rounds | −6; 1 × 5 | [weakness](https://heroes.thelazy.net/index.php/Weakness); power 5 `example` |
| `forgetfulness` | none | one enemy shooter: a shot of 100 (`example`) deals **50**, a melee strike of 100 deals **50**; **5** rounds | 100 × 50 / 100; 1 × 5 | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); power 5, damage `example` |
| `forgetfulness` | basic | one enemy shooter: shot **50**, melee **50**; **5** rounds | 100 × 50 / 100 | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); power 5 `example` |
| `forgetfulness` | advanced | every enemy shooter: no shot allowed, melee 100 → **50**; **5** rounds | 0; 100 × 50 / 100 | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); power 5 `example` |
| `forgetfulness` | expert | every enemy shooter: no shot, melee **50**; **5** rounds | 0; 100 × 50 / 100 | [forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness); power 5 `example` |
| `frostRing` | none | damage **65** to every stack on the 6 hexes round the target; none on the target hex | 15 + 10 × 5 | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); power 5 `example` |
| `frostRing` | basic | damage **65** on the ring | 15 + 10 × 5 | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); power 5 `example` |
| `frostRing` | advanced | damage **80** on the ring | 30 + 10 × 5 | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); power 5 `example` |
| `frostRing` | expert | damage **110** on the ring | 60 + 10 × 5 | [frost ring](https://heroes.thelazy.net/index.php/Frost_Ring); power 5 `example` |
| `mirth` | none | morale **+1**, **5** rounds | +1; 1 × 5 | [mirth](https://heroes.thelazy.net/index.php/Mirth); power 5 `example` |
| `mirth` | basic | morale **+1**, **5** rounds | +1; 1 × 5 | [mirth](https://heroes.thelazy.net/index.php/Mirth); power 5 `example` |
| `mirth` | advanced | morale **+2**, **5** rounds | +2; 1 × 5 | [mirth](https://heroes.thelazy.net/index.php/Mirth); power 5 `example` |
| `mirth` | expert | morale **+2** on every own stack, **5** rounds | +2; 1 × 5 | [mirth](https://heroes.thelazy.net/index.php/Mirth); power 5 `example` |
| `teleport` | none | costs **15**; the own stack stands on the chosen free hex | — | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| `teleport` | basic | costs **12**; moved | — | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| `teleport` | advanced | costs **6**; moved | — | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| `teleport` | expert | costs **3**; moved. In a siege, the same at every level: a hex behind the wall is allowed, one in a standing wall refused, one in the intact gate refused for a besieger | — | [teleport](https://heroes.thelazy.net/index.php/Teleport) |
| `clone` | none | a copy of an own tier-5 stack (`example`) for **5** rounds; a tier-6 stack refused | 5; 1 × 5 | [clone](https://heroes.thelazy.net/index.php/Clone); power 5, tiers `example` |
| `clone` | basic | copy of tier ≤ **5**, **5** rounds | 5; 1 × 5 | [clone](https://heroes.thelazy.net/index.php/Clone); power 5 `example` |
| `clone` | advanced | copy of tier ≤ **6**, **5** rounds | 6; 1 × 5 | [clone](https://heroes.thelazy.net/index.php/Clone); power 5 `example` |
| `clone` | expert | copy of tier ≤ **7**, **5** rounds | 7; 1 × 5 | [clone](https://heroes.thelazy.net/index.php/Clone); power 5 `example` |
| `prayer` | none | attack, defense and speed **+2** each, **5** rounds | +2; 1 × 5 | [prayer](https://heroes.thelazy.net/index.php/Prayer); power 5 `example` |
| `prayer` | basic | **+2** each, **5** rounds | +2; 1 × 5 | [prayer](https://heroes.thelazy.net/index.php/Prayer); power 5 `example` |
| `prayer` | advanced | **+4** each, **5** rounds | +4; 1 × 5 | [prayer](https://heroes.thelazy.net/index.php/Prayer); power 5 `example` |
| `prayer` | expert | **+4** each on every own stack, **5** rounds | +4; 1 × 5 | [prayer](https://heroes.thelazy.net/index.php/Prayer); power 5 `example` |
| `summonWaterSpirit` | none | **10** `waterSpirit` until the battle ends | 2 × 5 | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); power 5 `example` |
| `summonWaterSpirit` | basic | **10** `waterSpirit` | 2 × 5 | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); power 5 `example` |
| `summonWaterSpirit` | advanced | **15** `waterSpirit` | 3 × 5 | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); power 5 `example` |
| `summonWaterSpirit` | expert | **20** `waterSpirit` | 4 × 5 | [summon water elemental](https://heroes.thelazy.net/index.php/Summon_Water_Elemental); power 5 `example` |

### Rule cases of the water school

- **Heal never raises**: an own stack of 10 creatures of health 30 (`example`), 3 dead and the top at 10; a basic `cure` (35) brings the top to **30** and the count stays **7** ([cure](https://heroes.thelazy.net/index.php/Cure); `our value` for the cap).
- **Cure keeps and clears**: an own stack with `curse`, `disruptingRay` and `bless`; after `cure`: `curse` gone, `disruptingRay` and `bless` kept ([cure](https://heroes.thelazy.net/index.php/Cure)); a poisoned stack is cleared by `cure` and not by `dispel` ([cure](https://heroes.thelazy.net/index.php/Cure), [dispel](https://heroes.thelazy.net/index.php/Dispel)).
- **Dispel through immunity**: advanced `dispel` on an enemy stack with `spellImmunity` `maxLevel` 5 (`example`) and a `haste` from its hero removes the `haste`; expert `dispel` removes an own `antiMagic` and an enemy `bless` in one cast ([dispel](https://heroes.thelazy.net/index.php/Dispel), [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)).
- **Expert dispel clears the field**: after a `fireWall`, a `forceField`, a `landMine` and a `quicksand` cast, expert `dispel` leaves no spell obstacle; natural obstacles stay ([dispel](https://heroes.thelazy.net/index.php/Dispel)).
- **Bless and curse counter each other**: `bless` on a cursed stack removes `curse`; `curse` on a blessed stack removes `bless` ([bless](https://heroes.thelazy.net/index.php/Bless)); `bless` on an `undead` stack is refused and on a `nonLiving` stack is accepted.
- **Forgetfulness targets**: on a stack without shots it is refused; on a `mindImmunity` stack that is not undead it is refused; on an `undead` shooter it is accepted (`mindAffectsUndead`, [undead](https://heroes.thelazy.net/index.php/Undead) via `creature-abilities.md`); advanced takes every enemy shooter and no stack without shots ([forgetfulness](https://heroes.thelazy.net/index.php/Forgetfulness)).
- **Ring spares its centre**: `frostRing` on the hex of an enemy stack with two other enemy stacks next to it: the centre stack takes **0**, the two neighbours **65** each at basic ([frost ring](https://heroes.thelazy.net/index.php/Frost_Ring)).
- **Vulnerability and immunity**: a basic `iceBolt` on a `fireSpirit` deals 110 × 2 = **220**; on a `waterSpirit` it deals **0** ([ice bolt](https://heroes.thelazy.net/index.php/Ice_Bolt), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Protection from water**: a basic `iceBolt` (110) on a stack under advanced `protectionFromWater` deals floor(110 × 50 / 100) = **55** ([protection from water](https://heroes.thelazy.net/index.php/Protection_from_Water); power 5 `example`).
- **The copy's end**: the copy of an own stack takes 1 damage from an enemy strike and vanishes without retaliating; a second `clone` on the same original is refused while the copy lives and accepted after it is gone; when the original dies the copy vanishes ([clone](https://heroes.thelazy.net/index.php/Clone)).
- **Teleport frees and moves**: a stack held by `binding` is free after `teleport` and stands on the chosen hex; an occupied hex is refused ([teleport](https://heroes.thelazy.net/index.php/Teleport)).
- **Remove obstacle cannot see hidden mines**: an enemy `landMine` hex not yet revealed cannot be chosen by expert `removeObstacle` (`our value`; [remove obstacle](https://heroes.thelazy.net/index.php/Remove_Obstacle)).
- **Prayer adds to other bonuses**: a stack with attack 10 (`example`) under `prayer` (advanced) and `bloodlust` (basic) strikes in melee with **17** (10 + 4 + 3) ([prayer](https://heroes.thelazy.net/index.php/Prayer), [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust)).

## Sources

Study line of T-41: «`List_of_spells` (SoD) и страницу каждого заклинания, `Spell_damage`, `Magic_resistance`». Pages read as raw wiki text (`?action=raw`), one at a time:

- https://heroes.thelazy.net/index.php/List_of_spells — the water battle spells, levels, costs, damage equations, areas and short effects (read first).
- https://heroes.thelazy.net/index.php/Spell_damage — requested; the page does not exist (HTTP 404; the damage rules are in `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Magic_resistance — resistance is a chance, not immunity; used through `battle-spells.md`.
- https://heroes.thelazy.net/index.php/Bless
- https://heroes.thelazy.net/index.php/Cure
- https://heroes.thelazy.net/index.php/Dispel
- https://heroes.thelazy.net/index.php/Protection_from_Water
- https://heroes.thelazy.net/index.php/Ice_Bolt
- https://heroes.thelazy.net/index.php/Remove_Obstacle
- https://heroes.thelazy.net/index.php/Weakness
- https://heroes.thelazy.net/index.php/Forgetfulness
- https://heroes.thelazy.net/index.php/Frost_Ring
- https://heroes.thelazy.net/index.php/Mirth
- https://heroes.thelazy.net/index.php/Teleport
- https://heroes.thelazy.net/index.php/Clone
- https://heroes.thelazy.net/index.php/Prayer
- https://heroes.thelazy.net/index.php/Summon_Water_Elemental — also the reference creature's infobox.
- https://heroes.thelazy.net/index.php/Anti-Magic — opened for `battle-spells-earth.md`; cited here for dispel passing through it.
- Not reopened, carried from earlier briefs: [spell](https://heroes.thelazy.net/index.php/Spell) and [spell template](https://heroes.thelazy.net/index.php/Template:Spell) (`battle-spells.md`), [curse](https://heroes.thelazy.net/index.php/Curse) and [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) (`battle-spells-fire.md`), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability) (`battle-spells.md`), [undead](https://heroes.thelazy.net/index.php/Undead) (`creature-abilities.md`), [morale](https://heroes.thelazy.net/index.php/Morale) (`morale-luck.md`), the reference creature's tier ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [water elemental](https://heroes.thelazy.net/index.php/Water_Elemental), `creature-balance.md`).

The page loads for the water and the earth school together (32) are counted in `battle-spells-earth.md` → *Sources*.

Project files read: as `battle-spells-earth.md`, and `docs/mechanics/core-numbers.md` (the attack-against-defense term).
