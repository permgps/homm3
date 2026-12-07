# Siege (minimal): walls, gate and tower, the catapult, shots across the wall, and our siege field

> Roadmap stage 5 · T-53 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes the minimal siege the user asked for (CL-144): a town with a fort is attacked on a field with a wall of segments, a gate only its defenders pass while it stands, and from the citadel one arrow tower; the attacker's catapult and the ballistics skill break the wall; there is no moat and no extra castle towers, but the layout data leaves room for them; the siege field is our own layout in the shape of the reference one. Task 26 builds `SiegeState` and `WallSegmentId` (`core/types.ts`), `content/siege.ts` (`SiegeLayoutDef`, `SIEGE_LAYOUTS.standard`), `battle/siege.ts` (`buildSiege(layout, fortLevel)`), the action `catapultShot`, `catapultHitChance`, the events `catapultFired` and `towerShot`, the `wallDamage` spell effect, the `wallBreaker` and `noObstaclePenalty` abilities, and the generator's fortified neutral town with its garrison; task 27 builds the siege view and catapult targeting (`battle-interface.md`) and the AI's siege play (`battle-ai.md`). The fort levels are owned by `town-hall-fort.md`; who defends a town by `garrison.md`; the earthquake by `battle-spells-earth.md`; the catapult machine by `war-machines.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### When a battle is a siege

- Attacking a town with a fort, citadel or castle is a siege; a town with no fortification is fought on an ordinary field ([combat: siege](https://heroes.thelazy.net/index.php/Combat); [manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)). The attackers stand outside the walls on the left; the town's garrison stands inside on the right ([manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)).

### Walls and gate

- The fort builds the wall with its gate (a drawbridge), the citadel adds the moat and the main arrow tower, the castle adds two smaller towers and makes the wall sturdier ([fortifications](https://heroes.thelazy.net/index.php/Fortifications); [wall](https://heroes.thelazy.net/index.php/Wall)).
- On the field the wall fills **11** hexes, one per row: **6** of them can never be destroyed, **4** are wall segments (upper, upper-middle, lower-middle, lower) and **1** is the gate ([wall](https://heroes.thelazy.net/index.php/Wall)).
- Hit points: each segment **2** with a fort or citadel, **3** with a castle; the gate **2**; the main tower **2**; each smaller tower **2** ([fortifications](https://heroes.thelazy.net/index.php/Fortifications); `town-hall-fort.md`). Only the catapult, the earthquake spell and the boulder-throwing creatures damage them ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)).
- The wall blocks walking creatures; flyers cross it ([fortifications](https://heroes.thelazy.net/index.php/Fortifications); [manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)). After a segment is destroyed, units can move onto its hex ([wall](https://heroes.thelazy.net/index.php/Wall)).
- **Gate**: closed at first; only defenders can open it, and it opens by itself when a defender moves through it; it closes when nobody stands on it or right in front of it; it stays open for good once destroyed, or while a dead creature lies on it ([wall: drawbridge](https://heroes.thelazy.net/index.php/Wall)). Attackers cannot open it, but the catapult can knock it down ([manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)).
- **Moat** (citadel and castle): a ground unit that steps in stops for the round, loses **3** defense while in it, and takes damage on entering in the reference edition ([moat](https://heroes.thelazy.net/index.php/Moat)).

### Arrow towers

- The citadel's main tower shoots once a round; the castle's two smaller towers each shoot with half its strength ([manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46); [fortifications](https://heroes.thelazy.net/index.php/Fortifications)).
- **Strength**: the main tower deals a base of **10–20** plus **2–4** per "structure" built in the town; a smaller tower **6–12** plus 2–4 per half the structures, rounded down ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)). Structures are the town's built buildings with each upgrade chain counted once: dwelling, mage guild and hall upgrades, growth buildings and the citadel and castle themselves do not add ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)). A fully built town of the knights reaches **17** structures and **44–88** ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)).
- Tower damage ignores the target's defense and is changed by no other modifier, archery and artillery included ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)); so no luck either (derived from the same page); its shots bypass every ranged penalty ([combat: siege](https://heroes.thelazy.net/index.php/Combat)).
- **When**: a siege round starts with the towers (main, then upper, then lower) and then the catapult, before any creature ([combat: war machines](https://heroes.thelazy.net/index.php/Combat); [war machines: catapult](https://heroes.thelazy.net/index.php/War_Machine)).
- **Target**: a defending hero with artillery aims the towers ([artillery](https://heroes.thelazy.net/index.php/Artillery)); otherwise the computer chooses by the attacker stack's class — able to hit a defender this turn (shooters with shots), next turn, or later — weighted **100 %**, **50 %**, **33 %**, times the stack's AI value per hit point ([arrow tower: AI control](https://heroes.thelazy.net/index.php/Arrow_tower)).

### Catapult and ballistics

- The attacker's catapult shoots wall segments, the gate and towers, never creatures; it shoots after the towers and before every other unit ([war machines: catapult](https://heroes.thelazy.net/index.php/War_Machine); [manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)).
- Shots per turn and hit chances by ballistics level none / basic / advanced / expert ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table), reference-edition values):

| | none | basic | advanced | expert | Source |
|---|---|---|---|---|---|
| shots | 1 | 1 | 2 | 2 | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |
| hit a wall segment | 50 % | 60 % | 60 % | 75 % | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |
| hit the gate | 25 % | 30 % | 30 % | 40 % | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |
| hit the main tower | 5 % | 7 % | 7 % | 10 % | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |
| hit a smaller tower | 10 % | 15 % | 15 % | 20 % | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |
| damage 0 / 1 / 2 | 10 / 60 / 30 % | 0 / 50 / 50 % | 0 / 50 / 50 % | 0 / 0 / 100 % | [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table) |

- **A miss** is turned to the nearest standing wall segment, by a fixed rule: upper ↔ upper-middle, lower-middle ↔ lower, the gate to upper-middle or lower-middle at even chance, the main tower to the lower segment, the upper tower to the upper segment, the lower tower to the lower segment; if that segment is down, the next nearest standing one; with no segment left, the shot hits its intended target anyway ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications)). The tower and gate chances hold only while some wall stands ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table)).
- With advanced or expert ballistics both shots go at the same target; if the first destroys it, the second goes to the nearest standing target of any kind ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications)).
- **Automatic aim**: without ballistics the catapult shoots the wall segment with the fewest hit points left (random among equals); only when all four are down does it turn to the gate, then the main tower, then the smaller towers. An automatic catapult whose hero has ballistics (the computer's hero, or the automatic option) shoots the gate first while it stands, then the walls while all four segments are whole; once any segment is down it turns to the main tower, then the smaller towers, and goes back to the walls only when nothing else is left ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications)).
- Boulder-throwing creatures damage walls like a catapult with basic ballistics (their upgrade with advanced), always aiming at a wall segment with the fewest hit points ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications); [cyclops](https://heroes.thelazy.net/index.php/Cyclops_and_Cyclops_King)).

### Earthquake

- The spell deals **2**, **3**, **4** points one at a time at random among the eight targets with hit points left; no miss; several points may land on the same target ([fortifications: earthquake](https://heroes.thelazy.net/index.php/Fortifications); [earthquake](https://heroes.thelazy.net/index.php/Earthquake)).

### Shots across the wall

- A shooter attacking a target behind the wall deals **50 %** damage while the wall protecting the target stands; with a range penalty as well it is halved again; a few creatures and two artifacts cancel this penalty ([damage: obstacle penalty](https://heroes.thelazy.net/index.php/Damage)).

### End of a siege

- If the attacker wins, the town becomes the attacker's player's ([manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46); [manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)) and the winning hero gets **500** extra experience ([experience](https://heroes.thelazy.net/index.php/Experience)). The catapult, if destroyed, is back after the battle ([combat: siege](https://heroes.thelazy.net/index.php/Combat)). A town's defenders cannot retreat or surrender ([combat](https://heroes.thelazy.net/index.php/Combat)).

## Edge cases

- **Earthquake: distinct parts or repeated hits.** `battle-spells-earth.md` (*Formula*, `wallDamage`) has the quake hit distinct intact parts, one point each (`our value` there); the fortifications page lets several points land on one target and counts unbuilt towers ([fortifications: earthquake](https://heroes.thelazy.net/index.php/Fortifications); [earthquake](https://heroes.thelazy.net/index.php/Earthquake)). We adopt `battle-spells-earth.md`'s rule here (code of stage 4 follows it).
- **Gate trapping** (a dead creature keeping the gate open) does not exist here: our battle leaves no bodies on hexes (*What we change and why*).
- **Defender in front of the gate**: a defender may walk out through the intact gate and back in; an attacker may not step on the gate hex while the gate stands, even when a defender has just passed (*What we change and why*).
- **Flying and teleport**: flyers cross the wall ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)); the teleport spell crosses it at its levels of `battle-spells-water.md`.
- **Two-hex stacks** need both hexes free of wall; a destroyed segment's hex is free ground ([wall](https://heroes.thelazy.net/index.php/Wall)).
- **Catapult destroyed**: no more shots this battle; back afterwards ([combat: siege](https://heroes.thelazy.net/index.php/Combat)).
- **Tower destroyed** (by the catapult or the quake): it shoots no more (derived: its shots come from the tower, [fortifications](https://heroes.thelazy.net/index.php/Fortifications)).
- **Every wall segment down**: the catapult hits gate and tower for sure ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications)).
- **Nothing left to shoot**: the catapult skips its turn (`our value`).
- **Shooter inside the walls** or a defender shooting out: no wall penalty (the penalty is for a target "behind the wall", [damage](https://heroes.thelazy.net/index.php/Damage); `our value` for the shooter-inside case).
- **Penalties combined**: wall and range penalty together leave **25 %** (0.5 × 0.5, derived from [damage](https://heroes.thelazy.net/index.php/Damage)).
- **Two bugs** of the reference are not copied: armorer raising tower damage ([armorer](https://heroes.thelazy.net/index.php/Armorer)) and the tower target rule counting the tower's damage as 1 ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)); nor the earthquake's unbuilt-tower bug (`battle-spells-earth.md`).
- **A town with two defending heroes** is two battles (`garrison.md`, case 4); the walls stand whole again in the second (`our value`: `SiegeState` lives in the battle; the reference pages do not cover a second battle).

## Reference edition vs later edition

- The later edition's catapult hits every target for sure at expert (wall, gate and towers **100 %**) and its gate chance is **60 %** at basic and advanced ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table); [ballistics](https://heroes.thelazy.net/index.php/Ballistics)). Not adopted.
- The later edition adds a cannon that damages walls ([fortifications](https://heroes.thelazy.net/index.php/Fortifications); [artillery](https://heroes.thelazy.net/index.php/Artillery)). Not adopted.
- The later edition lets towers use the defending hero's attack and archery, and fixes the armorer bug ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)). Not adopted.
- The later edition caps the damage a controlled catapult takes ([ballistics](https://heroes.thelazy.net/index.php/Ballistics)). Not adopted.
- Moat damage exists from the reference edition on and not before it ([moat](https://heroes.thelazy.net/index.php/Moat)); we build no moat either way.
- Wall and gate hit points, the obstacle penalty, the tower formula, the miss redirection and the automatic aim: no known differences on the pages read.

## What we adopt

Boundary: the siege rules — walls of four segments, an indestructible remainder and a gate passable only by defenders, their hit points per fort level, the arrow tower's strength formula and timing, the catapult's shots, hit chances, damage and automatic aim, the halved shot across an intact wall, and the capture of the town — are game rules and numbers adopted as facts; the siege field is our own layout in the reference's shape, and no picture, wall art, text or proper name of the reference game is copied.

- **Siege when**: the defender is a town (`BattleTarget` of a town) whose active buildings include `fort`; `buildSiege(SIEGE_LAYOUTS.standard, fortLevel)` with fortLevel **1** (fort), **2** (citadel), **3** (castle), the `walls` levels of `town-hall-fort.md`. A town without a fort is fought on the ordinary field.
- **Parts and hit points** (`SiegeState`): the four segments `upper`, `upperMiddle`, `lowerMiddle`, `lower` with **2**, **2**, **3** hit points at fort levels 1, 2, 3 ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)); `"gate"` with **2**; the tower `keep` with **2** from fort level 2 ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)). The castle's two smaller towers and the moat are in the layout but not built at any level (`fixed by the user (CL-144)`: «Рва и дополнительных башен Замка нет, но модель стен их допускает»).
- **Movement**: wall hexes block every walking unit while their part stands; the indestructible hexes always; a destroyed segment's hex and a destroyed gate's hex are open ground; the intact gate's hex is open to the defender's units and closed to the attacker's. Flyers pass over every wall hex but cannot end on a standing one.
- **The tower** shoots at the start of every round, before the catapult and every unit, while it stands: damage = a roll in [10, 20] + N × a roll in [2, 4] ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)), N = the town's structures (*Formula*), applied to the target with no defense, luck or other modifier; its target is chosen by the defending hero when that hero has artillery and is a human's, else by the rule of *Formula → Tower target* (the reference's class weights without its bug); events `towerShot`.
- **The catapult** (`war-machines.md`) acts after the tower, before every unit; shots per turn, hit chances and damage by the attacking hero's ballistics level from the table above; misses redirected by the reference's fixed rule; a player with ballistics aims it with `catapultShot { segment }` (a segment id, `"gate"` or `"keep"`), otherwise it aims itself by the reference's automatic rule (with or without ballistics, as above); events `catapultFired`. `catapultHitChance(state, battle, side, segment)` returns the hit chance (0…1) of the next shot at that target.
- **Wall-breaker creatures** (`wallBreaker`, `creature-abilities.md`): a ranged action may be thrown at a wall segment instead of a unit — `attacks` throws, each with the basic-ballistics hit chance and damage ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications); [cyclops](https://heroes.thelazy.net/index.php/Cyclops_and_Cyclops_King)); the computer aims them at the segment with the fewest hit points.
- **Shots across the wall**: a shot by a unit standing outside the walls at a unit standing inside deals × **0.5** ([damage](https://heroes.thelazy.net/index.php/Damage)) while the wall part of the target's row stands (an indestructible part always stands); the range penalty multiplies on top; `noObstaclePenalty` cancels it. Inside means a column greater than the wall hex of the same row.
- **The quake** (`wallDamage`): the rule and numbers of `battle-spells-earth.md` (**2**, **3**, **4** distinct intact parts, **1** point each; refused outside a siege).
- **End**: the battle ends when one side has no creature stack left (machines and the tower do not count). Attackers win → the town's owner becomes the attacking player, its garrison is empty, the defending heroes are defeated (`battle-heroes.md`), and the winning hero gets `EXP_FOR_CAPTURED_TOWN` **500** ([experience](https://heroes.thelazy.net/index.php/Experience)). Defenders win → the attacking hero is defeated (`battle-heroes.md`); the town keeps its owner and the garrison's survivors. The walls are whole again for the next battle.
- **Defender's side**: the town's defenders of `garrison.md` (`townDefenders`) stand inside; their hero cannot retreat or surrender (`retreat-surrender.md`); the defending hero brings no ballista (`war-machines.md`).
- **No random obstacles** on a siege field (`our value`): the wall is the field's obstacle.

## What we change and why

- **(a) A fortified neutral town on every generated map** (F-31, placement P-17). From stage 5 the map generator builds `fort` and `citadel` in its neutral town, so a siege with walls, gate and tower can be played in the browser. Reason: the stage-5 check besieges a town; the generator's other towns belong to players. Stage 7's zone rules (`map-generator.md`) replace this with at least one neutral town with fort and citadel on every map.
- **(b) That neutral town also gets a garrison**, so a battle starts when a hero enters it (`our value`): one stack of the **basic** creature of each of tiers **1**, **2**, **3** of the town's own faction, each of the creature's weekly growth (`CreatureDef.growth`) × **1** week, in garrison slots 0, 1, 2. Reason: an empty town would be taken without a battle (`battle-heroes.md`); three low tiers of one week's growth keep the first siege winnable by a starting army while the tower and walls still matter. Task 26 builds it in `mapgen/generate.ts`; the numbers are the config keys below.
- **No moat and no smaller towers** (`fixed by the user (CL-144)`). The layout holds their hexes and anchors so a later stage can switch them on.
- **One-hex wall and simple gate** (`our value`): the gate is one hex; it is open to defenders and closed to attackers while it stands, with no open/closed state and no body trapping. Reason: our battle stores no bodies on hexes, and a gate state would only matter for the trapping trick; the passing rule is the user's «проходят только защитники, пока ворота целы» (CL-144).
- **Tower target without the bug** (`our value`): the class weights **100**, **50**, **33** % of the reference times the stack's AI value per hit point times the tower's mean damage capped at the stack's total hit points. Reason: the reference AI counts the tower's damage as 1, which makes it prefer one-creature stacks; we do not copy bugs.
- **Tower target classes** (`our value`): class A — a shooter with shots that is not blocked, or a stack that can reach a defender this turn; class B — one that can reach a defender within two of its turns; class C — the rest. Reason: the page defines the classes in words only.
- **Structures counted** (`our value` for our buildings): each built building of `TOWN_BUILDINGS` counts **1**, except `fort`, `citadel`, `castle`, the upgraded dwellings, the hall steps beyond the first and the guild levels beyond the first (each chain counts once), and the growth buildings (`drillYard`, `sanctuaryOfGrowth`). Reason: the page's list of non-counting buildings, mapped onto our tree; our faction specials count like the reference's non-growth specials.
- **Secondary towers' formula** is recorded for the layout (base [6, 12] + floor(N / 2) × [2, 4], [arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)) but has no key until a stage builds them.
- **Wall shot penalty by row** (`our value`): "the wall protecting the target" is the wall part in the target's row. Reason: the page names no geometry; one part per row gives each target exactly one protecting part.
- **Walls whole again in a second battle at the same town** (`our value`, *Edge cases*). Reason: the siege state belongs to one battle.
- **Re-aim of the second shot** goes to the nearest standing target along the ring order upper tower, `upper`, `upperMiddle`, `gate`, `lowerMiddle`, `lower`, lower tower, `keep` (`our value`, the order the fortifications page uses for the quake). Reason: the page says "nearest" without a measure.
- **Earthquake**: `battle-spells-earth.md`'s distinct-parts rule stays (*Edge cases*); the disagreement is reported to that brief's owner.
- **No random obstacles in a siege** (`our value`). Reason: obstacles could close the only path through a breach.
- **Our siege field layout** (`our value`, every coordinate of *Content tables*): one wall hex per row at columns 11, 10, 10, 9, 9, 9, 9, 9, 10, 10, 11 for rows 0…10, the segments in rows 1, 3, 7, 9, the gate in row 5, the tower drawn off the field beyond row 3, the unbuilt moat one hex outside the wall. Reason: the user asked for our own layout in the reference's shape (CL-144); a wall that bulges toward the attacker in the middle, with the gate at the centre row and the segments between indestructible pieces, keeps that shape on our 15 × 11 field.
- **A flyer may not end its move on a standing wall hex** (`our value`). Reason: a standing wall piece is not ground; the pages say only that flyers cross the wall.
- **A catapult with nothing left to shoot skips its turn** (`our value`, *Edge cases*). Reason: the pages do not cover it, and no other target is valid.
- **A shooter standing inside the walls pays no wall penalty** (`our value`, *Edge cases*). Reason: the penalty protects a target behind the wall from a shooter outside it, and a shooter inside has no wall between them.

No part of this brief was stopped. The study line's page `Siege` is a redirect to `Combat#Siege`; `Town_walls` and `Castle_(building)` do not exist (HTTP 404) — the wall page `Wall` and the fort-chain page `Fortifications` were read instead; `Fort` and `Citadel` redirect to `Fortifications`, `Drawbridge` to `Wall#Drawbridge`, `Keep` and `Arrow_Tower` to `Arrow_tower`.

## Formula

```
buildSiege(layout, fortLevel):                                  // pure
    parts = { upper, upperMiddle, lowerMiddle, lower: WALL_SEGMENT_HP[fortLevel], gate: GATE_HP }
    if fortLevel ≥ 2: parts.keep = TOWER_HP
    return { layout: layout.id, fortLevel, hp: parts }           // SiegeState shape: task 26

walkable(hex, unit):
    part = wall part at hex (layout.wall)
    none → as usual; indestructible → no
    segment → hp[part] == 0
    gate → hp.gate == 0 or ownerSide(unit) == 1 (defender)

structures(town) = count of active buildings, each chain once (halls, guild, dwelling tier basic/upgraded),
                   not fort/citadel/castle, not growth buildings
towerDamage(rng, town) = roll(TOWER_BASE_DAMAGE[0..1]) + structures(town) × roll(TOWER_DAMAGE_PER_STRUCTURE[0..1])

Tower target (automatic):
    for each living attacker creature stack s:
        w = TOWER_TARGET_CLASS_PERCENT[class(s)] / 100          // 100, 50, 33
        priority = w × (aiValue(s) × count(s) / totalHp(s)) × min(mean tower damage, totalHp(s))
    best priority; ties → the stack from the higher army slot

catapultShot(target, ballistics level L), repeated CATAPULT_SHOTS[L] times:
    if target destroyed (2nd shot): target = nearest standing along RING order; none → stop
    chance = all four segments down ? 100 : CATAPULT_HIT_PERCENT[kind(target)][L]
    hit = roll() × 100 < chance
    if !hit: target' = MISS_REDIRECT[target] (gate: upperMiddle or lowerMiddle, 50/50);
             if destroyed → next nearest standing segment along the wall; no segment left → target' = target
    damage = draw from CATAPULT_DAMAGE_PERCENT[L] over 0 / 1 / 2
    hp[target'] = max(0, hp[target'] − damage); event catapultFired { target, hit: target', damage }

automatic catapult target:
    L == 0:  segment with the fewest hp > 0 (random among equals); all down → gate → keep
    L ≥ 1:   gate if standing; else a segment while all four stand (fewest hp, random among equals);
             else keep if standing; else the segment with the fewest hp
catapultHitChance(state, b, side, segment) = chance above / 100

wall shot factor (ranged strike, attacker unit outside → target inside):
    if wall part of target's row stands and !hasAbility(attacker, "noObstaclePenalty"): × SIEGE_WALL_SHOT_FACTOR
earthquake: battle-spells-earth.md wallDamage (distinct intact parts, 1 point each)
```

## config.ts keys

All new; task 26 transcribes them (task 27 reads the catapult keys for previews).

- `WALL_SEGMENT_HP = { 1: 2, 2: 2, 3: 3 }` by fort level ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)). Section: *What we adopt → Parts*.
- `GATE_HP = 2`, `TOWER_HP = 2` ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)). Section: *What we adopt → Parts*.
- `TOWER_BASE_DAMAGE = [10, 20]`, `TOWER_DAMAGE_PER_STRUCTURE = [2, 4]` ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)). Section: *What we adopt → The tower*.
- `TOWER_TARGET_CLASS_PERCENT = [100, 50, 33]` ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower)). Section: *Formula → Tower target*.
- `CATAPULT_SHOTS = [1, 1, 2, 2]` by ballistics level 0…3 ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table)).
- `CATAPULT_HIT_PERCENT = { wall: [50, 60, 60, 75], gate: [25, 30, 30, 40], keep: [5, 7, 7, 10], tower: [10, 15, 15, 20] }` ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table), reference-edition column of each pair). `tower` is for the smaller towers, unused until built.
- `CATAPULT_DAMAGE_PERCENT = [[10, 60, 30], [0, 50, 50], [0, 50, 50], [0, 0, 100]]` — chances of 0, 1, 2 points per level ([targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table)).
- `WALL_BREAKER_BALLISTICS_LEVEL = 1` — the level a wall-breaker throw uses ([cyclops](https://heroes.thelazy.net/index.php/Cyclops_and_Cyclops_King); the throw count is the ability's `attacks`, 1 or 2).
- `SIEGE_WALL_SHOT_FACTOR = 0.5` ([damage: obstacle penalty](https://heroes.thelazy.net/index.php/Damage)). Section: *What we adopt → Shots across the wall*.
- `NEUTRAL_TOWN_FORT_BUILDINGS = ["fort", "citadel"]` (F-31, `our value` for stage 5). Section: *What we change and why (a)*.
- `NEUTRAL_TOWN_GARRISON_TIERS = [1, 2, 3]` and `NEUTRAL_TOWN_GARRISON_WEEKS = 1` (`our value`, *What we change and why (b)*).

## Content tables

`SIEGE_LAYOUTS.standard` (`content/siege.ts`, `SiegeLayoutDef`, task 26) — our layout on the 15 × 11 field (columns `x` 0…14, rows `y` 0…10, odd rows shifted right, `battle/hex.ts`); every coordinate is `our value`. One wall hex per row; consecutive wall hexes are neighbours, so the wall is closed from top to bottom; it bulges toward the attacker in the middle like the reference's ([wall](https://heroes.thelazy.net/index.php/Wall)).

| Row `y` | Wall hex `x` | Part | Kind | Moat hex (not built) |
|---|---|---|---|---|
| 0 | 11 | `fixed` | indestructible (slot of the upper smaller tower) | (10, 0) |
| 1 | 10 | `upper` | segment | (9, 1) |
| 2 | 10 | `fixed` | indestructible | (9, 2) |
| 3 | 9 | `upperMiddle` | segment | (8, 3) |
| 4 | 9 | `fixed` | indestructible | (8, 4) |
| 5 | 9 | `gate` | gate | (8, 5) |
| 6 | 9 | `fixed` | indestructible | (8, 6) |
| 7 | 9 | `lowerMiddle` | segment | (8, 7) |
| 8 | 10 | `fixed` | indestructible | (9, 8) |
| 9 | 10 | `lower` | segment | (9, 9) |
| 10 | 11 | `fixed` | indestructible (slot of the lower smaller tower) | (10, 10) |

That is **11** wall hexes: **4** segments, **1** gate, **6** indestructible, as in the reference ([wall](https://heroes.thelazy.net/index.php/Wall)).

Towers (`towers`): `keep` — anchor (15, 3), one column beyond the field's right edge (drawn there, no hex on the field, never a unit's target), from fort level **2**; `upperTower` at (11, 0) and `lowerTower` at (11, 10) — fort level **3** in the reference, `built: false` in our layout. Miss redirects (`missTo`): `upper` → `upperMiddle`, `upperMiddle` → `upper`, `lowerMiddle` → `lower`, `lower` → `lowerMiddle`, `gate` → `upperMiddle` | `lowerMiddle`, `keep` → `lower`, `upperTower` → `upper`, `lowerTower` → `lower` ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications)). Ring order for re-aiming: `upperTower`, `upper`, `upperMiddle`, `gate`, `lowerMiddle`, `lower`, `lowerTower`, `keep`. Inside the walls: in each row, the columns greater than the wall hex (row 5: columns 10–14; row 0: 12–14). War machines stand where `war-machines.md` puts them; the defender's tent (14, 9) and ammo cart (14, 1) are inside, the attacker's catapult at (0, 7).

## Tests

For task 26, `src/game/battle/siege.test.ts` (the user's acceptance: tests of wall destruction, gate passage and tower damage, CL-146), and the generator test of *What we change and why (b)*. Expected values are literals with `// brief: docs/mechanics/siege.md#tests`; rolls are forced by a fixed seed or a stubbed `rng` where named; inputs are `example` unless linked.

- **buildSiege**: fort level 1 → segments **2** each, gate **2**, no `keep`; level 2 → the same plus `keep` **2**; level 3 → segments **3**, gate **2**, `keep` **2**.
- **Hits to destroy a segment** (every shot a hit): expert ballistics (always 2 points) → **1** hit at fort level 1 or 2, **2** hits at level 3; the gate → **1** expert hit; with basic, a segment of 2 takes **1** or **2** hits (1 or 2 points each).
- **Catapult hit chances** (`catapultHitChance`) at ballistics none / basic / advanced / expert: a segment **0.5**, **0.6**, **0.6**, **0.75**; the gate **0.25**, **0.3**, **0.3**, **0.4**; the keep **0.05**, **0.07**, **0.07**, **0.1**; with all four segments down, the keep **1**.
- **Catapult shots**: **1**, **1**, **2**, **2** per turn; with advanced ballistics two shots at `upper`, the first destroys it → the second goes to `upperMiddle` (ring order).
- **Misses**: aimed at `upper`, missed → `upperMiddle` loses the points; aimed at `keep`, missed → `lower`; aimed at `upper` with `upperMiddle` down, missed → `lowerMiddle`; aimed at the gate, missed → `upperMiddle` or `lowerMiddle`.
- **Automatic aim**: no ballistics, segment hp `upper` 2, `upperMiddle` 1, `lowerMiddle` 2, `lower` 2 → `upperMiddle`; all segments down → the gate, then `keep`. With ballistics (automatic): gate standing → the gate; gate down, all segments whole → a segment; one segment down → `keep`.
- **Gate passage**: a defender stack walks through the gate hex (9, 5) from (10, 5) to (8, 5); an attacker's path through (9, 5) is refused while the gate has hp > 0 and found after it is destroyed; a walker cannot cross row 2's indestructible hex (10, 2) ever; a flyer crosses the wall.
- **Tower damage** for a town with `villageHall`, `fort`, `citadel`, `tavern`, `blacksmith`, `dwelling1`, `upgradedDwelling1`, `dwelling2`, `mageGuild1`, `mageGuild2` (`example`): structures **6** (hall, tavern, blacksmith, tier 1, tier 2, guild); damage range **22–44** (10 + 6 × 2 … 20 + 6 × 4); with rolls 15 and 3 → **33**, applied to a target of defense 20 with no reduction; a town with only `fort` has no tower shot.
- **Tower timing**: in round 2 the tower's `towerShot` comes before the catapult's `catapultFired`, which comes before the first unit's action.
- **Shots across the wall**: an attacker shooter outside hits a defender at (12, 3) behind `upperMiddle` (whole) for **50 %**; after `upperMiddle` is destroyed, **100 %**; a target at (12, 2) behind an indestructible hex, always **50 %**; with the range penalty as well **25 %**; a `noObstaclePenalty` shooter **100 %**; a defender shooting out **100 %**.
- **Earthquake**: as `battle-spells-earth.md` *Tests* (expert on a wall with 3 intact parts hits all 3, 1 point each).
- **End**: attackers win → the town's owner is the attacker's player, its garrison empty, the attacking hero gains the capture bonus **500**; defenders win → owner and surviving garrison unchanged; a destroyed catapult is in its hero's slot after the battle.
- **Generator** (`mapgen/generate.ts`, task 26): the neutral town has `fort` and `citadel` built and a garrison of three stacks — the town's faction's basic creatures of tiers **1**, **2**, **3**, each of its `growth` × **1**; a hero entering it starts a siege battle.

## Sources

Study line of T-53: `Siege`, `Ballistics`, `Town_walls`.

- https://heroes.thelazy.net/index.php/Siege — a redirect to https://heroes.thelazy.net/index.php/Combat#Siege — what makes a siege, towers, moat, the catapult, the order of a siege round, the defenders' exits.
- https://heroes.thelazy.net/index.php/Ballistics — control, two shots, the hit table template.
- https://heroes.thelazy.net/index.php/Town_walls — does not exist (HTTP 404); its content is on https://heroes.thelazy.net/index.php/Wall — the 11 wall hexes, segments and indestructible parts, hit points, the drawbridge's rules.
- https://heroes.thelazy.net/index.php/Fort, https://heroes.thelazy.net/index.php/Citadel — redirects to https://heroes.thelazy.net/index.php/Fortifications — the fort chain, hit points, catapult targeting, misses, automatic aim, the earthquake's distribution.
- https://heroes.thelazy.net/index.php/Castle_(building) — does not exist (HTTP 404); the castle step is on the fortifications page.
- https://heroes.thelazy.net/index.php/Template:Targeting_table — shots, hit chances, damage chances.
- https://heroes.thelazy.net/index.php/Arrow_tower (also via https://heroes.thelazy.net/index.php/Arrow_Tower and https://heroes.thelazy.net/index.php/Keep) — tower damage, structures, modifiers, the computer's target rule.
- https://heroes.thelazy.net/index.php/Drawbridge — a redirect to the wall page's gate section.
- https://heroes.thelazy.net/index.php/Moat — the moat's effects per edition.
- https://heroes.thelazy.net/index.php/Damage — the obstacle penalty.
- https://heroes.thelazy.net/index.php/Experience — the capture bonus.
- https://heroes.thelazy.net/index.php/Cyclops_and_Cyclops_King — wall throws at basic and advanced ballistics.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46 — siege combat: sides, walls, gate, towers, the catapult.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 — a won siege takes the town.

Project files read: `docs/mechanics/town-hall-fort.md` (fort levels and part hit points), `docs/mechanics/garrison.md` (defenders), `docs/mechanics/battle-spells-earth.md` (`wallDamage`), `docs/mechanics/creature-abilities.md` (`wallBreaker`, `noObstaclePenalty`), `docs/mechanics/town-buildings.md` (building ids), `src/game/battle/hex.ts` (odd-r rows), `src/game/mapgen/generate.ts` (the neutral town).
