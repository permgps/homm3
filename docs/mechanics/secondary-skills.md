# Secondary skills: twenty-eight skills at three levels, level-up offers and raising the dead

> Roadmap stage 1 · T-12 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

A hero learns up to eight secondary skills, each at one of three levels. This brief gives, for each of the 28 skills of the reference edition, what every level does, written as bonus rows of `bonus-system.md`; how the two offers of a level-up are drawn, with the forced Wisdom and magic-school offers; and the formula of raising the dead after a won battle. The implementation transcribes the effect table into `SKILLS`, the implementation the offer draw into `rollSkillOffers`, the raising rule into `applyNecromancy` and both into `hero/skills.test.ts`. The class weights that drive the draw are in `primary-skills.md`; the base spell-point and experience rules are in `mana-and-experience.md`; the movement table and the step costs are in `core-numbers.md`. Every number from the reference game sits next to a link to its wiki page. A derived number names its inputs. A number fixed by the user is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### Three levels and eight slots

- There are **28** secondary skills in the reference edition, each with three levels (basic, advanced, expert). A hero holds at most **8** of them, and a learned skill is never lost ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- Each level replaces the one below it: the numbers of a level are the skill's whole effect at that level, not an increment on top of the lower level (each skill page lists three totals, for example 10 %, 20 % and 30 % for the land-movement skill; [logistics](https://heroes.thelazy.net/index.php/Logistics)).
- The wiki sorts the skills into three loose groups: skills that act in battle, skills that concern spells and spell points, and skills that help on the adventure map ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). The group is a description, not a rule.
- Skills come from level-ups (below), from map objects that teach one skill, and from a few other map sources ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)); the map objects are stage 7 (`map-objects.md`).

### The skills, their kind and who reads them

The kind follows the fixed list of the specification: **magic** when the skill concerns spells or spell points, **battle** when its effect applies only during a battle, **adventure** otherwise. The last column names the rule that interprets the skill's bonus and the stage that builds it.

| Skill id | Kind | What it does (our words) | Interpreted by |
|---|---|---|---|
| `pathfinding` | adventure | Cuts the surcharge that heavy ground adds to each step. | step cost (`core-numbers.md` → *Step cost formula*), stage 1 |
| `archery` | battle | Shots of the hero's army, war machines included, deal more base damage. | damage, stage 5 |
| `logistics` | adventure | Raises the day's land movement by a share of the army's base points. | `heroMovementPoints`, stage 1 |
| `scouting` | adventure | Widens the ring of fog the hero clears around itself. | `scoutingRadius`, stage 1 |
| `diplomacy` | adventure | Makes wandering stacks readier to join or let the hero pass, and lowers the price of a surrender. | neutral reaction, stage 2; surrender price, stage 5 |
| `navigation` | adventure | Adds movement points for travel by water. | sea movement total, stage 1 (no boats yet) |
| `leadership` | battle | Lifts the morale of every creature the hero leads. | morale, stage 2 |
| `wisdom` | magic | Opens higher spell levels for the hero to learn. | spell learning, stage 4 |
| `mysticism` | magic | More spell points come back each day. | daily spell points (`mana-and-experience.md`), stage 1 |
| `luck` | battle | Lifts the luck of every creature the hero leads. | luck, stage 2 |
| `ballistics` | battle | Puts the siege engine under the hero's own aim, with more and harder shots at higher levels. | siege, stage 5 |
| `eagleEye` | magic | Gives a chance to copy into the hero's book a spell that is cast during a battle. | battle result, stage 5 |
| `necromancy` | adventure | After a won battle, part of the slain enemy rises again as undead soldiers of the hero. | `applyNecromancy`, stage 1 |
| `estates` | adventure | The hero brings gold into the treasury every day. | daily income, stage 1 |
| `fireMagic` | magic | Spells of fire cost less and work better. | spell cost and effect, stage 4 |
| `airMagic` | magic | Spells of air cost less and work better. | spell cost and effect, stage 4 |
| `waterMagic` | magic | Spells of water cost less and work better. | spell cost and effect, stage 4 |
| `earthMagic` | magic | Spells of earth cost less and work better. | spell cost and effect, stage 4 |
| `scholar` | magic | Two heroes who meet swap the spells they know, up to a spell level. | hero meeting, stage 7 |
| `tactics` | battle | Before the first round the hero rearranges the army inside a deeper strip of the field. | battle setup, stage 5 |
| `artillery` | battle | Puts the ballista and the town's towers under the hero's aim, with more shots and more double hits. | war machines, stage 5 |
| `learning` | adventure | Every experience gain is a little larger. | `addExperience`, stage 1 |
| `offense` | battle | Close-combat blows of the hero's creatures deal more base damage. | damage, stage 5 |
| `armorer` | battle | Blows and shots aimed at the hero's creatures do less damage. | damage, stage 5 |
| `intelligence` | magic | The spell-point maximum grows by a share of its knowledge part. | `maxMana`, stage 1 |
| `sorcery` | magic | Damage from the hero's spells grows. | spell damage, stage 4 |
| `resistance` | battle | Each creature of the hero gets a chance to shrug off a hostile spell. | spell resistance, stage 4 |
| `firstAid` | battle | The healing tent restores lost hit points to the front creature of a chosen stack. | war machines, stage 5 |

### What each level does

Adventure skills:

- **Pathfinding.** Each level takes **25**, **50** or **75** points off the cost of a step on heavy ground, but never below **100** ([pathfinding](https://heroes.thelazy.net/index.php/Pathfinding)). Roads ignore it, and so does terrain whose cost is already 100 ([pathfinding](https://heroes.thelazy.net/index.php/Pathfinding)). The terrain costs are `core-numbers.md`'s.
- **Logistics.** **+10 %**, **+20 %**, **+30 %** of the army's base land points; artifact and object points are added after it, unscaled. The page's example: an army whose slowest creature has speed 11 or more starts from **2000** and ends at **2600** with the expert level ([logistics](https://heroes.thelazy.net/index.php/Logistics)).
- **Scouting.** **+1**, **+2**, **+3** tiles of sight ([scouting](https://heroes.thelazy.net/index.php/Scouting)) on top of the base radius of **5**; with both sight artifacts the radius reaches **10** ([scouting radius](https://heroes.thelazy.net/index.php/Scouting_radius)).
- **Diplomacy.** Raises the chance that a wandering stack joins or lets the hero go — the wiki's rough picture is about 10 % more likely per level, and the real rule weighs army strengths ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)) — and cuts the surrender price by **20 %**, **40 %**, **60 %** ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)). It also lowers the hero level a library-type map object asks for, from **10** to **8**, **6** and **4** ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)); that object is stage 7.
- **Navigation.** **+50 %**, **+100 %**, **+150 %** movement at sea. The sea base does not depend on the army, so the totals are fixed: **1500** without the skill, **2250**, **3000** and **3750** with it; lighthouse bonuses come after ([navigation](https://heroes.thelazy.net/index.php/Navigation)).
- **Necromancy.** **10 %**, **20 %**, **30 %** of the slain enemy rise as skeletons ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)). The full rule is in *How the dead are raised* below.
- **Estates.** **+125**, **+250**, **+500** gold a day ([estates](https://heroes.thelazy.net/index.php/Estates)).
- **Learning.** **+5 %**, **+10 %**, **+15 %** experience on every gain ([learning](https://heroes.thelazy.net/index.php/Learning)).

Battle skills:

- **Archery.** **+10 %**, **+25 %**, **+50 %** to the base damage of ranged attacks, war machines included ([archery](https://heroes.thelazy.net/index.php/Archery)).
- **Offense.** **+10 %**, **+20 %**, **+30 %** to the base damage of melee attacks ([offense](https://heroes.thelazy.net/index.php/Offense)).
- **Armorer.** **−5 %**, **−10 %**, **−15 %** to physical damage taken, melee and ranged; spell damage is not reduced ([armorer](https://heroes.thelazy.net/index.php/Armorer)).
- **Where these three sit in the damage formula** (derived): the pages' tables of "how many attack points the skill is worth" give exactly 2, 4 and 6 points for offense and 2, 5 and 10 points for archery when attack is not below defense, which is the skill's percentage divided by the **5 %** a point of attack gives; and the value of offense falls when defense is higher, as a separate factor would ([offense](https://heroes.thelazy.net/index.php/Offense), [archery](https://heroes.thelazy.net/index.php/Archery)). So offense and archery add to the attack increaser, and armorer is a separate reducer, worth 2, 4 and 6 points of defense at an even fight ([armorer](https://heroes.thelazy.net/index.php/Armorer)). The full formula is `core-numbers.md` → *Damage formula*.
- **Leadership.** **+1**, **+2**, **+3** morale for the hero's creatures ([leadership](https://heroes.thelazy.net/index.php/Leadership)).
- **Luck.** **+1**, **+2**, **+3** luck for the hero's creatures ([luck skill](https://heroes.thelazy.net/index.php/Luck_%28secondary_skill%29)); luck stops at **+3** ([luck](https://heroes.thelazy.net/index.php/Luck)).
- **Resistance.** **5 %**, **10 %**, **20 %** magic resistance for the hero's creatures ([resistance](https://heroes.thelazy.net/index.php/Resistance)).
- **Tactics.** Before the battle the hero may move its stacks within **3**, **5** or **7** columns from its own edge. When both heroes have the skill, each level of the enemy's skill cancels one level of the own: equal levels give neither side a tactics phase, and expert against basic leaves the stronger side the advanced strip ([tactics](https://heroes.thelazy.net/index.php/Tactics)).
- **Artillery.** The hero aims the ballista and the town's arrow towers. The ballista's chance of a double-damage shot is **50 %**, **75 %**, **100 %**, and it fires twice from the advanced level on ([artillery](https://heroes.thelazy.net/index.php/Artillery)).
- **Ballistics.** The hero aims the catapult; from the advanced level it fires twice, and at expert every hit deals the most damage ([ballistics](https://heroes.thelazy.net/index.php/Ballistics)). The hit chances by wall part belong to the siege brief (stage 5).
- **First Aid.** The hero controls the healing tent, which restores **1–50**, **1–75**, **1–100** hit points to the front creature of a chosen stack ([first aid](https://heroes.thelazy.net/index.php/First_Aid)).

Magic skills:

- **Wisdom.** Basic, advanced and expert let the hero learn spells of level **3**, **4** and **5**; without it the hero learns levels 1 and 2 only (derived: the basic level is the first to open level 3). The skill is needed to learn a spell, not to cast one the hero already has ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)).
- **Mysticism.** The hero regains **2**, **3**, **4** spell points a day instead of the base 1 ([mysticism](https://heroes.thelazy.net/index.php/Mysticism), [spell point](https://heroes.thelazy.net/index.php/Spell_Point)).
- **Intelligence.** **+25 %**, **+50 %**, **+100 %** to the normal spell-point maximum ([intelligence](https://heroes.thelazy.net/index.php/Intelligence)).
- **Eagle Eye.** A **40 %**, **50 %**, **60 %** chance to learn a spell seen in battle, of spell level up to **2**, **3**, **4**; the spell is added after a won battle, and only if the hero's Wisdom allows its level ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)).
- **Scholar.** Two meeting heroes teach each other spells of level up to **2**, **3**, **4** ([scholar](https://heroes.thelazy.net/index.php/Scholar)).
- **Sorcery.** **+5 %**, **+10 %**, **+15 %** to the damage of the hero's spells ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)).
- **The four schools** (fire, air, water, earth). Each level makes the school's spells cheaper and, from the advanced level, stronger; the expert level gives the strongest form ([fire magic](https://heroes.thelazy.net/index.php/Fire_Magic), [air magic](https://heroes.thelazy.net/index.php/Air_Magic), [water magic](https://heroes.thelazy.net/index.php/Water_Magic), [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic)). The pages give no single cost cut: the reduced cost and the stronger effect are written per spell, so each spell's row in the spell briefs (stage 4) holds them by school level. The skill itself contributes only its level.

### How the offers are drawn

The page that the Study line names `Level_up` does not exist on the wiki; the rules are on the skill overview and the Wisdom and school pages ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill), [wisdom](https://heroes.thelazy.net/index.php/Wisdom), [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic), [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic)).

- **Two pools.** The skills the hero owns below expert form the upgrade pool; the skills the hero does not own form the new pool. Expert skills, skills banned on the map and skills of class weight 0 are left out ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). A banned skill the hero owns anyway counts with weight **1** ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **Normal case.** The left offer comes from the upgrade pool, the right one from the new pool. Each is a draw weighted by the class weights of `primary-skills.md` ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **One pool empty.** With nothing to upgrade, both offers come from the new pool; with **8** skills the new pool is closed and both come from the upgrade pool. The two offers are always two different skills. If only one skill is left in total it is added without a choice; if none is left, the level gives only its primary skill ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **Wisdom guarantee.** Wisdom comes up by level **6** for a might hero and by level **3** for a magic hero, unless it already came up earlier; after each time it comes up, the next is due no more than **6** (might) or **3** (magic) levels later ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill), [wisdom](https://heroes.thelazy.net/index.php/Wisdom)).
- **Magic-school guarantee.** Likewise a school of magic is due no later than every **4**th level for a might hero and every **3**rd for a magic hero: a might hero not offered a school at levels 2 and 3 gets one at level **4**, and again at level **8** if none came at levels 5–7 ([fire magic](https://heroes.thelazy.net/index.php/Fire_Magic), [secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). Which school is picked is again a weighted draw among the schools ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **How the guarantees act.** They apply to either offer, left or right. Wisdom comes before a school. An offer of Wisdom or of a school, forced or drawn, restarts its count ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **Seed.** Each hero has its own random seed fixed when the map starts, so a reload does not change the offers ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).

### How the dead are raised

- After a won battle the hero raises a share of the slain enemy creatures as skeletons, the reference's tier-1 undead creature with **6** hit points ([necromancy](https://heroes.thelazy.net/index.php/Necromancy), [skeleton](https://heroes.thelazy.net/index.php/Skeleton); its row in `creature-balance.md`, town 5, tier 1, not upgraded). The share is the skill's percentage plus artifact bonuses, which add up ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **Every killed enemy creature counts**, including sacrificed, cloned and summoned ones and war machines; the page names no exception for undead or non-living creatures ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **Three caps.** The raised creatures never outnumber the creatures killed; their total hit points never exceed those of the creatures killed; and the share is never above **100 %** ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **Weaker victims raise less.** A killed creature with **1** to **5** hit points is worth 1/6 to 5/6 of a skeleton, one with **6** or more a whole one ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)). Derived: this is the hit-point cap written per creature, min(h, 6) / 6.
- **Per stack, then rounded.** The rules are applied to each killed stack on its own and each result is rounded ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)). The page's examples: with a share of **50 %**, **100** killed creatures of 6 or more hit points give **50** skeletons, and **100** killed creatures of **1** hit point give **8** ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)) — 8.33 rounded down.
- **Where they go.** The raised creatures join a skeleton stack of the army or a free slot. With no slot and no basic skeletons but upgraded ones, the upgraded kind is raised at two thirds of the count; with no slot and no skeletons of either kind, nothing rises ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **Level used.** The level the hero had when the battle began counts, even if the battle's experience raises the skill ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- **Who gets it.** Only the two classes of the undead town have the skill in their weights (weight **10**), every other class 0 ([necromancy](https://heroes.thelazy.net/index.php/Necromancy), [secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).

## Edge cases

- **Owned skill of weight 0.** It counts with weight 1 in the upgrade pool ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)), for example fire magic for our `hunter` (weight 0 in `primary-skills.md`), learned from a map object. The two skills that are never offered (*What we change and why*) are the exception: they stay out of both pools even when owned.
- **A due guarantee the hero cannot take.** If Wisdom is due but is in neither pool (the hero has it at expert, or has 8 other skills), no offer is forced and its count is not restarted, because the reset happens only when Wisdom is offered ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). The same holds for the schools. Nothing replaces the missing forced offer: both slots draw normally.
- **The two sources on an owned Wisdom.** The Wisdom page says the forced offer comes only while Wisdom is not yet among the hero's skills ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)); the overview's algorithm applies the guarantee to both offers, so an owned basic or advanced Wisdom is forced into the upgrade offer ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). We follow the algorithm, which is the more detailed text.
- **A guarantee met by the left offer.** The pages do not say whether a guarantee already met by the left offer also forces the right one. We force each guarantee at most once per level: once Wisdom (or a school) is in the left offer, forced or drawn, the right offer is drawn normally (`our value`). Wisdom and a school can both be forced in one level, one per offer.
- **Both due, one slot.** Wisdom wins the slot ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)); the school stays due and is forced into the other offer if a school is in that pool, else at a later level.
- **Exactly one skill left** (8 skills, one below expert): the reference adds it without a choice ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). We return one offer; whether the level-up dialog shows it as a single card or applies it directly is `hero-screen.md`'s and the implementation's, and the result is the same.
- **Heroes above level 1 at the start** take the left offer at each skipped level ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). Not used: our heroes start below 1000 experience (`mana-and-experience.md`).
- **Logistics scales only the base**, not artifact or object points ([logistics](https://heroes.thelazy.net/index.php/Logistics)); the bonus total of `bonus-system.md` does exactly this when the base enters as a `base` bonus.
- **Pathfinding never goes below 100**, so it does nothing on terrain that already costs 100 and nothing on roads ([pathfinding](https://heroes.thelazy.net/index.php/Pathfinding)). The reduction applies to the terrain tile that sets the price of the step (`core-numbers.md` → *Step costs*); the diagonal cost is the reduced straight cost × √2, rounded down (derived from `core-numbers.md`'s rule).
- **Skill-boosting artifacts need the skill.** The archery page says its artifacts do nothing for a hero without the skill and that other skill-boosting artifacts work the same way ([archery](https://heroes.thelazy.net/index.php/Archery)). So the consumers of `rangedDamagePercent` from artifacts, `eagleEyeChance` and `necromancyPercent` read the bonus total only when the hero has the skill (*Formula*).
- **Armorer and spells.** Armorer reduces physical damage only ([armorer](https://heroes.thelazy.net/index.php/Armorer)).
- **Two arrow-tower bugs** of the reference (archery lowers tower damage, armorer raises it) ([archery](https://heroes.thelazy.net/index.php/Archery), [armorer](https://heroes.thelazy.net/index.php/Armorer)) are not copied.
- **The computer player's raising bug** (always exactly 1 creature) ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)) is not copied.
- **Raising rounding.** The page says each stack's result is "rounded towards 1"; its own example (8.33 → 8) fits rounding down, and rounding up would give 9 ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)). We round each stack's result down; a stack whose share is below one creature raises nothing.
- **Raising with no creature killed**, or by a hero without the skill: nothing rises, and nothing is reported.
- **Health of a killed creature** is the creature's own hit points, without bonuses (`our value`; the battle-experience rule of `core-numbers.md` also leaves out hit points added by artifacts).
- **Diplomacy on the easiest difficulty** acts one level higher for joining, and a hero without it acts as basic ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)). Difficulty is stage 8; `neutral-creatures.md` (stage 2) and the session brief decide whether it is used.
- **Tactics against tactics** cancels level for level (*How the reference game does it*); the battle setup of stage 5 compares the two heroes' `tactics` levels and gives the stronger side the strip of the difference.
- **Eagle Eye and Wisdom.** A spell above the hero's Wisdom limit is not learned even if the chance succeeds ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)).

## Reference edition vs later edition

- Number of skills: 28 in the reference edition, 30 in the later one ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)). We keep 28.
- Pathfinding: the later edition lets a step drop to 95, 90 and 85; the reference floor is 100 ([pathfinding](https://heroes.thelazy.net/index.php/Pathfinding)). We keep 100.
- Logistics: 5 %, 10 %, 20 % in the later edition; we keep 10 %, 20 %, 30 % ([logistics](https://heroes.thelazy.net/index.php/Logistics)).
- Scouting: +1, +3, +5 in the later edition; we keep +1, +2, +3 ([scouting](https://heroes.thelazy.net/index.php/Scouting)).
- Mysticism: a share of the maximum (10 %, 20 %, 30 %, at least 5, 10, 15) in the later edition; we keep 2, 3, 4 a day ([mysticism](https://heroes.thelazy.net/index.php/Mysticism)).
- Intelligence: 20 %, 35 %, 50 % in the later edition; we keep 25 %, 50 %, 100 % ([intelligence](https://heroes.thelazy.net/index.php/Intelligence)).
- Sorcery: 10 %, 20 %, 30 % in the later edition; we keep 5 %, 10 %, 15 % ([sorcery](https://heroes.thelazy.net/index.php/Sorcery)).
- Learning: 20 %, 40 %, 60 % plus extra levels on learning it in the later edition; we keep 5 %, 10 %, 15 % ([learning](https://heroes.thelazy.net/index.php/Learning)).
- Estates: 250, 500, 1000 gold in the later edition; we keep 125, 250, 500 ([estates](https://heroes.thelazy.net/index.php/Estates)).
- Necromancy: 5 %, 10 %, 15 % in the later edition, counted over all killed creatures together; we keep 10 %, 20 %, 30 % per killed stack ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).
- Eagle Eye: reworked in the later edition (it sees and learns the enemy hero's spells at battle start, higher spell levels, cancels the enemy's skill); we keep 40 %, 50 %, 60 % up to levels 2, 3, 4 ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)).
- Ballistics: the later edition adds a damage cap for the catapult and a sure hit at expert; we keep control, two shots and top damage ([ballistics](https://heroes.thelazy.net/index.php/Ballistics)).
- Artillery: the later edition adds a cannon and its numbers; we keep the ballista and towers ([artillery](https://heroes.thelazy.net/index.php/Artillery)).
- First Aid: the later edition heals 40–50, 60–75, 80–100 and adds 5 %, 10 %, 15 % health to all creatures; we keep 1–50, 1–75, 1–100 ([first aid](https://heroes.thelazy.net/index.php/First_Aid)).
- Resistance: banned by default in the later edition and replaced by a new skill; we keep it ([resistance](https://heroes.thelazy.net/index.php/Resistance)).
- Navigation: banned by default on maps without water in the later edition ([navigation](https://heroes.thelazy.net/index.php/Navigation)); our rule (*What we change and why*) has the same effect.
- Diplomacy: the later edition's random-map templates let monsters join only for gold ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)). Not adopted.
- The archery and armorer arrow-tower bugs and the computer player's raising bug are fixed in the later edition ([archery](https://heroes.thelazy.net/index.php/Archery), [armorer](https://heroes.thelazy.net/index.php/Armorer), [necromancy](https://heroes.thelazy.net/index.php/Necromancy)); we do not copy them either.
- One magic class of the reference is treated as might for the guarantees in the reference edition and as magic in the later one ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)). None of our classes is affected.
- Offense, Armorer, Archery, Leadership, Luck, Wisdom, Scholar, Tactics, Navigation, the four schools and the offer rules: no known differences on the pages read.

## What we adopt

Boundary: we take as facts the 28 skills ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)) with their generic-word names, the effect of each level with its numbers, the eight-skill limit, the offer rules with both guarantees and their intervals, and the raising rule with its caps and rounding, all transcribed by hand from the linked pages. We copy no expression: every skill description here and in `src/i18n/ru.ts` is our own wording, no in-game text is quoted, and the reference creature, heroes and towns that the pages name appear only in this file's body text and links.

- The 28 skill ids of the table above (they become `SkillId`), three levels each, at most `MAX_SECONDARY_SKILLS` = 8 per hero ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill); `fixed by the user`).
- Each level as a list of permanent bonuses with no limiter (*Content tables → Effect table*), read through `total` of `bonus-system.md`.
- The two-pool offer draw with the class weights, the weight-1 rule, the fallbacks and both guarantees (*Formula → Level-up offers*; [secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- Raising the dead with the per-stack rule, the three caps, rounding down and the level held at the battle's start (*Formula → Raising the dead*).

## What we change and why

- **Navigation is built but never offered** (`offeredOnLevelUp: false`): there are no boats yet. Its bonus is computed (*Tests*), and a hero can still get it from a map object.
- **Necromancy is never offered on a level-up**, neither as a new skill nor as an upgrade of a raising skill the hero already owns (`offeredOnLevelUp: false`), and its weight is 0 for all our classes (`primary-skills.md`). The user's words: our classes do not get it, it comes only from a map object. This overrides the reference's weight-1 rule for this one skill.
- **The raised creature is our `boneWarrior`**, a neutral tier-1 creature that the implementation adds, instead of the reference's skeleton; the rule takes its hit points as an input. It has no upgrade, so the two-thirds rule for an upgraded kind has nothing to act on.
- **One game RNG** (`GameState.rngState`) instead of a seed per hero. Saves keep the RNG state, so a reload still repeats the same offers.
- **A guarantee is forced at most once per level** (*Edge cases*; the pages are silent).
- **Navigation as fixed points.** The sea base does not depend on the army ([navigation](https://heroes.thelazy.net/index.php/Navigation)), so each level is written as the flat points it adds (750, 1500, 2250; derived: 50 %, 100 %, 150 % × 1500) instead of a percentage.
- **Mysticism as extra points.** `mana-and-experience.md` adds `MANA_REGEN_BASE` to the `manaRegen` total, so each level is written as its daily total minus 1 (1, 2, 3; derived from 2, 3, 4 ([mysticism](https://heroes.thelazy.net/index.php/Mysticism)) − 1 ([spell point](https://heroes.thelazy.net/index.php/Spell_Point))).
- **Three new bonus types** for the spell-level limits of Wisdom, Eagle Eye and Scholar (*Content tables → Bonus types added by this brief*): no type of `bonus-system.md` holds a spell level.
- **The reference bugs** named in *Edge cases* are not copied.

No part of this brief was stopped.

## Formula

### Skill bonuses

```
skillBonuses(hero) = for each owned skill s at level n (1 basic, 2 advanced, 3 expert):
                       SKILLS[s].levels[n − 1].bonuses, each with source { kind: "skill", id: s },
                       duration permanent, no limiter
```

Only the rows of the level held count; a level's rows replace the lower level's. A skill specialist's `skillEffectPercent` scales the value as `specialties.md` says.

### What reads each bonus

```
land movement   = floor(B × (100 + total(hb, "movementLandPercent")) / 100) + total(hb, "movementLand")
                  B = core-numbers.md → Movement points formula                      // Logistics
sea movement    = MOVEMENT_POINTS_SEA + total(hb, "movementSea")                     // Navigation
terrain step    = c > PATHFINDING_MIN_STEP_COST
                    ? max(PATHFINDING_MIN_STEP_COST, c − total(hb, "terrainPenaltyReduction"))
                    : c                                                              // Pathfinding
                  c = the terrain cost core-numbers.md charges; roads unchanged; diagonal = floor(straight × √2)
sight radius    = SCOUT_RADIUS_HERO + total(hb, "scoutingRadius")                    // Scouting
daily gold      = Σ over the player's heroes of total(hb, "goldPerDay")              // Estates, at day start
daily mana      = mana-and-experience.md → Daily spell points, with total(hb, "manaRegen")      // Mysticism
maximum mana    = primary-skills.md → Maximum spell points, with total(hb, "manaMaxPercent")  // Intelligence
experience gain = mana-and-experience.md → Experience gain, with total(hb, "experiencePercent") // Learning
learnable level = max(SPELL_LEVEL_WITHOUT_WISDOM, total(hb, "learnSpellLevel"))       // Wisdom, stage 4
melee damage    : I += total(ub, "meleeDamagePercent") / 100        (with the attack increaser)   // Offense
ranged damage   : I += total(ub, "rangedDamagePercent") / 100       (with the attack increaser)   // Archery
damage taken    : × (1 − total(ub, "damageReductionPercent") / 100), physical only             // Armorer
                  stage 5, core-numbers.md → Damage formula
morale, luck    = total(ub, "morale"), total(ub, "luck"), each held within −3 … +3              // stage 2
```

`hb` = `heroBonuses(state, heroId)`, `ub` = `unitBonuses(state, battle, unitId)`. The morale total is held within −3 … +3, the range a stack's morale can take ([morale](https://heroes.thelazy.net/index.php/Morale)); luck is held within the same −3 … +3 ([luck](https://heroes.thelazy.net/index.php/Luck)). A consumer of `rangedDamagePercent` from artifacts, of `eagleEyeChance` and of `necromancyPercent` reads the total only when the hero owns `archery`, `eagleEye` or `necromancy` respectively (*Edge cases*).

### Level-up offers

```
rollSkillOffers(state, hero) → 0–2 offers          // hero.level is already the new level L
  kind   = class of hero → "might" | "magic"       // primary-skills.md
  lvl(s) = hero's level of s, 0 if not owned
  open(s) = SKILLS[s].offeredOnLevelUp             // false for navigation and necromancy
  UP  = [s in SKILL_IDS order where open(s) and 1 <= lvl(s) < SKILL_LEVEL_MAX]
  NEW = (number of owned skills < MAX_SECONDARY_SKILLS)
        ? [s in SKILL_IDS order where open(s) and lvl(s) == 0 and cls.skillWeights[s] > 0]
        : []
  wisdomDue = L − hero.lastWisdomOffer >= WISDOM_GUARANTEE_LEVELS[kind]
  schoolDue = L − hero.lastSchoolOffer >= MAGIC_SCHOOL_GUARANTEE_LEVELS[kind]
  slots = (UP not empty and NEW not empty) ? [UP, NEW]
        : (UP not empty) ? [UP, UP] : [NEW, NEW]
  offers = []
  for pool in slots:                               // left offer first, then right
    options = pool without the skills already in offers
    if options is empty: skip this slot
    if wisdomDue and wisdom in options:        s = wisdom                    // forced, no draw
    else if schoolDue and options has a school: s = draw(schools in options) // draw 1
    else:                                      s = draw(options)             // draw 1
    if s == wisdom:     wisdomDue = false
    if s is a school:   schoolDue = false
    offers.push({ skill: s, level: lvl(s) + 1 })
  if some offer is wisdom:     hero.lastWisdomOffer = L
  if some offer is a school:   hero.lastSchoolOffer = L
  return offers

draw(options):                                     // one value of the game RNG, never more
  W = Σ weight(hero, s) for s in options           // primary-skills.md → Secondary skill weight
  r = floor(rng() × W)                             // 0 … W − 1
  acc = 0
  for s in options (SKILL_IDS order): acc += weight(hero, s); if r < acc: return s
```

- The random draws of one call, in order: the left offer's draw (none when Wisdom is forced into it), then the right offer's draw (none when Wisdom is forced into it). So a call uses 0, 1 or 2 values, and a test that feeds a recorded list of values gets a fixed result.
- `SKILL_IDS` is the order of the 28 ids ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)) in the table of *How the reference game does it*. The schools are `fireMagic`, `airMagic`, `waterMagic`, `earthMagic`.
- `lastWisdomOffer` and `lastSchoolOffer` are two whole numbers kept on the hero, both 0 for a new hero, so the first forced offers come at levels 6 / 3 (Wisdom) and 4 / 3 (school) as the pages say ([wisdom](https://heroes.thelazy.net/index.php/Wisdom), [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic)). The implementation stores them with the hero (a persisted field).
- With 0 offers the level-up holds only the primary roll; with 1 the only offer is taken (*Edge cases*).

### Learning a skill

```
learnSkill(hero, s):                               // a chosen offer, or a map object (stage 7)
  if lvl(s) > 0:                  level of s = min(SKILL_LEVEL_MAX, lvl(s) + 1)
  else if owned < MAX_SECONDARY_SKILLS: add s at level 1
  else:                           nothing changes (a ninth skill is refused)
```

A chosen offer always fits: the draw only offers what `learnSkill` can apply.

### Raising the dead

```
applyNecromancy(state, battle, winner) → raised    // after a won battle, before its experience
  n = winner's level of necromancy; if n == 0: return 0
  P = min(NECROMANCY_MAX_PERCENT, total(heroBonuses(winner), "necromancyPercent"))
  H = hit points of the raised creature (boneWarrior; the reference one has 6)
  raised = 0
  for each enemy stack e of the battle:
    k = e.initialCount − e.count                   // creatures of e killed
    h = hit points of e's creature (its own value, no bonuses)
    raised += floor(k × min(h, H) × P / (H × 100))  // per stack, rounded down
  if raised == 0: return 0
  if the winner's army holds a stack of the raised creature: add raised to it
  else if the army has a free slot: a new stack of raised there
  else: raised = 0
  return raised
```

The product is computed in whole numbers before the one division, so no fraction is rounded early. The three caps hold by construction: `min(h, H) / H ≤ 1` and `P ≤ 100` keep the count at most k, and `raised × H ≤ k × min(h, H)` keeps the hit points at most those killed ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)). Running it before the battle's experience uses the level held at the start of the battle.

## config.ts keys

| Key | Value | Where in this brief | Mark |
|---|---|---|---|
| `MAX_SECONDARY_SKILLS` | `8` | *Formula → Level-up offers*, *Learning a skill* | `fixed by the user`; the reference limit ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)) |
| `SKILL_LEVEL_MAX` | `3` | *Formula → Level-up offers*, *Learning a skill* | basic, advanced, expert ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)) |
| `WISDOM_GUARANTEE_LEVELS` | `{ might: 6, magic: 3 }` | *Formula → Level-up offers* | ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill), [wisdom](https://heroes.thelazy.net/index.php/Wisdom)) |
| `MAGIC_SCHOOL_GUARANTEE_LEVELS` | `{ might: 4, magic: 3 }` | *Formula → Level-up offers* | ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill), [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic)) |
| `NECROMANCY_MAX_PERCENT` | `100` | *Formula → Raising the dead* | ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)) |
| `PATHFINDING_MIN_STEP_COST` | `100` | *Formula → What reads each bonus* | ([pathfinding](https://heroes.thelazy.net/index.php/Pathfinding)) |
| `MOVEMENT_POINTS_SEA` | `1500` | *Formula → What reads each bonus* | ([navigation](https://heroes.thelazy.net/index.php/Navigation)) |
| `SPELL_LEVEL_WITHOUT_WISDOM` | `2` | *Formula → What reads each bonus* | derived: basic Wisdom is the first to open level 3 ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)) |

`SCOUT_RADIUS_HERO` (5, already in `config.ts`) and `MANA_REGEN_BASE` (1, from `mana-and-experience.md`) stay as they are; the reference base radius is also 5 ([scouting radius](https://heroes.thelazy.net/index.php/Scouting_radius)). The per-level effects are content rows, not keys. The war-machine and siege numbers of *Content tables → Level meanings for later stages* become keys of the stage-5 briefs.

## Content tables

### Skill definitions

`SKILLS[id] = { levels: [basic, advanced, expert], offeredOnLevelUp }`, each level `{ bonuses: BonusSpec[] }` with the rows of the effect table below. `offeredOnLevelUp` is `false` for `navigation` and `necromancy` and `true` for the other 26. The kind of each skill is the column of *How the reference game does it*; no code field carries it.

### Effect table

One row per effect. Every level of every skill has at least one row; two skills have two effects per level and so two rows per level — `diplomacy` (joining level and surrender price) and `eagleEye` (chance and highest spell level). That makes 84 skill levels in 90 rows. Every row is a permanent bonus without a limiter. A type whose name ends in `Percent` holds percentage points with mode `add`; no row uses mode `percent` or `base`. The value is the level's whole effect, not an increment.

| skill | level | bonus type | subtype | value | mode | link |
|---|---|---|---|---|---|---|
| `pathfinding` | 1 | `terrainPenaltyReduction` | — | 25 | add | [pathfinding](https://heroes.thelazy.net/index.php/Pathfinding) |
| `pathfinding` | 2 | `terrainPenaltyReduction` | — | 50 | add | [pathfinding](https://heroes.thelazy.net/index.php/Pathfinding) |
| `pathfinding` | 3 | `terrainPenaltyReduction` | — | 75 | add | [pathfinding](https://heroes.thelazy.net/index.php/Pathfinding) |
| `archery` | 1 | `rangedDamagePercent` | — | 10 | add | [archery](https://heroes.thelazy.net/index.php/Archery) |
| `archery` | 2 | `rangedDamagePercent` | — | 25 | add | [archery](https://heroes.thelazy.net/index.php/Archery) |
| `archery` | 3 | `rangedDamagePercent` | — | 50 | add | [archery](https://heroes.thelazy.net/index.php/Archery) |
| `logistics` | 1 | `movementLandPercent` | — | 10 | add | [logistics](https://heroes.thelazy.net/index.php/Logistics) |
| `logistics` | 2 | `movementLandPercent` | — | 20 | add | [logistics](https://heroes.thelazy.net/index.php/Logistics) |
| `logistics` | 3 | `movementLandPercent` | — | 30 | add | [logistics](https://heroes.thelazy.net/index.php/Logistics) |
| `scouting` | 1 | `scoutingRadius` | — | 1 | add | [scouting](https://heroes.thelazy.net/index.php/Scouting) |
| `scouting` | 2 | `scoutingRadius` | — | 2 | add | [scouting](https://heroes.thelazy.net/index.php/Scouting) |
| `scouting` | 3 | `scoutingRadius` | — | 3 | add | [scouting](https://heroes.thelazy.net/index.php/Scouting) |
| `diplomacy` | 1 | `neutralJoin` | — | 1 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `diplomacy` | 1 | `surrenderCostPercent` | — | −20 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `diplomacy` | 2 | `neutralJoin` | — | 2 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `diplomacy` | 2 | `surrenderCostPercent` | — | −40 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `diplomacy` | 3 | `neutralJoin` | — | 3 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `diplomacy` | 3 | `surrenderCostPercent` | — | −60 | add | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |
| `navigation` | 1 | `movementSea` | — | 750 | add | [navigation](https://heroes.thelazy.net/index.php/Navigation) (derived: 2250 − 1500) |
| `navigation` | 2 | `movementSea` | — | 1500 | add | [navigation](https://heroes.thelazy.net/index.php/Navigation) (derived: 3000 − 1500) |
| `navigation` | 3 | `movementSea` | — | 2250 | add | [navigation](https://heroes.thelazy.net/index.php/Navigation) (derived: 3750 − 1500) |
| `leadership` | 1 | `morale` | — | 1 | add | [leadership](https://heroes.thelazy.net/index.php/Leadership) |
| `leadership` | 2 | `morale` | — | 2 | add | [leadership](https://heroes.thelazy.net/index.php/Leadership) |
| `leadership` | 3 | `morale` | — | 3 | add | [leadership](https://heroes.thelazy.net/index.php/Leadership) |
| `wisdom` | 1 | `learnSpellLevel` | — | 3 | add | [wisdom](https://heroes.thelazy.net/index.php/Wisdom) |
| `wisdom` | 2 | `learnSpellLevel` | — | 4 | add | [wisdom](https://heroes.thelazy.net/index.php/Wisdom) |
| `wisdom` | 3 | `learnSpellLevel` | — | 5 | add | [wisdom](https://heroes.thelazy.net/index.php/Wisdom) |
| `mysticism` | 1 | `manaRegen` | — | 1 | add | [mysticism](https://heroes.thelazy.net/index.php/Mysticism) (derived: 2 − `MANA_REGEN_BASE`) |
| `mysticism` | 2 | `manaRegen` | — | 2 | add | [mysticism](https://heroes.thelazy.net/index.php/Mysticism) (derived: 3 − `MANA_REGEN_BASE`) |
| `mysticism` | 3 | `manaRegen` | — | 3 | add | [mysticism](https://heroes.thelazy.net/index.php/Mysticism) (derived: 4 − `MANA_REGEN_BASE`) |
| `luck` | 1 | `luck` | — | 1 | add | [luck skill](https://heroes.thelazy.net/index.php/Luck_%28secondary_skill%29) |
| `luck` | 2 | `luck` | — | 2 | add | [luck skill](https://heroes.thelazy.net/index.php/Luck_%28secondary_skill%29) |
| `luck` | 3 | `luck` | — | 3 | add | [luck skill](https://heroes.thelazy.net/index.php/Luck_%28secondary_skill%29) |
| `ballistics` | 1 | `ballisticsControl` | — | 1 | add | [ballistics](https://heroes.thelazy.net/index.php/Ballistics) |
| `ballistics` | 2 | `ballisticsControl` | — | 2 | add | [ballistics](https://heroes.thelazy.net/index.php/Ballistics) |
| `ballistics` | 3 | `ballisticsControl` | — | 3 | add | [ballistics](https://heroes.thelazy.net/index.php/Ballistics) |
| `eagleEye` | 1 | `eagleEyeChance` | — | 40 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `eagleEye` | 1 | `eagleEyeSpellLevel` | — | 2 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `eagleEye` | 2 | `eagleEyeChance` | — | 50 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `eagleEye` | 2 | `eagleEyeSpellLevel` | — | 3 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `eagleEye` | 3 | `eagleEyeChance` | — | 60 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `eagleEye` | 3 | `eagleEyeSpellLevel` | — | 4 | add | [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye) |
| `necromancy` | 1 | `necromancyPercent` | — | 10 | add | [necromancy](https://heroes.thelazy.net/index.php/Necromancy) |
| `necromancy` | 2 | `necromancyPercent` | — | 20 | add | [necromancy](https://heroes.thelazy.net/index.php/Necromancy) |
| `necromancy` | 3 | `necromancyPercent` | — | 30 | add | [necromancy](https://heroes.thelazy.net/index.php/Necromancy) |
| `estates` | 1 | `goldPerDay` | — | 125 | add | [estates](https://heroes.thelazy.net/index.php/Estates) |
| `estates` | 2 | `goldPerDay` | — | 250 | add | [estates](https://heroes.thelazy.net/index.php/Estates) |
| `estates` | 3 | `goldPerDay` | — | 500 | add | [estates](https://heroes.thelazy.net/index.php/Estates) |
| `fireMagic` | 1 | `schoolLevel` | `fire` | 1 | add | [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic) |
| `fireMagic` | 2 | `schoolLevel` | `fire` | 2 | add | [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic) |
| `fireMagic` | 3 | `schoolLevel` | `fire` | 3 | add | [fire magic](https://heroes.thelazy.net/index.php/Fire_Magic) |
| `airMagic` | 1 | `schoolLevel` | `air` | 1 | add | [air magic](https://heroes.thelazy.net/index.php/Air_Magic) |
| `airMagic` | 2 | `schoolLevel` | `air` | 2 | add | [air magic](https://heroes.thelazy.net/index.php/Air_Magic) |
| `airMagic` | 3 | `schoolLevel` | `air` | 3 | add | [air magic](https://heroes.thelazy.net/index.php/Air_Magic) |
| `waterMagic` | 1 | `schoolLevel` | `water` | 1 | add | [water magic](https://heroes.thelazy.net/index.php/Water_Magic) |
| `waterMagic` | 2 | `schoolLevel` | `water` | 2 | add | [water magic](https://heroes.thelazy.net/index.php/Water_Magic) |
| `waterMagic` | 3 | `schoolLevel` | `water` | 3 | add | [water magic](https://heroes.thelazy.net/index.php/Water_Magic) |
| `earthMagic` | 1 | `schoolLevel` | `earth` | 1 | add | [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic) |
| `earthMagic` | 2 | `schoolLevel` | `earth` | 2 | add | [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic) |
| `earthMagic` | 3 | `schoolLevel` | `earth` | 3 | add | [earth magic](https://heroes.thelazy.net/index.php/Earth_Magic) |
| `scholar` | 1 | `scholarSpellLevel` | — | 2 | add | [scholar](https://heroes.thelazy.net/index.php/Scholar) |
| `scholar` | 2 | `scholarSpellLevel` | — | 3 | add | [scholar](https://heroes.thelazy.net/index.php/Scholar) |
| `scholar` | 3 | `scholarSpellLevel` | — | 4 | add | [scholar](https://heroes.thelazy.net/index.php/Scholar) |
| `tactics` | 1 | `tacticsColumns` | — | 3 | add | [tactics](https://heroes.thelazy.net/index.php/Tactics) |
| `tactics` | 2 | `tacticsColumns` | — | 5 | add | [tactics](https://heroes.thelazy.net/index.php/Tactics) |
| `tactics` | 3 | `tacticsColumns` | — | 7 | add | [tactics](https://heroes.thelazy.net/index.php/Tactics) |
| `artillery` | 1 | `artilleryControl` | — | 1 | add | [artillery](https://heroes.thelazy.net/index.php/Artillery) |
| `artillery` | 2 | `artilleryControl` | — | 2 | add | [artillery](https://heroes.thelazy.net/index.php/Artillery) |
| `artillery` | 3 | `artilleryControl` | — | 3 | add | [artillery](https://heroes.thelazy.net/index.php/Artillery) |
| `learning` | 1 | `experiencePercent` | — | 5 | add | [learning](https://heroes.thelazy.net/index.php/Learning) |
| `learning` | 2 | `experiencePercent` | — | 10 | add | [learning](https://heroes.thelazy.net/index.php/Learning) |
| `learning` | 3 | `experiencePercent` | — | 15 | add | [learning](https://heroes.thelazy.net/index.php/Learning) |
| `offense` | 1 | `meleeDamagePercent` | — | 10 | add | [offense](https://heroes.thelazy.net/index.php/Offense) |
| `offense` | 2 | `meleeDamagePercent` | — | 20 | add | [offense](https://heroes.thelazy.net/index.php/Offense) |
| `offense` | 3 | `meleeDamagePercent` | — | 30 | add | [offense](https://heroes.thelazy.net/index.php/Offense) |
| `armorer` | 1 | `damageReductionPercent` | — | 5 | add | [armorer](https://heroes.thelazy.net/index.php/Armorer) |
| `armorer` | 2 | `damageReductionPercent` | — | 10 | add | [armorer](https://heroes.thelazy.net/index.php/Armorer) |
| `armorer` | 3 | `damageReductionPercent` | — | 15 | add | [armorer](https://heroes.thelazy.net/index.php/Armorer) |
| `intelligence` | 1 | `manaMaxPercent` | — | 25 | add | [intelligence](https://heroes.thelazy.net/index.php/Intelligence) |
| `intelligence` | 2 | `manaMaxPercent` | — | 50 | add | [intelligence](https://heroes.thelazy.net/index.php/Intelligence) |
| `intelligence` | 3 | `manaMaxPercent` | — | 100 | add | [intelligence](https://heroes.thelazy.net/index.php/Intelligence) |
| `sorcery` | 1 | `spellDamagePercent` | — | 5 | add | [sorcery](https://heroes.thelazy.net/index.php/Sorcery) |
| `sorcery` | 2 | `spellDamagePercent` | — | 10 | add | [sorcery](https://heroes.thelazy.net/index.php/Sorcery) |
| `sorcery` | 3 | `spellDamagePercent` | — | 15 | add | [sorcery](https://heroes.thelazy.net/index.php/Sorcery) |
| `resistance` | 1 | `magicResistance` | — | 5 | add | [resistance](https://heroes.thelazy.net/index.php/Resistance) |
| `resistance` | 2 | `magicResistance` | — | 10 | add | [resistance](https://heroes.thelazy.net/index.php/Resistance) |
| `resistance` | 3 | `magicResistance` | — | 20 | add | [resistance](https://heroes.thelazy.net/index.php/Resistance) |
| `firstAid` | 1 | `firstAidHeal` | — | 50 | add | [first aid](https://heroes.thelazy.net/index.php/First_Aid) |
| `firstAid` | 2 | `firstAidHeal` | — | 75 | add | [first aid](https://heroes.thelazy.net/index.php/First_Aid) |
| `firstAid` | 3 | `firstAidHeal` | — | 100 | add | [first aid](https://heroes.thelazy.net/index.php/First_Aid) |

Notes on single rows: `surrenderCostPercent` is negative because it makes the surrender cheaper (`bonus-system.md`). `ballisticsControl`, `artilleryControl` and `neutralJoin` hold the skill level (1, 2, 3; [secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)), which the later stages read through the next table and `neutral-creatures.md`. `firstAidHeal` holds the top of the healing range; the bottom is 1 at every level ([first aid](https://heroes.thelazy.net/index.php/First_Aid)). `schoolLevel` takes the highest source, not the sum (`bonus-system.md`).

### Bonus types added by this brief

The implementation adds these to `BonusType` and `BONUS_TYPES`; `bonus-system.md` does not list them. None acts on a battle unit, so none goes into `UNIT_BONUS_TYPES`.

| Type | Subtype | Value means | Mode | Read by |
|---|---|---|---|---|
| `learnSpellLevel` | — | the highest spell level the hero may learn (3, 4, 5; [wisdom](https://heroes.thelazy.net/index.php/Wisdom)); without a source the limit is `SPELL_LEVEL_WITHOUT_WISDOM` | add | spell learning (guild, scrolls, Eagle Eye, Scholar), stage 4 |
| `eagleEyeSpellLevel` | — | the highest level of a spell Eagle Eye can copy (2, 3, 4; [eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)) | add | battle result, stage 5 |
| `scholarSpellLevel` | — | the highest level of a spell two meeting heroes can swap (2, 3, 4; [scholar](https://heroes.thelazy.net/index.php/Scholar)) | add | hero meeting, stage 7 |

Every other type of the effect table is in `bonus-system.md` → *Bonus types*.

### Level meanings for later stages

The control-level and joining-level rows stand for these reference numbers, which the stage-5 and stage-2 briefs turn into their own keys:

| Skill | Basic | Advanced | Expert | Source |
|---|---|---|---|---|
| `artillery`: chance of a double-damage ballista shot | 50 % | 75 % | 100 % | [artillery](https://heroes.thelazy.net/index.php/Artillery) |
| `artillery`: ballista shots per turn | 1 | 2 | 2 | [artillery](https://heroes.thelazy.net/index.php/Artillery) |
| `ballistics`: catapult shots per turn | 1 | 2 | 2 | [ballistics](https://heroes.thelazy.net/index.php/Ballistics) |
| `ballistics`: damage of a hit | raised | raised | the most | [ballistics](https://heroes.thelazy.net/index.php/Ballistics) |
| `firstAid`: hit points restored | 1–50 | 1–75 | 1–100 | [first aid](https://heroes.thelazy.net/index.php/First_Aid) |
| `tactics`: enemy tactics levels cancelled | 1 | 2 | 3 | [tactics](https://heroes.thelazy.net/index.php/Tactics) |
| `diplomacy`: hero level a library object asks for (10 without the skill) | 8 | 6 | 4 | [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy) |

## Tests

Inputs marked `example` are chosen here; the rest are reference numbers or follow from *Formula*. Each test that checks a number carries `// brief: docs/mechanics/secondary-skills.md#<section>`.

### Effect rows

In `hero/skills.test.ts -t effects`. The test table is *Content tables → Effect table*, transcribed into the test file: for each of the 90 rows, a hero whose only skill is that skill at that level has `total(heroBonuses(state, hero), type, subtype)` equal to the row's value. A hero with the skill at expert has the expert value only (not the sum of three levels): `logistics` expert → `movementLandPercent` **30**, not 60.

### Mechanic results in stage 1

The implementation writes these next to the code it builds (`hero/*.test.ts`).

- **Logistics** (`heroMovementPoints`): slowest speed 6 → base **1700** ([movement](https://heroes.thelazy.net/index.php/Movement), as in `core-numbers.md`): none **1700**, basic **1870**, advanced **2040**, expert **2210**. Slowest speed 11 or more → base **2000** ([movement](https://heroes.thelazy.net/index.php/Movement)): expert **2600** ([logistics](https://heroes.thelazy.net/index.php/Logistics)); basic 2200, advanced 2400.
- **Pathfinding** (step cost, straight / diagonal): rough 125 → basic **100 / 141**, advanced **100 / 141**, expert **100 / 141**; sand 150 → basic **125 / 176**, advanced **100 / 141**, expert **100 / 141**; swamp 175 → basic **150 / 212**, advanced **125 / 176**, expert **100 / 141**; grass 100 → **100 / 141** at every level; a cobblestone road step → **50 / 70** at every level. The terrain costs grass 100, rough 125, sand 150 and swamp 175 come from [movement](https://heroes.thelazy.net/index.php/Movement); the cobblestone road step 50 / 70 from [road](https://heroes.thelazy.net/index.php/Road) and [movement](https://heroes.thelazy.net/index.php/Movement); the reductions 25 / 50 / 75 and the floor of 100 from [pathfinding](https://heroes.thelazy.net/index.php/Pathfinding).
- **Scouting** (`scoutingRadius`): none **5**, basic **6**, advanced **7**, expert **8**.
- **Estates** (daily gold at day start): one hero with each level adds **125**, **250**, **500**; two heroes, basic and expert (`example`), add **625** to the owner's income.
- **Learning** (`addExperience`): a gain of 1000 (`example`) adds **1050**, **1100**, **1150**; a gain of 1005 (`example`) adds floor(1055.25) = **1055**, floor(1105.5) = **1105**, floor(1155.75) = **1155**.
- **Mysticism** (daily spell points, `mana-and-experience.md` rule, maximum 30 = knowledge 3, `example`): from 10 → none **11**, basic **12**, advanced **13**, expert **14**; from 28 with expert → **30** (held at the maximum); from 30 with expert → **30**.
- **Intelligence** (`maxMana`): knowledge 3 (`example`) → none **30**, basic floor(37.5) = **37**, advanced **45**, expert **60**; knowledge 5 (`example`) → **50**, **62**, **75**, **100**.
- **Navigation** (sea total only; no boats): `MOVEMENT_POINTS_SEA` + `movementSea` total → none **1500**, basic **2250**, advanced **3000**, expert **3750** ([navigation](https://heroes.thelazy.net/index.php/Navigation)).
- **Necromancy**: below.

### Mechanic results in later stages

- **Leadership, Luck** (`morale.test.ts`, stage 2): an army with morale 0 (`example`) → **1**, **2**, **3**; with another +1 (`example`) at expert → **3** (held at +3).
- **Diplomacy** (`neutrals.test.ts`, stage 2): `neutralJoin` total **1**, **2**, **3** goes into the reaction rule of `neutral-creatures.md`. (`retreat.test.ts`, stage 5): a surrender price of 1000 (`example`) → **800**, **600**, **400**.
- **Wisdom** (`guild.test.ts`, stage 4): the highest learnable level → none **2**, basic **3**, advanced **4**, expert **5**; a level-5 spell is refused below expert.
- **The four schools** (`cost.test.ts`, stage 4): `schoolLevel` of the school → **1**, **2**, **3**; the spell's cost and effect are read from its row at that level.
- **Sorcery** (`spells.test.ts`, stage 4): spell damage 100 (`example`) → **105**, **110**, **115**.
- **Resistance** (stage 4): a unit's `magicResistance` total → **5**, **10**, **20**.
- **Offense** (`heroes.test.ts`, stage 5): base damage 100 (`example`), attack equal to defense → **110**, **120**, **130**; attack 4 above defense → expert ×(1 + 0.20 + 0.30) = **150**; defense 4 above attack, basic → ×1.10 × 0.90 = **99**.
- **Archery** (stage 5): ranged base damage 100 (`example`), attack equal to defense → **110**, **125**, **150**.
- **Armorer** (stage 5): physical damage 100 (`example`), attack equal to defense → **95**, **90**, **85**; spell damage 100 → **100**.
- **Artillery, Ballistics, First Aid, Tactics** (stage 5): the numbers of *Level meanings for later stages*; tactics expert against basic → the expert side gets **5** columns, the other none; equal levels → no tactics phase.
- **Eagle Eye** (stage 5): chance **40**, **50**, **60**; a level-3 spell seen with basic → never learned; with an artifact +15 (`example`) at expert → **75**.
- **Scholar** (`meeting.test.ts`, stage 7): spells up to level **2**, **3**, **4** cross; a spell above the learner's Wisdom limit does not.

### Offer cases

In `hero/skills.test.ts`, through `rollSkillOffers`. The RNG is replaced by a list of values (`example`); the expected offers follow from *Formula → Level-up offers* and the weights of `primary-skills.md`. Each case gives class, new level L, owned skills, `lastWisdomOffer` / `lastSchoolOffer`, the RNG values, then the expected offers, the values used and the counters after.

| Case | Class, L | Owned (level) | last W / S | RNG | Offers | Used | last W / S after |
|---|---|---|---|---|---|---|---|
| one upgrade and one new | `marshal`, 2 | leadership 1 | 0 / 0 | 0.0, 0.5 | leadership → 2, airMagic → 1 | 2 | 0 / 2 |
| Wisdom forced, might | `marshal`, 6 | leadership 1 | 0 / 4 | 0.3, … | leadership → 2, wisdom → 1 | 1 | 6 / 4 |
| Wisdom not yet due | `marshal`, 5 | leadership 1 | 0 / 4 | 0.3, 0.9 | leadership → 2, armorer → 1 | 2 | 0 / 4 |
| both forced, magic | `seer`, 3 | wisdom 1 | 0 / 0 | 0.5, … | wisdom → 2, waterMagic → 1 | 1 | 3 / 3 |
| school forced, might | `marshal`, 4 | leadership 2 | 0 / 0 | 0.0, 0.0 | leadership → 3, fireMagic → 1 | 2 | 0 / 4 |
| school met by chance earlier | `marshal`, 4 | leadership 2, airMagic 1 | 0 / 2 | 0.0, 0.0 | leadership → 3, pathfinding → 1 | 2 | 0 / 2 |
| 8 skills: only upgrades; Wisdom due but impossible | `marshal`, 12 | leadership 3, offense 1, armorer 2, archery 3, logistics 1, tactics 3, estates 3, ballistics 3 | 0 / 11 | 0.0, 0.0 | logistics → 2, offense → 2 | 2 | 0 / 11 |
| 8 skills all expert | `marshal`, 12 | the 8 above, each at 3 | 0 / 0 | — | none | 0 | 0 / 0 |
| one skill left | `marshal`, 12 | leadership, offense, archery, logistics, tactics, estates, ballistics, each 3; armorer 2 | 11 / 11 | 0.7 | armorer → 3 | 1 | 11 / 11 |
| nothing to upgrade | `marshal`, 2 | — | 0 / 0 | 0.0, 0.999 | pathfinding → 1, firstAid → 1 | 2 | 0 / 0 |
| 7 skills all expert: two new | `marshal`, 3 | leadership, offense, armorer, archery, logistics, tactics, estates, each 3 | 2 / 2 | 0.0, 0.0 | pathfinding → 1, scouting → 1 | 2 | 2 / 2 |
| owned raising skill never offered | `marshal`, 2 | necromancy 1, leadership 1 | 0 / 0 | 0.99, 0.0 | leadership → 2, pathfinding → 1 | 2 | 0 / 0 |
| owned weight-0 skill counts 1 | `hunter`, 2 | fireMagic 1, archery 1 | 0 / 0 | 0.95, 0.0 | fireMagic → 2, pathfinding → 1 | 2 | 0 / 2 |
| the same, other value | `hunter`, 2 | fireMagic 1, archery 1 | 0 / 0 | 0.88, 0.0 | archery → 2, pathfinding → 1 | 2 | 0 / 0 |

Pool sums behind these cases (derived from the weights of `primary-skills.md`): `marshal` with only leadership owned has a new pool of **94** (112 − 10 leadership − 8 navigation − 0 necromancy), so 0.5 gives r = 47, which falls in airMagic (cumulative 47 → 50); with nothing owned the new pool is **104** (112 − 8 navigation − 0 necromancy), and the left draw 0.0 gives r = 0, the first skill `pathfinding` (weight 4); the right draw leaves out `pathfinding`, the skill already in the offers, so its W = 104 − 4 = **100** and 0.999 gives r = floor(99.9) = **99**, which falls in the last skill `firstAid` (cumulative 98 → 100); the `hunter` upgrade pool is archery 8 + fireMagic 1 = **9**, so 0.95 gives r = 8 (fireMagic) and 0.88 gives r = 7 (archery); the `seer` school draw is fire 1 + air 2 + water 4 + earth 4 = **11**, so 0.5 gives r = 5 (water); the 8-skill upgrade pool is logistics 5 + offense 7 + armorer 5 = **17**.

Also:

- **Navigation never offered**: for each of the four classes, 10 000 rolls with a seeded RNG (`example`) from L = 2, once with no skill and once with seven other skills owned at basic (`example`): no offer is `navigation`.
- **Necromancy never offered**: the same 10 000 rolls never offer `necromancy`, neither new nor, when owned at basic (`example`), as an upgrade.
- **Distribution**: `marshal`, L = 2, only leadership owned, 10 000 rolls (`example`): the right offer is `ballistics` in 8 / 94 ≈ **8.5 %** and `fireMagic` in 1 / 94 ≈ **1.1 %** of the rolls, each within **±1 percentage point** (`example` tolerance); the left offer is always leadership.
- **Learning a skill**: an offer at level 3 sets the skill to expert; a ninth new skill is refused and the hero keeps 8; an owned expert skill stays at 3.

### Raising cases

Through `applyNecromancy`. The rule takes the raised creature's hit points H as an input. With the reference H = **6** ([skeleton](https://heroes.thelazy.net/index.php/Skeleton)) and a killed enemy army (`example`) of stack A: 30 creatures of 10 hit points, stack B: 12 creatures of 3 hit points, stack C: 1 creature of 200 hit points:

| Level | P | A | B | C | Raised |
|---|---|---|---|---|---|
| basic | 10 | floor(30 × 6 × 10 / 600) = 3 | floor(12 × 3 × 10 / 600) = 0 | floor(1 × 6 × 10 / 600) = 0 | **3** |
| advanced | 20 | 6 | floor(720 / 600) = 1 | 0 | **7** |
| expert | 30 | 9 | floor(1080 / 600) = 1 | 0 | **10** |
| expert with +120 (`example`), capped at 100 | 100 | 30 | 6 | 1 | **37** |

- The page's own numbers ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)): P = 50 (`example` level and bonus), 100 killed creatures of 6 hit points → **50**; 100 killed creatures of 1 hit point → **8**.
- No creature killed → **0**. A hero without the skill but with a `necromancyPercent` +10 artifact (`example`) → **0**.
- Placement: the army holds a stack of the raised creature → the count grows by the raised number; no such stack but a free slot → a new stack; no stack and no free slot → **0**, the army unchanged.
- Level at the battle's start: a hero with basic necromancy whose battle experience brings a level-up still raises with P = **10**.
- The implementation computes the same cases for `boneWarrior` with its own hit points H in the formula `floor(k × min(h, H) × P / (H × 100))` per stack.

## Sources

The study line of T-12 is `Secondary_skill`, the 28 skill pages and `Level_up`. Pages were opened as raw wiki text (`?action=raw`), 35 loads (the wiki answered several first requests with "too many requests"; those were repeated and are not counted):

- Secondary skill: https://heroes.thelazy.net/index.php/Secondary_skill
- Level_up: https://heroes.thelazy.net/index.php/Level_up — no page (empty answer). The offer rules were read from the overview, the Wisdom page and the school pages.
- Pathfinding: https://heroes.thelazy.net/index.php/Pathfinding
- Archery: https://heroes.thelazy.net/index.php/Archery
- Logistics: https://heroes.thelazy.net/index.php/Logistics
- Scouting: https://heroes.thelazy.net/index.php/Scouting
- Diplomacy: https://heroes.thelazy.net/index.php/Diplomacy
- Navigation: https://heroes.thelazy.net/index.php/Navigation
- Leadership: https://heroes.thelazy.net/index.php/Leadership
- Wisdom: https://heroes.thelazy.net/index.php/Wisdom
- Mysticism: https://heroes.thelazy.net/index.php/Mysticism
- Luck (the battle mechanic page, opened first): https://heroes.thelazy.net/index.php/Luck
- Luck (the skill): https://heroes.thelazy.net/index.php/Luck_%28secondary_skill%29
- Ballistics: https://heroes.thelazy.net/index.php/Ballistics
- Eagle Eye: https://heroes.thelazy.net/index.php/Eagle_Eye
- Necromancy: https://heroes.thelazy.net/index.php/Necromancy
- Estates: https://heroes.thelazy.net/index.php/Estates
- Fire Magic: https://heroes.thelazy.net/index.php/Fire_Magic
- Air Magic: https://heroes.thelazy.net/index.php/Air_Magic
- Water Magic: https://heroes.thelazy.net/index.php/Water_Magic
- Earth Magic: https://heroes.thelazy.net/index.php/Earth_Magic
- Scholar: https://heroes.thelazy.net/index.php/Scholar
- Tactics: https://heroes.thelazy.net/index.php/Tactics
- Artillery: https://heroes.thelazy.net/index.php/Artillery
- Learning: https://heroes.thelazy.net/index.php/Learning
- Offense: https://heroes.thelazy.net/index.php/Offense
- Armorer: https://heroes.thelazy.net/index.php/Armorer
- Intelligence: https://heroes.thelazy.net/index.php/Intelligence
- Sorcery: https://heroes.thelazy.net/index.php/Sorcery
- Resistance: https://heroes.thelazy.net/index.php/Resistance
- First Aid: https://heroes.thelazy.net/index.php/First_Aid
- Edge cases, beyond the Study line: the reference raised creature, https://heroes.thelazy.net/index.php/Skeleton (a redirect to https://heroes.thelazy.net/index.php/Skeleton_and_Skeleton_Warrior; its hit points also in `creature-balance.md`); the raising-the-dead combination artifact, for the rule's notes, https://heroes.thelazy.net/index.php/Cloak_of_the_Undead_King; the base sight radius, https://heroes.thelazy.net/index.php/Scouting_radius.
- Cited from the briefs of the implementation without a new load: https://heroes.thelazy.net/index.php/Spell_Point (base regeneration, `mana-and-experience.md`).
