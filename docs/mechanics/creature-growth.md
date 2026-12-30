# Creature growth and recruitment: the weekly stock of a town's dwellings and how it is hired

> Roadmap stage 3 · T-32 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how many creatures a town's dwellings offer: the weekly growth with all its terms, their order and rounding, when growth is added, how unhired creatures pile up, what a newly built dwelling offers, and how creatures are recruited into the garrison or a visiting hero's army. The code is of stage 3 (`town/growth.ts` `weeklyGrowth`, `applyWeeklyGrowth`; `town/recruit.ts` the command `recruit`; the week-effect extension point `WeekEffect`); the map-dwelling term is recorded now and built in stage 7 (`creature-dwellings.md`, T-72). The fort chain's shares are in `town-hall-fort.md`, the growth buildings' cost and requirement in `town-buildings.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Basic growth.** Each creature has a basic weekly growth, the number its dwelling adds each week with no modifier; it falls as the tier rises, and for tiers 5, 6 and 7 it is **3**, **2** and **1** in every town kind but the elemental one ([growth](https://heroes.thelazy.net/index.php/Growth)). A dwelling and its upgrade share one creature line: the growth buildings and captured map dwellings raise the growth of both forms of the creature at once ([growth](https://heroes.thelazy.net/index.php/Growth), [horde buildings](https://heroes.thelazy.net/index.php/Horde_building)), and a town's level has one recruit stock that both dwellings draw from ([town](https://heroes.thelazy.net/index.php/Town): neutral reinforcement takes its troops out of one count that serves both dwellings of the level).
- **When.** Growth arrives when a new week begins (day 1 of weeks 2, 3, …), in every town dwelling and every map dwelling ([growth](https://heroes.thelazy.net/index.php/Growth)).
- **Accumulation.** In a town, creatures nobody hired stay and the new growth is added on top. A map dwelling instead never holds more than one week's basic growth, so creatures left there are lost ([growth](https://heroes.thelazy.net/index.php/Growth), [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **A newly built dwelling** offers its basic growth at once; the modifiers apply only from the next week's growth ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **The terms and their order** ([growth](https://heroes.thelazy.net/index.php/Growth)): (1) the fortification share, which multiplies the basic growth only — half more with the citadel, double with the castle ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)); (2) and (3) the share and flat bonus of a set of growth artifacts; (4) the town's growth building; (5) **+1** for each map dwelling of that creature the kingdom has flagged, counted in every town of the kingdom ([growth](https://heroes.thelazy.net/index.php/Growth), [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)); (6) a share for the town's grail building; (7) halving for a town nobody owns. The result is rounded down after every step. The wiki's worked example: a basic growth of **7** with the castle gives **14**, and the growth building's **3** comes on top, not before the doubling.
- **Growth buildings** add a fixed number to one tier's growth. In the reference edition: **+6**, **+7**, **+8**, **+8**, **+6** and **+10** to tier-1 creatures whose basic growths are **12**, **14**, **15**, **15**, **12** and **20**; **+4** and **+4** to tier-2 creatures of basic growth **8** and **9**; **+3** and **+3** to tier-3 creatures of basic growth **7** and **5**; **+2** to a tier-5 creature of basic growth **3** ([horde buildings](https://heroes.thelazy.net/index.php/Horde_building) for the amounts, [growth](https://heroes.thelazy.net/index.php/Growth) for the basic growths). Every amount is about half the basic growth.
- **Recruitment.** Hiring a creature costs its price, in every resource of that price, per creature: for example **60** gold for the reference's tier-1 knight-town creature ([manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_85)), **3000** gold and **1** gem for a tier-7 creature of the same town ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). The player chooses a number from 0 to the stock, limited by what the kingdom can pay ([manual, recruiting](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)). Prices are the same in a town and at a map dwelling, except that tier-1 creatures are free at a map dwelling ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Where recruits go.** Recruits join the town's garrison, which holds up to **7** stacks; a stack holds one creature kind only ([manual, garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54), [troop stack](https://heroes.thelazy.net/index.php/Troop_stack)). Only basic creatures are offered at map dwellings ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Special weeks and months.** At a week's start a random creature may get a special week (**25 %** chance; **+5** to its basic dwelling's growth); at a month's start a special month may double the creatures available (**40 %** chance), the plague is another month kind (**10 %**), and the remaining **50 %** of months are plain ([growth](https://heroes.thelazy.net/index.php/Growth)). Map dwellings are not affected.

## Edge cases

- **Only base creatures are hired** (replaced on 2026-12-29 by [creature-growth-paths](creature-growth-paths.md)): the upgraded dwelling opens the advancement of a stack to stage I and no hire; what follows about hiring an upgraded creature is the rule of before.
- **The upgraded dwelling adds no stock.** Building the upgrade of a dwelling that already stands adds nothing; the level keeps its single stock (`our value`, the reading of one shared stock above).
- **Recruiting the upgraded creature** needs the upgraded dwelling; the basic creature can still be recruited from the same stock after the upgrade is built.
- **Same creature in the destination.** A recruit joins an existing stack of the same creature in the destination army, even when every one of the 7 slots is in use; otherwise it takes the first empty slot; with neither it is refused ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack): one kind per stack, at most **7** stacks). A basic and an upgraded creature are different kinds and never share a stack.
- **No dwelling, no growth.** A tier whose dwelling is not built gets no growth and keeps no stock.
- **Rounding of small numbers** ([growth](https://heroes.thelazy.net/index.php/Growth)). A basic growth of **1** gains nothing from the citadel (half of 1 rounds down to 0) and 1 from the castle (`town-hall-fort.md`).
- **Starting dwellings.** A dwelling in a town's `startingBuildings` starts the game with its basic growth in stock, as if built that day (`our value`, the newly-built rule applied to day 1).
- **Day one.** There is no growth on day 1; the first weekly growth comes on day 8 (the first day of week 2, [growth](https://heroes.thelazy.net/index.php/Growth)).
- **Growth artifacts and the grail** of the reference have no counterpart in our content yet; their terms are not built (see *What we change and why*).

## Reference edition vs later edition

- In the later edition map dwellings keep unhired creatures and pile them up like town dwellings ([growth](https://heroes.thelazy.net/index.php/Growth), [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). Not adopted; stage 7 follows the reference edition.
- In the later edition the plague also halves the creatures in flagged map dwellings ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). Not adopted (no week effects).
- The later edition gives the elemental town's tier-7 creature a basic growth of **1** plus a growth building of **+1** instead of a basic growth of **2** ([growth](https://heroes.thelazy.net/index.php/Growth), [horde buildings](https://heroes.thelazy.net/index.php/Horde_building)). Not relevant to our factions; not adopted.
- Town growth terms, accumulation and recruitment: no other known differences on the pages read.

## What we adopt

Boundary: the weekly growth terms with their order and rounding, the week-start timing, accumulation, the first-week stock of a new dwelling, the shared stock of a level, the growth-building pattern, the recruit price per creature and the stack rules are game rules and numbers adopted as facts. No text, picture or proper name of the reference game is copied: reference creatures and buildings appear only in this brief's body text and wiki links, and our creatures, buildings (`drillYard` «Учебный плац», `sanctuaryOfGrowth` «Святилище роста») and texts are our own.

- **Growth at each week start** from week 2 on (`fixed by the user`: «Прирост жилищ в начале недели»), using `DAYS_PER_WEEK` (existing key).
- **The terms** (`fixed by the user`: «база + постройки прироста + Цитадель/Замок + внешние жилища на карте»), applied in the reference order with rounding down after each step ([growth](https://heroes.thelazy.net/index.php/Growth)):
  1. the basic growth of the tier's basic creature (`CreatureDef.growth`);
  2. plus the fort chain's share of the basic growth, rounded down: +50 % with `citadel`, +100 % with `castle` (`fixed by the user`; base and rounding from [growth](https://heroes.thelazy.net/index.php/Growth); see `town-hall-fort.md`);
  3. plus the `growthFlat` of each active growth building of that tier;
  4. plus **1** for each map dwelling of that creature owned by the town's owner ([growth](https://heroes.thelazy.net/index.php/Growth)) — built in stage 7 (`fixed by the user`: «Захват жилища добавляет прирост городу фракции»); 0 until then.
- **Accumulation**: unhired creatures stay; each week's growth is added to the stock (`fixed by the user`: «Существа копятся, если их не нанимают»).
- **New dwelling**: building `dwellingN` adds the tier's basic growth to the stock at once, without any term 2–4 ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **One stock per tier** that both forms of the tier's creature are hired from.
- **Growth-building rule**: a growth building adds half the basic growth of its tier's basic creature, rounded up (`our value` for the rounding: the reference amounts are about half the basic growth, and rounding half up reproduces 9 of the 11 reference amounts, rounding down only 7 — derived from the pairs listed under *How the reference game does it*). It applies to its own tier only, to basic and upgraded creatures alike. At the median basic growths of our corridors' reference rows (`TIER_GROWTH` in `creature-balance.md`: **14** for tier 1, **8** for tier 2, derived there) this gives:
  - `drillYard` (Order, tier 2): **+4** at a basic growth of 8 — the same as both reference tier-2 growth buildings, one of which serves a creature of basic growth 8 ([horde buildings](https://heroes.thelazy.net/index.php/Horde_building));
  - `sanctuaryOfGrowth` (Forest, tier 1): **+7** at a basic growth of 14 — the same as the reference tier-1 growth building whose creature has basic growth 14 ([horde buildings](https://heroes.thelazy.net/index.php/Horde_building), [growth](https://heroes.thelazy.net/index.php/Growth)).
  The content row stores the amount computed by this rule from the faction creature's `growth` in `content/creatures.ts`; a test keeps the two in step.
- **Recruitment** (`fixed by the user`: «Найм в гарнизон города или в армию гостящего героя»): the owner of a town recruits `count` creatures of one tier from its stock, the base creature of the line from the built `dwellingN` (creatures of a later stage are not hired, [creature-growth-paths](creature-growth-paths.md)), paying `CreatureDef.cost × count` in every resource; the recruits go to the garrison or to the army of the hero visiting the town (standing at its entrance), as the player chooses, merging into a stack of the same creature or taking the first empty slot of at most `MAX_ARMY_SLOTS` (**7**, [troop stack](https://heroes.thelazy.net/index.php/Troop_stack)).
- **Week effect only as an extension point** (`fixed by the user`: «Эффект недели … оставляем в движке без случайных событий: только как будущая точка расширения»): the reference's special weeks, months and plague are recorded above and **not adopted**. The growth step asks one function for the week's effect; it always answers "no effect", draws no random number and changes nothing.

## What we change and why

- **No special weeks, months or plague.** The user keeps only the extension point.
- **No halving for towns without an owner.** The reference halves the final growth of a neutral town ([growth](https://heroes.thelazy.net/index.php/Growth)); the user's term list has four terms, so every town grows the same. A neutral town's stock is read only by whoever captures it.
- **No growth-artifact or grail terms.** Our artifact table (stage 1, `artifacts.md`) has no growth bonus and our maps have no grail; if one is added, it enters at its reference position (after the fort share for artifact shares and flat bonuses, last for the grail).
- **The player picks the destination.** The reference manual sends recruits to the garrison ([manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)); the user allows the visiting hero's army too, so `recruit` names the destination.
- **The growth-building amount is a rule, not a copied number**, because our creatures' basic growths are our own; the rule reproduces the reference amount at the same basic growth (8 → 4, 14 → 7; derived, see *What we adopt*).
- **The starting dwelling's first stock** follows the newly-built rule (`our value`; the pages read do not say what a map's starting town offers on day 1).

No part of this brief was stopped. The study line's page `Creature_growth` redirects to `Growth`; `Recruit` does not exist (HTTP 404), and neither does `Recruitment`; recruitment was read from the manual pages and the dwelling page under *Sources*.

## Formula

```
weeklyGrowth(state, townId, tier):
    town    = state.objects[townId]
    active  = activeBuildings(state, townId)
    if no dwelling row of this tier (basic or upgraded) is in town.built: return 0
    base    = CREATURES[FACTIONS[town.faction].creatures basic creature of tier].growth
    g = base                                                                  // term 1
    g = g + floor(base * Σ growthPercent of active rows / 100)                // term 2: 0 / 50 / 100
    g = g + Σ growthFlat of active rows with kind "growth" and row.tier == tier   // term 3
    g = g + EXTERNAL_DWELLING_GROWTH * (map dwellings owned by town.owner whose creature is that basic creature)   // term 4, stage 7; 0 before
    g = weekEffect(state).adjust(tier, g)                                     // extension point: always returns g
    return g

weekEffect(state): WeekEffect = { kind: "none" }                              // never random, never changes growth

applyWeeklyGrowth(state):                                                     // called by the day processing
    if calendar(state.day).dayOfWeek != 1 or state.day == 1: return
    for each town, for each tier: town stock[tier] += weeklyGrowth(state, town.id, tier)

onBuilt(town, "dwellingN"):   town stock[N] += base growth of tier N           // first-week stock, no other term
onBuilt(town, "dwellingNUpgrade1"): nothing                                    // shared stock

recruit(state, townId, creature, count, to: "garrison" | "visiting", toSlot?):
    town owned by the current player                                          // else refused
    tier     = the tier of the town's faction with this base creature                 // else refused
    built: "dwelling<tier>"                                                   // else refused
    1 <= count <= town stock[tier]                                            // else refused
    cost[r]  = CREATURES[creature].cost[r] * count, every resource r
    player's resources >= cost                                                // else refused "resources"
    army = to == "garrison" ? town.garrison : the army of the visiting hero, who must stand at the town's entrance   // else refused
    slot = toSlot when given: a stack of `creature` or an empty slot, else the stack of `creature` in army, else the first empty slot (< MAX_ARMY_SLOTS)   // else refused
    pay cost; town stock[tier] -= count; army[slot] += count of creature; event creaturesRecruited
```

## config.ts keys

| Key | Value | Kind |
|---|---|---|
| `DAYS_PER_WEEK` | 7 (exists) | week length; growth on day 1 of each week (`fixed by the user`) |
| `MAX_ARMY_SLOTS` | **7** (exists) | reference number ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack)) |
| `EXTERNAL_DWELLING_GROWTH` | **1** | reference number ([growth](https://heroes.thelazy.net/index.php/Growth)); added in stage 7 with the map dwellings |

The basic growth is `CreatureDef.growth`; the fort shares (`growthPercent`) and growth-building amounts (`growthFlat`) are content rows of `TOWN_BUILDINGS`. No other key.

## Content tables

- `CreatureDef.growth` of each faction creature: the basic weekly growth, equal to the growth of its tier in `creature-balance.md`. An upgraded creature's `growth` is not read by this rule (the level's growth comes from its basic creature).
- `TOWN_BUILDINGS` growth rows:

| id | faction | kind | tier | effects |
|---|---|---|---|---|
| `drillYard` | `order` | growth | 2 | `growthFlat` = ceil(growth of the Order tier-2 basic creature / 2); **4** at a growth of 8 (`example`) |
| `sanctuaryOfGrowth` | `forest` | growth | 1 | `growthFlat` = ceil(growth of the Forest tier-1 basic creature / 2); **7** at a growth of 14 (`example`) |

- `TOWN_BUILDINGS` fort rows: `citadel` `growthPercent` 50, `castle` `growthPercent` 100 (`fixed by the user`; `town-hall-fort.md`).

## Tests

For `src/game/town/growth.test.ts` and `recruit.test.ts`, with `example` creatures of a test faction: a tier-1 creature with growth 14 and cost 100 gold, a tier-2 creature with growth 8, a tier-7 pair costing 3000 gold + 1 gem (basic) and 5000 gold + 3 gems (upgraded). Each test of a reference rule carries `// brief: docs/mechanics/creature-growth.md#<section>`.

- **Weekly growth, worked examples** (expected values from the formula's terms and rounding):

  | tier, basic growth (`example`) | growth building | fort only | citadel | castle |
  |---|---|---|---|---|
  | 2, growth 8 (`example`) | none | 8 | 12 | 16 |
  | 2, growth 8 (`example`) | `drillYard` +4 | 12 | 16 | 20 |
  | 1, growth 14 (`example`) | `sanctuaryOfGrowth` +7 | 21 | 28 | 35 |
  | 3, growth 7 | a growth building +3 (`example`) | 10 | 13 (7 + 3 + 3) | 17 (7 + 7 + 3; the wiki's order) |
  | 7, growth 1 (`example`) | none | 1 | 1 | 2 |

- **A growth building helps only its tier**: `drillYard` built, tier-1 growth unchanged.
- **No dwelling** (`example` town): tier 3 without `dwelling3` → growth 0, stock 0 after a week start.
- **First-week stock** (`example` inputs; rule from [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)): on day 3 a town with `castle` and `drillYard` builds `dwelling2` (growth 8) → stock 8 at once (not 20); on day 8 stock 28.
- **Two weeks of accumulation** (`example` inputs): a starting town (`dwelling1`, growth 14, `fort` only) → stock 14 on day 1, 28 on day 8, 42 on day 15 with no recruiting; recruiting 10 on day 9 → 32 on day 15. Days 2–7 and 9–14 add nothing.
- **One stock** (`example` inputs): with `dwelling1` and `dwelling1Upgrade1`, stock 14 → recruit 14 → stock 0; one more refused, an upgraded creature refused always. Building `dwelling1Upgrade1` leaves the stock unchanged.
- **Recruitment cost** (`example` prices above): 5 tier-1 creatures → 500 gold paid; 2 basic tier-7 creatures → 6000 gold and 2 gems paid.
- **Destination**: to the garrison → a new garrison stack; to the visiting hero → the hero's army; a stack of the same creature in the destination is increased instead of a new slot.
- **Refusals, state unchanged** (`JSON.stringify` equal; `example` inputs; 7 slots from [troop stack](https://heroes.thelazy.net/index.php/Troop_stack)): count above the stock (stock 8, recruit 9); missing resources (499 gold for 5 × 100); no free slot (destination holds 7 stacks of other creatures); an upgraded creature, with and without `dwellingNUpgrade1`; the visiting-hero destination with no hero at the entrance (hero one tile away); count 0; a town of another player.
- **Merge into a full army** ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack); `example` army): 7 stacks, one of them the recruited creature → allowed, that stack grows.
- **Week effect** (`example` weeks): `weekEffect` returns `{ kind: "none" }` for weeks 1–8 with any seed; growth over three weeks is identical to a run with the extension point bypassed; no RNG state changes during the growth step.

## Sources

Study line of T-32: `Creature_growth`, `Recruit`.

- https://heroes.thelazy.net/index.php/Creature_growth — redirects to https://heroes.thelazy.net/index.php/Growth (timing, terms, order, rounding, special weeks and months, basic growths).
- https://heroes.thelazy.net/index.php/Recruit — no such page (HTTP 404); https://heroes.thelazy.net/index.php/Recruitment — no such page either.
- https://heroes.thelazy.net/index.php/Creature_dwelling — first-week stock of a new dwelling, accumulation, map dwellings and their +1, prices.
- https://heroes.thelazy.net/index.php/Horde_building — growth-building amounts per town and tier.
- https://heroes.thelazy.net/index.php/Fortifications — the citadel and castle shares.
- https://heroes.thelazy.net/index.php/Town — one stock per level in the neutral-reinforcement rule.
- https://heroes.thelazy.net/index.php/Troop_stack (via the redirect `Troop`) — one kind per stack, at most seven stacks.
- First-release manual (on the wiki; the second source of `PROJECT.md` §9 hosts the same manual): https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51 (the recruit window's parts), https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52 (recruiting into the garrison), https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53 (no fact for this brief), https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54 (garrison of seven stacks), https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_85 (a recruit price).

Project files read: `docs/mechanics/creature-balance.md` (`TIER_GROWTH`, corridors), `docs/mechanics/upgrade.md` (upgraded dwellings), `src/game/config.ts` (`DAYS_PER_WEEK`, growth corridors).
