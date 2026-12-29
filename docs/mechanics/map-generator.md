# Map generator: zones for 2–4 players on maps S, M and L, start zones, neutral towns, mines, objects by zone value, guards that grow toward the centre, roads by zone and reachability

> Roadmap stage 7 · T-74, T-175 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes how a new map is made for a game of 2–4 players: the map sizes, the zones (one start zone per player, intermediate zones that hold the neutral towns, one centre zone), how zones are joined and guarded, how much treasure each zone gets and which objects it may hold, where the mines stand, which roads are laid, which neutral towns are fortified, the starting hero and army, and the guarantee that everything placed can be reached from every start. It is built in `src/game/mapgen/` (`generate.ts`, `zones.ts`, `terrain.ts`, `objects.ts`, `guards.ts`, `scenery.ts`). The objects themselves are in the other stage-7 briefs: visitable objects `map-objects.md`, map dwellings `creature-dwellings.md`, map artifacts and the guard formula `map-artifacts.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Where the rules live.** The wiki has no page named "random map generator" (its search lists that name as a missing page); the reference's generator is described on the [random map](https://heroes.thelazy.net/index.php/Random_Map) page, and its rules and numbers on the later edition's [template editor](https://heroes.thelazy.net/index.php/Template_Editor) page, which documents the original generator's template format and defaults and marks what the later edition added. The original templates ship with the reference game as one pack ([original template pack](https://heroes.thelazy.net/index.php/Original_Template_Pack)); a template is picked at random among those that fit the chosen size and player count ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)).
- **Sizes.** The player chooses small **36** × **36**, medium **72** × **72**, large **108** × **108** or extra large **144** × **144** tiles ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **Zones.** A random map is made of zones joined by connections; each zone is one coherent piece of land with one terrain type ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), zone settings). Players start in their own zones; other zones hold neutral towns or only treasure; many templates put a rich zone in the middle that every start zone leads to, behind strong guards ([2sm4d(3)](https://heroes.thelazy.net/index.php/2sm4d(3)): player zones and gold zones; [a four-player template](https://heroes.thelazy.net/index.php/Jebus_Cross): every start zone leads into one rich central zone). Zones are laid out on a grid by their connections and then pushed apart like soft spheres until they settle; tiles are given to the nearest zone, which makes irregular borders ([VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md), ideas only).
- **Connections and their guards.** Two directly adjacent connected zones get a road and a guard at the passage; a connection has a value, and its guard's total AI value follows from that value by the same rule as object guards, with the protection index taken from the map's monster strength only (the zone term is **0** for connections) ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), connection types; objects and connections guards; [VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md)). Wide connections have no guard ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)).
- **Guard strength by zone.** An object's guard uses protection index = the map's monster strength (weak **2**, normal **3**, strong **4**) + the zone's monster strength (weak **−1**, average **0**, strong **+1**); the index (1–5) picks the coefficients of the guard formula written in `map-artifacts.md` → *Formula*; under a total of **2000** no guard is placed ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). The guard is one stack of a random creature type whose average count fits ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)); wandering creatures on generated maps are those guards: the generator matches the value of the objects with the total value of the stack ([wandering creature](https://heroes.thelazy.net/index.php/Wandering_creature)), and on random maps they are set hostile ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **Treasure by zone value.** Each zone has up to three treasure categories, each a value range with a frequency; how many groups a category gets follows its frequency and grows with the zone's area. For each group a total is drawn in the range, then an object whose value lies between total ÷ **4** and the total is picked with chance proportional to its frequency; more objects join the group while the rest is at least **1500** or the group is under half the total ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), treasure generation). A two-player template of the original pack gives its player zones (**500**–**3000**, **9**), (**3000**–**6000**, **6**), (**10000**–**15000**, **1**) and its gold zones (**10000**–**15000**, **9**), (**15000**–**20000**, **6**), (**20000**–**30000**, **1**) ([2sm4d(3)](https://heroes.thelazy.net/index.php/2sm4d(3))); a four-player template gives its player zones (**300**–**3000**, **14**), (**5000**–**16000**, **6**), (**12000**–**22000**, **1**) and its central zone (**10000**–**25000**, **10**), (**25000**–**35000**, **10**), (**35000**–**55000**, **3**) ([four-player template](https://heroes.thelazy.net/index.php/Jebus_Cross)). Each object is placed as far as possible from the objects already in the zone ([VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md)).
- **Object values** (generator value, frequency) ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), object types): treasure chest **1500**, **1000**; campfire **2000**, **500**; resource piles wood and ore **1400**, the four rare resources **2000**, gold **750**, each frequency **300**; random artifacts treasure **2000**, minor **5000**, major **10000**, relic **20000**, each frequency **150**; windmill **2500**, **90**; water wheel **750**, **30**; learning stone **1500**, **200**; tree of knowledge **2500**, **50**; arena **3000**, **50**; the four primary-skill shrines **1500**, **100**; witch hut **1500**, **80**; spell shrines **500**, **2000** and **3000** by spell level 1–3 (frequency **50**, **100**, **50**); magic well **250**, **100**; stables **200**, **40**; temple **100**, **100**; fountain of fortune **100**, **100**; a prison with a fresh hero **2000**, with a level-5 hero **5000**, frequency **30**. A creature dwelling's value is its creature's AI value × (weekly growth × (1 + n ÷ N) + n ÷ 2), with N the zones that hold a town and n those whose main town is of the dwelling's faction, frequency **40**; a zone hosts dwellings of its own faction only. Mines: wood and ore **1500**, the four rare mines **3500**, gold **7000** ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), mines).
- **Towns.** Players' towns often stand on their native terrain; a player's first town is built up to its village hall, tavern and tier-1 dwelling, at times also the tier-2 dwelling, and in nearly every case its fort; an unowned town gets that set minus the tavern, and its fort is not certain ([random map](https://heroes.thelazy.net/index.php/Random_Map)). A town not owned by a player starts with a random garrison of its basic creatures of tiers 1–4 ([town](https://heroes.thelazy.net/index.php/Town)).
- **Mines near the start.** A wood mine and an ore mine always stand close to every player's first town, but obstacles around the town sometimes make the walk to them very long, mostly on larger maps ([random map](https://heroes.thelazy.net/index.php/Random_Map)); a mine produces each day **2** wood or ore, **1** of a rare resource or **1000** gold ([mine](https://heroes.thelazy.net/index.php/Mine)).
- **Roads.** Roads join the towns of a random map ([random map](https://heroes.thelazy.net/index.php/Random_Map)); every connected pair of adjacent zones gets a road through its passage ([VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md)). There are three road kinds, cobblestone, gravel and dirt, at **50**, **65** and **75** movement points a step ([road](https://heroes.thelazy.net/index.php/Road)).
- **Heroes.** Each player starts with a hero at its town, usually of level 1 ([random map](https://heroes.thelazy.net/index.php/Random_Map)); heroes not in play may be put into prisons on the map ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **Passability.** A treasure is never put where it would link two blocked patches and close the gap between them, which keeps the whole zone walkable; obstacles fill only what is left after the treasure ([VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md)).

## Edge cases

- **A player boxed in by obstacles**: the reference generator rarely seals a player in, mostly on larger maps ([random map](https://heroes.thelazy.net/index.php/Random_Map), bugs). Our generator cuts through obstacles until every object is reachable (*What we adopt*).
- **Treasure taken past its guards**: the reference sometimes leaves a gap beside a guarded object ([random map](https://heroes.thelazy.net/index.php/Random_Map), bugs); ours does not promise more than reachability with guards counted as passable.
- **A guard total under 2000**: no guard ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)); low-value objects of start zones stand free.
- **No creature fits a guard total** (every average count outside the allowed range): the reference keeps choosing; ours widens the tier band to every tier, then takes the creature with the highest AI value (*Formula*).
- **Two players of one faction**: the neutral towns still give one town of every faction (*What we adopt*).
- **A faction with no hero of its own in the table** (a test faction): the starting hero is drawn from the heroes of that faction only; without one, generation throws.
- **No place for a home mine under the limits** (other objects, guards or the map edge leave none): the zone border is ignored first, then the old rule takes any free place 3–9 tiles from the town, then any free place of the zone. The tests find no map that needs the last two.
- **Water between zones**: a road that crosses water lays a causeway of dirt ground, so no zone is cut off by a lake.
- **The challenge of the combination** (`our value`, [challenges](challenges.md)): its three parts are placed after the mines and before every drawn object, outside the start zones, and checked once more on the finished map. In every other challenge a seed gives the same map as without one.

## Reference edition vs later edition

- The later edition adds the template editor with options the reference does not have — zone repulsion, rock blocks, configurable road-blocking treasure guards, border guards on connections ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). Not adopted.
- The later edition's versions of the original templates differ only in mine counts, towns and roads per zone ([2sm4d(3)](https://heroes.thelazy.net/index.php/2sm4d(3)); [four-player template](https://heroes.thelazy.net/index.php/Jebus_Cross)); the treasure ranges we read are given as the templates' own. The prison values of the template editor are the later edition's defaults; the reference's prisons hold heroes of **0**, **5000**, **10000**, **15000** or **20000** experience ([random map](https://heroes.thelazy.net/index.php/Random_Map)), which `map-objects.md` adopts.
- The later edition removes the bug that let a player's chosen starting hero start above level 1 ([random map](https://heroes.thelazy.net/index.php/Random_Map)). Not relevant: our starting heroes are made fresh.
- Guard formula, object values, dwelling value and the zone faction rule: no known differences on the pages read.

## What we adopt

Boundary: map sizes, zones joined by guarded connections, one start zone per player with its own town, sawmill and ore pit, neutral towns in other zones, treasure groups drawn by zone value ranges and object values, the guard total from an object's value and the zone's protection index, the dwelling value formula, the zone faction rule for dwellings, the three road kinds and reachability are game rules and numbers adopted as facts; no template, template file, map, picture or text of the reference game or of VCMI is copied — the zone layout is our own ring around a centre, every town, creature, hero and artifact placed is one of our own, and town names come from `content/names.ts`.

- **Options** (`MapGenOptions`): `seed`, `size` (`MapSize` S/M/L), `players` (2–4 `PlayerSetup` entries: colour, faction, human or not, an optional starting hero), `difficulty` (`Difficulty` 0–4, read only by later stages; generation does not use it), `cheats?` (default false). The map is `MAP_SIZE_TILES[size]` square: S **36**, M **72**, L **108** (fixed by the user; the same as the reference's three smaller sizes, [random map](https://heroes.thelazy.net/index.php/Random_Map)). Same options, same map (one `createRng(seed)` stream).
- **Zones** (`zones.ts`, `zoneLayout(options)`): one **start** zone per player (owner = the player's index), **intermediate** zones that each hold one neutral town, one **centre** zone with no town. The start and intermediate zones stand on a ring around the centre, starts spread evenly; each tile belongs to the nearest zone site, with a noise term so borders are not straight (*Formula*). The number of intermediate zones is max(number of factions, **2**) + `NEUTRAL_TOWN_ZONES_EXTRA[size]` (S **0**, M **1**, L **2**, `our value`), so every map holds at least one neutral town of every faction and larger maps hold more.
- **Connections**: each ring zone is joined to its two ring neighbours and to the centre. Each connection gets a road (gravel, *Roads*) and one guard on the road where it crosses from one zone into the other, standing on the side of the higher zone (start < intermediate < centre). The connection's value is `ZONE_CONNECTION_VALUE` of the higher zone (start **6000**, intermediate **10000**, centre **20000**, `our value`: the upper bound of that zone's middle treasure range, *Content tables*); the guard total is that value through the guard formula at the map index `GUARD_PROTECTION_INDEX` = **3** with no zone term ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)): **5000**, **11500** and **31500** (derived as in `map-artifacts.md`).
- **Guard strength grows to the centre**: the zone's monster strength is weak (**−1**) for start zones, average (**0**) for intermediate zones and strong (**+1**) for the centre ([template editor](https://heroes.thelazy.net/index.php/Template_Editor) values; their assignment to our zone kinds is `our value`), so object guards use index **2**, **3** and **4**. With the connection guards above, a centre zone's guards are on average stronger than a start zone's on every map (tested).
- **Guard creatures**: a guard (wandering stack or connection guard, and the `guard` of a map artifact) is one stack of one creature drawn from `guardPool(tier)` for a tier of the zone's band `ZONE_GUARD_TIERS` (start **1**–**3**, intermediate **2**–**5**, centre **4**–**7**, `our value`): any creature of that tier that is not `summonOnly` — faction or neutral — as in the reference, where the guard is any random creature ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). The count rule (rounding, spread) is `map-artifacts.md`'s. A wandering stack's disposition is drawn by `GENERATED_DISPOSITION_WEIGHTS` (`neutral-creatures.md`).
- **Start zone**: a town of the player's faction with `FACTIONS[faction].startingBuildings`, owned by the player; the starting hero — the given `heroDefId`, else one drawn from the faction's `HEROES` — made by `createHero` and standing at the town's gate, with its own default army rolled by the same rule as a tavern hire (`rollHeroArmy`, `tavern.md` → *What we adopt*, army of a hired hero) from the generator's stream: the rows of its definition's `startingArmy` — the faction's tier-1 basic creature **10**–**20**, always; tier-2 basic **4**–**7** with **88** % chance; tier-3 basic **2**–**3** with **25** % chance — as the reference's starting hero brings the army of its hero card ([hero card template](https://heroes.thelazy.net/index.php/Template:HeroNew), [a knight's hero card](https://heroes.thelazy.net/index.php/Orrin)); the hero definition's ranges are the source (`HERO_ARMY_STACK_COUNTS` in `config.ts` holds the same three ranges); the town's home mines (below); the start kit below.
- **Neutral towns**: intermediate zone k holds a town of the k-th faction of `FACTIONS` (round the table), unowned, with the faction's starting buildings without the tavern ([random map](https://heroes.thelazy.net/index.php/Random_Map)). The first neutral town is fortified with `fort` and `citadel` (with their prerequisites; the generator keeps one such town on every map); each other neutral town has its fort with **50** % chance (`our value`: the reference says "sometimes no fort") and no citadel. Every neutral town keeps the garrison of `siege.md` (tiers 1–3, a week's growth each) and has home mines of its own (below).
- **Home mines**: every town, a player's or a neutral one, has a wood mine and an ore mine (`HOME_MINES`) in its own zone. They are near by the hero's walk, not by the straight line: the generator finds a way from the town's gate, lays a road on that very way, and takes only places whose way costs at most `HOME_MINE_MAX_COST` = **430** movement points, about a third of the slowest hero's day (`our value`: there, back and to the other mine then fits into that day's **1300**, `core-numbers.md`). A home mine stands `HOME_MINE_DISTANCE` = **4**–**6** tiles from the town (`our value`), inside the town's sight circle (`SCOUT_RADIUS_TOWN`), so its owner sees it on day 1, and its whole road lies within `TOWN_ROAD_RADIUS`, so it is cobblestone. Obstacles and relief never cover a road, so nothing laid later makes the walk longer. Walks are about equal between players: for each of the two resources the map draws one target price, and each town takes a place within `HOME_MINE_COST_SPREAD` of it, or the nearest there is.
- **The way to a home mine stays open**: it passes no tile held by a wandering stack or next to one, and no stack placed later stands on it or beside it, the mine's own guard excepted (*Guards of mines*). Other objects keep one tile away from it.
- **Dry land around a town**: no water within `TOWN_LAND_RADIUS` = **7** tiles of a town (`our value`, the town's sight radius); water there becomes the commonest ground of the circle, and the shore outside it is bent by noise. A lake next to a town was the main reason for long walks to a mine nine tiles away.
- **Mines of every resource**: wood and ore at every town (above); each intermediate zone **2** rare mines, taken in turn from crystal, gems, sulfur and mercury so that every rare resource appears once there are two intermediate zones; the centre a gold mine. A mine's guard follows its value ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)): wood and ore are worth too little for one (**500** at index 3, under **2000**) and get the least total of *Guards of mines* instead; a rare mine in an intermediate zone has a guard of **2500**; a gold mine in the centre **4500** (derived with the indexes above; with the reference's value of 7000 it would be **11750**, *What we change and why*).
- **Objects by zone value** (`objects.ts`): each zone gets one treasure group per `ZONE_TILES_PER_TREASURE_GROUP` = **64** land tiles (`our value`, the reference's "proportional to frequency and zone size"), each group's range drawn by the zone's range frequencies; within the drawn total one object is picked with value between total ÷ 4 and the total, by frequency ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). The candidates are resource piles, chests, campfires, the four artifact classes, the visitable types of `MAP_OBJECTS` (each with its `value` and `frequency`) and dwellings. An object with a guard total of at least 2000 at its zone's index gets a wandering stack beside it; a map artifact carries its guard on the object instead (`map-artifacts.md`); a dwelling carries only its own guard (`creature-dwellings.md`). Objects are placed far from those already in the zone.
- **Every visitable type, artifacts and dwellings on every map**: before the treasure groups, one object of every `MAP_OBJECTS` type is placed (each in the zone its value fits, *Formula*); each start zone gets the **start kit** — an unguarded dwelling of its faction's tier-1 creature, a treasure-class artifact and a minor-class artifact (the second guarded at index 2: **2625**, derived); and a share of the dwelling kinds `DWELLING_SHARE[size]` (S **0.25**, M **0.5**, L **1**, `our value`) of `dwellingPool()` is placed, taken in turn over tiers 1–7, so that every dwelling kind of every faction and every neutral stands on an L map. A dwelling goes to a zone of its creature's faction (start or intermediate zone whose town is of that faction) or the centre; a neutral dwelling to any zone ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), zone faction: a zone without a town may take any faction).
- **Artifacts**: `artifactPlacementPool(cls)` — every artifact of the class except the spell book and the combination, weight **1** (`map-artifacts.md`); the combination is reached only through its three parts, which are in the minor pool. Chests draw their contents by `CHEST_CONTENTS` and `CHEST_ARTIFACT_WEIGHT` (`map-artifacts.md`).
- **Prisons** hold a hero of the pool that no tavern offers (`map-objects.md`).
- **Roads**: every road tile within `TOWN_ROAD_RADIUS` of a town is cobblestone; a road of a zone connection is gravel elsewhere; every other road is dirt; home-mine roads lie wholly near their town, so they are cobblestone. Step costs are `ROAD_COST` ([road](https://heroes.thelazy.net/index.php/Road)).
- **Reachability**: after the obstacles, the generator cuts through obstacles until every town, mine, dwelling, visitable object, map artifact, chest, pile and campfire is reachable from every player's start (breadth-first search over passable land, wandering stacks counted as passable, [VCMI RMG description](https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md): the whole zone stays passable). Roads cross water on dirt causeways, so all zones are joined by land.
- **No summoned creature** (`summonOnly`) is ever placed: not in a guard, a dwelling, a garrison or a starting army.

## What we change and why

- **Our own zone layout instead of templates** (`our value`): the reference picks one of its many templates; we lay out every map by one rule — starts and neutral-town zones on a ring, a rich centre — which is the shape the user asked for ("сила охраны растёт от старта к центру") and fits 2–4 players on all three sizes. No template is copied.
- **Intermediate zones' ranges** (`our value`): the reference templates read give only player zones and rich zones; our intermediate ranges lie between them (*Content tables*).
- **One object per treasure group** (`our value`): the reference adds more objects to a group while the rest of its total allows; we place one object per group, picked by the same value window, and give it its own guard. Simpler placement on our small maps; the zone's value still sets what stands there.
- **Home mines by walking price, at every town** (`our value`): the reference promises closeness only in a straight line, and the walk can get very long ([random map](https://heroes.thelazy.net/index.php/Random_Map)); ours is bounded by movement points. The reference's templates give both mines to nearly every start zone and to only a part of the neutral-town zones (counted in `../map-generation-principles.md`); ours gives them to every town, because every town needs wood and ore first (asked by the user, 2026-12-12).
- **Connection values** (`our value`): the templates read do not show their connection values; ours follow from each zone's middle range (above).
- **Neutral towns all have a garrison** (`siege.md` → *What we change*, kept): the reference's random tier 1–4 garrison may be empty ([town](https://heroes.thelazy.net/index.php/Town)); ours is never empty, so entering a neutral town is always a battle.
- **Guaranteed objects** (`our value`): one of every visitable type, the start kit, a guaranteed chest with an artifact on each map (when the 5 % draws gave none, the first chest placed gets an artifact) and the dwelling share make every stage-7 object appear on M and L maps, which the reference does not promise.
- **Dwelling guards stay the dwelling's own** (`creature-dwellings.md`, kept): a dwelling's guard is restored each week by its tier rule, so a zone-sized guard would not survive the first week; the zone bands decide where a dwelling stands, and tier-5–7 dwellings, whose own guard is strong, land in intermediate zones and the centre by their value.
- **Tier bands for guards** (`our value`): the reference picks any creature whose count fits; we first try the zone's tier band so start zones meet weak creatures and the centre strong ones.
- **Every mine has a guard** (asked by the user): the reference leaves a mine whose value gives less than 2000 free; ours has a guard at every mine, weak at home, and it comes back while nobody owns the mine (*Guards of mines*). In the reference a beaten guard does not come back.
- **The gold mine counts as 3500, not 7000** (`our value`): a mine cannot be taken past its guard here, and behind a guard of 11750 the gold mine stayed nobody's for weeks, so games between computer players lost the early gold that decides them. Its guard is now **4500**, still the strongest of all mines; the figures are in [neutral-creatures](neutral-creatures.md#bench).
- **Difficulty is not used by the generator** (`our value`): the reference does not scale zone values by difficulty either; starting resources by difficulty are stage 8's (`difficulty.md`).

No part of this brief was stopped.

### Guards of mines

- **Total** (`MineObject.guardTotal`): what the mine's value gives at its zone's index, but at least `MINE_GUARD_TOTAL` of the zone: start **900**, intermediate **2000**, centre **4000** (`our value`). So a sawmill or an ore pit has 900 at a player's town and 2000 at a neutral one, a rare mine 2500, the gold mine 4500. The limit of 2000 under which nothing is guarded holds for everything but mines.
- **A home mine** is one whose total is not above the least one of a start zone. Its guard, the first and every later one, is of creature levels 1 and 2 (`HOME_MINE_GUARD_TIERS`), so that a starting hero beats it without heavy losses. The others draw from the levels of the zone their total belongs to.
- **Place:** beside the entrance of the mine, on a free tile, never on or beside the only way between a town and the rest of the map: with the nine tiles it holds closed, together with those of the other mines' guards, every town still reaches every other. Of the tiles left the ones that hold the fewest road tiles are taken. Where the woods leave no tile, single trees beside the mine make room.
- **No mine is taken past its guard.** While a stack stands beside the entrance, a step onto a mine the player does not own is a meeting with that stack, from whatever side the hero comes and also after it walked away once. Its owner walks in freely.
- **They always fight:** `savage` and `neverFlees` ([neutral-creatures](neutral-creatures.md)).
- **They come back** at the start of a week, after the old stacks have grown, at every mine without an owner and without a stack beside it: the same total raised by the weekly growth since the start (× 1.1 a week), on a tile that would fit a first guard. While heroes hold all of these, not that week. A mine with an owner gets none, no new stack appears beside it, and monsters take no mine.
- The generator draws these guards last from its stream, so the rest of a map is what the same seed gave before.
- **A save from before this rule:** the total of a mine is the greater of what its value gives in the zone the generator puts it in and the least one of a start zone when its nearest town is at most `FAR_FROM_TOWN` tiles away (S 10, M 20, L 30), else of an intermediate one. No guard is added at once; ownerless mines get theirs at the next week's start.

## Formula

```
size → W = H = MAP_SIZE_TILES[size]
zones: P = players, K = max(|FACTIONS|, 2) + NEUTRAL_TOWN_ZONES_EXTRA[size], ring of N = P + K sites
    start slots = round(i × N / P) for i in 0…P−1 (spread evenly), the other slots intermediate
    site of slot j at angle 135° + j × 360° / N, radius ZONE_RING_RADIUS × W from the map centre; centre site = map centre
    tileZone(x, y) = argmin over sites s of |(x, y) − s| + ZONE_BORDER_NOISE × W × (noise(x, y, s) − 0.5)
connections: (slot j, slot j+1 mod N) for every j, and (slot j, centre) for every j
    value = ZONE_CONNECTION_VALUE[higher zone kind]; guard total = guardTotal(value, GUARD_PROTECTION_INDEX)
    guard stands on the first road tile of the higher zone where the road crosses between the two zones
zone index(kind) = GUARD_PROTECTION_INDEX + ZONE_MONSTER_STRENGTH[kind]       // start 2, intermediate 3, centre 4
guardTotal(value, index): (m1, c1, m2, c2) = GUARD_PROTECTION[index]           // map-artifacts.md
    t = max(0, value − m1) × c1 + max(0, value − m2) × c2;  t < GUARD_MIN_TOTAL → no guard
guardStack(total, kind, rng): candidates = guardPool(t) for t in ZONE_GUARD_TIERS[kind] with
    GUARD_MIN_AVERAGE_COUNT ≤ roundHalfUp(total / aiValue) < GUARD_MAX_AVERAGE_COUNT
    (none → every tier; still none → the highest AI value, count clamped to 1…GUARD_MAX_AVERAGE_COUNT − 1)
    creature = weighted pick; count by the map-artifacts.md spread
dwelling value = aiValue × (growth × (1 + n / N) + n / 2)                     // N zones with a town, n of its faction
zone kind of an object of value v = the highest kind whose lowest range minimum ≤ v among the kinds with a fitting zone
home mine of a town, resource r:
    way(p) = cheapest way gate → tile below p within TOWN_ROAD_RADIUS of the town: land, nothing on it, no stack on it or next to it, not over p itself
    price(p) = lowest over the tiles t of way(p) next to p of: Σ floor(ROAD_COST.cobblestone × (DIAGONAL_FACTOR if diagonal)) from the gate to t
               + floor(moveCost(terrain of t) × (DIAGONAL_FACTOR if diagonal))
    candidates = free places p of the zone, HOME_MINE_DISTANCE from the town, seen from it, price(p) ≤ HOME_MINE_MAX_COST
    target(r) = rng(highest of the players' lowest prices … lowest of the players' highest prices), one per map
    place = any candidate with |price − target| ≤ HOME_MINE_COST_SPREAD, else the candidate nearest to the target
treasure groups of a zone = round(land tiles / ZONE_TILES_PER_TREASURE_GROUP)
    range = pick by frequency in ZONE_TREASURE_BANDS[kind]; total = rng(min…max)
    object = pick by frequency among candidates with total / GROUP_VALUE_DIVISOR ≤ value ≤ total
road kind of a road tile = cobblestone within TOWN_ROAD_RADIUS of a town, else gravel on a connection road, else dirt
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `MAP_SIZE_TILES` | `{ S: 36, M: 72, L: 108 }` | fixed by the user; [random map](https://heroes.thelazy.net/index.php/Random_Map) |
| `NEUTRAL_TOWN_ZONES_EXTRA` | `{ S: 0, M: 1, L: 2 }` | `our value` |
| `ZONE_RING_RADIUS` | 0.36 (share of the map side) | `our value` |
| `ZONE_BORDER_NOISE` | 0.12 (share of the map side) | `our value` |
| `ZONE_MONSTER_STRENGTH` | `{ start: -1, intermediate: 0, centre: 1 }` | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) (weak −1, average 0, strong +1); the assignment to our kinds is `our value` |
| `ZONE_TREASURE_BANDS` | start `[500, 3000, 9], [3000, 6000, 6], [10000, 15000, 1]`; intermediate `[3000, 6000, 9], [6000, 10000, 6], [15000, 20000, 1]`; centre `[10000, 15000, 9], [15000, 20000, 6], [20000, 30000, 1]` | start and centre: [2sm4d(3)](https://heroes.thelazy.net/index.php/2sm4d(3)) player and gold zones; intermediate `our value` |
| `ZONE_CONNECTION_VALUE` | `{ start: 6000, intermediate: 10000, centre: 20000 }` | `our value` (each zone's middle range maximum) |
| `ZONE_GUARD_TIERS` | start `[1, 2, 3]`, intermediate `[2, 3, 4, 5]`, centre `[4, 5, 6, 7]` | `our value` |
| `MINE_GUARD_TOTAL` | `{ start: 900, intermediate: 2000, centre: 4000 }` | `our value` |
| `HOME_MINE_GUARD_TIERS` | `[1, 2]` | `our value` |
| `ZONE_TILES_PER_TREASURE_GROUP` | 64 | `our value` |
| `GROUP_VALUE_DIVISOR` | 4 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor): an object between total ÷ 4 and the total |
| `HOME_MINES` | `["wood", "ore"]` (at every town) | [random map](https://heroes.thelazy.net/index.php/Random_Map) for a player's first town; every town is `our value` |
| `HOME_MINE_DISTANCE` | `[4, 6]` (tiles from the town) | `our value` |
| `HOME_MINE_MAX_COST` | 430 (movement points from the gate) | `our value` |
| `HOME_MINE_COST_SPREAD` | 50 (movement points around the target price) | `our value` |
| `TOWN_LAND_RADIUS` | 7 (tiles without water around a town) | `our value` (equal to `SCOUT_RADIUS_TOWN`) |
| `INTERMEDIATE_ZONE_RARE_MINES` | 2 | `our value` |
| `CENTRE_ZONE_MINES` | `["gold"]` | `our value` |
| `MINE_VALUE` | wood, ore 1500; crystal, gems, sulfur, mercury 3500 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `MINE_VALUE.gold` | 3500 | `our value`; the reference has 7000 |
| `RESOURCE_PILE_VALUE` | wood, ore 1400; crystal, gems, sulfur, mercury 2000; gold 750 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `RESOURCE_PILE_FREQUENCY` | 300 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `RESOURCE_PILE_AMOUNT` | gold 500–1000 in steps of 100; wood, ore 5–10; the others 3–6 | `our value` (kept from the prototype) |
| `CHEST_VALUE`, `CHEST_FREQUENCY` | 1500, 1000 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `CAMPFIRE_VALUE`, `CAMPFIRE_FREQUENCY` | 2000, 500 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `CAMPFIRE_GOLD`, `CAMPFIRE_RESOURCE` | 400–600 gold in steps of 100; 4–6 of one resource | `our value` (kept from the prototype) |
| `ARTIFACT_FREQUENCY` | 150 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `DWELLING_FREQUENCY` | 40 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `DWELLING_SHARE` | `{ S: 0.25, M: 0.5, L: 1 }` | `our value` |
| `NEUTRAL_TOWN_FORT_CHANCE_PERCENT` | 50 | `our value` |

Kept from earlier briefs: `GUARD_PROTECTION`, `GUARD_PROTECTION_INDEX`, `GUARD_MIN_TOTAL`, `GUARD_MIN_AVERAGE_COUNT`, `GUARD_MAX_AVERAGE_COUNT`, `GUARD_SPREAD_FROM`, `GUARD_SPREAD_DIVISOR`, `ARTIFACT_CLASS_AI_VALUE`, `CHEST_CONTENTS`, `CHEST_ARTIFACT_WEIGHT`, `CHEST_ARTIFACT_CLASS` (`map-artifacts.md`); `DWELLING_GUARD_TIERS`, `DWELLING_GUARD_GROWTH_FACTOR` (`creature-dwellings.md`); `NEUTRAL_TOWN_FORT_BUILDINGS`, `NEUTRAL_TOWN_GARRISON_TIERS`, `NEUTRAL_TOWN_GARRISON_WEEKS` (`siege.md`); `TOWN_ROAD_RADIUS`, `ROAD_COST` (`core-numbers.md`); `PRISON_HERO_EXPERIENCE`, `SPELL_SHRINE_LEVELS`, `WITCH_HUT_EXCLUDED_SKILLS` (`map-objects.md`).

## Content tables

`MAP_OBJECTS` rows gain the generator's `value` and `frequency` ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)):

| Type | Value | Frequency |
|---|---|---|
| `windmill` | 2500 | 90 |
| `waterWheel` | 750 | 30 |
| `learningStone` | 1500 | 200 |
| `treeOfKnowledge` | 2500 | 50 |
| `arena` | 3000 | 50 |
| `attackShrine`, `defenseShrine`, `powerShrine`, `knowledgeShrine` | 1500 | 100 |
| `witchHut` | 1500 | 80 |
| `spellShrine` | 2000 | 100 |
| `manaWell` | 250 | 100 |
| `stables` | 200 | 40 |
| `temple` | 100 | 100 |
| `fountain` | 100 | 100 |
| `prison` | 5000 | 30 |

`spellShrine` takes the level-2 shrine's row (its spell level is drawn when it is made, `map-objects.md`); `prison` the level-5 hero row (the middle of our prison experience options). Zone ranges by kind (`ZONE_TREASURE_BANDS`), with their lowest minimum, which decides the zone kind an object's value fits: start **500**, intermediate **3000**, centre **10000**.

Placement pools (`mapgen`): `artifactPlacementPool(cls)` as `map-artifacts.md`; `dwellingPool()` — every basic, non-`summonOnly` creature of tiers 1–7: **7** + **7** faction creatures and **9** neutrals (`creature-dwellings.md`), weight **1** each; `guardPool(tier)` — every non-`summonOnly` creature of the tier, basic and upgraded, of both factions and the neutrals, weight **1** each (`our value`).

## Tests

The user's acceptance: generation tests for every size and player count, and the reachability check. `src/game/mapgen/generate.test.ts` sweeps S/M/L × 2/3/4 players × seeds 1–3 (`example` seeds):

- every player has a town of its faction and one hero at that town; given `heroDefId`s are used; mines of all seven resources exist;
- **starting army**: every starting hero leads only its faction's tier-1–3 basic creatures from its definition's `startingArmy`, the tier-1 stack always, counts **10**–**20**, **4**–**7**, **2**–**3** (`// brief:` `tavern.md`, *What we adopt*);
- **neutral towns**: an unowned town of every `FACTIONS` key and one with `fort` and `citadel`; no `summonOnly` creature anywhere;
- **reachability**: every town, mine, dwelling, visitable object, map artifact and chest reachable from every start (guards passable);
- **home mines** (seeds 1–15, on L 1–5, `example`), walked with the game's own `findPath` and `stepCost`: every town has a wood and an ore mine in its zone and the centre has neither; each is at most **430** points from the gate with the wandering stacks in place and no step in the reach of a stack but the mine's own guard; both in one walk cost at most **1300** points, the slowest hero's day (`core-numbers.md`); a player sees both on day 1; the players' summed walks differ at most **1.5** times (`our value`); no stack stands next to one; no water in the sight circle (radius **7**) of a town; at least half of the zone connections of a map keep a guard, and all the maps together have no fewer passage guards than before home mines (**773**), each size and player count at least **95** % of its own count;
- **guards of mines** (`src/game/mapgen/mineGuards.test.ts`): 200 maps, 90 of S, 70 of M, 40 of L, with 2–4 players: every mine has a stack beside it, everything is reachable, no guard closes a town, the totals above; the starting hero of each faction against the guard of its home mine, at least 200 battles a faction: at least **95 %** won, at most **15 %** of the army's value lost on average (measured: *Bench* below); coming back, not at an owned mine, not while heroes hold the tiles;
- **guards**: the average `armyStrength` of the guards in centre zones exceeds that of start zones on every map;
- **dwellings**: over seeds 1–3 on L every tier 1–7 of every faction and every neutral has a dwelling;
- determinism (same options → same state), L within 5 s, the option checks (2–4 players, at most one human, distinct colours, known factions and heroes);
- **content reachable**: the pools cover every artifact but the spell book and the combination (whose parts are in), every neutral creature, no `summonOnly` creature; every artifact class is placed over the sweep.
- **Bench** of the starting hero against its home guard, 110 maps of S, 220 battles a faction: the Order wins **99.1 %** and loses **8.8 %**, the forest wins **97.7 %** and loses **12.7 %**.
- `map size` literals: S **36**, M **72**, L **108** (`// brief:` this file, *What we adopt*).

## Sources

Study line of T-74: VCMI `RMG_Description.md`.

- https://github.com/vcmi/vcmi/blob/develop/docs/developers/RMG_Description.md (read as raw text) — zones as a graph, zone placement on a grid and by springs, tiles to the nearest zone, guarded connections with roads, treasure placed far from other objects without sealing gaps, obstacles last. Ideas only.
- https://heroes.thelazy.net/index.php?search=random+map+generator — the wiki search for "random map": no page "Random map generator"; the generator's page is "Random Map".
- https://heroes.thelazy.net/index.php/Random_Map — sizes, starting towns and their buildings, neutral towns, sawmill and ore pit near every start, prisons and their experience, roads between towns, regions by terrain and faction, monster strength, bugs.
- https://heroes.thelazy.net/index.php/Template_Editor — zones, connections and their guards, protection index, guard formula, treasure generation, object values and frequencies, mines, dwelling value, zone faction, artifacts barred from the map.
- https://heroes.thelazy.net/index.php/List_of_map_templates — the template list by size and players.
- https://heroes.thelazy.net/index.php/Original_Template_Pack — the reference game's templates as one pack.
- https://heroes.thelazy.net/index.php/2sm4d(3) — treasure ranges of player zones and gold zones of an original template.
- https://heroes.thelazy.net/index.php/Jebus_Cross — treasure ranges of player zones and a central zone of a four-player template.
- https://heroes.thelazy.net/index.php/Small_Ring — empty answer; not used.
- https://heroes.thelazy.net/index.php/Ring — a redirect to artifact slots; not used.
- https://heroes.thelazy.net/index.php/Shadow_of_Death_Manual_Page_10 — the edition's additions; nothing on the generator's numbers.
- https://heroes.thelazy.net/index.php/Mine — mine kinds and daily output.
- https://heroes.thelazy.net/index.php/Road — the three road kinds and their step costs.
- https://heroes.thelazy.net/index.php/Town — the garrison of a town no player owns.
- https://heroes.thelazy.net/index.php/Wandering_monster — a redirect to the next page.
- https://heroes.thelazy.net/index.php/Wandering_creature — wandering stacks as the generator's guards, matched to object value.
- https://heroes.thelazy.net/index.php/Hero — heroes and armies; nothing on starting troops.
- https://heroes.thelazy.net/index.php?search=starting+troops+hero — the search for starting troops; no page beyond `tavern.md`'s.
- https://heroes.thelazy.net/index.php/Template:HeroNew and https://heroes.thelazy.net/index.php/Orrin — the hero card's default troops and their counts; read for `tavern.md` and cited from there for the starting hero's army.

Project files read: `docs/mechanics/map-artifacts.md` (guard formula and keys, chest, pools, combinations), `docs/mechanics/creature-dwellings.md` (dwelling guards, 23 dwellings), `docs/mechanics/map-objects.md` (prisons, shrines, witch hut), `docs/mechanics/siege.md` (neutral town fortification and garrison), `docs/mechanics/tavern.md` (default hero army), `docs/mechanics/core-numbers.md` (road radius), `src/game/mapgen/generate.ts` (the prototype generator), `src/game/content/factions.ts`, `heroes.ts`, `creatures.ts`, `mapObjects.ts`, `artifacts.ts`.
