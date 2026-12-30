[← Architecture](architecture.md) · [Back to README](../README.md) · [Assets →](assets.md)

# Game Rules

How mechanics are implemented, what the rules of each area are, and how to add a new one. Every rule started as a brief in [`docs/mechanics/`](mechanics/README.md) (index: [`README.md`](mechanics/README.md)): the brief records how the classic game does the thing, what we adopt, what we change and why, the formula, the `config.ts` keys, the content tables and the tests. The sections below describe the rules in our own words and link the briefs that hold the numbers and their sources; the headline values are collected in [PROJECT.md](../PROJECT.md) §7.

## Rules are commands

A rule is a function in a core module (`src/game/adventure/`, `src/game/battle/`, `src/game/hero/`, `src/game/town/`, `src/game/magic/`, `src/game/session/`, …) that:

1. takes `GameState` or `World` (and ids/arguments),
2. mutates the state deterministically,
3. returns the module's events describing what happened — or, when it can refuse, a `CommandOutcome`: `{ ok: true; events }` or `{ ok: false; reason }`, with the refusal decided before anything changes.

The shell never calls these functions directly. Each rule has a `Command` variant (the data types live in `src/game/core/commands.ts`), and `dispatch` in `src/game/commands.ts` validates the command, calls the rule and refreshes derived caches:

```typescript
export type Command =
  | { type: "planRoute"; heroId: number; target: Point }
  | { type: "moveStep"; heroId: number }
  | { type: "build"; townId: number; building: string }
  | { type: "recruit"; townId: number; creature: string; count: number; to: "garrison" | "visiting" }
  | { type: "battleAction"; action: BattleAction }
  | { type: "endTurn" }
  // …

const result = dispatch(world, { type: "moveStep", heroId });
// { ok: true, events: [{ type: "heroMoved", … }, { type: "pickup", … }] }
// or { ok: false, reason: "noMp" } — nothing changed
```

Each module owns its event union and its presenter: `AdventureEvent`, `BattleEvent`, `HeroEvent`, `TownEvent`, `MagicEvent`, `SessionEvent`, `LandsEvent`, each presented by `src/app/presenters/<module>.ts` with an exhaustive handler map (battle events are played by `src/app/battle/session.ts` through `BATTLE_HANDLERS`). `GameEvent` is the union of them, and event `type` names are unique across modules. Normal refusals are values: `"noPath"`, `"noMp"`, `"invalid"`, `"battleState"`, `"illegal"`, `"resources"` (not enough of a resource), `"rule"` (a game rule forbids it), `"pendingChoice"` (a hero has an unresolved choice), `"tooEarly"` (the day from which it is allowed has not come), `"placeTaken"` (the town's visiting place is taken), `"heroLimit"` (the player has the most heroes already), `"ransomForbidden"` (the captive's holder forbids the ransom), `"wounded"` (a wounded hero goes on no errand), at a stack in a town `"wrongTown"`, `"level"`, `"building"`, `"gold"`, `"lastStage"`, `"noExperience"`, `"noCreatures"`, `"authority"` (too heavy for the hero; `most` is the number that fits) and `"garrisonRest"` (nothing is put to those who stayed in a garrison), in the regions mode `"wrongPhase"` (the command belongs to the other phase of the turn), `"noWay"` (no way leads there through own regions), `"regionFull"` (the region has no place for the hero), `"notNeighbour"` (the target does not border the hero's region) and `"alreadyAttacked"` (the hero has attacked this turn), and `"gameOver"` (the game has ended: every command is refused). `throw` is reserved for broken invariants (`No hero ${id}`).

## Adding a rule: checklist

| Step | Where |
|------|-------|
| 1. Research how the classic game does it; write a mechanic brief and list it in the index | `docs/mechanics/<topic>.md`, `docs/mechanics/README.md`; sources in `PROJECT.md` §9; check with `npm run check:mechanics` |
| 2. Add balance numbers / definitions, taken from the brief | `src/game/config.ts`, `src/game/content/` |
| 3. Extend state types if needed (JSON only); bump `SAVE_VERSION` and add a migration + test | `src/game/core/types.ts`, `src/game/save.ts` |
| 4. Write the rule and its events in the right module (or a new module with its `CORE_DEPS` row) | `src/game/<module>/` |
| 5. Add the `Command` variant and its validated `dispatch` case | `src/game/core/commands.ts`, `src/game/commands.ts` |
| 6. Tests: normal case, caps, rounding, edge cases, refusal, same seed → same result | `src/game/<module>/*.test.ts`, `src/game/commands.test.ts` |
| 7. Text for the player | `src/i18n/ru.ts` |
| 8. Present the events (the compiler asks for a handler for every new event) | `src/app/presenters/<module>.ts`, `src/app/battle/session.ts` |
| 9. Show it: sprites, panels, a touch path for every action and a hotkey's button | `src/render/sprites.ts`, `src/ui/*`, [Controls](controls.md) |
| 10. Check it in the browser on desktop and phone | [Testing](testing.md) |

## Movement and roads

A step costs what the terrain being left costs; a diagonal step costs √2 times that, rounded down. Water cannot be crossed. A road tile followed by a road tile costs the road kind's flat price instead (dirt, gravel, cobblestone; the generator lays cobblestone near towns and dirt elsewhere). A hero's daily movement points come from the slowest creature in its army, and bonuses (logistics, stables, artifacts) are added as percentages or points. Pathfinding lowers terrain penalties, scouting widens the sight radius, fog hides what no hero or town has seen, and a monster's zone of control forces the route around it or into a fight. Briefs: [core-numbers](mechanics/core-numbers.md), [secondary-skills](mechanics/secondary-skills.md).

## Damage

A stack deals count × a roll between its minimum and maximum damage. Attack above the target's defense adds a share per point (up to a cap), defense above the attacker's attack removes a smaller share per point (up to a cap). A shooter deals half damage in melee and when it shoots farther than `LONG_SHOT_DISTANCE` hexes, which is little more than a quarter of the field, unless it has the ability against that; defending raises a stack's defense until its next turn. Other own stacks beside the target add to a melee strike (see [Surround](#surround)), the relief of the field changes some shots and strikes (see [Battlefield relief](#battlefield-relief)), and the banner raises attack and defense around its bearer (see [The banner](#the-banner)). All characteristics are read as bonus totals, never from the creature or hero directly. Briefs: [core-numbers](mechanics/core-numbers.md), [bonus-system](mechanics/bonus-system.md).

## Surround

A melee strike deals more damage for every other living stack that fights for the attacker's side beside the target: a share per stack (`SURROUND_DAMAGE_STEP`), counted for a limited number of stacks (`SURROUND_MAX_ALLIES`) and added to the other increases, not multiplied with them. Summoned stacks and copies count, war machines do not; a subjugated stack helps the side it fights for now. A shot, a retaliation, a war machine's strike and a strike on the attacker's own side get nothing. Both blows of a double strike and every target of a strike on several are counted on their own, on the field as it is at that moment; nothing is stored. While a strike is aimed, the forecast names the percent and every helping stack is outlined; the battle log names the percent of the strike made. The computer player counts it when it chooses a target. Brief: [surround](mechanics/surround.md).

## Steps and zones in battle

How far a stack goes in one turn of a battle is read from its speed with every bonus by the table `BATTLE_STEPS_BY_SPEED`: 0, 1 and 2 hexes at that speed, 3 at 3 and 4, 4 at 5 and 6, 5 from 7 to 9, 6 from 10 to 12, 7 from 13 on. The order of turns and the hero's daily movement go on reading the speed itself. Haste and slowing change the speed, and the steps follow. The cards show both numbers, «Скорость» and «Ход».

The hexes beside a creature stack are its zone. A stack that enters the zone of an enemy ends its move there; one that starts its turn in such a zone may make a single step, in any direction. A strike after the entry or after the step is allowed; a turn won by good morale is a new turn, to which the rule applies again. A flyer passes over zones, but it too has one hex when it starts in one. War machines and stacks that cannot act hold no zone; a subjugated stack holds one for the side it fights for now. "Strike and return" and the teleport spell do not notice zones, and neither does the placement before the battle. The rule is the same in the field, in a siege and for neutral stacks. The computer player walks by these rules, covers its shooters with the zones of other stacks, steps back with a shooter in melee when that is worth more than a strike, and goes forward when it has no shooter to wait for. On your turn the field shows the zones, the hexes where a move is cut short and the way to the hex aimed at; a trap the enemy has hidden is not shown by any of it. Brief: [battle-zones](mechanics/battle-zones.md).

## Choosing a strike

A stack may have several kinds of strike: a blow in melee, a shot, a [breath along a line](#breath-along-a-line), a spell of its own. The player chooses what with, whom and from where. Every kind is a record of `STRIKE_TYPES` (`src/game/battle/strikes.ts`), so a new one is a record with its handler. By default a stack shoots when it can shoot, else it strikes in melee; a shooter that could shoot may be told to fight in melee. The chosen kind holds until the stack has acted or its turn has ended, also through a spell of the hero and the passing of the banner, and never goes over to the next turn. A kind that cannot be used now stays in view with its reason: an enemy beside the shooter, no shots, breaths or spells left, nobody to reach, a stack under foreign control.

A blow may be made from every hex beside the target that the stack can reach, so the player chooses the side, and with it the zone, the relief and the banner the stack strikes from. A shot is made from where the stack stands, a breath by its direction. An enemy that cannot be struck says why: the stack is held, the zone of an enemy stops it on the way, there is no room, or it is too far.

The forecast covers the whole action, both blows of a double strike included: the damage and the losses of the target, its answer, everyone else hit, own stacks too, the named causes that change the damage and the enemies in whose zone the stack will stand. Luck and what abilities do by chance are left out, and a trap the enemy has hidden is not betrayed. `strikeOptions`, `strikePlaces` and `strikePreview` answer these questions without changing the state; legality, the strike itself and the computer player go through the same handlers, so what is offered and what is allowed cannot differ. How the aim is shown and operated is told in [Controls](controls.md#battle). Brief: [battle-interface](mechanics/battle-interface.md#strike-queries).

## Breath along a line

Some creatures (`lineBreath`: every creature of the serpents' line, the fire and the water spirit, and the lion of onslaught of stage II, whose trait stays with the stack when it goes on) may breathe instead of striking, from where they stand and with an enemy beside them too. The breath goes from the head in one of six directions over the number of hexes the ability names, until the edge, an obstacle, a standing wall or an intact gate, and hits every stack on the line once: enemies, own stacks and machines. At least one enemy must be on the line. Each target takes a share of the breather's ordinary damage by attack and defense, with a roll of its own; skills, spells and terms that belong to a blow or a shot do not act, and nobody strikes back. The supply is small and is not restored in the battle.

Acid lowers the defense of the stacks that live for a few rounds, cold slows them until the end of their next turn, fire leaves the hexes of the line burning until the breather's next turn: whoever enters or ends a turn there, of either side, is hurt once a turn. Creatures immune to a school or a spell of the element take nothing, vulnerable ones more; magic resistance does not act, since it is not a spell. Dispelling removes acid and cold, removing an obstacle removes the fire. A turn ends in one place, after its last action or when it is lost; waiting does not end it, and an extra action from morale belongs to the same turn. The computer player breathes when that is worth more than its best strike and avoids standing in one line before an enemy breather. The numbers are in `config.ts` (`BREATH_*`), the elements in `BREATH_ELEMENTS`. Brief: [line-breath](mechanics/line-breath.md).

## Battlefield relief

A field battle has two or three patches of two to four hexes with relief; the terrain says of which kinds (`BATTLE_RELIEF_KINDS`), and neither half of the field gets the better share. All these hexes are passable. A shot at a stack in a forest deals less damage; a shot from a hill deals more, and a melee strike at a stack on a hill less; entering a swamp hex costs two points of the move, except for flyers and for creatures at home on swamps, and a stack with a point too few may still enter one neighbouring swamp hex as its whole move. The changes multiply the damage in the same place as a wall or a long range; spells are not affected. A large creature counts the hex of its head. A siege has no relief, a town without fortifications does. The forecast names each change, a long press or a right click on a hex says what it does, and the marked hexes of a move count the swamp. The computer player puts its shooters on relief in the tactics phase, prefers the better of equal hexes and goes around a swamp unless that costs a turn. The numbers are in `BATTLE_RELIEF` (`src/game/content/battleRelief.ts`). Brief: [battle-relief](mechanics/battle-relief.md).

## The banner

A side led by a hero has a banner, carried by one of its creature stacks: at first the strongest. Own stacks within `BANNER_RADIUS` hexes of the bearer, the bearer included, have `BANNER_ATTACK` and `BANNER_DEFENSE`; far from it there is no penalty. Until the side's first action of the fight, and while its stacks are placed, the banner can be handed to another own stack without spending a turn. When the bearer dies the banner falls for the rest of the battle: morale changes by `BANNER_FALL_MORALE` for both sides, and the battle goes on. Machines and summoned stacks never carry it; neutrals have none. A subjugated bearer gives its bonus to nobody. The forecast names the share of the damage that comes from the banners, and the strike uses the same computation. The computer player gives the banner to its sturdiest stack that does not shoot and prefers a blow at the enemy bearer when the choice is close. Brief: [battle-banner](mechanics/battle-banner.md).

## Bonus system

Every modifier of a hero or a stack is a bonus record: type, value, mode, source, duration and an optional limiter. `bonus` collects what applies (skills, artifacts, specialties, spells, creature abilities, buildings, objects, rank titles, levels of stacks, bonds of heroes, the banner of a side), adds it up and keeps the source of every part for the breakdown shown on the hero screen. Timed bonuses end by rounds, days or events. Brief: [bonus-system](mechanics/bonus-system.md).

## Experience and levels

A hero gains experience from battles (one point per hit point of the creatures it destroyed, extra for a defeated hero or a captured town), from some objects, from chests, from errands and, for a pupil, from a meeting with its mentor. Levels follow a growing table; a level-up rolls a primary skill by the hero class's chances and offers secondary skills, among which the player chooses; until it chooses, the hero's other commands and its owner's end of turn are refused. At levels 5 and 10, after the skill of that level, the hero also picks one of two titles of its class, for good: sixteen titles, two per class and level, each a small permanent bonus to the hero or its army (`RANK_TITLES`). The title that waits is not stored but read from the hero's level and titles, so a hero of an older save is offered what it missed. Command: `chooseRank`. The mana pool is ten points per point of knowledge and is restored every day. Briefs: [mana-and-experience](mechanics/mana-and-experience.md), [primary-skills](mechanics/primary-skills.md), [core-numbers](mechanics/core-numbers.md), [rank-titles](mechanics/rank-titles.md).

## Levels and stages of stacks

A stack that wins battles grows. Every living stack of the winning side that came from a hero's army or a garrison gets experience: 20, or 40 when the enemy's army was at least as strong at the start, nothing when it was below a quarter of the winner's; neutral armies, summoned stacks and copies get none. Experience gives a level from 1 to 30: 30 points are level 10, 80 are level 20, 150 are level 30, with equal steps between. At the levels 5, 15 and 25 a stack gains +1 attack and +1 defense, at 30 +1 morale; the creatures without morale get nothing from the last.

A creature stands in a line: the base creature is stage 0, and at each later stage there is one creature a direction, onslaught or fortitude. The stage limits the experience of a stack to 30, 80, 150 or 230 points, and what is won beyond is lost; a stack at its limit is ready for the next stage. The table of stages and the directions are data (`STAGES`, `DIRECTIONS` in `src/game/content/stages.ts`), so a further stage or direction is a row and its creatures. Every line of both factions has both directions at all three stages, so there are eight ways to its last stage. A stack of a later stage remembers the creatures it was (`ArmySlot.path`) and keeps the trait of each of them; the same trait twice does not add up, the stronger value acts. What such a trait is worth stands in `TRAIT_VALUE_PERCENT`, and `stackAiValue(creature, path)` is the value of one creature with its path that the strength of armies, the battle AI and the wandering packs count with.

Experience is an average: when stacks are merged it is weighted by their numbers and rounded down, so recruits thin it out; a split, an exchange, an errand or a surrender keep it. Only stacks of the same creature with the same path merge.

**Advancement** (`advanceStack`, `advanceCheck` in `town/advance.ts`). A stack at the limit of its stage, in a garrison or with a hero in a town of its faction where the building of that stage stands, becomes one of the creatures of the next stage: the whole stack or a part of it. Each creature costs a share of the gold price of the base creature of its line: 50 % for stage I, 75 % for II and 100 % for III, rounded up (`stagePrice`); it is paid in gold alone, and what the new creature itself is worth does not enter. The experience stays, the path grows by the creature it was. Only base creatures are hired, by the player and by the computer. When Authority takes only a part of a stack, the screen offers that part: a `splitStack` into a free place and an `advanceStack` of it, both checked before the first.

**Replenishment** (`replenishStack`, `replenishCheck` in `town/replenish.ts`). Base creatures of the line, from the stock of the town or from an own base stack standing in it, join an advanced stack at its present stage. Each of them costs the prices of all the stages the stack has passed, added up, and one from the stock the price of its hire as well. The upgrades of all those stages must stand in the town. An own base stack may be used up, but a hero's last stack gives all of its creatures but one. The experience is shared, and the stack may not fall below the least of its stage: that reserve bounds the number, `most`. The refusal `"noExperience"` means that there is no reserve yet.

**Authority** (`hero/authority.ts`). A creature of stage I or later weighs: its level gives 1, 2, 3, 6, 8, 17 or 50, times the number of its stage; base creatures and those of no faction weigh nothing. The advanced stacks of a hero's army may weigh together as much as its Authority, 60 + 45 × level + 2 × level² by the level of the hero. The limit is asked wherever stacks come to a hero: an advancement, a replenishment, a move, a swap (of both heroes), an entry into a garrison, a joining pack. What does not fit whole is offered in part: the refusal `"authority"` carries `most`, and `moveStack` takes a `count`. An army that is past its limit already, as an old save may hold, stays as it is and may only grow lighter. A garrison has no limit; a test that reads the sources lists every place where an army is written. A wandering stack has the least experience of its stage. The screens ask `transferAuthority`, `swapAuthority` and `weightAfter` for what a move would leave before it is confirmed. The cheat command `cheatGrantStackExperience` adds experience as a battle does, never above the limit of the stage, and works only in a game made with cheats. Stacks are created and merged in one place, `src/game/core/army.ts`, and a test that reads the sources refuses any other. Before a player's command costs a stack an increase or its readiness, the screens ask: `levelLosses` tells what a command would cost. Briefs: [creature-growth-paths](mechanics/creature-growth-paths.md), [stack-experience](mechanics/stack-experience.md).

## Primary and secondary skills

The four primary skills (attack, defense, spell power, knowledge) come from the class, level-ups, artifacts, objects, errands and a meeting of kin. The 28 secondary skills have three degrees; a hero holds at most eight, and each degree replaces the lower one's bonuses. Some skills are guaranteed in offers by level and class. Briefs: [primary-skills](mechanics/primary-skills.md), [secondary-skills](mechanics/secondary-skills.md).

## Hero specialties

Each hero has one specialty of six kinds: a creature line (stronger and faster per hero level step), a resource (daily income), a skill (a bonus per level), a spell (stronger per level), speed or a war machine. A specialty is converted into ordinary bonuses. Brief: [specialties](mechanics/specialties.md).

## Artifacts

A hero wears artifacts in 19 slots and carries the rest in an unlimited backpack. Artifacts carry bonuses; a combination artifact assembles by itself when its last part is equipped and is taken apart by a command that returns the parts to the backpack. A war machine occupies its slot. Artifacts move between two adjacent own heroes, are kept when a hero loses a battle and go to the winner. Brief: [artifacts](mechanics/artifacts.md).

## Morale and luck

Each stack has morale and luck from −3 to +3, summed from its sources. Good morale gives a chance of an extra action right after an action; bad morale a chance of losing the turn. Luck gives a chance of double damage. A mixed army of several factions and undead lower morale; a fallen banner lowers its own side's and raises the enemy's. Brief: [morale-luck](mechanics/morale-luck.md).

## Creature abilities and two-hex creatures

An ability is a data definition with parameters (51 of them: ranged attack, flight, double shot or strike, no retaliation, regeneration, life drain, immunities, auras, charge, breath, breath along a line, …); rules branch on the ability id, never on a creature id. Raising the fallen (`reviveAlly`) is an action of the creature that has it: the whole turn, once a battle, for one own stack, also one that fell whole while its place is free; what is raised stays after the battle. A creature may occupy two hexes: the head moves and attacks, the tail follows, obstacles and the battlefield edge are checked for both, and an attack from behind turns the creature. Briefs: [creature-abilities](mechanics/creature-abilities.md), [two-hex-creatures](mechanics/two-hex-creatures.md).

## Creature tiers, growth and upgrades

Every faction has seven tiers, each with a base creature and two creatures at each of the stages I, II and III, one a direction; tier decides the corridor of stats and the cost, and the weekly growth falls from 14 at the first tier to 1 at the seventh. A dwelling hires the base creature of its tier; its upgrades I, II and III open the advancement of its stacks to those stages ([Levels and stages of stacks](#levels-and-stages-of-stacks)) and change neither the growth nor what is hired. A creature of one direction never becomes that of the other. The specialist of the basic creature strengthens every form. A creature of stage II is worth about 1.25 of stage I of its direction, one of stage III 1.2 of stage II, and the two directions of a stage differ by 8 % at most. Content is kept inside corridors and a faction-strength tolerance so that a new faction is comparable with the existing ones. Briefs: [creature-balance](mechanics/creature-balance.md), [creature-growth](mechanics/creature-growth.md), [creature-growth-paths](mechanics/creature-growth-paths.md); the rules before it are kept in [upgrade](mechanics/upgrade.md) and [upgrade-variants](mechanics/upgrade-variants.md).

## Town buildings, halls and forts

A town orders one building per day when its requirements and cost are met; some buildings replace a lower step of their chain. Halls pay gold every day (the capitol is limited to one per player); the fort chain adds walls for sieges and a growth bonus; dwellings let the town recruit a tier, each has three upgrades, one for a stage of growth, growth buildings add to the weekly stock, special buildings give bonuses to heroes or defenders. Garrison and the visiting hero are two armies of one town, swapped by a command. A hero that enters the garrison takes the stacks waiting there in their order, as far as places and Authority reach; the rest stays in the garrison, defends beside the hero in the places its army leaves free, can be fetched by either hero, takes nothing in, and is lost whole with the town. The upgrades are made from the table of stages: I costs the reference price and needs the dwelling, II costs one and a half of it and needs I and the citadel, III two and a quarter and needs II and the castle. `stacksWaiting` counts the player's stacks that are ready for an upgrade, in all garrisons and with the heroes on the map. The panorama shows the highest step of every chain (`shownBuildings`). Briefs: [town-buildings](mechanics/town-buildings.md), [town-hall-fort](mechanics/town-hall-fort.md), [garrison](mechanics/garrison.md).

## Marketplace and resource silo

A marketplace trades resources in whole lots; the rate improves with the number of marketplaces the player owns and depends on the classes of the two resources (gold, common, rare). A resource silo pays one unit of a resource daily from the next day start. Brief: [marketplace](mechanics/marketplace.md).

## Tavern and heroes

A tavern offers a fixed number of heroes from the pool (one of the owner's faction); hiring costs gold and is limited by the number of heroes a player may keep. A hero that left a battle by retreat or surrender, and a hero freed from captivity, waits in a place of its owner's tavern and is hired again as it left: after a retreat or captivity with one creature, after a surrender with its army. The week start redraws the places, but a hero that came back after its owner's turn on the day before stays through that redraw, so there is always a turn to hire it. A hero offered for nothing (an errand's reward) stays on offer until it is hired; only heroes that left a battle may push it out, and its player then gets the price of a hire. A dismissed hero leaves the game; the heroes of a defeated player return to the pool. Brief: [tavern](mechanics/tavern.md).

## Captivity

A hero beaten by a player without retreat or surrender is held in the winner's town nearest to the battle (in the very town when the battle was for it), with its level, skills and spells and without its army; its artifacts go to the winning hero, when one fought there. A victor with no town holds nobody: the beaten hero returns to the hero pool. Its former owner may ransom it, for 1000 gold and 400 more a level, into an own town with a tavern; the holder may forbid that, take the hero into service for the price of a hire after 14 days, or let it go, which raises the morale of its own heroes until the end of the week; after 28 days the hero escapes. A freed hero waits in its owner's tavern. A captive passes on with the town it is held in and is free when its former owner takes that town. Captives count neither for the defeat nor for the limit of heroes. Commands: `ransomHero`, `recruitCaptive`, `releaseCaptive`, `setRansomAllowed`. Brief: [captivity](mechanics/captivity.md).

## Errands

Every tavern of a player shows the same board of three errands, drawn anew each week. A hero standing in such a town, or leading its garrison, may be sent on one with its whole army: it is away for 2 to 5 days, defends nothing and cannot be called back, but it cannot die. On its return the outcome is rolled: the chance starts at 70, 50 or 30 % by difficulty, grows by 5 with every level above the first and by 15 when the hero has the class or a skill the errand names, and stays between 10 and 95 %. A success brings experience and the reward (gold, resources, creatures, an artifact, a point of a primary skill or a hero who can be hired for nothing); a failure brings nothing or, half of the time, a wound: 20 % less movement for 3 days, during which the hero goes on no errand. Two errands are chains of three steps with a larger reward at the end, one at a time and each once a game. Heroes away count for the defeat and for the limit of heroes. Command: `sendOnErrand`. Brief: [errands](mechanics/errands.md).

## Bonds of heroes

Ten pairs of heroes are bonded as kin, rivals, friends or mentor and pupil; every hero is in one or two pairs (`HERO_BONDS`). Rivals who stand against each other in battle both get +1 luck for that battle, every time. A pair of one owner that is together in a town at a day start, one visiting and one in the garrison, gains once a game: kin a point of knowledge each, friends a point of morale each until their next battle, a pupil 500 experience, rivals nothing. A captive taken by a hero it is bonded to, rivals apart, is ransomed for half the price. When a human's hero takes part, the two also say a line each: once before a battle and once in a town. Computer players get the effects by the same rules. Events: `bondScene`, `bondMet`. Brief: [hero-bonds](mechanics/hero-bonds.md).

## Hero meeting and exchange

Two own heroes standing next to each other meet at no movement cost; the exchange screen moves stacks and artifacts between them, merges equal stacks and splits a stack by a count. The last stack of a hero never goes whole to another army: at least one creature stays, and the refusal is `"rule"`, which the screens say in words. A part of it may go, and it may change places with another stack. When it is too heavy for the hero who would take it, the part that fits is offered as for any other. The same holds between a hero and the garrison of a town; a garrison without a hero may be emptied. Commands: `moveStack`, `splitArmyStack`, `transferArtifact`. Brief: [hero-meeting](mechanics/hero-meeting.md).

## Mage guild, spell book and spells

A guild has up to five levels; each level, when built, rolls its number of spells by the faction's weights. A visiting hero that has a spell book learns the spells its wisdom allows; a hero without a book may buy one. The spell book lists spells by school and by battle or map use; the cost in mana and the strength depend on spell power, the school's degree and artifacts. Casting needs a legal target (queried by pure functions), immunity and magic resistance are checked, and a hero casts one spell per round in battle. Briefs: [mage-guild](mechanics/mage-guild.md), [spell-book](mechanics/spell-book.md), [battle-spells](mechanics/battle-spells.md), [battle-spells-air](mechanics/battle-spells-air.md), [battle-spells-earth](mechanics/battle-spells-earth.md), [battle-spells-fire](mechanics/battle-spells-fire.md), [battle-spells-water](mechanics/battle-spells-water.md), [adventure-spells](mechanics/adventure-spells.md).

## Heroes in battle, tactics and battle AI

A hero's skills and artifacts reach its stacks through bonuses; a hero casts, may take the tactics phase before round 1 (placing stacks within a few edge columns, more with higher skill) and gives experience when defeated. The battle AI picks, in this order: in the tactics phase, hand the banner over, put shooters on relief and end the phase; then act with an uncontrolled war machine, leave a hopeless battle (surrender or retreat), hand the banner to a sturdier stack, cast when the spell's value is high enough, then move a creature by expected value, its own spells and the raising of the fallen among its choices. Quick battles use the same chooser. The stacks the computer moves for the player, in auto-battle and in a quick battle, follow the tactic of the settings: `guard` (the default: the stacks that do not shoot stand around the shooters where the enemy needs the most turns to get at one, until its shots run out, or no enemy comes nearer and the enemy's shots are worth more, or both sides only wait, for more than a round; then all go for the enemy until a tactic is chosen anew), `rush` (all go for the enemy) or `hunt` (fast and flying stacks go for the enemy's shooters, with or without own ones, the others guard).

The tactic is one setting for all stacks of the player. Chosen in the middle of a battle it is the same setting: it acts for all of them at once from the next decision, and stays for the battles after it. When `guard` is chosen, every stack that does not shoot comes back to the shooters, wherever it stands. A tactic chosen again, the same one too, begins anew, and so it does when auto-battle is switched on or the battle is loaded.

A stack that has lost its last creature stays lying where it fell until the battle is over. The body is only seen: its hexes are empty for every rule, so a stack may walk over it and stand on it. It goes when the stack is raised; a war machine, a copy and a sacrificed stack leave none ([visual-study](mechanics/visual-study.md#the-bodies-of-the-fallen)).

A battle is decided by its last blow, or by the end of its last round. While the screen still shows that blow no order is taken: no move or strike, no spell, no wait or defence, no auto-battle, banner, retreat or surrender, and the game is neither saved nor loaded. What only tells something can still be opened. Then the window of the result comes once, when the blow has ended and the options are closed.

Briefs: [battle-heroes](mechanics/battle-heroes.md), [battle-ai](mechanics/battle-ai.md).

## War machines and the blacksmith

Four machines (ballista, ammunition cart, first aid tent, catapult) stand on the edge column and act at their own place in the round; skills raise their shots or healing. The blacksmith of a town sells the machines its faction builds; a hero keeps a bought machine in its slot. Briefs: [war-machines](mechanics/war-machines.md), [blacksmith](mechanics/blacksmith.md).

## Retreat and surrender

During the fight phase (not in tactics, not when defending a town) a hero may leave. Retreat loses the army; the hero keeps level, skills and artifacts (parts of a challenge's combination fall on the map), goes to its player's tavern and is not held by the winner. Surrender is possible only against a hero, costs half the gold value of the surviving stacks (reduced by diplomacy) and keeps the army. Brief: [retreat-surrender](mechanics/retreat-surrender.md).

## Siege

A town with a fort is attacked on a field with wall segments, a gate and a tower; the fort chain decides how many parts there are and how tough. Catapult shots hit parts by chance and degrees of skill; shots from outside the walls at units behind an intact wall deal reduced damage; the tower shoots; the gate lets only defenders through while it stands. A siege field has no relief. A captured town gives experience. Brief: [siege](mechanics/siege.md).

## Neutral stacks

A wandering stack never moves, grows weekly, and when a hero comes it fights, offers to join free, offers to join for gold or leaves; the outcome comes from its disposition, the strength ratio, the hero's diplomacy and its own kind in the hero's army. The reaction is predicted for the player and rolled from the state's RNG.

At the start of every week but the first new stacks appear, at the default density of the map up to 16 on a map S, 40 on M and 72 on L, until the map holds 80, 200 or 370 (`spawnWeeklyPacks`): on free land at least 4 tiles from any town and from each other, not beside a hero, an object or another stack. They are the stronger the further from a town they stand and the later they come. Their tiles and creatures are drawn from the state's RNG after everything else of the week. The window of the week says that they came, and the card of a stack tells whether a victory brings the hero's stacks experience (`packExperience`). The regions mode has none of this. Brief: [neutral-creatures](mechanics/neutral-creatures.md).

## Map objects, external dwellings and map artifacts

Sixteen object types are visited by a hero under a visit rule (once per hero, once per week, always, once ever) and have an effect: resources, experience, a level, a primary skill, a skill, a spell, mana, movement, morale, luck or a freed hero. A choice an object needs waits as `Hero.pendingVisit` until a command answers it. External dwellings hold a weekly stock a hero recruits through the same dialog as a town. Artifacts lie on the map under guards and in chests. Briefs: [map-objects](mechanics/map-objects.md), [creature-dwellings](mechanics/creature-dwellings.md), [map-artifacts](mechanics/map-artifacts.md).

## Map generator and difficulty

The generator lays out zones (starting, intermediate, central) on a map of the chosen size, joins them by guarded passages, fills each by value with mines, piles, chests, objects, dwellings and artifacts, guards them by value and checks that every important object can be reached. Every town, a player's or a neutral one, has a sawmill and an ore pit in its sight, at most 430 movement points from its gate. Every mine has a guard beside its entrance: weak at a player's town (a total of about 900, creature levels 1 and 2), stronger at a neutral town and in the richer zones. It always fights, no mine is taken past it, and it closes no town. An ownerless mine whose guard was beaten gets one again at a week's start (`renewMineGuards`), an owned one never; the land around a town is dry. The player chooses how much is met on the map, on a scale of five levels (`MAP_DENSITY`, kept in `SessionState.density`): treasure groups at half, one, two, three or four times one per 64 land tiles, with the new stacks of a week and their limit in the same order. The default is the third. `applyDensity` thins out or fills up the finished map from a random stream of its own, so towns, mines and their guards, roads, ground, promised objects and starting heroes are the same at every level of a seed; what it adds closes no way and leaves the roads free of battles.

A game has two to four players and one of five difficulty levels, which set the starting resources and the computer players' income and behavior. Briefs: [map-generator](mechanics/map-generator.md), [difficulty](mechanics/difficulty.md).

## Adventure AI

A computer player uses the same commands as a human. For each hero it scores goals (defend a town, capture a town, attack a hero, capture a mine or dwelling, pick artifacts and piles, visit objects, fight stacks, for the experience of its own ones or for the way, explore) by value divided by travel time; a hero that guards a threatened town leaves it only for a sure victory of the same day, over a rival's hero or a town (`aiSally`); towns build by a priority order, recruit and hire; its stacks grow (`ai/growth.ts`, `ai/growthWalk.ts`): recruits stay out of a stack within `AI_CLOSE_EXP` points of its limit, the upgrade of a dwelling is built only for such a stack and after the dwellings and the buildings of income, a hero with a ready stack goes to a town where it can advance unless a capture is near or its town would be left open, shooters go to onslaught and slow melee stacks beside them to fortitude, and the advanced stacks go to the strongest hero in the town within its Authority and are replenished by at most `AI_REPLENISH_LEVELS` levels a turn; it ransoms its better heroes from captivity and takes captives into service; it sends heroes with nothing better to do on errands; level-ups are answered by a skill priority, titles by a weight that grows when the title suits the hero. Its choices use a seeded RNG derived from the game seed, day, player and command count, so one game replays identically. Brief: [adventure-ai](mechanics/adventure-ai.md).

## Victory and defeat

Players take turns in a fixed order and a day starts once after the last one. A player with neither heroes nor towns is defeated; a player with heroes but no town has seven days to take one. The last player standing wins, and the human's defeat ends the game at once. After the end every command is refused with `"gameOver"`. Brief: [victory-loss](mechanics/victory-loss.md).

The human may play for another goal, chosen with the new game, and against a time limit of 56, 84 or 112 days by map size (S, M, L): hold more than half of the towns for seven day starts in a row, assemble one combination artifact on one hero, gather 50 000, 100 000 or 150 000 gold by map size, or take the starting hero of any opponent in battle. A limit ends the game as a defeat when its days have passed without the goal. The ordinary victory («Последний правитель» is the goal that asks for nothing else) stays under every goal; computer players have no other. A hunted hero that others beat, or that is off the map for seven day starts, gives way to the strongest of its player. The goal of the combination puts its three parts under guard outside the starting zones, and a part whose carrier leaves the map falls near where it stood. `SessionState.challenge` holds the goal, `SessionState.outcome` how the game ended, `challengeProgress` what the screens show. Brief: [challenges](mechanics/challenges.md).

## The war of lands

A separate mode, on trial: a map of twelve regions for two players instead of a walked one. `newLandsGame(setup)` builds it from the seed; `GameState.lands` holds the regions, the phase, the number of the turn and the heroes that have attacked, and is null in an ordinary game. A seat without a chosen hero gets one of its faction drawn from the seed, never the hero of the other seat. Every region is an ordinary town with a terrain and 2 to 4 neighbours, heroes stand at its gates or lead its garrison, so towns, taverns, captivity, errands and titles work as in an ordinary game. The map is equal to its half turn, so the starts are equal; neutral regions are better fortified and guarded towards the middle.

A turn is a week in two phases. In the gathering a player builds, hires, trades, sends heroes on errands and moves them between its own regions joined by its own regions, at any distance (`moveHeroToRegion`), and two heroes of one region hand over stacks and artifacts; `beginCampaign` ends it, and from then on those commands are refused with `"wrongPhase"`. In the campaign each hero may attack one neighbouring region (`attackRegion`): a siege or a field battle for its town by the ordinary rules, on that region's land; an empty region is taken without a battle, and the victor stands in what it took (`regionTaken`). A defending hero without a stack is beaten and captured without a battle when no garrison stack stands beside it; with one, the region is fought for as usual. A player knows its own regions and their neighbours, nothing but name and shape of the others (`regionView`); the computer player reads the same view. When both have ended their turns, `startNewDay(state, 7)` passes the week: seven days of income and spell points (one day of both for a hero that comes back from an errand in it), one growth, and for every region a share of the mines by its terrain. All eight heroes of a player count in the limit, garrison ones too.

Holding every region wins at once; under the goal «Земли короны» holding more than half of them at two turn starts in a row wins too. There is no time limit. The score counts seven days for every turn. Brief: [war-of-lands](mechanics/war-of-lands.md).

## Score and medals

A won game has a score, rounded down: (200 − (days + 10) ÷ (towns + 5), plus 25 when every opponent is out) × the difficulty multiplier 0.8 / 1 / 1.3 / 1.6 / 2; days are the number the calendar shows, towns those the human holds at the end. 120 points earn a bronze medal, 200 a silver one, 260 a gold one; a lost game has no score. `gameScore` and `medalOf` (`src/game/session/score.ts`) compute them. The best result of each goal and map size stays on the device, apart from the saves. Brief: [victory-loss](mechanics/victory-loss.md#score).

## Constraints

- No `Math.random()`, `Date.now()` or browser APIs in `src/game`; use `createRng(seed)` or an RNG state stored in `GameState`.
- No magic numbers in rules: numbers go to `config.ts`, definition tables to `content/`.
- No class instances, functions, `Map`/`Set` or caches in `GameState`; everything the game waits for (a level-up choice, a title, a visit choice, a neutral reaction) is part of the state or follows from it.
- No player-facing text in rules: the core speaks in ids; Russian strings live in `src/i18n/ru.ts`. Identifiers and comments in English.
- A rule branches on ability ids, effect kinds, building kinds and bonus types, never on a content id.

## Copyright boundary

Mechanics may follow HoMM3; content must be original. Never add names of factions, heroes, creatures, artifacts, spells or places from the original, its texts, maps, faction line-ups or data tables, and never port code from decompilations or VCMI config. Briefs cite the wiki by link and describe mechanics in our own words. Full rules: [PROJECT.md](../PROJECT.md) §2.

## Numbers

The source of truth is `src/game/config.ts` and `src/game/content/`; the headline values by area are in [PROJECT.md](../PROJECT.md) §7 and the full tables in the briefs of [`docs/mechanics/`](mechanics/README.md).

## See Also

- [Architecture](architecture.md) — layers, modules and data flow
- [Controls](controls.md) — how every screen is operated
- [Testing](testing.md) — test patterns for rules
