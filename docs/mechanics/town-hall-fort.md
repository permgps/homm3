# Halls and fortifications: town income, the single capitol, and the fort chain's growth and defence

> Roadmap stage 3 · T-31 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes the two building chains every town has: the hall chain, which pays the kingdom gold every day, and the fortification chain, which raises creature growth and, from stage 5, defends the town in a siege. Task 15 builds the incomes and growth shares in stage 3 (`town/income.ts` `townIncome`, the `growthPercent` term of `town/growth.ts` `weeklyGrowth`, the capitol rules in `canBuild` and in town capture); the siege effects are recorded here for stage 5 (`siege.md`, T-53). Costs and requirements of these buildings are in `town-buildings.md`; the full growth formula is in `creature-growth.md`. A number from the reference game sits next to a link to its wiki page; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Four halls, one income.** Every town has a hall that pays gold to its owner every day. The village hall stands in every town and pays **500** gold a day; it is upgraded to the town hall (**1000** a day), then to the city hall (**2000** a day), then to the capitol (**4000** a day) ([halls](https://heroes.thelazy.net/index.php/Halls)). Each step replaces the one below: a town has one hall and earns that hall's income only.
- **Requirements of the halls.** The town hall needs the tavern; the city hall needs the blacksmith, the mage guild and the marketplace; the capitol needs the city hall and the castle-level fortification ([halls table](https://heroes.thelazy.net/index.php/Template:Halls)). The costs are listed in `town-buildings.md`.
- **One capitol per kingdom.** A kingdom may turn only **1** of its city halls into a capitol. If a town with a capitol is captured by a kingdom that already has one, the captured capitol drops back to a city hall; the wiki notes this is the only way a building is ever lost. A map maker can still give one player several capitols on purpose ([halls](https://heroes.thelazy.net/index.php/Halls)).
- **Three fortification steps.** The fort, then the citadel, then the castle ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)):
  - the fort gives the town a wall with a drawbridge; without a fort a siege is fought on an open battlefield ([town](https://heroes.thelazy.net/index.php/Town)); the fort is also the base requirement of every creature dwelling ([fortifications](https://heroes.thelazy.net/index.php/Fortifications));
  - the citadel digs a moat before the wall and raises the main arrow tower, and raises the growth of the town's dwellings by half;
  - the castle raises two more, smaller towers, each with half the main tower's strength, makes the wall sturdier and doubles the dwellings' growth in total.
- **Which growth the shares multiply, and the rounding.** The citadel's and castle's shares multiply only the basic weekly growth of the dwelling, before any other bonus; the growth buildings, captured map dwellings and other bonuses are added after it, and each step rounds down ([growth](https://heroes.thelazy.net/index.php/Growth): the order of the modifiers, the rounding down after every step, and the worked example where a citadel adds **4** to a creature whose basic growth is **9**).
- **Siege strength of the parts** ([fortifications](https://heroes.thelazy.net/index.php/Fortifications), hit points per part): the wall has **4** destructible segments of **2** hit points with a fort or citadel and **3** with a castle; the drawbridge has **2**; the main tower (the keep) **2**, from the citadel; each secondary tower **2**, from the castle. Ground units that step into the moat stop there for the round.
- **Neutral towns.** A neutral town with any fortification gets extra garrison troops at the start of a week with an **80 %** chance, one without a fort with **40 %** ([town](https://heroes.thelazy.net/index.php/Town)).

## Edge cases

- **Capitol already owned.** Building a second capitol is refused while the player owns a town with a capitol, even when the other town has every requirement.
- **Capitol lost, then rebuilt.** A player whose capitol town is captured owns no capitol and may build one again in another town (follows from the one-per-kingdom rule, [halls](https://heroes.thelazy.net/index.php/Halls)).
- **Capturing a capitol while owning none.** The captured capitol stays; the capturer now owns one.
- **Capturing a capitol while owning one.** The captured town loses `capitol` from its built list and keeps `cityHall`, which pays **2000** gold a day again ([halls](https://heroes.thelazy.net/index.php/Halls)).
- **A neutral town with a capitol** is not covered by the pages read. Ours: it keeps it, and the one-per-kingdom rule is checked only for player-owned towns (`our value`).
- **Small growth.** Half of a basic growth of **1** rounds down to 0, so a tier-7 dwelling with a basic growth of 1 gains nothing from the citadel and 1 from the castle (derived from the rounding rule of [growth](https://heroes.thelazy.net/index.php/Growth)).
- **Fort only.** The fort itself adds no growth ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)).
- **Chain effects do not stack.** The castle's doubling replaces the citadel's half, it is not added to it ([fortifications](https://heroes.thelazy.net/index.php/Fortifications) gives 100 % as the castle's whole share); likewise only the top hall pays.

## Reference edition vs later edition

- The later edition draws each fortification step differently on the adventure map, while the reference edition shows only village, fort and capitol pictures ([fortifications](https://heroes.thelazy.net/index.php/Fortifications), [town](https://heroes.thelazy.net/index.php/Town)). Not a rule; not adopted.
- The later edition adds a cannon that can damage the walls ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)). Not adopted (siege is stage 5, reference rules only).
- Hall incomes, the capitol rules and the growth shares: no known differences on the pages read.

## What we adopt

Boundary: the hall incomes, the hall requirements, the one-capitol rule with its capture downgrade, the fort chain's growth shares with their base and rounding, and the siege parts of each fortification step are game rules and numbers adopted as facts. No text, picture or proper name of the reference game is copied; our building ids (`villageHall` … `capitol`, `fort`, `citadel`, `castle`) and their Russian names «Управа», «Ратуша», «Магистрат», «Капитолий», «Форт», «Цитадель», «Замок» are our own wording of generic building kinds.

- **Income 1:1** (`fixed by the user (CL-100)`: «доход 1:1 с HoMM3»): `villageHall` **500**, `townHall` **1000**, `cityHall` **2000**, `capitol` **4000** gold a day ([halls](https://heroes.thelazy.net/index.php/Halls)). A town pays the income of its active hall only (`activeBuildings`: a replaced hall pays nothing). Only a town with an owner pays, to that owner, every day at the owner's day start, like the existing daily income.
- **At most one capitol per player** (`fixed by the user (CL-100)`: «не больше одного Капитолия на игрока»; the reference number is **1**, [halls](https://heroes.thelazy.net/index.php/Halls)). `canBuild` refuses `capitol` while the player owns another town whose built list holds `capitol`. When a player captures a town with `capitol` and already owns a town with `capitol`, the captured town's `capitol` is removed from its built list (the reference downgrade).
- **Growth shares**: `citadel` +50 % and `castle` +100 % of the dwelling's basic growth (`fixed by the user (CL-100)`: «Форт → Цитадель → Замок (оборона и прирост +50% / +100%)»). The share applies to the creature's basic weekly growth only, before growth buildings and map dwellings, and the extra is rounded down ([growth](https://heroes.thelazy.net/index.php/Growth)). The fort adds no growth.
- **Defence** (recorded for stage 5): `fort` gives the wall and the drawbridge, `citadel` adds the moat and the keep, `castle` adds two secondary towers and the sturdier wall, with the hit points above. In content the chain carries `walls` 1, 2 and 3.

## What we change and why

- **No neutral-town reinforcement in stage 3.** The weekly chance of extra troops for neutral towns ([town](https://heroes.thelazy.net/index.php/Town)) is recorded, not built: it is not part of the user's T-31 (CL-100) and the garrison rules are task 14's (`garrison.md`).
- **No map-maker capitols.** Our maps are generated; a player never starts with two capitols, so the reference's exception for hand-made maps does not arise.
- **The prototype's flat town income** (`TOWN_INCOME` = 1000 for every owned town, `our value` of the prototype in `src/game/config.ts`) is replaced by the hall income; a new town (village hall) therefore pays [500](https://heroes.thelazy.net/index.php/Halls) instead of 1000.

No part of this brief was stopped. The study line's pages `Village_Hall`, `Town_Hall`, `City_Hall`, `Capitol` all redirect to the page `Halls`; `Fort` and `Citadel` redirect to `Fortifications`; `Castle_(building)` does not exist (HTTP 404) and its intended page `Castle_(structure)` redirects to `Fortifications`.

## Formula

```
townIncome(state, townId):
    town = state.objects[townId]
    if town.owner is null: return 0
    return Σ income of every building in activeBuildings(state, townId)      // only the top hall has `income`

fortGrowthExtra(state, town, base):                                            // term 2 of weeklyGrowth, creature-growth.md
    p = Σ growthPercent of activeBuildings(state, town.id)                     // 0, 50 (citadel) or 100 (castle)
    return floor(base * p / 100)

canBuild(..., "capitol") additionally:
    no other town with owner == player has "capitol" in its built list        // MAX_CAPITOLS_PER_PLAYER = 1

onTownCaptured(state, town, newOwner):
    if "capitol" in town.built and another town of newOwner has "capitol" in its built list:
        remove "capitol" from town.built                                       // "cityHall" stays and becomes active
```

## config.ts keys

| Key | Value | Kind |
|---|---|---|
| `MAX_CAPITOLS_PER_PLAYER` | **1** | reference number ([halls](https://heroes.thelazy.net/index.php/Halls)), `fixed by the user (CL-100)` |

Incomes, growth shares and wall levels are content rows of `TOWN_BUILDINGS` (below). `TOWN_INCOME` (prototype) is removed or left unused by task 15.

## Content tables

The rows below are the hall and fort rows of both factions' trees (`town-buildings.md`, *Generic rows*); this brief owns their effects.

| id | kind | level | replaces | effects |
|---|---|---|---|---|
| `villageHall` | hall | 1 | — | `income` [500](https://heroes.thelazy.net/index.php/Halls) |
| `townHall` | hall | 2 | `villageHall` | `income` [1000](https://heroes.thelazy.net/index.php/Halls) |
| `cityHall` | hall | 3 | `townHall` | `income` [2000](https://heroes.thelazy.net/index.php/Halls) |
| `capitol` | hall | 4 | `cityHall` | `income` [4000](https://heroes.thelazy.net/index.php/Halls) |
| `fort` | fort | 1 | — | `walls` 1 |
| `citadel` | fort | 2 | `fort` | `walls` 2, `growthPercent` 50 (`fixed by the user (CL-100)`) |
| `castle` | fort | 3 | `citadel` | `walls` 3, `growthPercent` 100 (`fixed by the user (CL-100)`) |

Siege parts per `walls` level, for `siege.md` (stage 5), from [fortifications](https://heroes.thelazy.net/index.php/Fortifications):

| `walls` | wall segments × hit points | drawbridge | keep | secondary towers | moat |
|---|---|---|---|---|---|
| 1 ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)) | 4 × 2 | 2 | — | — | no |
| 2 ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)) | 4 × 2 | 2 | 2 | — | yes |
| 3 ([fortifications](https://heroes.thelazy.net/index.php/Fortifications)) | 4 × 3 | 2 | 2 | 2 × 2 | yes |

## Tests

For `src/game/town/income.test.ts`, `growth.test.ts` and `buildings.test.ts` (task 15) and the capture flow in `src/game/commands.test.ts`; each test of a reference number carries `// brief: docs/mechanics/town-hall-fort.md#<section>` and keeps its expected values in the test file.

- **Income per hall level** ([halls](https://heroes.thelazy.net/index.php/Halls)): a town of player 0 with only `villageHall` → **500**; with `villageHall`, `townHall` → **1000**; with `villageHall`, `townHall`, `cityHall` → **2000**; with all four halls → **4000**. The player's gold rises by exactly that at the next day start. A town without an owner → 0.
- **Second capitol refused** ([halls](https://heroes.thelazy.net/index.php/Halls); players and towns are `example` fixtures): player 0 owns town A with `capitol`; town B of player 0 has `cityHall`, `castle` and the resources → `build capitol` refused, state unchanged. After town A is captured by player 1, `build capitol` in town B succeeds (on a new day).
- **Captured capitol** ([halls](https://heroes.thelazy.net/index.php/Halls); `example` fixtures): player 1 owns a town with `capitol` and captures player 0's town C with `capitol` → C's built list has no `capitol`, keeps `cityHall`, and C pays player 1 **2000** a day. If player 1 owns no capitol, C keeps `capitol` and pays **4000**.
- **Growth with the fort chain** (`example` basic growths; expected values from the rounding rule of [growth](https://heroes.thelazy.net/index.php/Growth)):

  | basic growth (`example`) | fort only | citadel | castle |
  |---|---|---|---|
  | 7 (`example`) | 7 | 10 (7 + floor 3.5) | 14 |
  | 9 (`example`) | 9 | 13 (9 + floor 4.5; the wiki's example) | 18 |
  | 14 (`example`) | 14 | 21 | 28 |
  | 1 (`example`) | 1 | 1 (1 + floor 0.5) | 2 |

- **The share ignores growth buildings**: basic growth 8 (`example`) with `citadel` and a growth building adding 4 (`example`) → 8 + 4 + 4 = **16**, not 18.
- **Chain order**: `citadel` without `fort` refused; `castle` without `citadel` refused; `capitol` without `castle` refused.

## Sources

Study line of T-31: `Village_Hall`, `Town_Hall`, `City_Hall`, `Capitol`, `Fort`, `Citadel`, `Castle_(building)`.

- https://heroes.thelazy.net/index.php/Village_Hall, https://heroes.thelazy.net/index.php/Town_Hall, https://heroes.thelazy.net/index.php/City_Hall, https://heroes.thelazy.net/index.php/Capitol — each redirects to https://heroes.thelazy.net/index.php/Halls (incomes, the one-capitol rule, the capture downgrade).
- https://heroes.thelazy.net/index.php/Template:Halls — hall costs and requirements.
- https://heroes.thelazy.net/index.php/Fort, https://heroes.thelazy.net/index.php/Citadel — redirect to https://heroes.thelazy.net/index.php/Fortifications (walls, towers, moat, growth shares, hit points).
- https://heroes.thelazy.net/index.php/Castle_(building) — no such page (HTTP 404); https://heroes.thelazy.net/index.php/Castle_(structure) redirects to the fortifications page.
- https://heroes.thelazy.net/index.php/Template:Fortifications — fortification costs and requirements.
- https://heroes.thelazy.net/index.php/Growth — which growth the shares multiply, the order of the modifiers and the rounding.
- https://heroes.thelazy.net/index.php/Town — open-field siege without a fort, neutral reinforcement chances.

Project files read: `src/game/config.ts` (`TOWN_INCOME`), `docs/mechanics/upgrade.md`.
