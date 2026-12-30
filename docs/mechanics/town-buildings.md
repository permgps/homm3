# Town buildings: the building tree, its costs and the one-building-a-day rule

> Roadmap stage 3 · T-30, T-188 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes the building tree of a town: which generic buildings exist, what each costs and requires, how the dwellings of the seven tiers depend on each other and what they cost, what a growth building costs, which buildings a town starts with, and that a town builds at most one building a day. It is built in stage 3 (`content/buildings.ts` `TOWN_BUILDINGS`, `FactionDef.buildings` and `startingBuildings`, `town/buildings.ts` `canBuild` and `activeBuildings`, the command `build`); the special buildings `knightsCourt` and `springOfLuck` are added in stage 6, and their cost rule is recorded here now. Incomes and the fort chain's growth shares are in `town-hall-fort.md`; the growth formula is in `creature-growth.md`; the tavern, marketplace, mage guild, blacksmith and garrison rules have briefs of their own. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **One hall screen, one tree per town kind.** Every town kind of the reference game has the same generic buildings (halls, fortifications, tavern, marketplace, resource silo, blacksmith, mage guild) plus seven creature dwellings, each with an upgrade, and a few buildings of its own ([common buildings](https://heroes.thelazy.net/index.php/Buildings_common_to_all_towns), [town](https://heroes.thelazy.net/index.php/Town)). A building can be ordered only when every building it requires stands and the kingdom has the resources; the building appears at once and its benefit applies at once ([manual, hall screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)).
- **One building a day.** A town can have only **1** building ordered per day ([manual, hall screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)). The limit is per town and per day: the next day the town may build again.
- **Generic buildings.** Their costs are the same in every town kind; the halls and fortifications form chains in which each step needs the one below:
  - halls: the village hall stands in every town from the start and costs nothing; the town hall costs **2500** gold and needs the village hall and the tavern; the city hall costs **5000** gold and needs the town hall, the blacksmith, the mage guild and the marketplace; the capitol costs **10000** gold and needs the city hall and the castle-level fortification ([halls table](https://heroes.thelazy.net/index.php/Template:Halls));
  - fortifications: the fort costs **5000** gold, **20** wood and **20** ore and needs the village hall; the citadel costs **2500** gold and **5** ore and needs the fort; the castle costs **5000** gold, **10** wood and **10** ore and needs the citadel ([fortifications table](https://heroes.thelazy.net/index.php/Template:Fortifications));
  - tavern: **500** gold and **5** wood, no requirement beyond the village hall ([tavern](https://heroes.thelazy.net/index.php/Tavern));
  - marketplace: **500** gold and **5** wood, no requirement ([marketplace](https://heroes.thelazy.net/index.php/Marketplace));
  - resource silo: **5000** gold and **5** ore, needs the marketplace; it yields resources every day, which ones depending on the town kind ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo));
  - blacksmith: **1000** gold and **5** wood, no requirement ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith));
  - mage guild: level 1 costs **2000** gold, **5** wood and **5** ore and needs the village hall; each higher level needs the level below and costs **1000** gold, **5** wood, **5** ore and **4**, **6**, **8** or **10** of each of mercury, sulfur, crystal and gems for levels 2, 3, 4 and 5 ([mage guild table](https://heroes.thelazy.net/index.php/Template:Mage_Guilds)). Most town kinds go up to level 5; two stop at level 3 and the knights' town at level 4 (the later edition adds two more town kinds that stop at level 4) ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
  - The sums agree with the per-town totals of the wiki: generic buildings **37000** gold, **45** wood, **40** ore in both trees below ([knights' town](https://heroes.thelazy.net/index.php/Castle), [woodland town](https://heroes.thelazy.net/index.php/Rampart)).
- **Dwellings.** Each dwelling and its upgrade have their own cost; the tier-1 dwelling needs the fort ([fortifications](https://heroes.thelazy.net/index.php/Fortifications): the fort is required by every dwelling), an upgraded dwelling needs its basic dwelling, and a higher dwelling needs one or two lower dwellings and sometimes a generic building (blacksmith, a mage guild level). The costs of all dwellings of the nine town kinds are in the nine dwelling tables linked under *Dwelling cost medians*.
- **Growth buildings** (the wiki calls them horde buildings). A town-kind building that raises the weekly growth of one dwelling's creatures, basic and upgraded alike. Ten of the eleven in the reference edition cost **1000** gold, one **2000** gold, and each needs the basic dwelling it serves ([horde buildings](https://heroes.thelazy.net/index.php/Horde_building), [griffin growth building](https://heroes.thelazy.net/index.php/Griffin_Bastion), [dwarf growth building](https://heroes.thelazy.net/index.php/Miners%27_Guild)). How much they add is in `creature-growth.md`.
- **Special buildings.** Each town kind has a few buildings of its own; some are upgrades of a generic building. Two that matter here: the knights' town has a tavern upgrade that raises the morale of the town's defenders in a siege, **500** gold and **5** wood, needing the tavern ([knights' siege-morale building](https://heroes.thelazy.net/index.php/Brotherhood_of_the_Sword)); the woodland town has a pond upgrade that raises the defending hero's luck, **1500** gold and **10** crystal, needing the pond ([woodland siege-luck building](https://heroes.thelazy.net/index.php/Fountain_of_Fortune)). The knights' town also has a stable, **2000** gold and **10** wood, needing its tier-4 dwelling, which its tier-6 dwelling requires ([stable](https://heroes.thelazy.net/index.php/Stables)).
- **Starting town.** On a generated map a player's starting town has the village hall, the tavern, the tier-1 dwelling and almost always the fort, sometimes also the tier-2 dwelling; a neutral town has the same without the tavern and sometimes without the fort ([random map](https://heroes.thelazy.net/index.php/Random_Map)).

## Edge cases

- **A lower dwelling that needs a higher one.** In the knights' town the tier-3 dwelling needs the tier-4 dwelling; the wiki notes this is the only such case ([knights' town, commentary](https://heroes.thelazy.net/index.php/Castle); [manual, its dwellings](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_85)). We keep it in the `order` tree, which takes that shape 1:1.
- **Requirement on a replaced building.** A requirement is met by a building that stands in the town's built list, even when a later step of its chain has replaced it (the capitol still counts as "has the city hall"). `activeBuildings` drops replaced buildings only for their effects (`town-hall-fort.md`).
- **Building twice.** A building already built cannot be ordered again; a building whose chain step is above it (the fort when the citadel stands) is also already built.
- **Missing row.** A building id that is not a row of the town's faction (for example `mageGuild5` in an `order` town) is refused.
- **The day limit and a captured town.** The pages read do not say what happens when a town that built today changes owner the same day (not covered). Ours: the flag belongs to the town and is cleared at the next day start whoever owns it (`our value`).
- **Manual against the tables.** The first-release manual gives the woodland tier-1 dwelling **10** wood ([manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_105)), the wiki's table **5** ([woodland dwellings](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings)), and the town page's dwelling wood total **45** agrees with the table ([woodland town](https://heroes.thelazy.net/index.php/Rampart)). Costs are taken from the tables; requirements, which the tables lack, from the manual pages.

## Reference edition vs later edition

- Several dwelling costs differ in the later edition: three dwellings of the magic town are cheaper in gold and its top upgrade costs **20000** instead of **25000** gold ([magic town dwellings](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings)); the undead town's tier-3 upgrade and tier-5 dwellings need fewer rare resources ([undead town dwellings](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings)); the demon town's tier-2 and tier-3 upgrades need **4** instead of **5** of a rare resource ([demon town dwellings](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings)); the elemental town's tier-7 dwelling costs **15000** gold and **20** mercury instead of **10000** and **10** ([elemental town dwellings](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings)); the barbarian town's tier-6 crystal moves from the dwelling to its upgrade ([barbarian town dwellings](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings)). The medians below use the reference values only.
- The later edition adds three town kinds ([town](https://heroes.thelazy.net/index.php/Town)); they are not in the medians.
- The stable of the knights' town gives **300** movement points in the later edition instead of **400** ([stable](https://heroes.thelazy.net/index.php/Stables)); the stable is not in our tree.
- Generic building costs and requirements, the one-building-a-day rule and the starting buildings: no known differences on the pages read.

## What we adopt

Boundary: the generic buildings with their costs and requirements, the dependency pattern of dwellings and growth buildings, the per-tier dwelling costs of the reference game, the one-building-a-day rule and the starting buildings are game rules and numbers adopted as facts. No text, picture or proper name of the reference game is copied: reference town kinds and buildings are named only in this brief's body text and wiki links, and our faction ids, building ids and Russian working names are our own.

- **Each faction takes its shape from one reference tree**:
  - `order` «Орден Зари» takes the tree of the knights' town ([knights' town](https://heroes.thelazy.net/index.php/Castle)): it is the reference's human, knightly town, its native terrain is grass ([knights' town](https://heroes.thelazy.net/index.php/Castle)), and its guild stops at level 4, exactly the user's maximum for `order`. Its silo yields wood and ore like ours ([resource silo](https://heroes.thelazy.net/index.php/Resource_Silo)).
  - `forest` «Лесной союз» takes the tree of the woodland town ([woodland town](https://heroes.thelazy.net/index.php/Rampart)): its line-up is beasts, nature spirits and druid heroes, closest to the user's "beasts, spirits and druids", and its guild goes to level 5, the user's maximum for `forest`. The swamp town of the reference also matches the swamp home, but its guild stops at level 3 ([mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)) and its line-up is reptiles and beasts, so it was not chosen.
  - The two trees have the same generic buildings at the same costs and with the same requirements; they differ only in the guild maximum (4 and 5, `fixed by the user`) and in their dwellings and own buildings.
- **Generic buildings** 1:1 with their costs and requirements («Зависимости и стоимость общих построек — 1:1 с HoMM3 SoD», `fixed by the user` as the rule; the numbers are the wiki's).
- **Dwelling requirements** 1:1 from the chosen tree, adjusted only where the tree names a building we do not have (see *What we change and why*).
- **Dwelling costs** by the user's rule: each dwelling costs within ±10 % of the median cost of the reference dwellings of the same tier, basic and upgraded separately (`fixed by the user`: «жилищ — по стоимости жилищ того же уровня в HoMM3 (медиана ±10%)»). In stage 3 every dwelling costs exactly its median (`our value`: the centre of the band); stage 6 may move a cost inside the band.
- **The dwelling and its first upgrade keep the reference shape**: the cost by the rule above and the requirements of the chosen tree. Only the dwelling hires; what the upgrades do is ours (*What we change and why*).
- **Growth buildings** by the reference pattern: a growth building needs the basic dwelling of its tier and costs **1000** gold, the median of the eleven reference growth-building costs (derived: ten of the costs linked on [horde buildings](https://heroes.thelazy.net/index.php/Horde_building) are **1000**, one is **2000**, the median of the eleven is 1000). So `drillYard` (Order, tier-2 growth) needs `dwelling2`, and `sanctuaryOfGrowth` (Forest, tier-1 growth) needs `dwelling1`; both cost 1000 gold.
- **Resource silo** `resourceSilo` in both trees at the reference silo cost and requirement; what it yields is the user's: wood and ore for `order` «Склад руды и дерева» (`fixed by the user`: +1 ore and +1 wood a day) and gems for `forest` «Склад самоцветов» (`fixed by the user`: +1 gem a day).
- **One building per town per day**, cleared at the start of each new day (the first player's turn of the next day, when `endTurn` advances `state.day`).
- **Starting buildings** of both factions: `villageHall`, `fort`, `tavern`, `dwelling1` (the reference's player starting town without its "sometimes" tier-2 dwelling, see below).
- **Special buildings cost rule** (stage 6): a special building takes the cost and requirement of the reference special building with the same function in its faction's chosen tree. `knightsCourt` (siege morale, Order) takes those of the knights' siege-morale building: **500** gold and **5** wood, needs `tavern` ([knights' siege-morale building](https://heroes.thelazy.net/index.php/Brotherhood_of_the_Sword)). `springOfLuck` (siege luck, Forest) takes those of the woodland siege-luck building: **1500** gold and **10** crystal ([woodland siege-luck building](https://heroes.thelazy.net/index.php/Fountain_of_Fortune)); its requirement is set in *What we change and why*. Their effects are the user's, not the reference's.

## What we change and why

- **Three upgrades of every dwelling instead of one, and none of them hires** (`fixed by the user`). In the reference game the one upgrade of a dwelling sells the better creature at once ([town](https://heroes.thelazy.net/index.php/Town)). Ours lets the stacks of its line advance into stage I, II or III ([creature-growth-paths](creature-growth-paths.md)). An upgrade changes neither the weekly growth nor the stock nor a price; the dwelling hires the base creature whatever stands on it.
  - **Cost** (`fixed by the user`): upgrade I costs the reference median, as before; II costs it × 1.5 and III × 2.25, every resource rounded up by itself. The percents stand in `STAGES` (`dwellingCostPercent`), so a further stage is one row there.
  - **Requirements** (`fixed by the user`): I needs the dwelling and what the chosen tree asks; II needs I and the `citadel`; III needs II and the `castle`. The fortress is what holds a town with grown troops, and the castle comes late, so the last stage does too.
- **One place, one name** (`fixed by the user`). A dwelling bears one name of its own through all its stages, without a creature in it, and the stage is written after it: «Стрельбище», «Стрельбище · улучшение I». Under the name always stands the same line: «Существа 2 уровня · жилище» or «Существа 2 уровня · улучшение I». The names are ours: `order` Стрельбище, Казарма, Псарня, Стрелковая башня, Знамённый зал, Храм, Солнечный двор; `forest` Улей, Птичья вышка, Лёжка, Берлога, Каменный круг, Лунное урочище, Тихая заводь.
- **The card of an upgrade counts who waits for it** (`fixed by the user`): the stacks of the town's owner that belong to the line, stand one stage below and have the level the stage asks, in the garrisons of all its towns and with its heroes on the map. Gold, Authority and buildings are not asked; captives and heroes away on an errand are not counted.
- **The panorama shows one picture a dwelling**, that of its highest upgrade (`our value`); the same holds for the levels of the mage guild.
- **`order`: the stable is dropped, so `dwelling6` needs `dwelling4`.** The reference tier-6 dwelling needs the stable ([manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_86)), which needs the tier-4 dwelling ([stable](https://heroes.thelazy.net/index.php/Stables)). The stable is not one of our buildings, so the requirement moves to what the stable itself required.
- **`order`: the tier-3 growth building is replaced by `drillYard` at tier 2.** The reference knights' town boosts its tier-3 creatures ([griffin growth building](https://heroes.thelazy.net/index.php/Griffin_Bastion)); ours stands on tier 2 (`our value`). Cost and requirement follow the pattern above.
- **`forest`: the two growth buildings (tiers 2 and 5) are replaced by `sanctuaryOfGrowth` at tier 1.** The user's list gives Forest one growth building for tier 1; the reference woodland town has two ([horde buildings](https://heroes.thelazy.net/index.php/Horde_building)).
- **`forest`: the woodland pond and the treasury are not built.** They are not in the user's building list; `springOfLuck`, whose reference counterpart needs the pond, needs `villageHall` instead, which is what the pond itself needs ([manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_104)).
- **`order`: the shipyard, lighthouse and stable and the reference's other own buildings are not built.** They are not in the user's list.
- **Guild maxima** (`fixed by the user`). `order` keeps the chosen tree's levels 1–4 (its maximum already is 4); `forest` keeps 1–5 (its tree already has 5). No level is added or dropped, so no generic guild cost had to be borrowed.
- **No tier-2 dwelling at the start.** The reference gives a starting town the tier-2 dwelling only "sometimes" ([random map](https://heroes.thelazy.net/index.php/Random_Map)); we keep starts deterministic and equal for every player (`our value`).
- **Neutral towns start like players' towns** (with the tavern and the fort): the generator gives every generated town `built = startingBuildings`; the reference difference (no tavern, sometimes no fort) is recorded, not adopted.
- **The band is applied per resource with whole-number bounds** (`our value`): for a median `m` of a resource the allowed costs are `floor(m × 90 / 100)` … `ceil(m × 110 / 100)`, computed in integers; a resource whose median is 0 must cost 0. The user's rule names one band for a cost made of several resources; checking each resource separately is the only reading that keeps every resource near the reference.
- **Rare resources of special buildings stay 1:1** (`springOfLuck` costs crystal although the Forest silo yields gems): stage 6 may revisit it with the faction's creature costs.

### The advancement window

What the player sees when a stack is developed (`our value`; `src/app/town/advanceModel.ts`):

- **The stack now**, with its characteristics, and beside it one card for each direction: the name, the characteristics with a sign where one goes up or down, the trait in one phrase, the price, the weight of the stack before and after, and what the hero's army then weighs.
- **What waits further on each road**: the creatures of the later stages with their traits.
- **When Authority allows only a part of the stack**, the button offers that part, which is split off first; without a free slot it is refused.
- **A muted button says why.** Whether it is allowed, the price and the weights are answers of the core (`advanceCheck`, `weightAfter`); the window decides nothing.

No part of this brief was stopped. The study line's page `Town_screen` does not exist on the wiki (HTTP 404); the hall screen rules were read from the manual page linked above.

## Formula

```
canBuild(state, townId, building) -> BuildCheck:
    town = state.objects[townId], a town of the current player          // else refused
    def  = TOWN_BUILDINGS[town.faction][building]                       // refused if no such row
    building not in town.built                                          // else refused (already built)
    town has not built today                                            // else refused (one per day)
    every id in def.requires is in town.built                           // else refused (missing requirement)
    player's resources >= def.cost for every resource                   // else refused "resources"
build: pay def.cost; town.built.push(building); mark the town as built today; event buildingBuilt
newDay (each day start): clear every town's built-today mark            // BUILDINGS_PER_DAY = 1

activeBuildings(state, townId) = town.built without every id that is the `replaces` of another built id

chain(building) = hall | fort | guild | dwelling of the tier | the building alone
shownBuildings(state, townId) = of activeBuildings, the highest step of every chain

upgrade s of the dwelling of a tier, s = 1 … last row of STAGES:             // id dwelling<tier>Upgrade<s>
    cost[r]  = ceil(DWELLING_COST[tier].upgraded[r] * STAGES[s].dwellingCostPercent / 100)
    requires = s = 1: the tree's extra requirements, dwelling<tier>
               else:  dwelling<tier>Upgrade<s-1>, STAGES[s].requires
    effects  = [advancement { tier, stage: s }]

stacksWaiting(state, townId, tier, stage) = number of stacks of town.owner
    in the garrisons of its towns and the armies of its heroes in state.heroes  // no captives, no absent heroes
    whose creature is of town.faction and tier, of stage `stage - 1`, with stackLevel(exp) >= STAGES[stage].level

dwellingCostBand(tier, upgraded, resource):
    m = DWELLING_COST_MEDIAN[tier][upgraded][resource]                   // table below, 0 when absent
    return [floor(m * 90 / 100), ceil(m * (100 + DWELLING_COST_TOLERANCE_PERCENT) / 100)]   // integer arithmetic
```

## config.ts keys

| Key | Value | Kind |
|---|---|---|
| `BUILDINGS_PER_DAY` | **1** | reference number ([manual, hall screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)) |
| `DWELLING_COST_TOLERANCE_PERCENT` | 10 | `fixed by the user`; read by the balance test of the dwelling costs |

The effect `advancement { tier, stage }` of an upgrade of a dwelling lets the stacks of its tier advance into that stage ([creature-growth-paths](creature-growth-paths.md)); nothing is hired from it. The percents and requirements of upgrades II and III are fields of `STAGES` (`src/game/content/stages.ts`): `dwellingCostPercent` 100, 150, 225 and `requires` none, `citadel`, `castle`.

Costs, requirements and effects are content rows of `TOWN_BUILDINGS`, not config keys. The prototype key `TOWN_INCOME` is superseded by the halls' `income` rows (`town-hall-fort.md`).

## Content tables

### Dwelling cost medians

Inputs: the dwelling tables of the nine reference town kinds, reference-edition values — [d1] knights, [d2] woodland, [d3] magic, [d4] demon, [d5] undead, [d6] dungeon, [d7] barbarian, [d8] swamp, [d9] elemental. Derivation: for each tier, basic and upgraded separately, and each resource, the nine values (0 where a dwelling does not use the resource) are sorted and the fifth is the median. The band is the integer rule of *What we change and why*. Resources not listed have median 0 and band 0–0.

| Dwelling | Sorted inputs [d1]–[d9] (gold; other resources) | Median (derived) | Band (`our value` rule on `fixed by the user` ±10 %) |
|---|---|---|---|
| tier 1 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 200, 300, 300, 300, 400, 400, 400, 500, 500; wood 0, 5, 5, 5, 5, 5, 5, 10, 10; ore 0, 0, 0, 5, 5, 5, 5, 5, 10 | 400 gold, 5 wood, 5 ore | gold 360–440, wood 4–6, ore 4–6 |
| tier 1 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000 ×9; wood 0, 0, 0, 0, 5, 5, 5, 5, 10; ore 0 ×6, 5, 5, 5 | 1000 gold, 5 wood | gold 900–1100, wood 4–6 |
| tier 2 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000 ×8, 1500; wood 0 ×5, 5, 5, 5, 10; ore 0, 0, 0, 5, 5, 5, 5, 5, 10 | 1000 gold, 5 ore | gold 900–1100, ore 4–6 |
| tier 2 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000 ×6, 1500 ×3; wood 0, 0, 0, 2, 5, 5, 5, 5, 5; ore 0 ×5, 5 ×4; mercury 0 ×7, 2, 5; sulfur, crystal, gems 0 ×8, 2 | 1000 gold, 5 wood | gold 900–1100, wood 4–6 |
| tier 3 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000 ×4, 1500 ×4, 2000; wood 0, 0, 1, 5, 5, 5, 5, 10, 10; ore 0, 0, 0, 1, 5, 5, 5, 5, 5; mercury, sulfur 0 ×7, 1, 2; crystal, gems 0 ×8, 1 | 1500 gold, 5 wood, 5 ore | gold 1350–1650, wood 4–6, ore 4–6 |
| tier 3 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000 ×4, 1500 ×3, 2000 ×2; wood 0 ×5, 1, 2, 5, 10; ore 0 ×4, 1, 2, 5, 5, 5; mercury 0 ×4, 1, 2, 5, 5, 5; sulfur 0 ×6, 1, 2, 5; crystal, gems 0 ×8, 1 | 1500 gold, 1 ore, 1 mercury | gold 1350–1650, ore 0–2, mercury 0–2 |
| tier 4 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 2000 ×8, 2500; wood 0, 0, 5 ×6, 20; ore 0, 0, 5 ×5, 10, 10; mercury, sulfur 0 ×8, 5; crystal 0 ×7, 5, 10; gems 0 ×8, 5 | 2000 gold, 5 wood, 5 ore | gold 1800–2200, wood 4–6, ore 4–6 |
| tier 4 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1500, 2000 ×8; wood 0, 0, 0, 5 ×5, 10; ore 0 ×4, 5 ×5; mercury 0 ×8, 5; crystal 0 ×6, 5, 5, 10; gems 0 ×7, 5, 10 | 2000 gold, 5 wood, 5 ore | gold 1800–2200, wood 4–6, ore 4–6 |
| tier 5 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 2000, 2000, 2500, 2500, 2500, 3000, 3000, 3000, 4000; wood 0 ×6, 5, 5, 10; ore 0, 0, 5, 5, 10 ×5; mercury 0 ×7, 2, 5; sulfur 0 ×6, 2, 5, 10; crystal 0 ×7, 2, 6; gems 0 ×6, 2, 6, 10 | 2500 gold, 10 ore | gold 2250–2750, ore 9–11 |
| tier 5 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 1000, 1000, 1500, 2000 ×4, 3000, 3000; wood 0 ×5, 2, 5, 5, 5; ore 0 ×4, 2, 5 ×4; mercury 0 ×7, 2, 5; sulfur 0 ×5, 2, 5, 5, 5; crystal 0 ×8, 2; gems 0 ×7, 2, 5 | 2000 gold, 2 ore | gold 1800–2200, ore 1–3 |
| tier 6 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 3000, 3500, 3500, 4000 ×3, 5000, 5000, 6000; wood 0, 0, 5 ×4, 10, 15, 20; ore 0, 0, 5 ×4, 10, 10, 20; mercury, sulfur 0 ×5, 2, 2, 3, 5; crystal 0 ×6, 2, 2, 20; gems 0 ×5, 2, 2, 3, 10 | 4000 gold, 5 wood, 5 ore | gold 3600–4400, wood 4–6, ore 4–6 |
| tier 6 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 3000 ×9; wood 0 ×5, 5, 5, 10, 10; ore 0 ×5, 5 ×4; mercury 0, 0, 0, 2, 3, 3, 5, 5, 10; sulfur 0 ×4, 2, 3, 3, 5, 5; crystal 0 ×6, 2, 3, 3; gems 0 ×4, 2, 3, 3, 5, 5 | 3000 gold, 3 mercury, 2 sulfur, 2 gems | gold 2700–3300, mercury 2–4, sulfur 1–3, gems 1–3 |
| tier 7 | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 5000, 10000 ×5, 15000, 15000, 20000; wood 0, 0, 5, 10 ×5, 15; ore 0, 5, 10 ×5, 15, 30; mercury, sulfur, crystal 0 ×5, 5, 10, 10, 20; gems 0 ×7, 10, 10 | 10000 gold, 10 wood, 10 ore | gold 9000–11000, wood 9–11, ore 9–11 |
| tier 7 upgraded | [1](https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings) [2](https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings) [3](https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings) [4](https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings) [5](https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings) [6](https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings) [7](https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings) [8](https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings) [9](https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings): gold 15000 ×5, 20000 ×3, 25000; wood 0, 0, 5, 5, 5, 10, 10, 10, 15; ore 0, 5, 5, 5, 10, 10, 10, 15, 30; mercury 0 ×5, 10, 20, 20, 20; sulfur, crystal 0 ×6, 10, 20, 20; gems 0 ×7, 10, 30 | 15000 gold, 5 wood, 10 ore | gold 13500–16500, wood 4–6, ore 9–11 |

[d1]: https://heroes.thelazy.net/index.php/Template:CastleBuildingsDwellings
[d2]: https://heroes.thelazy.net/index.php/Template:RampartBuildingsDwellings
[d3]: https://heroes.thelazy.net/index.php/Template:TowerBuildingsDwellings
[d4]: https://heroes.thelazy.net/index.php/Template:InfernoBuildingsDwellings
[d5]: https://heroes.thelazy.net/index.php/Template:NecropolisBuildingsDwellings
[d6]: https://heroes.thelazy.net/index.php/Template:DungeonBuildingsDwellings
[d7]: https://heroes.thelazy.net/index.php/Template:StrongholdBuildingsDwellings
[d8]: https://heroes.thelazy.net/index.php/Template:FortressBuildingsDwellings
[d9]: https://heroes.thelazy.net/index.php/Template:ConfluxBuildingsDwellings

### Upgrades of the dwellings

The same in both trees; derived from the medians above by the percents of the stages, each resource rounded up. Upgrade I of `forest` tier 7 needs `mageGuild3` besides.

| Tier | I (× 1) needs `dwelling<N>` | II (× 1.5) needs I and `citadel` | III (× 2.25) needs II and `castle` |
|---|---|---|---|
| 1 | 1000 gold, 5 wood | 1500 gold, 8 wood | 2250 gold, 12 wood |
| 2 | 1000 gold, 5 wood | 1500 gold, 8 wood | 2250 gold, 12 wood |
| 3 | 1500 gold, 1 ore, 1 mercury | 2250 gold, 2 ore, 2 mercury | 3375 gold, 3 ore, 3 mercury |
| 4 | 2000 gold, 5 wood, 5 ore | 3000 gold, 8 wood, 8 ore | 4500 gold, 12 wood, 12 ore |
| 5 | 2000 gold, 2 ore | 3000 gold, 3 ore | 4500 gold, 5 ore |
| 6 | 3000 gold, 3 mercury, 2 sulfur, 2 gems | 4500 gold, 5 mercury, 3 sulfur, 3 gems | 6750 gold, 7 mercury, 5 sulfur, 5 gems |
| 7 | 15000 gold, 5 wood, 10 ore | 22500 gold, 8 wood, 15 ore | 33750 gold, 12 wood, 23 ore |

The rows `dwelling<N>Upgrade2` and `dwelling<N>Upgrade3` are generated from this rule and are not repeated in the two tree tables below.

### Generic rows (the same in both trees)

Costs and requirements from the [halls table](https://heroes.thelazy.net/index.php/Template:Halls), the [fortifications table](https://heroes.thelazy.net/index.php/Template:Fortifications), the [common buildings table](https://heroes.thelazy.net/index.php/Template:BuildingsCommon), the [mage guild table](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) and the pages of the [tavern](https://heroes.thelazy.net/index.php/Tavern), [marketplace](https://heroes.thelazy.net/index.php/Marketplace), [silo](https://heroes.thelazy.net/index.php/Resource_Silo) and [blacksmith](https://heroes.thelazy.net/index.php/Blacksmith); incomes from [halls](https://heroes.thelazy.net/index.php/Halls); growth shares and walls from [fortifications](https://heroes.thelazy.net/index.php/Fortifications) (shares `fixed by the user`). `villageHall` is in every town from the start and is never ordered. Requirement `villageHall` is implicit and listed only where it is the only one.

| id | kind | level | tier | stage | cost | requires | replaces | effects |
|---|---|---|---|---|---|---|---|---|
| `villageHall` | hall | 1 | | | — | — | — | `income` [500](https://heroes.thelazy.net/index.php/Halls) |
| `townHall` | hall | 2 | | | [2500](https://heroes.thelazy.net/index.php/Template:Halls) gold | `villageHall`, `tavern` | `villageHall` | `income` [1000](https://heroes.thelazy.net/index.php/Halls) |
| `cityHall` | hall | 3 | | | [5000](https://heroes.thelazy.net/index.php/Template:Halls) gold | `townHall`, `blacksmith`, `mageGuild1`, `marketplace` | `townHall` | `income` [2000](https://heroes.thelazy.net/index.php/Halls) |
| `capitol` | hall | 4 | | | [10000](https://heroes.thelazy.net/index.php/Template:Halls) gold | `cityHall`, `castle` | `cityHall` | `income` [4000](https://heroes.thelazy.net/index.php/Halls) |
| `fort` | fort | 1 | | | [5000 gold, 20 wood, 20 ore](https://heroes.thelazy.net/index.php/Template:Fortifications) | `villageHall` | — | `walls` 1 |
| `citadel` | fort | 2 | | | [2500 gold, 5 ore](https://heroes.thelazy.net/index.php/Template:Fortifications) | `fort` | `fort` | `walls` 2, `growthPercent` 50 (`fixed by the user`) |
| `castle` | fort | 3 | | | [5000 gold, 10 wood, 10 ore](https://heroes.thelazy.net/index.php/Template:Fortifications) | `citadel` | `citadel` | `walls` 3, `growthPercent` 100 (`fixed by the user`) |
| `tavern` | tavern | | | | [500 gold, 5 wood](https://heroes.thelazy.net/index.php/Tavern) | `villageHall` | — | `tavern` |
| `marketplace` | marketplace | | | | [500 gold, 5 wood](https://heroes.thelazy.net/index.php/Marketplace) | `villageHall` | — | `marketplace` |
| `resourceSilo` | silo | | | | [5000 gold, 5 ore](https://heroes.thelazy.net/index.php/Resource_Silo) | `marketplace` | — | `resourcePerDay` per faction, below |
| `blacksmith` | blacksmith | | | | [1000 gold, 5 wood](https://heroes.thelazy.net/index.php/Blacksmith) | `villageHall` | — | `blacksmith` |
| `mageGuild1` | mageGuild | 1 | | | [2000 gold, 5 wood, 5 ore](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) | `villageHall` | — | `guildLevel` 1 |
| `mageGuild2` | mageGuild | 2 | | | [1000 gold, 5 wood, 5 ore, 4 mercury, 4 sulfur, 4 crystal, 4 gems](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) | `mageGuild1` | — | `guildLevel` 2 |
| `mageGuild3` | mageGuild | 3 | | | [1000 gold, 5 wood, 5 ore, 6 mercury, 6 sulfur, 6 crystal, 6 gems](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) | `mageGuild2` | — | `guildLevel` 3 |
| `mageGuild4` | mageGuild | 4 | | | [1000 gold, 5 wood, 5 ore, 8 mercury, 8 sulfur, 8 crystal, 8 gems](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) | `mageGuild3` | — | `guildLevel` 4 |
| `mageGuild5` (`forest` only) | mageGuild | 5 | | | [1000 gold, 5 wood, 5 ore, 10 mercury, 10 sulfur, 10 crystal, 10 gems](https://heroes.thelazy.net/index.php/Template:Mage_Guilds) | `mageGuild4` | — | `guildLevel` 5 |

`walls` levels 1–3 name the fortification step; what each step adds to a siege is in `town-hall-fort.md`. The guild levels do not replace each other: the guild level of a town is its highest built `guildLevel`.

### Order tree (shape of the knights' town)

Requirements from the manual's pages on that town ([dwellings 1–3](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_85), [dwellings 4–6](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_86), [dwelling 7](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_87), [own buildings](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_84)); costs: the tier's median (derived, *Dwelling cost medians*). The generic rows above complete the tree, with guild levels 1–4.

| id | kind | level | tier | stage | cost | requires | replaces | effects |
|---|---|---|---|---|---|---|---|---|
| `dwelling1` | dwelling | | 1 | 0 | 400 gold, 5 wood, 5 ore (the tier's median, derived) | `fort` | — | `dwelling` |
| `dwelling1Upgrade1` | dwelling | | 1 | 1 | 1000 gold, 5 wood (the tier's median, derived) | `dwelling1` | — | `advancement`, stage 1 |
| `dwelling2` | dwelling | | 2 | 0 | 1000 gold, 5 ore (the tier's median, derived) | `dwelling1` | — | `dwelling` |
| `dwelling2Upgrade1` | dwelling | | 2 | 1 | 1000 gold, 5 wood (the tier's median, derived) | `dwelling2` | — | `advancement`, stage 1 |
| `dwelling3` | dwelling | | 3 | 0 | 1500 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling4` | — | `dwelling` |
| `dwelling3Upgrade1` | dwelling | | 3 | 1 | 1500 gold, 1 ore, 1 mercury (the tier's median, derived) | `dwelling3` | — | `advancement`, stage 1 |
| `dwelling4` | dwelling | | 4 | 0 | 2000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling1`, `blacksmith` | — | `dwelling` |
| `dwelling4Upgrade1` | dwelling | | 4 | 1 | 2000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling4` | — | `advancement`, stage 1 |
| `dwelling5` | dwelling | | 5 | 0 | 2500 gold, 10 ore (the tier's median, derived) | `mageGuild1`, `dwelling4` | — | `dwelling` |
| `dwelling5Upgrade1` | dwelling | | 5 | 1 | 2000 gold, 2 ore (the tier's median, derived) | `dwelling5` | — | `advancement`, stage 1 |
| `dwelling6` | dwelling | | 6 | 0 | 4000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling4` (the reference stable's own requirement) | — | `dwelling` |
| `dwelling6Upgrade1` | dwelling | | 6 | 1 | 3000 gold, 3 mercury, 2 sulfur, 2 gems (the tier's median, derived) | `dwelling6` | — | `advancement`, stage 1 |
| `dwelling7` | dwelling | | 7 | 0 | 10000 gold, 10 wood, 10 ore (the tier's median, derived) | `dwelling5` | — | `dwelling` |
| `dwelling7Upgrade1` | dwelling | | 7 | 1 | 15000 gold, 5 wood, 10 ore (the tier's median, derived) | `dwelling7` | — | `advancement`, stage 1 |
| `drillYard` | growth | | 2 | | 1000 gold (derived, growth-building pattern) | `dwelling2` | — | `growthFlat` by the rule of `creature-growth.md` (half the tier-2 base growth, rounded up; 4 at a base growth of 8, `example`) |
| `resourceSilo` | silo | | | | as the generic row | `marketplace` | — | `resourcePerDay` 1 wood and 1 ore (`fixed by the user`) |
| `knightsCourt` (stage 6) | special | | | | [500 gold, 5 wood](https://heroes.thelazy.net/index.php/Brotherhood_of_the_Sword) | `tavern` | — | `defenderBonus` +1 morale in a siege, `visitBonus` +1 attack once per hero (`fixed by the user`) |

`startingBuildings` of `order`: `villageHall`, `fort`, `tavern`, `dwelling1`.

### Forest tree (shape of the woodland town)

Requirements from the manual's pages on that town ([dwellings 1–3](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_105), [dwellings 4–6](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_106), [dwelling 7](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_107), [own buildings](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_104)); costs: the tier's median (derived). The generic rows above complete the tree, with guild levels 1–5.

| id | kind | level | tier | stage | cost | requires | replaces | effects |
|---|---|---|---|---|---|---|---|---|
| `dwelling1` | dwelling | | 1 | 0 | 400 gold, 5 wood, 5 ore (the tier's median, derived) | `fort` | — | `dwelling` |
| `dwelling1Upgrade1` | dwelling | | 1 | 1 | 1000 gold, 5 wood (the tier's median, derived) | `dwelling1` | — | `advancement`, stage 1 |
| `dwelling2` | dwelling | | 2 | 0 | 1000 gold, 5 ore (the tier's median, derived) | `dwelling1` | — | `dwelling` |
| `dwelling2Upgrade1` | dwelling | | 2 | 1 | 1000 gold, 5 wood (the tier's median, derived) | `dwelling2` | — | `advancement`, stage 1 |
| `dwelling3` | dwelling | | 3 | 0 | 1500 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling1` | — | `dwelling` |
| `dwelling3Upgrade1` | dwelling | | 3 | 1 | 1500 gold, 1 ore, 1 mercury (the tier's median, derived) | `dwelling3` | — | `advancement`, stage 1 |
| `dwelling4` | dwelling | | 4 | 0 | 2000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling3` | — | `dwelling` |
| `dwelling4Upgrade1` | dwelling | | 4 | 1 | 2000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling4` | — | `advancement`, stage 1 |
| `dwelling5` | dwelling | | 5 | 0 | 2500 gold, 10 ore (the tier's median, derived) | `dwelling3` | — | `dwelling` |
| `dwelling5Upgrade1` | dwelling | | 5 | 1 | 2000 gold, 2 ore (the tier's median, derived) | `dwelling5` | — | `advancement`, stage 1 |
| `dwelling6` | dwelling | | 6 | 0 | 4000 gold, 5 wood, 5 ore (the tier's median, derived) | `dwelling4`, `dwelling5` | — | `dwelling` |
| `dwelling6Upgrade1` | dwelling | | 6 | 1 | 3000 gold, 3 mercury, 2 sulfur, 2 gems (the tier's median, derived) | `dwelling6` | — | `advancement`, stage 1 |
| `dwelling7` | dwelling | | 7 | 0 | 10000 gold, 10 wood, 10 ore (the tier's median, derived) | `mageGuild2`, `dwelling6` | — | `dwelling` |
| `dwelling7Upgrade1` | dwelling | | 7 | 1 | 15000 gold, 5 wood, 10 ore (the tier's median, derived) | `mageGuild3`, `dwelling7` | — | `advancement`, stage 1 |
| `sanctuaryOfGrowth` | growth | | 1 | | 1000 gold (derived, growth-building pattern) | `dwelling1` | — | `growthFlat` by the rule of `creature-growth.md` (half the tier-1 base growth, rounded up; 7 at a base growth of 14, `example`) |
| `resourceSilo` | silo | | | | as the generic row | `marketplace` | — | `resourcePerDay` 1 gem (`fixed by the user`) |
| `springOfLuck` (stage 6) | special | | | | [1500 gold, 10 crystal](https://heroes.thelazy.net/index.php/Fountain_of_Fortune) | `villageHall` | — | `defenderBonus` +1 luck in a siege, `visitBonus` +1 luck until the next battle (`fixed by the user`) |

`startingBuildings` of `forest`: `villageHall`, `fort`, `tavern`, `dwelling1`.

## Tests

For `src/game/town/buildings.test.ts` and the faction skeleton test (stage 3; the special buildings join the skeleton test in stage 6). Each test of a reference number carries `// brief: docs/mechanics/town-buildings.md#<section>` and keeps its expected table in the test file.

- **Dependency chain of every generic building, both factions** (expected `requires` lists, from *Generic rows*): `townHall` ← `villageHall`, `tavern`; `cityHall` ← `townHall`, `blacksmith`, `mageGuild1`, `marketplace`; `capitol` ← `cityHall`, `castle`; `fort` ← `villageHall`; `citadel` ← `fort`; `castle` ← `citadel`; `tavern`, `marketplace`, `blacksmith`, `mageGuild1` ← `villageHall`; `resourceSilo` ← `marketplace`; `mageGuild2` ← `mageGuild1`; `mageGuild3` ← `mageGuild2`; `mageGuild4` ← `mageGuild3`; `forest` only: `mageGuild5` ← `mageGuild4`. `order` has no `mageGuild5` row.
- **Cost of every generic building, both factions** (reference numbers from the [halls table](https://heroes.thelazy.net/index.php/Template:Halls), [fortifications table](https://heroes.thelazy.net/index.php/Template:Fortifications), [common buildings table](https://heroes.thelazy.net/index.php/Template:BuildingsCommon) and [mage guild table](https://heroes.thelazy.net/index.php/Template:Mage_Guilds), as in *Generic rows*): `townHall` 2500 gold; `cityHall` 5000 gold; `capitol` 10000 gold; `fort` 5000 gold, 20 wood, 20 ore; `citadel` 2500 gold, 5 ore; `castle` 5000 gold, 10 wood, 10 ore; `tavern` 500 gold, 5 wood; `marketplace` 500 gold, 5 wood; `resourceSilo` 5000 gold, 5 ore; `blacksmith` 1000 gold, 5 wood; `mageGuild1` 2000 gold, 5 wood, 5 ore; `mageGuild2`…`mageGuild5` 1000 gold, 5 wood, 5 ore, 4 / 6 / 8 / 10 of each rare resource. Sum of the generic buildings except the guild: 37000 gold, 45 wood, 40 ore.
- **Dwelling dependencies**, both trees, as the two tree tables; in particular `order` `dwelling3` needs `dwelling4` and `dwelling6` needs `dwelling4`; `forest` `dwelling7` needs `mageGuild2` and `dwelling7Upgrade1` needs `mageGuild3`; every `dwellingN` of tier ≥ 2 has at least one dwelling of a lower tier in its requirement closure; `dwelling1` needs `fort`.
- **Dwelling costs inside the band**: for the dwelling and its upgrade I of both factions and every resource, the cost lies in the band of *Dwelling cost medians* (the 14 medians and bands are the test's table); a resource with median 0 costs 0. With the stage-3 rows every cost equals its median.
- **Upgrades** (`src/game/content/dwellings.test.ts`, `src/game/town/dwellingUpgrades.test.ts`): the prices and requirements of the table *Upgrades of the dwellings*, literally; with a fifth row of `STAGES` the test faction has the building of the fifth stage; growth, stock and price of hiring are the same with 0, 1, 2 and 3 upgrades; the count of waiting stacks takes garrisons and heroes on the map and leaves out another level, stage, line, owner, a captive and an absent hero.
- **Words** (`src/i18n/dwellings.test.ts`, `src/ui/town/dwellingWords.test.ts`): the 14 names, the name and the line of a stage, the sentence of an upgrade; no «ярус» outside the mage guild; the hiring window offers the base creature at every stage.
- **Growth buildings** (cost derived from [horde buildings](https://heroes.thelazy.net/index.php/Horde_building), see *What we adopt*): `drillYard` costs 1000 gold and needs `dwelling2`; `sanctuaryOfGrowth` costs 1000 gold and needs `dwelling1`.
- **Building screen** (`src/app/town/buildRows.test.ts`): for an empty, a middle and a full town of both factions, seven rows of four steps, every building of the tree once, the state of `canBuild` and of the phase, the count of waiting stacks. The screen itself is in [town-screen](town-screen.md).
- **Starting buildings**: a new town of either faction has exactly `villageHall`, `fort`, `tavern`, `dwelling1` built.
- **One per day**: with resources for both, `build tavern` succeeds and `build marketplace` in the same town on the same day is refused, state unchanged (`JSON.stringify` equal); after the day advances (`endTurn` through to the next day) `build marketplace` succeeds. A second town of the same player can still build on the day the first one built.
- **Refusals, state unchanged**: a missing requirement (`townHall` without `tavern`); missing resources (`fort` with 4999 gold, `example`); a building already built (`tavern` twice on different days); an id without a row (`mageGuild5` in an `order` town); a town of another player.
- **Requirement on a replaced building**: with `capitol` built, a building that requires `cityHall` is still allowed.

## Sources

Study line of T-30: `Town`, `Town_screen`, the building trees of the reference factions.

- https://heroes.thelazy.net/index.php/Town — town kinds, starting garrison, adventure-map look.
- https://heroes.thelazy.net/index.php/Town_screen — no such page (HTTP 404); the hall screen is described on the manual page below.
- Building trees (list pages and members): https://heroes.thelazy.net/index.php/Buildings_common_to_all_towns, https://heroes.thelazy.net/index.php/Template:BuildingsCommon, https://heroes.thelazy.net/index.php/Template:TownNew, https://heroes.thelazy.net/index.php/Castle, https://heroes.thelazy.net/index.php/Rampart, https://heroes.thelazy.net/index.php/Template:Castle_buildings, https://heroes.thelazy.net/index.php/Castle_creature_dwellings, and the nine dwelling tables [d1]–[d9] of *Dwelling cost medians*.
- Generic buildings: https://heroes.thelazy.net/index.php/Halls, https://heroes.thelazy.net/index.php/Template:Halls, https://heroes.thelazy.net/index.php/Fortifications, https://heroes.thelazy.net/index.php/Template:Fortifications, https://heroes.thelazy.net/index.php/Tavern, https://heroes.thelazy.net/index.php/Marketplace, https://heroes.thelazy.net/index.php/Resource_Silo, https://heroes.thelazy.net/index.php/Blacksmith, https://heroes.thelazy.net/index.php/Mage_Guild, https://heroes.thelazy.net/index.php/Template:Mage_Guilds.
- Growth and special buildings: https://heroes.thelazy.net/index.php/Horde_building, https://heroes.thelazy.net/index.php/Griffin_Bastion, https://heroes.thelazy.net/index.php/Miners%27_Guild, https://heroes.thelazy.net/index.php/Brotherhood_of_the_Sword, https://heroes.thelazy.net/index.php/Fountain_of_Fortune, https://heroes.thelazy.net/index.php/Stables.
- Starting buildings: https://heroes.thelazy.net/index.php/Random_Map.
- Requirements and the one-building-a-day rule (first-release manual, on the wiki; the second source of `PROJECT.md` §9 hosts the same manual): https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_84, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_85, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_86, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_87, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_104, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_105, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_106, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_107.
- Also opened without a fact for this brief: `Guardhouse` (a redirect), `Template:BuildingsDwellings`, `Trivia`, manual pages 88–89 (another town's dwellings), the wiki's search for a list of building requirements (none exists).

Project files read: `docs/mechanics/upgrade.md` (upgraded dwellings), `docs/mechanics/creature-balance.md` (town numbering), `src/game/config.ts` (`TOWN_INCOME`, `DAYS_PER_WEEK`).
