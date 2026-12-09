# Battle spells of the earth school: slowing, armour, quicksand and walls, crushing damage, raising the fallen and the summoned earth spirit

> Roadmap stage 4 (the siege spell in stage 5) · T-41, earth part · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief gives every hero-castable battle spell of the earth school: its cost, target, effect and duration at each school level (none, basic, advanced, expert), its immunities as ability ids, its edge cases and its `SpellDef` row, and the expected values for a caster with spell power 5 (`example`). The rules all spells share — damage modifiers, resistance, immunity, durations, mass casts, areas, obstacles, summoning, raising — are in `battle-spells.md`, which also holds the spell of all four schools (`magicArrow`) and the shapes and bonus types used below. The earth school's adventure spells belong to `adventure-spells.md` (task 22). A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **The earth spells for battle.** The list page names, for the earth school, three damage spells — a wave that hurts every unit that is not undead (level 2), a rain of stones on seven hexes (level 4) and the strongest single-target strike (level 5) — and twelve other battle spells: a melee shield, a slow and a defense buff (level 1), random sinking pits (level 2), raising undead, a spell barrier, a wall-breaking quake, a blocking wall and the earth protection (level 3), raising the living and a morale curse (level 4), and a summoning (level 5) ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Counted off the list page: **15** earth-only battle spells, all cast by heroes from the spell book; the sixteenth earth battle spell is the one of all schools (`battle-spells.md`). The earth school's other spells on the list are adventure spells (task 22).
- **Per level.** Each spell page gives a basic, an advanced and an expert effect ([spell template](https://heroes.thelazy.net/index.php/Template:Spell)); with no earth skill the hero casts the basic effect at the full price, and any earth level pays the reduced price ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **What the school does.** Lowers enemy speed and morale; raises defense and cuts melee damage taken; shields a stack from low-level spells; hurts with a death wave, falling stones and a single crushing blow; places hidden pits that stop a walker and a wall that stops all movement; shakes castle walls in a siege; brings back dead undead for good and dead living creatures for the battle or for good; and calls an earth elemental stack ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

## Edge cases

- **The death wave** hurts every stack on the field that is not undead, both sides, non-living ones included; war machines and undead are immune ([death ripple](https://heroes.thelazy.net/index.php/Death_Ripple)). The list page's note says "living" ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); the spell's own page is more precise and is followed.
- **Slow** cuts speed to a share of it, with the result floored; it is the counter of haste and removes it; war machines are immune ([slow](https://heroes.thelazy.net/index.php/Slow)).
- **Quicksand** lasts the whole battle whatever the power; the pits are placed on random hexes and the enemy hero does not see them unless it has a stack fighting on its native terrain; a stack that walks into a pit stops there and acts no more in that round, and the pit is then shown to both sides; flying stacks are never caught; a stack immune to all spells is still caught; only expert obstacle removal or expert dispel takes the pits away; the computer player does not cast it ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)).
- **Raising the undead** is permanent at every school level and takes only undead stacks of the caster's side ([animate dead](https://heroes.thelazy.net/index.php/Animate_Dead)).
- **Raising the living** works only on living stacks of the caster's side; it is temporary at basic (the creatures raised are gone after the battle: the stack keeps the lowest count it had during the battle) and permanent at advanced and expert; a creature whose health is above the hit points restored cannot come back; undead, golems, elementals, gargoyles and war machines are immune ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)). Lowered health per creature (aging, poison) lets more creatures return, raised health fewer (same page).
- **The spell barrier** makes an own stack immune to spells of levels 1–3, 1–4 or 1–5 and also takes off its negative spell effects but not its positive ones; dispel passes through it ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)). A living stack under the barrier cannot be raised by a raising spell of a level the barrier covers (same page, commentary).
- **The quake** takes one point off each of two, three or four random wall parts or arrow towers; it cannot be cast outside a siege or against a town without a fort ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)). The reference has a bug with unguarded towers (same page); it is not copied.
- **The blocking wall** is two hexes wide at basic and three at advanced and expert; nothing may move through it; it lasts **2** rounds whatever the power and the duration artifacts; only expert obstacle removal or expert dispel takes it away; the computer player does not cast it ([force field](https://heroes.thelazy.net/index.php/Force_Field)).
- **Sorrow** is a mind spell; a creature whose morale cannot drop below +1 keeps +1 ([sorrow](https://heroes.thelazy.net/index.php/Sorrow)) — our `minimumMorale` ability (`creature-abilities.md`).
- **The single-target strike** has the largest power factor of all spells, **75** ([implosion](https://heroes.thelazy.net/index.php/Implosion)); war machines are immune (same page).
- **Stone rain** hits every stack on the target hex and the six around it, both sides; the air elementals are immune and the earth elementals take double ([meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Summoning** as `battle-spells.md` → *Summoning* ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental)).

## Reference edition vs later edition

- `slow`: advanced and expert lower speed to **50 %** here, to 50 % + 1 later ([slow](https://heroes.thelazy.net/index.php/Slow)). Not adopted.
- `protectionFromEarth`: **30 / 30 / 50 / 50 %** here, **50 / 50 / 75 / 75 %** later ([protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth)). Not adopted.
- `summonEarthSpirit`: power × **2 / 3 / 4** here, × 2 / 2.5 / 3 later, and the later edition lifts the one-kind limit ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Not adopted.
- `resurrection`: at basic the later edition removes the raised creatures first and leaves at least one creature to a winner ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)). Not adopted.
- `earthquake`: the later edition fixes the tower bug ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)); we do not copy the bug either.
- `sorrow`: the artifact that blocks it differs between editions ([sorrow](https://heroes.thelazy.net/index.php/Sorrow)); our artifacts are our own.
- The other earth spells: no known differences on the pages read (the later edition adds creatures and a skill around them, not rules of the spells).

## What we adopt

Boundary: the earth spells' schools, levels, costs, targets, effects, numbers per school level, durations, immunities and edge-case rules are adopted as facts; no spell description, in-game text, picture or proper name is copied — ids come from the generic English spell names, the summon spell takes the id of our own creature, the Russian names and every description are ours, and the reference creature the summon creates is named only in body text and links.

Every spell below follows `battle-spells.md` for damage, resistance, immunity and duration. The table of each spell gives the four school levels; the none row equals the basic row except the cost ([spell](https://heroes.thelazy.net/index.php/Spell)). Effect notation as in `battle-spells.md` → *Content tables*, plus `bonus(type v %, a + b×P)` for a bonus in `mode: "percent"` (percentage points of the base); P = spell power.

### slow

- Wiki: [slow](https://heroes.thelazy.net/index.php/Slow) · Russian name «Замедление» · school `earth` · level **1** · mind spell: no · tags `negative` · counters: `haste`.
- Cuts an enemy stack's speed; at expert every enemy stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 6 | enemy | bonus(speed −25 %, 0 + 1×P) | P rounds | [slow](https://heroes.thelazy.net/index.php/Slow) 6/5, −25 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | enemy | bonus(speed −25 %, 0 + 1×P) | P rounds | [slow](https://heroes.thelazy.net/index.php/Slow) |
| advanced | 5 | enemy | bonus(speed −50 %, 0 + 1×P) | P rounds | [slow](https://heroes.thelazy.net/index.php/Slow) (to 50 %) |
| expert | 5 | allEnemies | bonus(speed −50 %, 0 + 1×P) | P rounds | [slow](https://heroes.thelazy.net/index.php/Slow) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([slow](https://heroes.thelazy.net/index.php/Slow), immunity list); war machines (stopped part of `battle-spells.md`).
- Edge cases: the percent applies to the stack's base speed and `total` rounds down once (`bonus-system.md`), which gives the page's rounding down ([slow](https://heroes.thelazy.net/index.php/Slow)); removes `haste` from its target and `haste` removes it (`battle-spells-air.md`).

Edition difference: advanced and expert give 50 % here and 50 % + 1 in the later edition ([slow](https://heroes.thelazy.net/index.php/Slow)).

### stoneSkin

- Wiki: [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) · Russian name «Каменный покров» · school `earth` · level **1** · mind spell: no · tags `positive`.
- Raises a friendly stack's defense; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | bonus(defense +3, 0 + 1×P) | P rounds | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) 5/4, +3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | bonus(defense +3, 0 + 1×P) | P rounds | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) |
| advanced | 4 | ally | bonus(defense +6, 0 + 1×P) | P rounds | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) |
| expert | 4 | allAllies | bonus(defense +6, 0 + 1×P) | P rounds | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([stone skin](https://heroes.thelazy.net/index.php/Stone_Skin)).
- Edge cases: an ordinary defense bonus, so it acts against melee and ranged strikes alike.

Edition difference: none on the page read.

### shield

- Wiki: [shield](https://heroes.thelazy.net/index.php/Shield) · Russian name «Щит» · school `earth` · level **1** · mind spell: no · tags `positive`.
- A friendly stack takes less damage from melee strikes; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | bonus(strikeDamageReductionPercent[melee] +15, 0 + 1×P) | P rounds | [shield](https://heroes.thelazy.net/index.php/Shield) 5/4, 15 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | bonus(strikeDamageReductionPercent[melee] +15, 0 + 1×P) | P rounds | [shield](https://heroes.thelazy.net/index.php/Shield) |
| advanced | 4 | ally | bonus(strikeDamageReductionPercent[melee] +30, 0 + 1×P) | P rounds | [shield](https://heroes.thelazy.net/index.php/Shield) |
| expert | 4 | allAllies | bonus(strikeDamageReductionPercent[melee] +30, 0 + 1×P) | P rounds | [shield](https://heroes.thelazy.net/index.php/Shield) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 ([shield](https://heroes.thelazy.net/index.php/Shield)).
- Edge cases: a reducer of its own in the strike damage formula, `× (1 − value / 100)` (the page's commentary: total damage × 85 % or 70 %, [shield](https://heroes.thelazy.net/index.php/Shield)), the melee twin of the air school's missile shield (`battle-spells.md` → *Bonus types proposed by the spell briefs*).

Edition difference: none on the page read.

### quicksand

- Wiki: [quicksand](https://heroes.thelazy.net/index.php/Quicksand) · Russian name «Топь» · school `earth` · level **2** · mind spell: no · tags `negative`, `obstacle`.
- Hides sinking pits on random hexes; a walking stack that steps into one stops there and loses what is left of its round.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 8 | field | hexObstacle(quicksand, hexes 4, random, durationBase null) | battle | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) 8/6, 4 hexes; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 6 | field | hexObstacle(quicksand, hexes 4, random, durationBase null) | battle | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| advanced | 6 | field | hexObstacle(quicksand, hexes 6, random, durationBase null) | battle | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| expert | 6 | field | hexObstacle(quicksand, hexes 8, random, durationBase null) | battle | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |

- Immunities: none for the cast (no target); every flying unit ignores the pits; spell immunity does not protect from them ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)).
- Edge cases: random free hexes from the battle's stored RNG (`our value`: not occupied, not obstacles, as `landMine`); `durationBase` `null` here means no round limit, and stepping into a pit does not remove it but reveals it to both sides (*What we change and why*); the enemy side does not see an unrevealed pit unless one of its stacks began the battle on its native terrain (the same terrain test as `landMine`, `battle-spells-fire.md`); a walker whose path enters a pit stops on that hex and its turn ends, and it is not given another action in that round ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)); removed only by expert `removeObstacle` or expert `dispel` (same page).

Edition difference: none on the page read.

### deathRipple

- Wiki: [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) · Russian name «Губительная волна» · school `earth` · level **2** · mind spell: no · tags `damage`, `negative`.
- Hurts every stack on the field that is not undead, of both sides.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 10 | allUnits notUndead | damage(10 + 5×P) | instant | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) 10/8, 10 + power × 5; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 8 | allUnits notUndead | damage(10 + 5×P) | instant | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) |
| advanced | 8 | allUnits notUndead | damage(20 + 5×P) | instant | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) |
| expert | 8 | allUnits notUndead | damage(30 + 5×P) | instant | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) |

- Immunities: `undead`; `spellImmunity` with `maxLevel` ≥ 2; war machines (stopped part of `battle-spells.md`); an artifact `immunity` bonus ([death ripple](https://heroes.thelazy.net/index.php/Death_Ripple)).
- Edge cases: `nonLiving` stacks are hit (same page: "even non-living"); the target filter `notUndead` is new (*What we change and why*); every stack is rolled for resistance on its own, and the caster's own stacks never resist (`battle-spells.md` → *Resistance*).

Edition difference: none on the page read.

### animateDead

- Wiki: [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) · Russian name «Оживление нежити» · school `earth` · level **3** · mind spell: no · tags `positive`.
- Brings back fallen creatures of one own undead stack, for good.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 15 | ally undead | resurrect(30 + 50×P, permanent, undeadOnly) | permanent | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) 15/12, 30 + power × 50; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally undead | resurrect(30 + 50×P, permanent, undeadOnly) | permanent | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) |
| advanced | 12 | ally undead | resurrect(60 + 50×P, permanent, undeadOnly) | permanent | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) |
| expert | 12 | ally undead | resurrect(160 + 50×P, permanent, undeadOnly) | permanent | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) |

- Immunities: every stack that is not `undead`; `spellImmunity` with `maxLevel` ≥ 3, the spell's level (general rule, `battle-spells.md` → *Immunity*; [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) lists none).
- Edge cases: the hit points heal the wounded top creature first, then bring back whole dead creatures only, up to the stack's starting count; points left over are lost (*Formula*; the whole-creature rule follows [resurrection](https://heroes.thelazy.net/index.php/Resurrection): a creature with more health than the points restored does not come back); a stack with no dead creature and no wound gains nothing (`our value`: the cast is refused); a stack that is wholly dead may be chosen (its body stays on the field) ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) commentary: a stack can be raised once completely dead).

Edition difference: none on the page read.

### antiMagic

- Wiki: [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) · Russian name «Заслон от чар» · school `earth` · level **3** · mind spell: no · tags `positive`.
- Shields one own stack from spells up to a level and clears its negative spell effects. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 15 | ally | dispel(negative) + bonus(spellLevelImmunity 3, 0 + 1×P) | P rounds | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) 15/12, levels 1–3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally | dispel(negative) + bonus(spellLevelImmunity 3, 0 + 1×P) | P rounds | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) |
| advanced | 12 | ally | dispel(negative) + bonus(spellLevelImmunity 4, 0 + 1×P) | P rounds | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) |
| expert | 12 | ally | dispel(negative) + bonus(spellLevelImmunity 5, 0 + 1×P) | P rounds | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3 ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)).
- Edge cases: the new bonus type `spellLevelImmunity` (*What we change and why*) blocks spells of both sides up to its value, friendly ones too, like `spellImmunity` (`battle-spells.md` → *Immunity*); `dispel` is never blocked by it ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic): "spells that go through"); positive effects stay; the effects that `dispel` never removes (`battle-spells-water.md` → `dispel`) stay too.

Edition difference: none on the page read.

### earthquake

- Wiki: [earthquake](https://heroes.thelazy.net/index.php/Earthquake) · Russian name «Землетрясение» · school `earth` · level **3** · mind spell: no · tags `siege`.
- In a siege, shakes random wall parts and towers of the town. Code in stage 5 (F-25).

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 20 | field | wallDamage(segments 2) | instant | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) 20/17, two parts; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 17 | field | wallDamage(segments 2) | instant | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| advanced | 17 | field | wallDamage(segments 3) | instant | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| expert | 17 | field | wallDamage(segments 4) | instant | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |

- Immunities: none (no unit target).
- Edge cases: each chosen part loses **1** point ([earthquake](https://heroes.thelazy.net/index.php/Earthquake), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); the parts are chosen at random among intact wall parts and arrow towers (same page; our reading: a part is not chosen twice in one cast, `our value`); refused outside a siege and in a siege of a town without a fort (same page); power does not change it. The tower bug of the reference is not copied.

Edition difference: the later edition fixes the tower bug ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)); the numbers are equal.

### forceField

- Wiki: [force field](https://heroes.thelazy.net/index.php/Force_Field) · Russian name «Силовая стена» · school `earth` · level **3** · mind spell: no · tags `obstacle`.
- Raises a short wall on the field that no stack can pass for two rounds.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | obstacle 2 | hexObstacle(force, hexes 2, line, durationBase 2) | 2 rounds | [force field](https://heroes.thelazy.net/index.php/Force_Field) 12/9, two hexes, 2 rounds; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | obstacle 2 | hexObstacle(force, hexes 2, line, durationBase 2) | 2 rounds | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| advanced | 9 | obstacle 3 | hexObstacle(force, hexes 3, line, durationBase 2) | 2 rounds | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| expert | 9 | obstacle 3 | hexObstacle(force, hexes 3, line, durationBase 2) | 2 rounds | [force field](https://heroes.thelazy.net/index.php/Force_Field) (same as advanced) |

- Immunities: none (no unit target).
- Edge cases: the wall blocks walking through its hexes and standing on them, for both sides; a flier may fly over it (`our value`, *What we change and why*); the hexes are laid as the fire wall's (`battle-spells.md` → *What we change and why*: down the column from the chosen hex) on free hexes only; its **2** rounds ignore power and the duration artifacts ([force field](https://heroes.thelazy.net/index.php/Force_Field)); removed only by expert `removeObstacle` or expert `dispel` (same page); both sides see it.

Edition difference: none on the page read.

### protectionFromEarth

- Wiki: [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) · Russian name «Защита от земли» · school `earth` · level **3** · mind spell: no · tags `positive`.
- A friendly stack takes less damage from earth spells; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | ally | bonus(spellSchoolProtectionPercent[earth] +30, 0 + 1×P) | P rounds | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) 12/9, 30 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | ally | bonus(spellSchoolProtectionPercent[earth] +30, 0 + 1×P) | P rounds | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) |
| advanced | 9 | ally | bonus(spellSchoolProtectionPercent[earth] +50, 0 + 1×P) | P rounds | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) |
| expert | 9 | allAllies | bonus(spellSchoolProtectionPercent[earth] +50, 0 + 1×P) | P rounds | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3 ([protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth)).
- Edge cases: on `magicArrow` it counts like any other school's protection, the largest only (`battle-spells.md`); it lowers `deathRipple`, `meteorShower` and `implosion` ([death ripple](https://heroes.thelazy.net/index.php/Death_Ripple), [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower), [implosion](https://heroes.thelazy.net/index.php/Implosion): damage reductions).

Edition difference: 30 / 30 / 50 / 50 % here, 50 / 50 / 75 / 75 % in the later edition ([protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth)).

### meteorShower

- Wiki: [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) · Russian name «Каменный дождь» · school `earth` · level **4** · mind spell: no · tags `damage`, `negative`, `area`.
- Drops stones on a hex and its six neighbours, hurting every stack there.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | area 1 | damage(25 + 25×P) | instant | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) 16/12, 25 + power × 25, target hex and adjacent; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | area 1 | damage(25 + 25×P) | instant | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) |
| advanced | 12 | area 1 | damage(50 + 25×P) | instant | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) |
| expert | 12 | area 1 | damage(100 + 25×P) | instant | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4, or `spells` holding `meteorShower` (the air elementals; our `airSpirit`, `battle-spells-air.md`) ([meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower)). Vulnerable: `elementVulnerability` listing `meteorShower` (the earth elementals; our `earthSpirit`) ([meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: own stacks in the area are hit too (`battle-spells.md` → *Area damage on hexes*); a two-hex stack with one hex in the area is hit once (`battle-spells.md`, `our value`).

Edition difference: none on the page read.

### resurrection

- Wiki: [resurrection](https://heroes.thelazy.net/index.php/Resurrection) · Russian name «Воскрешение» · school `earth` · level **4** · mind spell: no · tags `positive`.
- Brings back fallen creatures of one own living stack: for this battle only at none and basic, for good at advanced and expert.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 20 | ally living | resurrect(40 + 50×P, temporary) | battle | [resurrection](https://heroes.thelazy.net/index.php/Resurrection) 20/16, 40 + power × 50, this battle; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 16 | ally living | resurrect(40 + 50×P, temporary) | battle | [resurrection](https://heroes.thelazy.net/index.php/Resurrection) |
| advanced | 16 | ally living | resurrect(80 + 50×P, permanent) | permanent | [resurrection](https://heroes.thelazy.net/index.php/Resurrection) |
| expert | 16 | ally living | resurrect(160 + 50×P, permanent) | permanent | [resurrection](https://heroes.thelazy.net/index.php/Resurrection) |

- Immunities: `undead`, `nonLiving` (golems, elementals, gargoyles); `spellImmunity` with `maxLevel` ≥ 4; war machines (stopped part of `battle-spells.md`) ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)).
- Edge cases: the raising rule as `animateDead` (wounded top creature first, then whole dead creatures, up to the starting count); the number of creatures back follows from the hit points and the stack's current health per creature, so a creature with more health than the points restored cannot come back ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)); temporary raising: when the battle ends, the stack keeps the smallest count it had at any moment of the battle if that is below its count then (same page) — the summoned creatures' removal is a separate rule (`battle-spells.md`); a wholly dead stack may be chosen (*animateDead*).

Edition difference: at basic the later edition removes the raised creatures first and leaves a winner at least one creature ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)); the numbers are equal.

### sorrow

- Wiki: [sorrow](https://heroes.thelazy.net/index.php/Sorrow) · Russian name «Уныние» · school `earth` · level **4** · mind spell: yes · tags `negative`.
- Lowers an enemy stack's morale; at expert every enemy stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | enemy | bonus(morale −1, 0 + 1×P) | P rounds | [sorrow](https://heroes.thelazy.net/index.php/Sorrow) 16/12, −1; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | enemy | bonus(morale −1, 0 + 1×P) | P rounds | [sorrow](https://heroes.thelazy.net/index.php/Sorrow) |
| advanced | 12 | enemy | bonus(morale −2, 0 + 1×P) | P rounds | [sorrow](https://heroes.thelazy.net/index.php/Sorrow) |
| expert | 12 | allEnemies | bonus(morale −2, 0 + 1×P) | P rounds | [sorrow](https://heroes.thelazy.net/index.php/Sorrow) |

- Immunities: `mindImmunity`, `undead` (mind spell); `spellImmunity` with `maxLevel` ≥ 4; an artifact `immunity` bonus ([sorrow](https://heroes.thelazy.net/index.php/Sorrow)).
- Edge cases: morale stays within −3…+3 (`morale-luck.md`, from [morale](https://heroes.thelazy.net/index.php/Morale)); a `minimumMorale` carrier keeps its floor ([sorrow](https://heroes.thelazy.net/index.php/Sorrow): cannot drop below +1); a `fearless` stack's morale stays 0 (`creature-abilities.md`).

Edition difference: none in the rules; the artifact that blocks it differs ([sorrow](https://heroes.thelazy.net/index.php/Sorrow)).

### implosion

- Wiki: [implosion](https://heroes.thelazy.net/index.php/Implosion) · Russian name «Схлопывание» · school `earth` · level **5** · mind spell: no · tags `damage`, `negative`.
- Crushes one enemy stack with the strongest single-target damage of all spells.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 30 | enemy | damage(100 + 75×P) | instant | [implosion](https://heroes.thelazy.net/index.php/Implosion) 30/25, 100 + power × 75; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 25 | enemy | damage(100 + 75×P) | instant | [implosion](https://heroes.thelazy.net/index.php/Implosion) |
| advanced | 25 | enemy | damage(200 + 75×P) | instant | [implosion](https://heroes.thelazy.net/index.php/Implosion) |
| expert | 25 | enemy | damage(300 + 75×P) | instant | [implosion](https://heroes.thelazy.net/index.php/Implosion) |

- Immunities: `spellImmunity` with `maxLevel` 5; war machines (stopped part of `battle-spells.md`) ([implosion](https://heroes.thelazy.net/index.php/Implosion)).
- Edge cases: reflected by the mirror (a hostile spell aimed at one unit, `battle-spells-air.md`); the page's maximum, **571611** for power **99**, expert earth, expert Sorcery as a specialty at hero level **6424** and the earth orb ([implosion](https://heroes.thelazy.net/index.php/Implosion)), agrees with the orb × Sorcery product of `battle-spells.md`: (300 + 99 × 75) × 1.5 × (1 + 0.15 × (1 + 0.05 × 6424)) = 7725 × 1.5 × 49.33 = 571611.4, floored.

Edition difference: none in the rules; the later edition's lower level cap changes only the largest reachable damage ([implosion](https://heroes.thelazy.net/index.php/Implosion)).

### summonEarthSpirit

- Wiki: [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) · Russian name «Призыв духа земли» · school `earth` · level **5** · mind spell: no · tags `summon`, `positive`.
- Calls a stack of our earth spirits to the caster's side until the battle ends.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | field | summon(earthSpirit, 2 per P) | battle | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) 25/20, power × 2; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | field | summon(earthSpirit, 2 per P) | battle | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) |
| advanced | 20 | field | summon(earthSpirit, 3 per P) | battle | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) reference value 3 |
| expert | 20 | field | summon(earthSpirit, 4 per P) | battle | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) reference value 4 |

- Immunities: none (no target).
- Edge cases: `battle-spells.md` → *Summon* (placement in the caster's first column, one kind per battle, removal after the battle, both sides lose when only summoned creatures are left on the winning side) ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental)).
- **The reference creature.** The spell creates the reference earth elemental ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental), infobox): attack **10**, defense **10**, damage **4–8**, health **40**, speed **4**, moves on the ground, one hex, growth **4**, AI value **330**, fight value **415**, cost **400** gold. Tier **5**: the elemental town's tier-5 creature (`creature-balance.md`, row `9/5/false/1`, from the [town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) and the [earth elemental](https://heroes.thelazy.net/index.php/Earth_Elemental) page). Abilities as ids of `creature-abilities.md`: `fearless`, `nonLiving` (elementals), `spellImmunity(spells=[armageddon, lightningBolt, chainLightning])`, `elementVulnerability(spells=[meteorShower], percent=100)`, `hatred(creatures=[the air elementals], percent=100)` ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) abilities line: immune to the three spells and to an artifact bolt, vulnerable to the stone rain, 200 % base damage to the air elementals; [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)). The artifact bolt stays out of the list, as `battle-spells-air.md` stopped it.
- **Our creature** `earthSpirit`, Russian name «Дух земли» (ours): tier **5** ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) via `creature-balance.md`), the tier whose corridor applies; its numbers come from the corridor method (task 21); it carries the elemental's ability ids, with `mindImmunity` as every elemental has it (`creature-abilities.md` → *Kinds expressed by abilities*): `fearless`, `nonLiving`, `mindImmunity`, `spellImmunity(spells=[armageddon, lightningBolt, chainLightning])`, `elementVulnerability(spells=[meteorShower], percent=100)`, `hatred(creatures=[airSpirit], percent=100)`, and is `summonOnly` (never recruited).
- Number at power 5 (`example`): 2 × 5, 2 × 5, 3 × 5, 4 × 5 = 10 / 10 / 15 / 20 ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); *Tests*).

Edition difference: × 2 / 3 / 4 here, × 2 / 2.5 / 3 in the later edition, which also lifts the one-kind limit ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental)).

## What we change and why

- **Summoned creature** is our own `earthSpirit` (project rule: creatures are ours); the reference creature's tier sets its corridor.
- **Target filter `notUndead`** (R04, generic): `SpellTarget` filters of `battle-spells.md` are `ranged`, `living` and `undead`; the death wave takes every stack but the undead, non-living ones included ([death ripple](https://heroes.thelazy.net/index.php/Death_Ripple)), which `living` would wrongly exclude. Task 20 adds `"notUndead"` to the filter union (the water school's blessing uses it too).
- **New bonus type `spellLevelImmunity`** (R04, generic; for `UNIT_BONUS_TYPES`): no subtype; the unit is immune to every spell whose level is at most the value; the highest value counts (`HIGHEST_TYPES`, as `schoolLevel`); `isImmune` reads it beside `spellImmunity.maxLevel`, and a spell with `piercesImmunity` (`dispel`, `battle-spells-water.md`) ignores it. First spell: `antiMagic`. The existing `immunity` type takes one spell or one school as subtype and cannot say "levels 1 to n".
- **The obstacle that stays when touched** (`our value` reading of `durationBase: null`): `battle-spells.md` reads `null` as "until touched" for mines. What happens on a touch belongs to the obstacle kind: a `mine` is spent, a `quicksand` pit is revealed and stays; `null` itself only means "no round limit". The pits end with the battle ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)).
- **The stopped walker's turn** (`our value`): the page stops the stack in the pit and gives it no further action in that round ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)); we end its turn on the pit hex, it keeps any retaliation it still has, and a morale extra turn is not granted in that round.
- **The blocking wall and fliers** (`our value`): the page says movement through the hexes is blocked ([force field](https://heroes.thelazy.net/index.php/Force_Field)); a flier does not move through hexes, so it may pass over the wall as over any obstacle, and no stack may end its move on a wall hex.
- **Earthquake parts** (`our value`): the page says random walls or towers ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)); one cast chooses distinct intact parts, and when fewer intact parts are left, it hits those.
- **An empty raise is refused** (`our value`): the pages read do not say what a raising cast on a full, unhurt stack does; refusing it keeps the mana.
- **Temporary raising at the battle's end** follows the page (the stack keeps its lowest count of the battle when that is below its final count, [resurrection](https://heroes.thelazy.net/index.php/Resurrection), stated there for a battle with no other raising). Task 21 stores the count before each temporary raise as `BattleUnit.lowestCount` (optional, persisted, the minimum over such casts), so a permanent raise before it counts as real (`our value`).
- **Whole creatures only** (refines the pool rule that `battle-spells.md` names for raising): the points heal the top creature, then bring back whole creatures; the rest is lost. The page's example of a creature too big to raise ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)) rules out a raised creature with part of its health.
- **New bonus types** used here from `battle-spells.md` → *Bonus types proposed by the spell briefs*: `spellSchoolProtectionPercent` (subtype `earth`), `strikeDamageReductionPercent` (subtype `melee`).

## Formula

All earth spells use `battle-spells.md` → *Formula*. Per kind:

```
damage   (deathRipple, meteorShower, implosion): spellDamage per affected stack;
         deathRipple: every stack on the field that passes filter notUndead; meteorShower: area radius 1
bonus    (slow, stoneSkin, shield, protectionFromEarth, sorrow, antiMagic): one Bonus with source the spell,
         rounds(effect, caster)
slow     speed = total(ub, "speed") with the −25 or −50 percent bonus: floor(base × (100 − 25|50) / 100) + adds
antiMagic  first remove the target's negative effects (dispel negative), then add spellLevelImmunity 3|4|5
resurrect (animateDead, resurrection):
         hp = e.base + e.perPower × P
         heal = min(hp, maxHp − topHp) if the stack has a living wounded top creature, else 0
         raised = min(floor((hp − heal) / maxHp), startCount − count)   // whole creatures only
         topHp += heal; count += raised; the rest of hp is lost
         e.permanent == false: unit.lowestCount = min(unit.lowestCount ?? count, count before the cast);
            at battleEnd: count = min(count, unit.lowestCount)
hexObstacle (quicksand): e.hexes random free hexes; a walker entering one stops there and its turn ends;
         the pit is revealed; lasts until battleEnd; fliers ignore it
hexObstacle (forceField): e.hexes hexes down the column from the chosen hex; blocks standing and walking;
         lasts durationBase rounds (2), fixed
wallDamage (earthquake): siege with a fort only; e.segments distinct random intact wall parts or towers lose 1
summon   (summonEarthSpirit): count = 2|3|4 × P earthSpirit
```

Numbers in this block: −25 / −50 % ([slow](https://heroes.thelazy.net/index.php/Slow)); levels 3 / 4 / 5 ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)); the raising rule's whole creatures ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)); 2 rounds ([force field](https://heroes.thelazy.net/index.php/Force_Field)); 1 point per part ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)); 2 / 3 / 4 per point ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental)). Every spell's base and factor are in its section above.

## config.ts keys

None. Every earth number is per spell and lives in `SPELLS`; the general keys are in `battle-spells.md`.

## Content tables

Rows of `SPELLS` for the earth school (notation of `battle-spells.md` → *Content tables*, plus `bonus(type v %, …)` for `mode: "percent"`; targets and effects for none / basic / advanced / expert).

| Id | Schools | Level | Cost | Target | Effects | Mind | Tags | Source |
|---|---|---|---|---|---|---|---|---|
| `slow` | earth | 1 | 6, 5, 5, 5 | enemy / enemy / enemy / allEnemies | bonus(speed −25 %, 0 + 1×P) / bonus(speed −25 %, 0 + 1×P) / bonus(speed −50 %, 0 + 1×P) / bonus(speed −50 %, 0 + 1×P); counters `haste` | no | negative | [slow](https://heroes.thelazy.net/index.php/Slow) |
| `stoneSkin` | earth | 1 | 5, 4, 4, 4 | ally / ally / ally / allAllies | bonus(defense +3, 0 + 1×P) / +3 / +6 / +6 (same form) | no | positive | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin) |
| `shield` | earth | 1 | 5, 4, 4, 4 | ally / ally / ally / allAllies | bonus(strikeDamageReductionPercent[melee] +15, 0 + 1×P) / +15 / +30 / +30 (same form) | no | positive | [shield](https://heroes.thelazy.net/index.php/Shield) |
| `quicksand` | earth | 2 | 8, 6, 6, 6 | field ×4 | hexObstacle(quicksand, hexes 4, random, durationBase null) / hexes 4 / hexes 6 / hexes 8 (same form) | no | negative, obstacle | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| `deathRipple` | earth | 2 | 10, 8, 8, 8 | allUnits notUndead ×4 | damage(10 + 5×P) / damage(10 + 5×P) / damage(20 + 5×P) / damage(30 + 5×P) | no | damage, negative | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple) |
| `animateDead` | earth | 3 | 15, 12, 12, 12 | ally undead ×4 | resurrect(30 + 50×P, permanent, undeadOnly) / 30 / 60 / 160 (same form) | no | positive | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead) |
| `antiMagic` | earth | 3 | 15, 12, 12, 12 | ally ×4 | dispel(negative) + bonus(spellLevelImmunity 3, 0 + 1×P) / 3 / 4 / 5 (same form) | no | positive | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic) |
| `earthquake` | earth | 3 | 20, 17, 17, 17 | field ×4 | wallDamage(segments 2) / 2 / 3 / 4 | no | siege | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| `forceField` | earth | 3 | 12, 9, 9, 9 | obstacle 2 / obstacle 2 / obstacle 3 / obstacle 3 | hexObstacle(force, hexes 2, line, durationBase 2) / hexes 2 / hexes 3 / hexes 3 (same form) | no | obstacle | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| `protectionFromEarth` | earth | 3 | 12, 9, 9, 9 | ally / ally / ally / allAllies | bonus(spellSchoolProtectionPercent[earth] +30, 0 + 1×P) / +30 / +50 / +50 (same form) | no | positive | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth) |
| `meteorShower` | earth | 4 | 16, 12, 12, 12 | area 1 ×4 | damage(25 + 25×P) / damage(25 + 25×P) / damage(50 + 25×P) / damage(100 + 25×P) | no | damage, negative, area | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower) |
| `resurrection` | earth | 4 | 20, 16, 16, 16 | ally living ×4 | resurrect(40 + 50×P, temporary) / resurrect(40 + 50×P, temporary) / resurrect(80 + 50×P, permanent) / resurrect(160 + 50×P, permanent) | no | positive | [resurrection](https://heroes.thelazy.net/index.php/Resurrection) |
| `sorrow` | earth | 4 | 16, 12, 12, 12 | enemy / enemy / enemy / allEnemies | bonus(morale −1, 0 + 1×P) / −1 / −2 / −2 (same form) | yes | negative | [sorrow](https://heroes.thelazy.net/index.php/Sorrow) |
| `implosion` | earth | 5 | 30, 25, 25, 25 | enemy ×4 | damage(100 + 75×P) / damage(100 + 75×P) / damage(200 + 75×P) / damage(300 + 75×P) | no | damage, negative | [implosion](https://heroes.thelazy.net/index.php/Implosion) |
| `summonEarthSpirit` | earth | 5 | 25, 20, 20, 20 | field ×4 | summon(earthSpirit, 2) / summon(earthSpirit, 2) / summon(earthSpirit, 3) / summon(earthSpirit, 4) | no | summon, positive | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental) |

`resurrect(b + f×P, permanent | temporary[, undeadOnly])` = `{ kind: "resurrect", base: b, perPower: f, permanent: true | false, undeadOnly?: true }`; `dispel(negative)` = `{ kind: "dispel", which: "negative" }`. Costs: the first number of each page's pair at none, the second at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction by level). The tag `siege` is new to `SpellTag` (U8 of the plan; stage 5 reads it).

## Tests

Caster spell power **5** (`example`), no other modifier; expected values are literals for task 21 with `// brief: docs/mechanics/battle-spells-earth.md#tests` (`earthquake`: stage 5, F-25). "P rounds" at power 5 is **5** rounds (1 round per point, [slow](https://heroes.thelazy.net/index.php/Slow) "1 rnd/sp"; power 5 `example`). Every row's numbers come from the page linked in its last column; none equals basic ([spell](https://heroes.thelazy.net/index.php/Spell)). Raising rows give hit points restored, never a creature count.

| Spell | Level | Expected at power 5 | Derivation | Inputs |
|---|---|---|---|---|
| `slow` | none | a speed-7 stack (`example`) moves **5**, **5** rounds | floor(7 × 75 / 100); 1 × 5 | [slow](https://heroes.thelazy.net/index.php/Slow) −25 %, rounded down; power 5, speed 7 `example` |
| `slow` | basic | speed 7 → **5**, **5** rounds | floor(7 × 75 / 100) | [slow](https://heroes.thelazy.net/index.php/Slow); power 5 `example` |
| `slow` | advanced | speed 7 → **3**, **5** rounds | floor(7 × 50 / 100) | [slow](https://heroes.thelazy.net/index.php/Slow) to 50 %; power 5 `example` |
| `slow` | expert | speed 7 → **3** on every enemy stack, **5** rounds | floor(7 × 50 / 100) | [slow](https://heroes.thelazy.net/index.php/Slow); power 5 `example` |
| `stoneSkin` | none | defense **+3**, **5** rounds | +3; 1 × 5 | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin); power 5 `example` |
| `stoneSkin` | basic | defense **+3**, **5** rounds | +3; 1 × 5 | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin); power 5 `example` |
| `stoneSkin` | advanced | defense **+6**, **5** rounds | +6; 1 × 5 | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin); power 5 `example` |
| `stoneSkin` | expert | defense **+6** on every own stack, **5** rounds | +6; 1 × 5 | [stone skin](https://heroes.thelazy.net/index.php/Stone_Skin); power 5 `example` |
| `shield` | none | melee damage taken **−15 %**: a melee strike of 100 (`example`) deals **85**; a shot of 100 deals 100; **5** rounds | 100 × 85 / 100; 1 × 5 | [shield](https://heroes.thelazy.net/index.php/Shield); power 5, damage `example` |
| `shield` | basic | melee 100 → **85**, **5** rounds | 100 × 85 / 100 | [shield](https://heroes.thelazy.net/index.php/Shield); power 5 `example` |
| `shield` | advanced | melee 100 → **70**, **5** rounds | 100 × 70 / 100 | [shield](https://heroes.thelazy.net/index.php/Shield); power 5 `example` |
| `shield` | expert | melee 100 → **70** on every own stack, **5** rounds | 100 × 70 / 100 | [shield](https://heroes.thelazy.net/index.php/Shield); power 5 `example` |
| `quicksand` | none | **4** pits on random free hexes, until the battle ends | 4 | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| `quicksand` | basic | **4** pits, until the battle ends | 4 | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| `quicksand` | advanced | **6** pits, until the battle ends | 6 | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| `quicksand` | expert | **8** pits, until the battle ends | 8 | [quicksand](https://heroes.thelazy.net/index.php/Quicksand) |
| `deathRipple` | none | damage **35** to every stack that is not undead, both sides; undead untouched | 10 + 5 × 5 | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple); power 5 `example` |
| `deathRipple` | basic | damage **35** to every non-undead stack | 10 + 5 × 5 | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple); power 5 `example` |
| `deathRipple` | advanced | damage **45** to every non-undead stack | 20 + 5 × 5 | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple); power 5 `example` |
| `deathRipple` | expert | damage **55** to every non-undead stack | 30 + 5 × 5 | [death ripple](https://heroes.thelazy.net/index.php/Death_Ripple); power 5 `example` |
| `animateDead` | none | **280** hit points restored to an own undead stack, permanent | 30 + 50 × 5 | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead); power 5 `example` |
| `animateDead` | basic | **280** hit points, permanent | 30 + 50 × 5 | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead); power 5 `example` |
| `animateDead` | advanced | **310** hit points, permanent | 60 + 50 × 5 | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead); power 5 `example` |
| `animateDead` | expert | **410** hit points, permanent | 160 + 50 × 5 | [animate dead](https://heroes.thelazy.net/index.php/Animate_Dead); power 5 `example` |
| `antiMagic` | none | immune to spells of levels **1–3**, negative effects removed, **5** rounds | 3; 1 × 5 | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic); power 5 `example` |
| `antiMagic` | basic | immune to levels **1–3**, **5** rounds | 3; 1 × 5 | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic); power 5 `example` |
| `antiMagic` | advanced | immune to levels **1–4**, **5** rounds | 4; 1 × 5 | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic); power 5 `example` |
| `antiMagic` | expert | immune to levels **1–5**, one stack only, **5** rounds | 5; 1 × 5 | [anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic); power 5 `example` |
| `earthquake` | none | **2** intact wall parts lose **1** each (stage 5) | 2 × 1 | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| `earthquake` | basic | **2** parts −1 each | 2 × 1 | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| `earthquake` | advanced | **3** parts −1 each | 3 × 1 | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| `earthquake` | expert | **4** parts −1 each | 4 × 1 | [earthquake](https://heroes.thelazy.net/index.php/Earthquake) |
| `forceField` | none | **2** blocking hexes, **2** rounds | 2; 2 | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| `forceField` | basic | **2** blocking hexes, **2** rounds | 2; 2 | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| `forceField` | advanced | **3** blocking hexes, **2** rounds | 3; 2 | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| `forceField` | expert | **3** blocking hexes, **2** rounds | 3; 2 | [force field](https://heroes.thelazy.net/index.php/Force_Field) |
| `protectionFromEarth` | none | earth spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); power 5 `example` |
| `protectionFromEarth` | basic | earth spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); power 5 `example` |
| `protectionFromEarth` | advanced | earth spell damage **−50 %**, **5** rounds | 50; 1 × 5 | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); power 5 `example` |
| `protectionFromEarth` | expert | earth spell damage **−50 %** on every own stack, **5** rounds | 50; 1 × 5 | [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); power 5 `example` |
| `meteorShower` | none | damage **150** to every stack on the 7 hexes | 25 + 25 × 5 | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower); power 5 `example` |
| `meteorShower` | basic | damage **150** | 25 + 25 × 5 | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower); power 5 `example` |
| `meteorShower` | advanced | damage **175** | 50 + 25 × 5 | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower); power 5 `example` |
| `meteorShower` | expert | damage **225** | 100 + 25 × 5 | [meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower); power 5 `example` |
| `resurrection` | none | **290** hit points restored to an own living stack, for this battle | 40 + 50 × 5 | [resurrection](https://heroes.thelazy.net/index.php/Resurrection); power 5 `example` |
| `resurrection` | basic | **290** hit points, for this battle | 40 + 50 × 5 | [resurrection](https://heroes.thelazy.net/index.php/Resurrection); power 5 `example` |
| `resurrection` | advanced | **330** hit points, permanent | 80 + 50 × 5 | [resurrection](https://heroes.thelazy.net/index.php/Resurrection); power 5 `example` |
| `resurrection` | expert | **410** hit points, permanent | 160 + 50 × 5 | [resurrection](https://heroes.thelazy.net/index.php/Resurrection); power 5 `example` |
| `sorrow` | none | morale **−1**, **5** rounds | −1; 1 × 5 | [sorrow](https://heroes.thelazy.net/index.php/Sorrow); power 5 `example` |
| `sorrow` | basic | morale **−1**, **5** rounds | −1; 1 × 5 | [sorrow](https://heroes.thelazy.net/index.php/Sorrow); power 5 `example` |
| `sorrow` | advanced | morale **−2**, **5** rounds | −2; 1 × 5 | [sorrow](https://heroes.thelazy.net/index.php/Sorrow); power 5 `example` |
| `sorrow` | expert | morale **−2** on every enemy stack, **5** rounds | −2; 1 × 5 | [sorrow](https://heroes.thelazy.net/index.php/Sorrow); power 5 `example` |
| `implosion` | none | damage **475** | 100 + 75 × 5 | [implosion](https://heroes.thelazy.net/index.php/Implosion); power 5 `example` |
| `implosion` | basic | damage **475** | 100 + 75 × 5 | [implosion](https://heroes.thelazy.net/index.php/Implosion); power 5 `example` |
| `implosion` | advanced | damage **575** | 200 + 75 × 5 | [implosion](https://heroes.thelazy.net/index.php/Implosion); power 5 `example` |
| `implosion` | expert | damage **675** | 300 + 75 × 5 | [implosion](https://heroes.thelazy.net/index.php/Implosion); power 5 `example` |
| `summonEarthSpirit` | none | **10** `earthSpirit` until the battle ends | 2 × 5 | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); power 5 `example` |
| `summonEarthSpirit` | basic | **10** `earthSpirit` | 2 × 5 | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); power 5 `example` |
| `summonEarthSpirit` | advanced | **15** `earthSpirit` | 3 × 5 | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); power 5 `example` |
| `summonEarthSpirit` | expert | **20** `earthSpirit` | 4 × 5 | [summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental); power 5 `example` |

### Rule cases of the earth school

- **Resurrection temporary vs permanent**: an own living stack of 10 creatures of health 29 (`example`) drops to 0 alive; a basic `resurrection` (290 hp) brings back **10** (290 / 29); after the battle the stack has **0** — its lowest count was 0 ([resurrection](https://heroes.thelazy.net/index.php/Resurrection): basic raises for the battle). The same with advanced (330 hp, capped at the starting count 10 × 29 = 290) leaves **10** after the battle (permanent).
- **Temporary raise and later losses**: starting count 10 (`example`), down to 4, basic raise to 10, then down to 7: after the battle **4** (the lowest count) ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)).
- **A creature too big to raise**: an unhurt stack with dead creatures of health 300 (`example`); a basic `resurrection` at power 5 restores 290 hp — no creature comes back (290 < 300) and the points are lost; with its top creature at 200 of 300, the cast heals it to **300** and raises none (heal = min(290, 300 − 200) = 100 by *Formula*; 290 − 100 = **190** left, lost) ([resurrection](https://heroes.thelazy.net/index.php/Resurrection)).
- **Undead-only raising**: `animateDead` on a living stack is refused; `resurrection` on an `undead` stack and on a `nonLiving` stack is refused ([animate dead](https://heroes.thelazy.net/index.php/Animate_Dead), [resurrection](https://heroes.thelazy.net/index.php/Resurrection)).
- **Animate is always permanent**: `animateDead` at none (280 hp) on an undead stack of health 20 (`example`) that lost 14 creatures brings back **14** for good (280 / 20) ([animate dead](https://heroes.thelazy.net/index.php/Animate_Dead)).
- **Slow and haste counter each other**: `slow` on a hasted enemy removes `haste`; `haste` on a slowed ally removes `slow` ([slow](https://heroes.thelazy.net/index.php/Slow), [haste](https://heroes.thelazy.net/index.php/Haste)).
- **Spell barrier**: an own stack under basic `antiMagic` refuses `curse` (level 1), `blind` (level 2) and `fireball` (level 3) from the enemy and `haste` from its own hero, accepts `armageddon` (level 4) damage, and `dispel` still removes the barrier ([anti-magic](https://heroes.thelazy.net/index.php/Anti-Magic)); casting it on a cursed stack removes the curse and keeps an existing `bless` (same page).
- **Death wave sides and kinds**: `deathRipple` at basic damages an own living stack, an enemy `nonLiving` stack and an enemy living stack by **35** each and leaves an `undead` stack whole ([death ripple](https://heroes.thelazy.net/index.php/Death_Ripple)).
- **Obstacle blocking and expiry**: a `forceField` cast in round 1 blocks a walking enemy's path in rounds 1 and 2 (the path goes round it or stops short) and is gone at the start of round 3; power 10 or a `spellDuration` artifact does not lengthen it ([force field](https://heroes.thelazy.net/index.php/Force_Field)); expert `dispel` or expert `removeObstacle` removes it at once, basic `removeObstacle` cannot target it.
- **Quicksand stop**: an enemy walker whose path crosses a pit hex ends on that hex with its turn over, and the pit becomes visible to both sides; a flier crossing the same hex is not stopped; the pit is still there in round 10 ([quicksand](https://heroes.thelazy.net/index.php/Quicksand)); the enemy's visible obstacle list does not hold an unrevealed pit.
- **Wall-damage segments** (stage 5, F-25): expert `earthquake` on a wall with **3** intact parts hits all **3**, one point each; outside a siege it is refused ([earthquake](https://heroes.thelazy.net/index.php/Earthquake)).
- **Vulnerability and immunity**: a basic `meteorShower` on an `earthSpirit` deals 150 × 2 = **300**; on an `airSpirit` it deals **0** (immune) ([meteor shower](https://heroes.thelazy.net/index.php/Meteor_Shower), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)); a basic `lightningBolt` on an `earthSpirit` deals **0** ([summon earth elemental](https://heroes.thelazy.net/index.php/Summon_Earth_Elemental)).
- **Protection from earth**: a basic `implosion` (475) on a stack under basic `protectionFromEarth` deals floor(475 × 70 / 100) = **332** ([implosion](https://heroes.thelazy.net/index.php/Implosion), [protection from earth](https://heroes.thelazy.net/index.php/Protection_from_Earth); power 5 `example`).
- **Sorrow and a morale floor**: a `minimumMorale` 1 stack with morale +1 under expert `sorrow` keeps **+1** ([sorrow](https://heroes.thelazy.net/index.php/Sorrow)).

## Sources

Study line of T-41 (CL-671): «`List_of_spells` (SoD) и страницу каждого заклинания, `Spell_damage`, `Magic_resistance`». Pages read as raw wiki text (`?action=raw`), one at a time:

- https://heroes.thelazy.net/index.php/List_of_spells — the earth battle spells, levels, costs, damage equations, areas and short effects (read first).
- https://heroes.thelazy.net/index.php/Spell_damage — requested; the page does not exist (HTTP 404, as task 18 found; the damage rules are in `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Magic_resistance — resistance is a chance, not immunity; used through `battle-spells.md`.
- https://heroes.thelazy.net/index.php/Slow
- https://heroes.thelazy.net/index.php/Stone_Skin
- https://heroes.thelazy.net/index.php/Shield
- https://heroes.thelazy.net/index.php/Quicksand
- https://heroes.thelazy.net/index.php/Death_Ripple
- https://heroes.thelazy.net/index.php/Animate_Dead
- https://heroes.thelazy.net/index.php/Anti-Magic
- https://heroes.thelazy.net/index.php/Earthquake
- https://heroes.thelazy.net/index.php/Force_Field
- https://heroes.thelazy.net/index.php/Protection_from_Earth
- https://heroes.thelazy.net/index.php/Meteor_Shower
- https://heroes.thelazy.net/index.php/Resurrection
- https://heroes.thelazy.net/index.php/Sorrow
- https://heroes.thelazy.net/index.php/Implosion
- https://heroes.thelazy.net/index.php/Summon_Earth_Elemental — also the reference creature's infobox.
- Not reopened, carried from earlier briefs: [spell](https://heroes.thelazy.net/index.php/Spell) and [spell template](https://heroes.thelazy.net/index.php/Template:Spell) (`battle-spells.md`), [haste](https://heroes.thelazy.net/index.php/Haste) (`battle-spells-air.md`), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability) (`battle-spells.md`), [morale](https://heroes.thelazy.net/index.php/Morale) (`morale-luck.md`), the reference creature's tier ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [earth elemental](https://heroes.thelazy.net/index.php/Earth_Elemental), `creature-balance.md`).

Budget note: this task (earth and water) made **32** page loads, each answered at the first try: `List_of_spells`, `Spell_damage` (404), `Magic_resistance`, the 15 earth spell pages above and the 14 water spell pages of `battle-spells-water.md`. That is two over the budget of about 30 (F-2): the Study line asks for every spell page, 29 of them in these two schools, plus its three named pages. No page outside the Study line was opened; the summoned creatures' data came from the summon pages' infoboxes and their tiers from `creature-balance.md`.

Project files read: `docs/mechanics/battle-spells.md`, `docs/mechanics/battle-spells-air.md`, `docs/mechanics/battle-spells-fire.md`, `docs/mechanics/creature-abilities.md`, `docs/mechanics/bonus-system.md`, `docs/mechanics/creature-balance.md`, `src/game/core/types.ts` (`BONUS_TYPES`), `src/game/battle/setup.ts` (`BattleState.obstacles`).
