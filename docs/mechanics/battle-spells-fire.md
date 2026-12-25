# Battle spells of the fire school: attack, curses, fire damage, walls and mines, madness and the summoned fire spirit

> Roadmap stage 4 · T-41, fire part · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief gives every hero-castable battle spell of the fire school: its cost, target, effect and duration at each school level (none, basic, advanced, expert), its immunities as ability ids, its edge cases and its `SpellDef` row, and the expected values for a caster with spell power 5 (`example`). The rules all spells share — damage modifiers, resistance, immunity, durations, mass casts, areas, obstacles, summoning, raising, control — are in `battle-spells.md`, which also holds the spell of all four schools (`magicArrow`) and the shapes and bonus types used below. The fire school has no adventure spell ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **The fire spells for battle.** The list page names, for the fire school, five damage spells — a burning wall (level 2), a fire burst on seven hexes and hidden mines (level 3), fire on every unit and a fire burst on nineteen hexes (level 4) — and eleven other battle spells: a melee-attack buff, a curse on damage and the fire protection (level 1), blinding (level 2), bad luck (level 3), madness, a fire shield, frenzy and a slayer's edge (level 4), a sacrifice and a summoning (level 5) ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Counted off the list page: **16** fire-only battle spells, all cast by heroes from the spell book; the seventeenth fire battle spell is the one of all schools (`battle-spells.md`).
- **Per level.** Each spell page gives a basic, an advanced and an expert effect ([spell template](https://heroes.thelazy.net/index.php/Template:Spell)); with no fire skill the hero casts the basic effect at the full price, and any fire level pays the reduced price ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **What the school does.** Raises melee attack, fixes enemy damage at its minimum, lowers luck, blinds and maddens, turns an ally's defense into attack, burns areas and the whole field, lays walls of fire and hidden mines, reflects melee damage as fire, trades one own stack for the life of another, and calls a fire elemental stack ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)).

## Edge cases

- **Curse** fixes each creature's damage at the bottom of its range (basic) or one below it (advanced, expert), never below 1; it is the counter of the blessing; undead are immune ([curse](https://heroes.thelazy.net/index.php/Curse)).
- **Blind** ends when the stack is attacked, dispelled or its rounds run out; the freeing blow is retaliated at a share of normal strength; a freed stack acts this round if its turn has not come, otherwise at once ([blind](https://heroes.thelazy.net/index.php/Blind)). The cave dwellers of town 6 are immune (`spellImmunity(spells=[blind, petrify])`, `creature-abilities.md`; [blind](https://heroes.thelazy.net/index.php/Blind)). Blind stays a one-stack spell at expert.
- **Wall of fire** lasts **2** rounds whatever the power and the duration artifacts; it hurts every unit that crosses it or stops its turn on it; advanced or expert obstacle removal and expert dispel remove it ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).
- **Mines** are laid on random hexes, stay until stepped on, hurt the first enemy unit entering each, and are unseen by the enemy; own units cross them; the spell cannot be cast when the enemy began the battle with a unit that stands on its native terrain and is not immune to it; if every enemy unit is immune, it may be cast and the mines wait ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)).
- **Fire on every unit** hits the caster's own stacks too; immunity to level-4 spells, to fire, or to this spell (the earth elementals) protects; the air and water elementals take double ([armageddon](https://heroes.thelazy.net/index.php/Armageddon), [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Berserk** takes the unit on the chosen hex at basic and every unit within the area at advanced and expert, friend or foe; each affected unit attacks the nearest unit, war machines included; it ends after that attack, and a unit that can reach nobody stays maddened for up to **255** turns ([berserk](https://heroes.thelazy.net/index.php/Berserk)). Berserk removes hypnosis ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)).
- **Fire shield** strikes back only for melee damage greater than **3**; when the shielded stack dies, only the damage that killed it counts; the reflected damage is fire spell damage: Sorcery and the fire orb raise it, fire protection and spell damage reduction lower it, fire immunity blocks it, while immunity to spell levels does not; the stronger of a natural fire shield and the spell counts ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)).
- **Frenzy** uses the defense that counts in the strike: against a defense-ignoring attacker the reduced defense ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)); it ignores power ([spell](https://heroes.thelazy.net/index.php/Spell)).
- **Slayer** raises attack only against creatures of the listed classes; the classes grow with the school level; the reference gives them through a hidden creature property ([slayer](https://heroes.thelazy.net/index.php/Slayer)). Immunity of a defender to the spell does not stop the bonus against it (same page).
- **Bad luck** cannot push one neutral shooter's luck below +1 ([misfortune](https://heroes.thelazy.net/index.php/Misfortune)); see the stopped part.
- **Sacrifice** takes an own stack that is alive, not undead, not non-living, not summoned, not hypnotized, not a clone; it leaves no body; the raised stack must accept resurrection; fire-immune creatures and creatures immune to all levels can be neither sacrificed nor raised; creatures immune to levels 1–4 can be sacrificed but not raised ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).
- **Summoning** as `battle-spells.md` ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental)).

## Reference edition vs later edition

- `fireWall`: damage per power point **10** here, **15** later ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)). Not adopted.
- `armageddon`: damage per power point **50** here, **40** later ([armageddon](https://heroes.thelazy.net/index.php/Armageddon)). Not adopted.
- `protectionFromFire`: **30 / 30 / 50 / 50 %** here, **50 / 50 / 75 / 75 %** later ([protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire)). Not adopted.
- `summonFireSpirit`: power × **2 / 3 / 4** here, × **2 / 2.5 / 3** later, and the later edition lifts the one-kind limit ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental)). Not adopted.
- `sacrifice`: the raising part is level 4 here and level 5 later ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)). Not adopted.
- `slayer`: the later edition adds creatures of its new towns to the classes ([slayer](https://heroes.thelazy.net/index.php/Slayer)). Not adopted.
- `fireShield`: the later edition also leaves bad luck out of the reflected base ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)). Not adopted.
- `berserk`: the later edition lets the computer player cast it ([berserk](https://heroes.thelazy.net/index.php/Berserk)); a rule of the AI, not of the spell.
- The other fire spells: no known differences on the pages read.

## What we adopt

Boundary: the fire spells' schools, levels, costs, targets, effects, numbers per school level, durations, immunities and edge-case rules are adopted as facts; no spell description, in-game text, picture or proper name is copied — ids come from the generic English spell names, the summon spell takes the id of our own creature, one spell whose wiki name is also a reference town's name gets a provisional id of our own words, the Russian names and every description are ours, and the reference creature the summon creates is named only in body text and links.

Every spell below follows `battle-spells.md` for damage, resistance, immunity and duration. The table of each spell gives the four school levels; the none row equals the basic row except the cost ([spell](https://heroes.thelazy.net/index.php/Spell)). Effect notation as in `battle-spells.md` → *Content tables*; P = spell power.

### bloodlust

- Wiki: [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) · Russian name «Жажда крови» · school `fire` · level **1** · mind spell: no · tags `positive`.
- Raises a friendly stack's attack in melee; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | bonus(meleeAttack +3, 0 + 1×P) | P rounds | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) 5/4, +3; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | bonus(meleeAttack +3, 0 + 1×P) | P rounds | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) |
| advanced | 4 | ally | bonus(meleeAttack +6, 0 + 1×P) | P rounds | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) |
| expert | 4 | allAllies | bonus(meleeAttack +6, 0 + 1×P) | P rounds | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 or `schools` holding `fire`; war machines (stopped part of `battle-spells.md`) ([bloodlust](https://heroes.thelazy.net/index.php/Bloodlust)).
- Edge cases: ranged strikes do not gain (the new type `meleeAttack`).

Edition difference: none on the page read.

### curse

- Wiki: [curse](https://heroes.thelazy.net/index.php/Curse) · Russian name «Проклятие» · school `fire` · level **1** · mind spell: no · tags `negative` · counters: `bless`.
- Enemy creatures strike for the bottom of their damage range, or one less; at expert every enemy stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 6 | enemy | bonus(damageRoll[min] 0, 0 + 1×P) | P rounds | [curse](https://heroes.thelazy.net/index.php/Curse) 6/5, minimum damage; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 5 | enemy | bonus(damageRoll[min] 0, 0 + 1×P) | P rounds | [curse](https://heroes.thelazy.net/index.php/Curse) |
| advanced | 5 | enemy | bonus(damageRoll[min] −1, 0 + 1×P) | P rounds | [curse](https://heroes.thelazy.net/index.php/Curse) minimum − 1, at least 1 |
| expert | 5 | allEnemies | bonus(damageRoll[min] −1, 0 + 1×P) | P rounds | [curse](https://heroes.thelazy.net/index.php/Curse) |

- Immunities: `undead`; `spellImmunity` with `maxLevel` ≥ 1 or `schools` holding `fire` ([curse](https://heroes.thelazy.net/index.php/Curse)).
- Edge cases: the damage per creature never drops below 1; casting it removes the blessing from the target (`counters: [bless]`, [curse](https://heroes.thelazy.net/index.php/Curse)); the water brief owns the reverse.

Edition difference: none on the page read.

### protectionFromFire

- Wiki: [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) · Russian name «Защита от огня» · school `fire` · level **1** · mind spell: no · tags `positive`.
- A friendly stack takes less damage from fire spells; at expert every friendly stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 5 | ally | bonus(spellSchoolProtectionPercent[fire] +30, 0 + 1×P) | P rounds | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) 5/4, 30 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 4 | ally | bonus(spellSchoolProtectionPercent[fire] +30, 0 + 1×P) | P rounds | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) |
| advanced | 4 | ally | bonus(spellSchoolProtectionPercent[fire] +50, 0 + 1×P) | P rounds | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) |
| expert | 4 | allAllies | bonus(spellSchoolProtectionPercent[fire] +50, 0 + 1×P) | P rounds | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 1 or `schools` holding `fire` ([protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire)).
- Edge cases: it also lowers the damage a fire shield reflects onto the protected stack ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)).

Edition difference: 30 / 30 / 50 / 50 % here, 50 / 50 / 75 / 75 % in the later edition ([protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire)).

### blind

- Wiki: [blind](https://heroes.thelazy.net/index.php/Blind) · Russian name «Ослепление» · school `fire` · level **2** · mind spell: **yes** · tags `negative`, `control`.
- An enemy stack stops acting until it is hit, dispelled or the rounds end. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 10 | enemy | control(blind, 0 + 1×P, retaliationPercent 50) | P rounds | [blind](https://heroes.thelazy.net/index.php/Blind) 10/8, 50 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 8 | enemy | control(blind, 0 + 1×P, retaliationPercent 50) | P rounds | [blind](https://heroes.thelazy.net/index.php/Blind) |
| advanced | 8 | enemy | control(blind, 0 + 1×P, retaliationPercent 25) | P rounds | [blind](https://heroes.thelazy.net/index.php/Blind) |
| expert | 8 | enemy | control(blind, 0 + 1×P, retaliationPercent 0) | P rounds | [blind](https://heroes.thelazy.net/index.php/Blind) no retaliation |

- Immunities: `mindImmunity`, `undead`; `spellImmunity` with `maxLevel` ≥ 2, `schools` holding `fire`, or `spells` holding `blind` ([blind](https://heroes.thelazy.net/index.php/Blind)).
- Edge cases: the freeing blow is retaliated at `retaliationPercent` of normal damage; a freed stack acts this round if its turn has not passed, otherwise at once; cure and dispel remove it ([blind](https://heroes.thelazy.net/index.php/Blind)).

Edition difference: none for the spell's numbers ([blind](https://heroes.thelazy.net/index.php/Blind)).

### fireWall

- Wiki: [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) · Russian name «Стена огня» · school `fire` · level **2** · mind spell: no · tags `damage`, `negative`, `obstacle`.
- A line of burning hexes that hurts every unit passing through it or ending its turn on it, for two rounds.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 8 | obstacle (2 hexes) | hexObstacle(fire, 2 hexes, line, 2 rounds, damage 10 + 10×P) | 2 rounds | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) 8/6, 2 hexes, 10 + 10 × P; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 6 | obstacle (2 hexes) | hexObstacle(fire, 2 hexes, line, 2 rounds, damage 10 + 10×P) | 2 rounds | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) |
| advanced | 6 | obstacle (3 hexes) | hexObstacle(fire, 3 hexes, line, 2 rounds, damage 20 + 10×P) | 2 rounds | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) |
| expert | 6 | obstacle (3 hexes) | hexObstacle(fire, 3 hexes, line, 2 rounds, damage 50 + 10×P) | 2 rounds | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) |

- Immunities (to its damage): `spellImmunity` with `maxLevel` ≥ 2 or `schools` holding `fire` ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).
- Edge cases: the duration ignores `spellDuration`; it does not block movement; both sides see it; advanced or expert `removeObstacle` and expert `dispel` remove it ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)); its damage follows `spellDamage` (Sorcery, fire orb, protection, same page). Placement along the chosen hex's column is `our value` (`battle-spells.md`).

Edition difference: 10 per power point here, 15 in the later edition ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).

### fireball

- Wiki: [fireball](https://heroes.thelazy.net/index.php/Fireball) · Russian name «Огненный шар» · school `fire` · level **3** · mind spell: no · tags `damage`, `negative`, `area`.
- Burns the chosen hex and the six around it, whoever stands there.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 15 | area radius 1 | damage(15 + 10×P) | instant | [fireball](https://heroes.thelazy.net/index.php/Fireball) 15/12, 15 + 10 × P; 7 hexes ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | area radius 1 | damage(15 + 10×P) | instant | [fireball](https://heroes.thelazy.net/index.php/Fireball) |
| advanced | 12 | area radius 1 | damage(30 + 10×P) | instant | [fireball](https://heroes.thelazy.net/index.php/Fireball) |
| expert | 12 | area radius 1 | damage(60 + 10×P) | instant | [fireball](https://heroes.thelazy.net/index.php/Fireball) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3 or `schools` holding `fire` ([fireball](https://heroes.thelazy.net/index.php/Fireball)). Vulnerable: `elementVulnerability` listing `fireball` (the water elementals, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: the caster's own stacks in the area are hit ([fireball](https://heroes.thelazy.net/index.php/Fireball): "troops within"); not reflected by the mirror ([magic mirror](https://heroes.thelazy.net/index.php/Magic_Mirror)).

Edition difference: none on the page read.

### landMine

- Wiki: [land mine](https://heroes.thelazy.net/index.php/Land_Mine) · Russian name «Огненные мины» · school `fire` · level **3** · mind spell: no · tags `damage`, `negative`, `obstacle`.
- Hidden mines on random hexes; the first enemy unit to step on one takes fire damage.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 18 | field | hexObstacle(mine, 4 hexes, random, until touched, damage 25 + 10×P) | until touched | [land mine](https://heroes.thelazy.net/index.php/Land_Mine) 18/15, four mines, 25 + 10 × P; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 15 | field | hexObstacle(mine, 4 hexes, random, until touched, damage 25 + 10×P) | until touched | [land mine](https://heroes.thelazy.net/index.php/Land_Mine) |
| advanced | 15 | field | hexObstacle(mine, 6 hexes, random, until touched, damage 50 + 10×P) | until touched | [land mine](https://heroes.thelazy.net/index.php/Land_Mine) |
| expert | 15 | field | hexObstacle(mine, 8 hexes, random, until touched, damage 100 + 10×P) | until touched | [land mine](https://heroes.thelazy.net/index.php/Land_Mine) |

- Immunities (to its damage): `spellImmunity` with `maxLevel` ≥ 3 or `schools` holding `fire` ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)).
- Edge cases: random free hexes from the battle's stored RNG (`our value`: hexes not occupied and not obstacles); the enemy does not see the mines; the caster's side crosses them; the cast is refused while the enemy side began the battle with a unit on its native terrain that is not immune to it ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)); `durationBase` `null` = until touched.

Edition difference: none on the page read.

### misfortune

- Wiki: [misfortune](https://heroes.thelazy.net/index.php/Misfortune) · Russian name «Невезение» · school `fire` · level **3** · mind spell: no · tags `negative`.
- Lowers an enemy stack's luck; at expert every enemy stack.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 12 | enemy | bonus(luck −1, 0 + 1×P) | P rounds | [misfortune](https://heroes.thelazy.net/index.php/Misfortune) 12/9, −1; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 9 | enemy | bonus(luck −1, 0 + 1×P) | P rounds | [misfortune](https://heroes.thelazy.net/index.php/Misfortune) |
| advanced | 9 | enemy | bonus(luck −2, 0 + 1×P) | P rounds | [misfortune](https://heroes.thelazy.net/index.php/Misfortune) |
| expert | 9 | allEnemies | bonus(luck −2, 0 + 1×P) | P rounds | [misfortune](https://heroes.thelazy.net/index.php/Misfortune) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 3 or `schools` holding `fire` ([misfortune](https://heroes.thelazy.net/index.php/Misfortune)); the neutral shooter's luck floor of +1 is stopped (*What we change and why*).
- Edge cases: luck stays within −3…+3 (`morale-luck.md`, from [luck](https://heroes.thelazy.net/index.php/Luck)).

Edition difference: none on the page read.

### armageddon

- Wiki: [armageddon](https://heroes.thelazy.net/index.php/Armageddon) · Russian name «Огненная буря» · school `fire` · level **4** · mind spell: no · tags `damage`, `negative`.
- Fire falls on every stack on the field, both sides.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 24 | allUnits | damage(30 + 50×P) | instant | [armageddon](https://heroes.thelazy.net/index.php/Armageddon) 24/20, 30 + 50 × P (reference value of the edition switch); none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | allUnits | damage(30 + 50×P) | instant | [armageddon](https://heroes.thelazy.net/index.php/Armageddon) |
| advanced | 20 | allUnits | damage(60 + 50×P) | instant | [armageddon](https://heroes.thelazy.net/index.php/Armageddon) |
| expert | 20 | allUnits | damage(120 + 50×P) | instant | [armageddon](https://heroes.thelazy.net/index.php/Armageddon) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4, `schools` holding `fire`, or `spells` holding `armageddon` (the earth elementals) ([armageddon](https://heroes.thelazy.net/index.php/Armageddon)). Vulnerable: `elementVulnerability` listing `armageddon` (the air and the water elementals, [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: the caster's own stacks are hit; the own side never resists it (`battle-spells.md` → *Resistance*). The page's worked maximum fixes the multiplying of orb and Sorcery (`battle-spells.md`).

Edition difference: 50 per power point here, 40 in the later edition ([armageddon](https://heroes.thelazy.net/index.php/Armageddon)).

### berserk

- Wiki: [berserk](https://heroes.thelazy.net/index.php/Berserk) · Russian name «Безумие» · school `fire` · level **4** · mind spell: **yes** · tags `negative`, `control`, `area`.
- Every unit in the area attacks the nearest unit, friend or foe, once.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 20 | area radius 0 | control(berserk, `BERSERK_MAX_TURNS` + 0×P) | until its attack | [berserk](https://heroes.thelazy.net/index.php/Berserk) 20/16, one hex; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 16 | area radius 0 | control(berserk, `BERSERK_MAX_TURNS` + 0×P) | until its attack | [berserk](https://heroes.thelazy.net/index.php/Berserk) |
| advanced | 16 | area radius 1 | control(berserk, `BERSERK_MAX_TURNS` + 0×P) | until its attack | [berserk](https://heroes.thelazy.net/index.php/Berserk) "2 hex radius" |
| expert | 16 | area radius 2 | control(berserk, `BERSERK_MAX_TURNS` + 0×P) | until its attack | [berserk](https://heroes.thelazy.net/index.php/Berserk) "3 hex radius" |

- Immunities: `mindImmunity`, `undead`; `spellImmunity` with `maxLevel` ≥ 4 or `schools` holding `fire` ([berserk](https://heroes.thelazy.net/index.php/Berserk)).
- Edge cases: the page counts the radius with the centre hex as the first ("1 hex" at basic is the target alone); read like the list's widths (3-wide = 7 hexes, 5-wide = 19 hexes, [list of spells](https://heroes.thelazy.net/index.php/List_of_spells)), advanced takes **7** hexes and expert **19** (derived; `our value` reading). Power does not change it ([spell](https://heroes.thelazy.net/index.php/Spell)). It ends after the unit's attack; it removes `hypnotize` ([hypnotize](https://heroes.thelazy.net/index.php/Hypnotize)); the area takes the caster's own units too.

Edition difference: none for the spell's rules; the later edition only lets the computer player cast it ([berserk](https://heroes.thelazy.net/index.php/Berserk)).

### fireShield

- Wiki: [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) · Russian name «Огненный щит» · school `fire` · level **4** · mind spell: no · tags `positive`.
- A friendly stack burns its melee attackers for a share of the damage it takes. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | ally | bonus(meleeDamageReflectPercent +20, 0 + 1×P) | P rounds | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) 16/12, 20 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally | bonus(meleeDamageReflectPercent +20, 0 + 1×P) | P rounds | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) |
| advanced | 12 | ally | bonus(meleeDamageReflectPercent +25, 0 + 1×P) | P rounds | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) |
| expert | 12 | ally | bonus(meleeDamageReflectPercent +30, 0 + 1×P) | P rounds | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) |

- Immunities: to its reflected damage, `spellImmunity` with `schools` holding `fire` only ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)); to receiving the spell, the general rule (`maxLevel` ≥ 4 or `schools` holding `fire`; `our value`, the page lists no target immunity).
- Edge cases: reflect = floor(spellDamage-style factors applied to damageTaken × percent / 100) when damageTaken > 3, with damageTaken capped at what killed the stack ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)); a natural `damageReflect` (percent **20**, the basic level) and the spell do not add: the larger counts (same page).

Edition difference: the later edition also leaves bad luck out of the reflected base ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)); the percentages are equal.

### frenzy

- Wiki: [frenzy](https://heroes.thelazy.net/index.php/Frenzy) · Russian name «Неистовство» · school `fire` · level **4** · mind spell: **yes** · tags `positive`.
- A friendly stack turns its defense into attack: attack grows by a share of its defense, defense drops to zero. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | ally | bonus(defenseToAttackPercent +100, 1 + 0×P) | 1 round | [frenzy](https://heroes.thelazy.net/index.php/Frenzy) 16/12, 100 %; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally | bonus(defenseToAttackPercent +100, 1 + 0×P) | 1 round | [frenzy](https://heroes.thelazy.net/index.php/Frenzy) |
| advanced | 12 | ally | bonus(defenseToAttackPercent +150, 1 + 0×P) | 1 round | [frenzy](https://heroes.thelazy.net/index.php/Frenzy) |
| expert | 12 | ally | bonus(defenseToAttackPercent +200, 1 + 0×P) | 1 round | [frenzy](https://heroes.thelazy.net/index.php/Frenzy) |

- Immunities: `mindImmunity`, `undead`; `spellImmunity` with `maxLevel` ≥ 4 or `schools` holding `fire` ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)).
- Edge cases: attack bonus = floor(defense × percent / 100) of the unit's total defense at the strike (`our value` rounding), and the defense counts as 0; a defense-ignoring attacker's reduction applies first ([frenzy](https://heroes.thelazy.net/index.php/Frenzy)). Duration: `our value` 1 round (*What we change and why* in `battle-spells.md`; the reference: until the stack's turn in the next round).

Edition difference: none on the page read.

### fireBlast

- Wiki: [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) · Russian name «Пекло» · school `fire` · level **4** · mind spell: no · tags `damage`, `negative`, `area` · id provisional (*What we change and why*).
- Burns the chosen hex and every hex within two of it, whoever stands there.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | area radius 2 | damage(20 + 10×P) | instant | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) 16/12, 20 + 10 × P; 19 hexes ([list of spells](https://heroes.thelazy.net/index.php/List_of_spells)); none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | area radius 2 | damage(20 + 10×P) | instant | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) |
| advanced | 12 | area radius 2 | damage(40 + 10×P) | instant | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) |
| expert | 12 | area radius 2 | damage(80 + 10×P) | instant | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4 or `schools` holding `fire` ([inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29)). Vulnerable: `elementVulnerability` listing this spell (the water elementals; `creature-abilities.md` writes the id as `inferno`) ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- Edge cases: the caster's own stacks in the area are hit; not reflected by the mirror.

Edition difference: none on the page read.

### slayer

- Wiki: [slayer](https://heroes.thelazy.net/index.php/Slayer) · Russian name «Истребитель чудовищ» · school `fire` · level **4** · mind spell: no · tags `positive`.
- A friendly stack hits the largest creature classes harder. Never a mass spell.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 16 | ally | bonus(attackAgainstClass[1] +8, 0 + 1×P) | P rounds | [slayer](https://heroes.thelazy.net/index.php/Slayer) 16/12, +8 against the first classes; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 12 | ally | bonus(attackAgainstClass[1] +8, 0 + 1×P) | P rounds | [slayer](https://heroes.thelazy.net/index.php/Slayer) |
| advanced | 12 | ally | bonus(attackAgainstClass[2] +8, 0 + 1×P) | P rounds | [slayer](https://heroes.thelazy.net/index.php/Slayer) adds a second class |
| expert | 12 | ally | bonus(attackAgainstClass[3] +8, 0 + 1×P) | P rounds | [slayer](https://heroes.thelazy.net/index.php/Slayer) adds a third class |

- Immunities: `spellImmunity` with `maxLevel` ≥ 4 or `schools` holding `fire` ([slayer](https://heroes.thelazy.net/index.php/Slayer)).
- Edge cases: the reference classes: class 1 — dragons, hydras, the behemoth pair and the elemental town's top bird; class 2 adds the angels and devils; class 3 adds the giants ([slayer](https://heroes.thelazy.net/index.php/Slayer)); our creatures are our own, so which of them belong to a class is stopped (*What we change and why*). The defender's own immunity to the spell does not stop the bonus (same page).

Edition difference: the later edition adds creatures of its new towns to the classes ([slayer](https://heroes.thelazy.net/index.php/Slayer)).

### sacrifice

- Wiki: [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) · Russian name «Жертвоприношение» · school `fire` · level **5** · mind spell: no · tags `positive`.
- Destroys one own living stack to bring back fallen creatures of another own stack, for good.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | sacrifice | sacrifice(base 3, perPower 1) | permanent | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) 25/20, (power + health + 3) × count; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | sacrifice | sacrifice(base 3, perPower 1) | permanent | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) |
| advanced | 20 | sacrifice | sacrifice(base 6, perPower 1) | permanent | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) |
| expert | 20 | sacrifice | sacrifice(base 10, perPower 1) | permanent | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) |

- Immunities: `undead`, `nonLiving`; `spellImmunity` with `maxLevel` 5 or `schools` holding `fire`; for the raised stack also `maxLevel` 4 (the raising part counts as level 4); war machines (stopped part of `battle-spells.md`) ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).
- Edge cases: the victim must not be summoned, hypnotized or a clone, and leaves no body; the raised stack must accept resurrection; hit points raise dead creatures up to the stack's starting count (pool rule of `creature-abilities.md`) ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); `battle-spells.md` → *Sacrifice and raising*).

Edition difference: the raising part is level 4 here and level 5 in the later edition ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)).

### summonFireSpirit

- Wiki: [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) · Russian name «Призыв духа огня» · school `fire` · level **5** · mind spell: no · tags `summon`, `positive`.
- Calls a stack of our fire spirits to the caster's side for the rest of the battle.

| School level | Mana | Target | Effect | Duration | Source |
|---|---|---|---|---|---|
| none | 25 | field | summon(fireSpirit, 2 per P) | battle | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) 25/20, power × 2; none = basic ([spell](https://heroes.thelazy.net/index.php/Spell)) |
| basic | 20 | field | summon(fireSpirit, 2 per P) | battle | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) |
| advanced | 20 | field | summon(fireSpirit, 3 per P) | battle | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) reference value 3 |
| expert | 20 | field | summon(fireSpirit, 4 per P) | battle | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) reference value 4 |

- Immunities: none (no target).
- Edge cases: `battle-spells.md` → *Summon*.
- **The reference creature.** The spell creates the reference fire elemental ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental), infobox): attack **10**, defense **8**, damage **4–6**, health **35**, speed **6**, moves on the ground, one hex, growth **5**, AI value **345**, fight value **345**, cost **350** gold. Tier **4**: the elemental town's tier-4 creature (`creature-balance.md`, row `9/4/false/1`, from the [town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) and the [fire elemental](https://heroes.thelazy.net/index.php/Fire_Elemental) page). Abilities as ids of `creature-abilities.md`: `fearless`, `nonLiving` (elementals), `spellImmunity(schools=[fire])`, `elementVulnerability(spells=[iceBolt, frostRing], percent=100)`, `hatred(creatures=[the water elementals], percent=100)` ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) abilities line; [vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)).
- **Our creature** `fireSpirit`, Russian name «Дух огня» (ours): tier **4** ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) via `creature-balance.md`), the tier whose corridor applies; its numbers come from the corridor method; it carries the elemental's ability ids, with `mindImmunity` as every elemental has it (`creature-abilities.md` → *Kinds expressed by abilities*): `fearless`, `nonLiving`, `mindImmunity`, `spellImmunity(schools=[fire])`, `elementVulnerability(spells=[iceBolt, frostRing], percent=100)`, `hatred(creatures=[waterSpirit], percent=100)`, and is `summonOnly` (never recruited).
- Number at power 5 (`example`): 2 × 5, 2 × 5, 3 × 5, 4 × 5 = 10 / 10 / 15 / 20 ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); *Tests*).

Edition difference: × 2 / 3 / 4 here, × 2 / 2.5 / 3 in the later edition, which also lifts the one-kind limit ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental)).

## What we change and why

- **Summoned creature** is our own `fireSpirit` (project rule: creatures are ours); the reference creature's tier sets its corridor.
- **Fire shield's own target immunity** (`our value`): the page lists only who is immune to the reflected damage; receiving the spell follows the general rule.
- **Frenzy's bonus rounding** (`our value`): floor of the share of defense; the page does not round.
- **Berserk's area read as radius 0 / 1 / 2** (`our value` reading of the page's "1 hex", "2 hex radius", "3 hex radius", matched to the list's width notation).
- **New bonus types** used here (`battle-spells.md` → *Bonus types proposed by the spell briefs*): `meleeAttack`, `damageRoll`, `spellSchoolProtectionPercent`, `meleeDamageReflectPercent`, `defenseToAttackPercent`, `attackAgainstClass`.

Stopped: the id of the level-4 fire spell whose wiki name ("Inferno") is also the name of a reference town — proper name: a heading may not carry a town name, while the id rule takes the wiki name; the section uses the provisional id `fireBlast` (the spell's early working name on its page, a generic word) until the user answers; `creature-abilities.md` lists the same spell as `inferno` in the water elementals' `elementVulnerability`.

Stopped: the creature classes `slayer` reads — no AbilityId in creature-abilities.md; the reference marks them by a hidden creature property ([slayer](https://heroes.thelazy.net/index.php/Slayer)), and which of our creatures fall in classes 1, 2 and 3 needs an ability or a field the library does not have. The spell's bonus is defined; until the classes exist it raises nothing.

Stopped: the neutral shooter's luck that cannot drop below +1 under `misfortune` ([misfortune](https://heroes.thelazy.net/index.php/Misfortune)) — no AbilityId in creature-abilities.md (that brief also stopped this creature's positive luck).

## Formula

All fire spells use `battle-spells.md` → *Formula*. Per kind:

```
damage   (fireball, fireBlast, armageddon): spellDamage per affected stack; area radius 1 / 2, or every stack
obstacle (fireWall): spellDamage(e.damageBase + e.damagePerPower × P) to every unit entering a wall hex or ending its turn there
obstacle (landMine): the same damage once, to the first enemy unit entering each mine hex; the mine is removed
bonus    (bloodlust, curse, protectionFromFire, misfortune, fireShield, frenzy, slayer): one Bonus with source the spell
control  (blind, berserk): battle-spells.md → Control
fireShield on a melee hit on the carrier with damage d ≥ DAMAGE_REFLECT_MIN_DAMAGE_TAKEN:
         base = min(d, hp the carrier had) × total(ub, "meleeDamageReflectPercent") / 100
         the attacker takes spellDamage-style factors of the carrier's hero (fire orb, Sorcery) and its own fire
         protection and spell damage reduction applied to base, floored; none if it is fire-immune
curse    each creature's damage roll = max(1, min + value)                 // value 0 or −1
frenzy   attack += floor(defenseUsed × value / 100); defenseUsed = 0
slayer   attack += value when the defender's class ≤ subtype              // classes stopped
sacrifice  hp = (1 × P + victim base health + 3|6|10) × victim count
summon   count = 2|3|4 × P fireSpirit
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `DAMAGE_REFLECT_MIN_DAMAGE_TAKEN` | 4 | derived: the damage taken must be greater than **3** ([fire shield](https://heroes.thelazy.net/index.php/Fire_Shield)); also read by the natural `damageReflect` |

The per-spell numbers live in `SPELLS`; the general keys are in `battle-spells.md`.

## Content tables

Rows of `SPELLS` for the fire school (notation of `battle-spells.md` → *Content tables*; targets and effects for none / basic / advanced / expert).

| Id | Schools | Level | Cost | Target | Effects | Mind | Tags | Source |
|---|---|---|---|---|---|---|---|---|
| `bloodlust` | fire | 1 | 5, 4, 4, 4 | ally / ally / ally / allAllies | bonus(meleeAttack +3, 0 + 1×P) / +3 / +6 / +6 (same form) | no | positive | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) |
| `curse` | fire | 1 | 6, 5, 5, 5 | enemy / enemy / enemy / allEnemies | bonus(damageRoll[min] 0, 0 + 1×P) / 0 / −1 / −1 (same form); counters `bless` | no | negative | [curse](https://heroes.thelazy.net/index.php/Curse) |
| `protectionFromFire` | fire | 1 | 5, 4, 4, 4 | ally / ally / ally / allAllies | bonus(spellSchoolProtectionPercent[fire] +30, 0 + 1×P) / +30 / +50 / +50 (same form) | no | positive | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire) |
| `blind` | fire | 2 | 10, 8, 8, 8 | enemy ×4 | control(blind, 0 + 1×P, retaliationPercent 50) / 50 / 25 / 0 (same form) | yes | negative, control | [blind](https://heroes.thelazy.net/index.php/Blind) |
| `fireWall` | fire | 2 | 8, 6, 6, 6 | obstacle 2 / obstacle 2 / obstacle 3 / obstacle 3 | hexObstacle(fire, hexes 2, line, durationBase 2, damage 10 + 10×P) / the same / hexes 3, damage 20 + 10×P / hexes 3, damage 50 + 10×P | no | damage, negative, obstacle | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall) |
| `fireball` | fire | 3 | 15, 12, 12, 12 | area 1 ×4 | damage(15 + 10×P) / damage(15 + 10×P) / damage(30 + 10×P) / damage(60 + 10×P) | no | damage, negative, area | [fireball](https://heroes.thelazy.net/index.php/Fireball) |
| `landMine` | fire | 3 | 18, 15, 15, 15 | field ×4 | hexObstacle(mine, hexes 4, random, durationBase null, damage 25 + 10×P) / the same / hexes 6, damage 50 + 10×P / hexes 8, damage 100 + 10×P | no | damage, negative, obstacle | [land mine](https://heroes.thelazy.net/index.php/Land_Mine) |
| `misfortune` | fire | 3 | 12, 9, 9, 9 | enemy / enemy / enemy / allEnemies | bonus(luck −1, 0 + 1×P) / −1 / −2 / −2 (same form) | no | negative | [misfortune](https://heroes.thelazy.net/index.php/Misfortune) |
| `armageddon` | fire | 4 | 24, 20, 20, 20 | allUnits ×4 | damage(30 + 50×P) / damage(30 + 50×P) / damage(60 + 50×P) / damage(120 + 50×P) | no | damage, negative | [armageddon](https://heroes.thelazy.net/index.php/Armageddon) |
| `berserk` | fire | 4 | 20, 16, 16, 16 | area 0 / area 0 / area 1 / area 2 | control(berserk, durationBase `BERSERK_MAX_TURNS`, durationPerPower 0) ×4 | yes | negative, control, area | [berserk](https://heroes.thelazy.net/index.php/Berserk) |
| `fireShield` | fire | 4 | 16, 12, 12, 12 | ally ×4 | bonus(meleeDamageReflectPercent +20, 0 + 1×P) / +20 / +25 / +30 (same form) | no | positive | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield) |
| `frenzy` | fire | 4 | 16, 12, 12, 12 | ally ×4 | bonus(defenseToAttackPercent +100, 1 + 0×P) / +100 / +150 / +200 (same form) | yes | positive | [frenzy](https://heroes.thelazy.net/index.php/Frenzy) |
| `fireBlast` (provisional) | fire | 4 | 16, 12, 12, 12 | area 2 ×4 | damage(20 + 10×P) / damage(20 + 10×P) / damage(40 + 10×P) / damage(80 + 10×P) | no | damage, negative, area | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29) |
| `slayer` | fire | 4 | 16, 12, 12, 12 | ally ×4 | bonus(attackAgainstClass[1] +8, 0 + 1×P) / [1] / [2] / [3] (same form) | no | positive | [slayer](https://heroes.thelazy.net/index.php/Slayer) |
| `sacrifice` | fire | 5 | 25, 20, 20, 20 | sacrifice ×4 | sacrifice(base 3, perPower 1) / base 3 / base 6 / base 10 | no | positive | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice) |
| `summonFireSpirit` | fire | 5 | 25, 20, 20, 20 | field ×4 | summon(fireSpirit, 2) / summon(fireSpirit, 2) / summon(fireSpirit, 3) / summon(fireSpirit, 4) | no | summon, positive | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) |

Costs: the first number of each page's pair at none, the second at basic, advanced and expert ([spell](https://heroes.thelazy.net/index.php/Spell), cost reduction by level).

## Tests

Caster spell power **5** (`example`), no other modifier; expected values are literals with `// brief: docs/mechanics/battle-spells-fire.md#tests`. "P rounds" at power 5 is **5** rounds (1 round per point, [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust) "1 rnd/sp"; power 5 `example`). Every row's numbers come from the page linked in its last column; none equals basic ([spell](https://heroes.thelazy.net/index.php/Spell)).

| Spell | Level | Expected at power 5 | Derivation | Inputs |
|---|---|---|---|---|
| `bloodlust` | none | melee attack **+3**, ranged unchanged, **5** rounds | +3; 1 × 5 | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust); power 5 `example` |
| `bloodlust` | basic | melee attack **+3**, **5** rounds | +3; 1 × 5 | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust); power 5 `example` |
| `bloodlust` | advanced | melee attack **+6**, **5** rounds | +6; 1 × 5 | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust); power 5 `example` |
| `bloodlust` | expert | melee attack **+6** on every own stack, **5** rounds | +6; 1 × 5 | [bloodlust](https://heroes.thelazy.net/index.php/Bloodlust); power 5 `example` |
| `curse` | none | a 2–8 creature (`example`) rolls **2** each, **5** rounds | minimum; 1 × 5 | [curse](https://heroes.thelazy.net/index.php/Curse); power 5, creature `example` |
| `curse` | basic | the 2–8 creature rolls **2**, **5** rounds | minimum | [curse](https://heroes.thelazy.net/index.php/Curse); power 5 `example` |
| `curse` | advanced | the 2–8 creature rolls **1**; a 1–3 creature (`example`) rolls **1** (never below 1); **5** rounds | 2 − 1; max(1, 1 − 1) | [curse](https://heroes.thelazy.net/index.php/Curse); power 5, creatures `example` |
| `curse` | expert | every enemy stack cursed as advanced, **5** rounds | as advanced | [curse](https://heroes.thelazy.net/index.php/Curse); power 5 `example` |
| `protectionFromFire` | none | fire spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire); power 5 `example` |
| `protectionFromFire` | basic | fire spell damage **−30 %**, **5** rounds | 30; 1 × 5 | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire); power 5 `example` |
| `protectionFromFire` | advanced | fire spell damage **−50 %**, **5** rounds | 50; 1 × 5 | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire); power 5 `example` |
| `protectionFromFire` | expert | fire spell damage **−50 %** on every own stack, **5** rounds | 50; 1 × 5 | [protection from fire](https://heroes.thelazy.net/index.php/Protection_from_Fire); power 5 `example` |
| `blind` | none | no action for **5** rounds; the freeing blow retaliated at **50 %** | 1 × 5; 50 | [blind](https://heroes.thelazy.net/index.php/Blind); power 5 `example` |
| `blind` | basic | **5** rounds; retaliation **50 %** | 1 × 5; 50 | [blind](https://heroes.thelazy.net/index.php/Blind); power 5 `example` |
| `blind` | advanced | **5** rounds; retaliation **25 %** | 1 × 5; 25 | [blind](https://heroes.thelazy.net/index.php/Blind); power 5 `example` |
| `blind` | expert | **5** rounds; no retaliation (**0 %**) | 1 × 5; 0 | [blind](https://heroes.thelazy.net/index.php/Blind); power 5 `example` |
| `fireWall` | none | **2** hexes, damage **60** per entry, **2** rounds | 10 + 10 × 5 | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall); power 5 `example` |
| `fireWall` | basic | **2** hexes, damage **60**, **2** rounds | 10 + 10 × 5 | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall); power 5 `example` |
| `fireWall` | advanced | **3** hexes, damage **70**, **2** rounds | 20 + 10 × 5 | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall); power 5 `example` |
| `fireWall` | expert | **3** hexes, damage **100**, **2** rounds | 50 + 10 × 5 | [fire wall](https://heroes.thelazy.net/index.php/Fire_Wall); power 5 `example` |
| `fireball` | none | damage **65** to every stack within 1 hex (7 hexes) | 15 + 10 × 5 | [fireball](https://heroes.thelazy.net/index.php/Fireball); power 5 `example` |
| `fireball` | basic | damage **65**, 7 hexes | 15 + 10 × 5 | [fireball](https://heroes.thelazy.net/index.php/Fireball); power 5 `example` |
| `fireball` | advanced | damage **80**, 7 hexes | 30 + 10 × 5 | [fireball](https://heroes.thelazy.net/index.php/Fireball); power 5 `example` |
| `fireball` | expert | damage **110**, 7 hexes | 60 + 10 × 5 | [fireball](https://heroes.thelazy.net/index.php/Fireball); power 5 `example` |
| `landMine` | none | **4** mines, damage **75** each | 25 + 10 × 5 | [land mine](https://heroes.thelazy.net/index.php/Land_Mine); power 5 `example` |
| `landMine` | basic | **4** mines, damage **75** | 25 + 10 × 5 | [land mine](https://heroes.thelazy.net/index.php/Land_Mine); power 5 `example` |
| `landMine` | advanced | **6** mines, damage **100** | 50 + 10 × 5 | [land mine](https://heroes.thelazy.net/index.php/Land_Mine); power 5 `example` |
| `landMine` | expert | **8** mines, damage **150** | 100 + 10 × 5 | [land mine](https://heroes.thelazy.net/index.php/Land_Mine); power 5 `example` |
| `misfortune` | none | luck **−1**, **5** rounds | −1; 1 × 5 | [misfortune](https://heroes.thelazy.net/index.php/Misfortune); power 5 `example` |
| `misfortune` | basic | luck **−1**, **5** rounds | −1; 1 × 5 | [misfortune](https://heroes.thelazy.net/index.php/Misfortune); power 5 `example` |
| `misfortune` | advanced | luck **−2**, **5** rounds | −2; 1 × 5 | [misfortune](https://heroes.thelazy.net/index.php/Misfortune); power 5 `example` |
| `misfortune` | expert | luck **−2** on every enemy stack, **5** rounds | −2; 1 × 5 | [misfortune](https://heroes.thelazy.net/index.php/Misfortune); power 5 `example` |
| `armageddon` | none | damage **280** to every stack, both sides | 30 + 50 × 5 | [armageddon](https://heroes.thelazy.net/index.php/Armageddon); power 5 `example` |
| `armageddon` | basic | damage **280** to every stack | 30 + 50 × 5 | [armageddon](https://heroes.thelazy.net/index.php/Armageddon); power 5 `example` |
| `armageddon` | advanced | damage **310** to every stack | 60 + 50 × 5 | [armageddon](https://heroes.thelazy.net/index.php/Armageddon); power 5 `example` |
| `armageddon` | expert | damage **370** to every stack | 120 + 50 × 5 | [armageddon](https://heroes.thelazy.net/index.php/Armageddon); power 5 `example` |
| `berserk` | none | the unit on **1** hex attacks the nearest unit once, then the effect ends | radius 0; power unused | [berserk](https://heroes.thelazy.net/index.php/Berserk) |
| `berserk` | basic | **1** hex | radius 0 | [berserk](https://heroes.thelazy.net/index.php/Berserk) |
| `berserk` | advanced | every unit on **7** hexes (both sides) | radius 1 = 1 + 6 hexes | [berserk](https://heroes.thelazy.net/index.php/Berserk), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells) widths |
| `berserk` | expert | every unit on **19** hexes | radius 2 = 1 + 6 + 12 hexes | [berserk](https://heroes.thelazy.net/index.php/Berserk), [list of spells](https://heroes.thelazy.net/index.php/List_of_spells) widths |
| `fireShield` | none | melee damage taken **100** (`example`) → attacker takes **20**; damage taken **3** → **0**; **5** rounds | floor(100 × 20 / 100); 3 is not > 3 | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield); power 5, damage `example` |
| `fireShield` | basic | 100 taken → **20**, **5** rounds | floor(100 × 20 / 100) | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield); power 5 `example` |
| `fireShield` | advanced | 100 taken → **25**, **5** rounds | floor(100 × 25 / 100) | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield); power 5 `example` |
| `fireShield` | expert | 100 taken → **30**, one stack only, **5** rounds | floor(100 × 30 / 100) | [fire shield](https://heroes.thelazy.net/index.php/Fire_Shield); power 5 `example` |
| `frenzy` | none | defense 10 (`example`) → attack **+10**, defense **0**, **1** round | 10 × 100 / 100; power unused | [frenzy](https://heroes.thelazy.net/index.php/Frenzy); defense `example` |
| `frenzy` | basic | attack **+10**, defense **0**, **1** round | 10 × 100 / 100 | [frenzy](https://heroes.thelazy.net/index.php/Frenzy); defense `example` |
| `frenzy` | advanced | attack **+15**, defense **0**, **1** round | 10 × 150 / 100 | [frenzy](https://heroes.thelazy.net/index.php/Frenzy); defense `example` |
| `frenzy` | expert | attack **+20**, defense **0**, **1** round | 10 × 200 / 100 | [frenzy](https://heroes.thelazy.net/index.php/Frenzy); defense `example` |
| `fireBlast` | none | damage **70** to every stack within 2 hexes (19 hexes) | 20 + 10 × 5 | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29); power 5 `example` |
| `fireBlast` | basic | damage **70**, 19 hexes | 20 + 10 × 5 | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29); power 5 `example` |
| `fireBlast` | advanced | damage **90**, 19 hexes | 40 + 10 × 5 | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29); power 5 `example` |
| `fireBlast` | expert | damage **130**, 19 hexes | 80 + 10 × 5 | [inferno (spell)](https://heroes.thelazy.net/index.php/Inferno_%28spell%29); power 5 `example` |
| `slayer` | none | attack **+8** against class 1, not class 2, **5** rounds | +8; 1 × 5 | [slayer](https://heroes.thelazy.net/index.php/Slayer); power 5 `example` |
| `slayer` | basic | attack **+8** against class 1, **5** rounds | +8; 1 × 5 | [slayer](https://heroes.thelazy.net/index.php/Slayer); power 5 `example` |
| `slayer` | advanced | attack **+8** against classes 1–2, **5** rounds | +8; 1 × 5 | [slayer](https://heroes.thelazy.net/index.php/Slayer); power 5 `example` |
| `slayer` | expert | attack **+8** against classes 1–3, **5** rounds | +8; 1 × 5 | [slayer](https://heroes.thelazy.net/index.php/Slayer); power 5 `example` |
| `sacrifice` | none | 10 victims of health 10 (`example`) → **180** hp restored, for good | (5 + 10 + 3) × 10 | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); power 5, victims `example` |
| `sacrifice` | basic | **180** hp restored | (5 + 10 + 3) × 10 | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); power 5, victims `example` |
| `sacrifice` | advanced | **210** hp restored | (5 + 10 + 6) × 10 | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); power 5, victims `example` |
| `sacrifice` | expert | **250** hp restored | (5 + 10 + 10) × 10 | [sacrifice](https://heroes.thelazy.net/index.php/Sacrifice); power 5, victims `example` |
| `summonFireSpirit` | none | **10** `fireSpirit` until the battle ends | 2 × 5 | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); power 5 `example` |
| `summonFireSpirit` | basic | **10** `fireSpirit` | 2 × 5 | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); power 5 `example` |
| `summonFireSpirit` | advanced | **15** `fireSpirit` | 3 × 5 | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); power 5 `example` |
| `summonFireSpirit` | expert | **20** `fireSpirit` | 4 × 5 | [summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental); power 5 `example` |

Further test cases: a basic `fireball` on a `fireSpirit` (fire-immune) leaves it untouched ([summon fire elemental](https://heroes.thelazy.net/index.php/Summon_Fire_Elemental) abilities); a basic `armageddon` on an `airSpirit` deals 280 × 2 = **560** ([vulnerability](https://heroes.thelazy.net/index.php/Vulnerability)); `blind` on an `undead` or `mindImmunity` stack is refused; `curse` removes `bless` from its target ([curse](https://heroes.thelazy.net/index.php/Curse)); `landMine` is refused when an enemy unit that is not immune began the battle on its native terrain ([land mine](https://heroes.thelazy.net/index.php/Land_Mine)); `sacrifice` refuses a summoned victim and an `undead` one ([sacrifice](https://heroes.thelazy.net/index.php/Sacrifice)); a `fireWall` cast in round 1 is gone at the start of round 3 ([fire wall](https://heroes.thelazy.net/index.php/Fire_Wall)).

## Sources

Study line of T-41: `List_of_spells`, every spell page, `Spell_damage`, `Magic_resistance`. Read as raw wiki text, one page at a time:

- https://heroes.thelazy.net/index.php/List_of_spells — the fire battle spells, levels, costs, damage equations, areas and short effects (read first).
- https://heroes.thelazy.net/index.php/Spell_damage — requested; the page does not exist (the damage rules are in `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Magic_resistance — resistance (used through `battle-spells.md`).
- https://heroes.thelazy.net/index.php/Bloodlust
- https://heroes.thelazy.net/index.php/Curse
- https://heroes.thelazy.net/index.php/Protection_from_Fire
- https://heroes.thelazy.net/index.php/Blind
- https://heroes.thelazy.net/index.php/Fire_Wall
- https://heroes.thelazy.net/index.php/Fireball
- https://heroes.thelazy.net/index.php/Land_Mine
- https://heroes.thelazy.net/index.php/Misfortune
- https://heroes.thelazy.net/index.php/Armageddon
- https://heroes.thelazy.net/index.php/Berserk
- https://heroes.thelazy.net/index.php/Fire_Shield
- https://heroes.thelazy.net/index.php/Frenzy
- https://heroes.thelazy.net/index.php/Inferno_%28spell%29
- https://heroes.thelazy.net/index.php/Slayer
- https://heroes.thelazy.net/index.php/Sacrifice
- https://heroes.thelazy.net/index.php/Summon_Fire_Elemental — also the reference creature's infobox.
- https://heroes.thelazy.net/index.php/Spell — none acts as basic, cost reduction by level, spells unaffected by power.
- https://heroes.thelazy.net/index.php/Template:Spell — the three effect rows of a spell page.
- https://heroes.thelazy.net/index.php/Vulnerability — the elementals' double damage from fire spells.
- https://heroes.thelazy.net/index.php/Hypnotize — berserk removes hypnosis (an air page).
- https://heroes.thelazy.net/index.php/Magic_Mirror — area spells are not reflected (an air page).
- Not reopened, carried from `creature-balance.md`: the tier of the reference creature ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [fire elemental](https://heroes.thelazy.net/index.php/Fire_Elemental)).

The page loads for this brief, `battle-spells-air.md` and the general rules are counted together in `battle-spells.md` → *Sources*.
