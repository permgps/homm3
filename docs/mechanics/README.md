# Mechanic briefs

Every rule, formula and balance number of the game starts as a brief in this folder. A brief records how the reference game handles one topic, what we adopt, what we change and why, the formula, the `config.ts` keys, the content tables and the tests. Each number in it links to its wiki page. Code and tests take their numbers from the brief 1:1, and a brief is written before the code that relies on it.

Screens get a layout study first: how the reference screen is laid out by function, then our own design with the same function.

The table lists every item of the roadmap, one row each:

- **Brief**: file names relative to this folder, or `—` when the item needs no file of its own.
- **State**: `planned` (not researched yet), `researched` (the brief exists), `implemented` (its code landed and its stage gate passed), or `not needed` (the Note says why).
- **Study sources**: the wiki pages and documents to read first. These are starting points for the research, not a complete list.
- **UI studied**: the screens a layout study covers.

**Stages.** The briefs and some notes name the stage a rule was built in. A stage is the group of rows with the same first digit: 0 the core numbers (`T-0x`), 1 the hero, 2 creatures in battle, 3 towns, 4 magic, 5 battles of heroes and sieges, 6 factions and content, 7 the map, 8 the game against the computer, 9 pictures and sound. These are not the numbers of the roadmap in `PROJECT.md` §10. The rows from `T-110` on came later and have no stage.

`npm run check:mechanics` checks this table and the briefs of every row that is not `planned`. `-- --rows T-00,T-02` checks only the rows named, and `-- --final` also fails rows that are still `planned`.

| T-id | Topic | Brief | State | Note | Study sources | UI studied |
|---|---|---|---|---|---|---|
| T-00 | brief index | — | implemented | this index and `scripts/check-mechanics-index.mjs` | — | |
| T-01 | creature corridors | `creature-balance.md` | implemented | corridors in `config.ts` (`CREATURE_CORRIDORS`), tested by `balance.test.ts` | `Creatures`, `AI_Value`, `Fight_value`, creature pages by tier | |
| T-02 | prototype numbers | `core-numbers.md` | implemented | | `Damage`, `Defend`, `Experience`, `Movement`, `Neutral_creatures` / `Wandering_monsters` | |
| T-10 | bonus system | `bonus-system.md` | implemented | | VCMI `Bonus_System.md` (idea only) | |
| T-11 | primary skills, classes | `primary-skills.md` | implemented | | `Primary_skill`, `Hero_class`, `Level_up` | |
| T-12 | secondary skills | `secondary-skills.md` | implemented | | `Secondary_skill`, the 28 skill pages, `Level_up` | |
| T-13 | specialties | `specialties.md` | implemented | | `Specialty` | |
| T-14 | mana and experience | `mana-and-experience.md` | implemented | | `Spell_points`, `Experience` | |
| T-15 | artifacts (mechanics) | `artifacts.md` | implemented | | `Artifacts`, `Combination_artifacts`, `Artifact_slot` | |
| T-16 | hero screen | `hero-screen.md` | implemented | | reference hero screen by function | hero screen with split dialog, dismiss confirmation and the disassemble action of a combination artifact; level-up dialog |
| T-20 | ability library | `creature-abilities.md` | implemented | rule code: stage 2 in battle/bonus abilities tests; spell, enemy-hero, machine and wall abilities in stages 4–5 (P-13) | `Creature_abilities`, `Creatures`, every SoD creature page | |
| T-21 | two-hex creatures | `two-hex-creatures.md` | implemented | | VCMI `Battlefield.md`, `Two-hex_creatures` | |
| T-22 | morale and luck | `morale-luck.md` | implemented | | `Morale`, `Luck` | |
| T-23 | upgrades | `upgrade.md` | implemented | code in stage 3 after the town model (P-1) | `Upgrade` | |
| T-24 | neutral stacks | `neutral-creatures.md` | implemented | | `Neutral_creatures` / `Wandering_monsters`, `Diplomacy`; encounter / join dialog by function | neutral encounter dialog with its reactions |
| T-30 | town model, building tree | `town-buildings.md` | implemented | | `Town`, `Town_screen`, SoD faction building trees | |
| T-31 | halls, forts, income | `town-hall-fort.md` | implemented | | `Village_Hall`, `Town_Hall`, `City_Hall`, `Capitol`, `Fort`, `Citadel`, `Castle_(building)` | |
| T-32 | recruitment, weekly growth | `creature-growth.md` | implemented | | `Creature_growth`, `Recruit` | |
| T-33 | marketplace, silo | `marketplace.md` | implemented | | `Marketplace`, `Trading_post`, `Resource_Silo` | |
| T-34 | tavern | `tavern.md` | implemented | | `Tavern`, `Hero` | |
| T-35 | mage guild | `mage-guild.md` | implemented | stage-3 part: guild buildings and full mana; spell roll and learning: stage 4 | `Mage_Guild`, `Wisdom` | |
| T-36 | blacksmith | `blacksmith.md` | implemented | | `Blacksmith`, `War_machines` | |
| T-37 | garrison, visiting hero | `garrison.md` | implemented | | `Town_screen` (garrison) | |
| T-38 | town screen | `town-screen.md` | implemented | | reference town and hall screens by function | town screen, building screen and building card, recruit dialog (also for map dwellings), marketplace, tavern, mage guild, blacksmith, garrison rows, stack-upgrade card |
| T-40 | spell book | `spell-book.md` | implemented | | `Spell_book`, `Spells`, `Magic_school`; spell book screen and targeting by function | spell book; battle cast button and spell targeting, creature cast button; adventure-spell targeting and the town-portal town list |
| T-41 | battle spells | `battle-spells.md`, `battle-spells-air.md`, `battle-spells-fire.md`, `battle-spells-earth.md`, `battle-spells-water.md` | implemented | wall-damaging spells: stage 5 | `List_of_spells` (SoD) and every spell page, `Spell_damage`, `Magic_resistance` | |
| T-42 | adventure spells | `adventure-spells.md` | implemented | | the pages of those spells | |
| T-43 | creature spells | — | not needed | covered by `creature-abilities.md` (spellcaster parameters) and `battle-spells.md` (effects) | — | |
| T-50 | heroes in battle | `battle-heroes.md` | implemented | | `Battle`, `Tactics`, the skill pages | |
| T-51 | retreat, surrender | `retreat-surrender.md` | implemented | | `Retreat`, `Surrender` | |
| T-52 | war machines | `war-machines.md` | implemented | | `War_machines` | |
| T-53 | siege (minimal) | `siege.md` | implemented | | `Siege`, `Ballistics`, `Town_walls` | |
| T-54 | battle AI, tactics of auto-battle | `battle-ai.md` | implemented | | VCMI `AI.md` (ideas), skill and spell pages as needed | |
| T-55 | battle interface | `battle-interface.md` | implemented | | reference battle screen by function | battle panel and queue, stack card with active effects, hero card, retreat and surrender confirmations, tactics phase, siege view and catapult targeting |
| T-60 | faction `order` | `creature-balance.md` | implemented | line-up, numbers and buildings by the method of `creature-balance.md` (corridors, cost per AI value, tier growth, faction strength); special building `knightsCourt` by the cost rule of `town-buildings.md` | — | |
| T-61 | faction `forest` | `creature-balance.md` | implemented | line-up, numbers and buildings by the method of `creature-balance.md` (corridors, cost per AI value, tier growth, faction strength); special building `springOfLuck` by the cost rule of `town-buildings.md` | — | |
| T-62 | heroes | `specialties.md` | implemented | 16 heroes by the rules of `specialties.md` (specialty kinds), `primary-skills.md` (classes) and `tavern.md` (starting armies, the pool) | — | |
| T-63 | artifacts (content) | `artifacts.md` | implemented | 36 artifacts and one combination inside the value corridors of `artifacts.md` (class corridor, value per bonus type) | — | |
| T-64 | neutrals | `neutral-creatures.md` | implemented | nine neutral stacks by the corridors of `creature-balance.md` (neutral section) and the rules of `neutral-creatures.md` | — | |
| T-70 | hero meeting, exchange | `hero-meeting.md` | implemented | | `Hero_meeting` / `Trade` screen | hero exchange screen |
| T-71 | visitable objects | `map-objects.md` | implemented | | pages of the 16 objects (`Adventure_Map_objects`); visit-choice dialogs and object info by function | visit-choice dialog (arena, tree of knowledge, witch hut) and the object information card |
| T-72 | map dwellings | `creature-dwellings.md` | implemented | | `Creature_generator` | |
| T-73 | map artifacts | `map-artifacts.md` | implemented | | `Artifacts`, treasure chest page | |
| T-74 | map generator | `map-generator.md` | implemented | | VCMI `RMG_Description.md` | |
| T-80 | main menu and session screens | `session-screens.md` | implemented | | main menu, new-scenario setup, save/load, scenario-end and victory/defeat screens by function | main menu, new-game setup, game summary and townless warning, saves list |
| T-81 | new-game setup, difficulty | `difficulty.md` | implemented | | `Difficulty` | |
| T-82 | adventure AI | `adventure-ai.md` | implemented | | VCMI `AI.md` (ideas) | |
| T-83 | victory and defeat | `victory-loss.md` | implemented | | `Victory_conditions`, `Loss_conditions` | |
| T-84 | saves | — | not needed | no HoMM3 mechanic beyond the autosave convention; the saves-list layout study is in `session-screens.md` | — | |
| T-85 | kingdom overview | `kingdom-overview.md` | implemented | | reference kingdom overview screen by function | kingdom overview |
| T-90 | creatures in battle | `visual-study.md` | implemented | note row — covered by `visual-study.md`; creatures rendered from models of their own, machines and mounted heroes by `scripts/paint-battlefield.mjs` | reference creature animations, adventure-map and town animation by function | creature animations, adventure-map and town animation, portraits, icons |
| T-91 | portraits | `visual-study.md` | implemented | note row — covered by `visual-study.md`; painted pictures packed by `scripts/pack-art.mjs` | as T-90 |  |
| T-92 | town | `visual-study.md` | implemented | note row — covered by `visual-study.md`; art by `scripts/paint-town.mjs` | as T-90 |  |
| T-93 | icons | `visual-study.md` | implemented | note row — covered by `visual-study.md`; art: painted pictures packed by `scripts/pack-art.mjs` (`icons/painted`: spell, skill, artifact, war-machine, map-object and town icons), also the primary-skill, artifact-slot and specialty marks and the resource icons | as T-90 |  |
| T-94 | adventure map | `visual-study.md` | implemented | note row — covered by `visual-study.md`; art by `scripts/paint-heroes.mjs` and `scripts/paint-map-objects.mjs` (the heroes' battlefield figures are painted `battlehero_*` frames) | as T-90 |  |
| T-95 | spell effects | `visual-study.md` | implemented | note row — covered by `visual-study.md`; effects in `src/render/effects/spellEffects.ts` | as T-90 |  |
| T-96 | sound | `visual-study.md` | implemented | note row — covered by `visual-study.md`; the CC0 files listed in `CREDITS.md` | as T-90 |  |
| T-110 | surround: rule | `surround.md` | implemented | our own rule, a departure from the damage formula; numbers checked by the balance bench | `Combat`, `Damage` | |
| T-111 | surround: display | `surround.md` | implemented | the forecast line, the outlined stacks and the battle log | `Combat`, `Damage` | |
| T-112 | captivity: rule | `captivity.md` | implemented | our own rule, a departure from the end of a battle; numbers checked by the balance bench | `Combat`, `Tavern`, `Prison` | |
| T-113 | captivity: computer player | `captivity.md` | implemented | ransom, service and the worth of a town that holds a captive | `Combat`, `Tavern`, `Prison` | |
| T-114 | captivity: screens | `captivity.md`, `kingdom-overview.md` | implemented | the captives of the tavern, the rows and cards of the kingdom overview, the result line and the window of messages | `Tavern`, `Prison` | |
| T-115 | errands: rule | `errands.md` | implemented | our own rule, the nearest is a quest of the seer's hut; the numbers checked by the balance bench | `Seer's Hut`, `Tavern`, `Hero` | |
| T-116 | errands: content | `errands.md` | implemented | ten errands and two chains of our own, kinds of reward as in the seer's hut | `Seer's Hut` | |
| T-117 | errands: computer player | `errands.md` | implemented | idle heroes only; the offer worth most per day | — | |
| T-118 | errands: screens | `errands.md`, `kingdom-overview.md` | implemented | the errands of the tavern, the absent hero in the list and the overview, the window of returns | — | |
| T-120 | rank titles: rule | `rank-titles.md` | implemented | our own rule, a departure from the levels of a hero; sixteen titles of our own; the numbers checked by the balance bench | `Hero`, `Experience` | |
| T-121 | rank titles: screen and computer player | `rank-titles.md` | implemented | the second step of the level-up window, the hero screen and the cards of another player's hero; a weight for every title | — | |
| T-122 | experience of stacks: rule | `stack-experience.md` | implemented | our own rule, a departure from armies whose creatures are all alike; in force are the gain, the average of a merge and the one place that makes stacks, the ranks are replaced by the levels of `creature-growth-paths.md` | `Experience`, `Necromancy` | |
| T-123 | experience of stacks: display | `stack-experience.md` | implemented | level and sign of the stage on every picture of a stack, its card, the question before a merge that costs an increase, the result window; the stars of the first version are gone | — | |
| T-124 | bonds of heroes | `hero-bonds.md` | implemented | our own rule, a departure from heroes without ties; ten pairs, their effects, scenes and the line of the hero screen | `Hero`, `Scholar`, `Luck` | |
| T-125 | challenges: goals | `challenges.md` | implemented | five goals for the human, a time limit, the hunted ruler, the parts of the combination on the map; the reference has such goals on drawn maps only | `Victory_and_Loss_Conditions`, `Artifact`, `Random_Map` | |
| T-126 | challenges: score and screens | `victory-loss.md`, `challenges.md` | implemented | the reference's score without the Grail, three medals of ours, best results on the device; the choice of goal and limit, the goal panel, warnings, the summary | `Score` | |
| T-130 | banner: rule | `battle-banner.md` | implemented | our own rule, a departure from an army led alike wherever it stands; the numbers checked by the balance bench | `Primary_skill`, `Morale`, `Tactics`, `Unicorn_and_War_Unicorn`, `Damage` | |
| T-131 | banner: display and computer player | `battle-banner.md` | implemented | the flag, the outline of the radius, the line of the forecast, the fall; the computer hands the banner over and values the enemy bearer | — | |
| T-132 | relief: rule | `battle-relief.md` | implemented | our own rule, a departure from a field whose free hexes are all alike; the numbers checked by the balance bench | `Combat`, `Damage`, `Native_terrain`, `Terrain` | |
| T-133 | relief: display and computer player | `battle-relief.md`, `battle-ai.md` | implemented | painted hexes, the window of a hex, the line of the forecast; shooters placed on relief, ties and the way around a swamp | — | |
| T-134 | upgrade fork: data | `upgrade-variants.md` | implemented | the first form of the choice, four creatures with a second upgrade; replaced by the directions of `creature-growth-paths.md` | `List_of_creatures`, `Town` | |
| T-135 | upgrade fork: pictures and screens | `upgrade-variants.md` | implemented | as T-134; the comparison in numbers went on into the advancement window | `List_of_creatures`, `Town` | |
| T-140 | regions: model | `war-of-lands.md` | implemented | a mode of our own, a departure from a walked map: twelve regions from the seed, each an ordinary town; a graph equal to its half turn | `Town`, `Mine` | |
| T-141 | regions: turn | `war-of-lands.md` | implemented | a turn is a week with a gathering and a campaign; the attack of the campaign is T-142 | `Hero`, `Victory_and_Loss_Conditions` | |
| T-142 | regions: battle and capture | `war-of-lands.md` | implemented | the ordinary battle for a town on the land of its region; the victor comes in, a departure from a hero that stays before the gates | `Town`, `Combat` | |
| T-143 | regions: computer player | `war-of-lands.md` | implemented | our own judgement by value and strength; it reads only what the borders show; checked by the balance bench | — | |
| T-144 | regions: screen | `war-of-lands.md` | implemented | our own screen: one picture of the regions that fits a phone, a card with the actions | — | |
| T-145 | regions: game and saves | `war-of-lands.md` | implemented | the mode on the new-game screen, saves of both phases and of a battle, news and summary | — | |
| T-160 | steps by speed | `battle-zones.md` | implemented | a departure from hexes equal to the speed; a table; the order of turns and the hero's day keep the speed | `Speed`, `Combat` | |
| T-161 | zones of control | `battle-zones.md` | implemented | our own rule, a departure from a field where a stack walks past its enemies | `Combat`, `Flying`, `Quicksand`, `Teleport` | |
| T-162 | showing zones, the way of a move and «Ход» | `battle-zones.md` | implemented | hatched zones, hexes where a move ends, the way, an enemy's reach, both numbers on the cards | — | |
| T-163 | steps and zones: computer player | `battle-zones.md`, `battle-ai.md` | implemented | the walk with its stops, cover, the step back, no stalemate, the placement | — | |
| T-164 | steps and zones: balance | `battle-zones.md` | implemented | checked by the balance bench; full shots reach 4 hexes by the decision of the user | — | |
| T-165 | queries of a strike: types, places, forecast | `battle-interface.md` | implemented | what a stack can strike with, from where and with what result, asked of the core without changing the state | — | |
| T-166 | aiming a strike: mouse | `battle-interface.md` | implemented | the side of the pointer chooses the place; one click strikes | — | |
| T-167 | aiming a strike: touch | `battle-interface.md` | implemented | the first touch aims, markers choose the place, the second touch strikes; a small field comes closer | — | |
| T-168 | aiming a strike: kind of strike | `battle-interface.md` | implemented | the row «Чем бить» with a reason on every kind that is refused | — | |
| T-169 | aiming a strike: display | `battle-interface.md` | implemented | the ghost, the arrow, everyone hit, the forecast window clear of all that is aimed at | — | |
| T-170 | breath along a line: rule | `line-breath.md` | implemented | our own rule, a departure from a breath that goes with every blow | — | |
| T-171 | breath along a line: elements | `line-breath.md` | implemented | acid, cold and burning ground, and what removes them | — | |
| T-172 | breath along a line: aiming | `line-breath.md` | implemented | by its direction alone, by pointer or marker | — | |
| T-173 | breath along a line: computer player, picture, sound | `line-breath.md` | implemented | rated as a blow; stacks do not stand in one line before a breather | — | |
| T-174 | breath along a line: balance | `line-breath.md` | implemented | checked by the balance bench and by duels | — | |
| T-175 | monsters on the map: guards of mines | `map-generator.md`, `neutral-creatures.md` | implemented | every mine has a guard; it comes back to a mine of nobody | — | |
| T-176 | monsters on the map: new stacks every week | `map-generator.md`, `neutral-creatures.md` | implemented | a fixed number a week with a limit for the map, stronger with time and distance | — | |
| T-177 | monsters on the map: display and price of battles | `map-generator.md`, `neutral-creatures.md` | implemented | checked by the balance bench; how much is met on the map is a setting | — | |
| T-180 | growth of stacks: levels | `creature-growth-paths.md` | implemented | our own rule, a departure from two forms of a creature that never grow: levels 1 to 30, limits of the stages, lines, paths, traits, the carrying over of older saves | — | |
| T-181 | growth of stacks: advancement | `creature-growth-paths.md` | implemented | advancing in an own town by level, dwelling upgrade and gold; two directions at every stage; only base creatures are hired | — | |
| T-182 | growth of stacks: replenishment | `creature-growth-paths.md` | implemented | base creatures join an advanced stack while its average experience stays above the least of the stage | — | |
| T-183 | growth of stacks: Authority | `creature-growth-paths.md` | implemented | the weight of advanced stacks against the Authority of a hero; what does not fit stays in the garrison | — | |
| T-184 | growth of stacks: computer player | `creature-growth-paths.md`, `adventure-ai.md` | implemented | the computer player gathers experience in separate stacks, builds the upgrade a stack needs, leads heroes home to advance, spreads and replenishes advanced stacks; also in the regions mode | — | |
| T-185 | growth of stacks: pace and balance | `creature-growth-paths.md`, `neutral-creatures.md` | implemented | the pace and the balance of growth checked by the balance bench; the limits that are not met are accepted by the user with their figures | — | |
| T-186 | growth of stacks: creatures of the stages | `creature-growth-paths.md` | implemented | the lines, stages, directions and traits of the present creatures as data | — | |
| T-187 | growth of stacks: creatures of the stages | `creature-growth-paths.md`, `creature-balance.md` | implemented | 98 creatures of 14 lines with two directions at three stages, the value of an inherited trait by duels, raising the fallen as an action, casts by the computer's creatures | — | |
| T-188 | building in the town | `town-screen.md`, `town-buildings.md` | implemented | three upgrades of every dwelling that open the stages of growth and hire nothing; one name through all stages; the count of waiting stacks | — | |
| T-189 | building in the town | `town-screen.md`, `town-buildings.md` | implemented | the building screen: a row per creature level with its four steps, the other buildings by groups, a state on every building, a count that jumps to what can be built | reference hall screen by function | |
| T-190 | building in the town | `town-screen.md`, `town-buildings.md` | implemented | the advancement window with a card per direction, a part of a stack by Authority, the tree of a line, the marks of ready stacks, Authority before every confirmation | — | |
| T-191 | creature models | `visual-study.md` | implemented | a figure of its own for every one of the 111 creatures: painted from our description, modelled, rigged and rendered for the project | — | |
| T-192 | creature models | `visual-study.md` | implemented | the lines of the Order | — | |
| T-193 | creature models | `visual-study.md` | implemented | the lines of the Forest | — | |
| T-194 | creature models | `visual-study.md` | implemented | the neutrals and the summoned spirits | — | |
| T-195 | creature models | `visual-study.md` | implemented | movements with marked frames, the walk by the ground covered, loading by the participants of a battle | — | |
| T-196 | creature models | `visual-study.md` | implemented | small stances for the map, loaded for the packs that stand on it | — | |
| T-197 | creature models | `visual-study.md` | implemented | a portrait of its own for every creature; the former figures are gone; limits of size held by a test | — | |
| T-199 | battle and growth: final acceptance | `battle-zones.md` | implemented | all limits of balance measured on the finished version, met and not met | — | |
