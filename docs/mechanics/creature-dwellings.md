# Map dwellings: weekly stock, recruitment, capture by flagging, guards, and the growth an owned dwelling adds to its towns

> Roadmap stage 7 · T-72 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes the creature dwellings that stand on the map outside towns: how many creatures one offers each week and what happens to those nobody hired, what recruiting there costs and where the recruits go, how a hero takes a dwelling for its player, which dwellings are guarded and by how many creatures, and the weekly growth an owned dwelling adds to its player's towns. They are built (`DwellingObject` in `core/types.ts`, `adventure/dwellings.ts`, the recruit dialog opened from the map, the external-dwelling term of `weeklyGrowth`), and the map generator places them. The town growth formula with all its terms is `creature-growth.md`'s; this brief owns its map-dwelling term. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **What it is.** A map dwelling houses one creature kind, which a visiting hero may hire; every kind of the town line-ups and most neutral kinds has one ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling), table of external dwellings; [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). Only the basic (not upgraded) creature is offered ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). (The study name `Creature_generator` is not a page of the wiki; `Creature_dwelling` is its page.)
- **Weekly stock.** When a week begins, each map dwelling gets its creature's weekly growth ([growth](https://heroes.thelazy.net/index.php/Growth)). Unlike a town, a map dwelling never holds more than one week's basic growth: creatures nobody hired are lost when the new week starts ([growth](https://heroes.thelazy.net/index.php/Growth); [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). The table gives the stock per dwelling, for example **14** for a tier-1 creature, **4** for tier 4, **1** for tier 7 ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). Special weeks and months do not touch map dwellings (`creature-growth.md`, [growth](https://heroes.thelazy.net/index.php/Growth)).
- **Price.** A creature costs the same at a map dwelling as in a town, every resource of its price per creature, except tier-1 creatures, which are free at a map dwelling ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling); its table lists the tier-1 rows as free).
- **Hiring needs a visit.** Only a hero standing at the dwelling hires from it, unlike town dwellings, from which the player hires into the garrison ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Capture.** A visiting hero puts its player's flag on the dwelling; a dwelling flagged by an enemy changes owner the same way ([flag](https://heroes.thelazy.net/index.php/Flag); [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). A hero of an allied player neither re-flags nor hires ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Growth for towns.** While a player owns a map dwelling, each of its towns that has the dwelling's creature gets **+1** to that creature's weekly growth, for both the basic and the upgraded form, and one dwelling counts in every such town of the kingdom ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling); [growth](https://heroes.thelazy.net/index.php/Growth): one per flagged dwelling, all kingdom). The term is added after the fortification share and the growth building, rounded down at each step (`creature-growth.md` → *Formula*, step 4; [growth](https://heroes.thelazy.net/index.php/Growth)).
- **Guards.** A dwelling of tier **5**, **6** or **7** has a guard of basic creatures of its own kind, three times the weekly growth: **9**, **6** and **3** ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). The guards return in full at the start of each week, so after one fight the dwelling can be flagged without a fight by any hero for the rest of that week. If the attacker retreats or loses, only the surviving guards remain for the next attacker of the same week. A dwelling flagged from the start is guarded against enemies in the first week ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Random maps.** The generator places only dwellings of the zone's faction in a zone, any number per map and zone; a dwelling's value is the creature's AI value × (weekly growth × (1 + n/N) + n/2), with N the zones that hold a town and n those whose main town is of the dwelling's faction; the generator's monster guards then follow that value ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), creature dwellings, objects and connections guards). The guard rule by value is written in `map-artifacts.md` → *Formula*.

## Edge cases

- **No accumulation**: a dwelling whose **4** creatures (`example`) were not hired holds **4**, not **8**, in the next week ([growth](https://heroes.thelazy.net/index.php/Growth)).
- **Partial hire**: the rest stays until the week ends ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling): the stock is a pool like a town's, capped at one week).
- **Recruits need room**: the recruits join the visiting hero's army in a stack of the same creature or a free slot (`creature-growth.md` → recruitment; [troop stack](https://heroes.thelazy.net/index.php/Troop_stack): at most **7** stacks). With seven other creatures and no matching stack, nothing can be hired.
- **A neutral creature's dwelling** adds growth to no town, since no town recruits neutrals (derived from the growth rule: only towns that have the creature).
- **A dwelling of the other faction** still adds growth to a town that has that creature: with our two factions, only to towns of its faction (derived from the same rule).
- **Guards and the owner**: the owner's own heroes are not stopped by the guards (derived: guards fight to keep enemies off a flagged dwelling, [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)); after a week start the guards stand again against any other player.
- **A lost fight** leaves the survivors; they are not refilled until the week start ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).

## Reference edition vs later edition

- In the later edition a map dwelling keeps unhired creatures and piles them up like a town dwelling ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling); [growth](https://heroes.thelazy.net/index.php/Growth)). Not adopted; the reference edition's one-week stock is also the user's rule (`fixed by the user`: «найм раз в неделю»).
- In the later edition the plague month halves the creatures of flagged map dwellings ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). Not adopted (no week or month effects, `creature-growth.md`).
- The later edition changes the guards and growth of one tier-7 dwelling of the elemental town and adds dwellings for its new town kinds and neutrals ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). Not adopted; our line-ups are our own.
- Price, capture, the growth term and the guard rule for tiers 5–7: no known differences on the pages read.

## What we adopt

Boundary: the weekly refill to one week's growth without accumulation, the town price with tier 1 free, hiring only by a visiting hero into its army, capture by visiting, the +1 weekly growth per owned dwelling in every town of the owner that has the creature, and the guards of tiers 5–7 of three times the growth that return each week are game rules and numbers adopted as facts; no dwelling name, picture or text of the reference game is copied — every dwelling is the dwelling of one of our own creatures, named in `src/i18n/ru.ts`.

- **One dwelling per basic creature**: `DwellingObject` names the creature id it houses; dwellings exist for tiers **1**–**7** of both factions and for every neutral creature (*Content tables*; `fixed by the user`: «уровней 1–7 обеих фракций и нейтралов»). The upgraded form is never offered ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Stock**: at every week start each map dwelling's stock is set to its creature's `growth` (`CreatureDef.growth`), owned or not; nothing accumulates ([growth](https://heroes.thelazy.net/index.php/Growth); `fixed by the user`: weekly hiring). A new map starts each dwelling with one week's growth (`our value`; the pages read do not say what a dwelling holds on day 1).
- **Price**: `CreatureDef.cost` per creature, every resource; free for tier **1** (`DWELLING_FREE_TIER`, [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **Recruiting**: only the hero standing at the dwelling, only after it is its player's; the recruit dialog of the town opens from the map (`townController` holds the dwelling's open state, `src/ui/App.tsx` mounts `RecruitDialog`); the count is from 0 to the stock, limited by what the player can pay and by room in the army; recruits join a stack of the same creature or a free slot of the hero's army; the command may name the place (`toSlot`), as the computer player does to spare a stack that is close to its next stage ([adventure-ai](adventure-ai.md#growth-of-stacks)). Event `dwellingRecruited`.
- **Capture**: a visit by a hero of another player (after its guards, if any, are beaten or gone) sets `owner` to that player; event for the flag change; a visit by the owner opens the recruit dialog directly.
- **Growth term**: for each town, for its creature of tier t, `+ EXTERNAL_DWELLING_GROWTH × (map dwellings owned by the town's owner whose creature is that tier's basic creature)`, `EXTERNAL_DWELLING_GROWTH` = **1** ([growth](https://heroes.thelazy.net/index.php/Growth); `creature-growth.md` → *config.ts keys*); `fixed by the user`: «Захват жилища добавляет прирост городу фракции». It is step 4 of `creature-growth.md`'s formula and serves both the basic and the upgraded dwelling of that tier, which share one stock.
- **Guards**: tiers **5**, **6**, **7** (`DWELLING_GUARD_TIERS`) get a guard of `DWELLING_GUARD_GROWTH_FACTOR` = **3** × growth basic creatures of the dwelling's own kind ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)). At every week start the guard is restored in full; a guard fights a hero of any player but the owner; a won fight removes it until the week start; after a retreat or a loss the survivors stay. The fight is a battle against the dwelling's guard (`BattleTarget` kind `guard`).

## What we change and why

- **No generator guard on top of the dwelling's own guard** (`our value`): the reference generator may also put a value-based monster stack in front of a dwelling ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)); our dwellings carry only the tier-5–7 guard of the reference dwelling itself, so one battle decides a dwelling and our small maps are not crowded with guards. The map generator guards the passages between zones and the treasure groups on its own ([map-generator](map-generator.md)).
- **Day-1 stock** (`our value`, above).
- **No dwelling flagged at the start**: our generator gives no player a map dwelling at the start, so the first-week rule for pre-flagged dwellings does not arise.
- **Neutral dwellings for every neutral creature**: our neutrals are tiers 1–3 only (`neutral-creatures.md`, `content/creatures.ts`), so the neutral dwellings are of tiers 1–3 and none is guarded; the user's "tiers 1–7 of the neutrals" is met by every neutral tier there is.
- **No allied visit rule**: no alliances in this game.

No part of this brief was stopped.

## Formula

```
weekStart(state):                                   // after the town growth of creature-growth.md
    for d in map dwellings:
        d.available = CREATURES[d.creature].growth                    // reset, no accumulation
        if CREATURES[d.creature].tier ∈ DWELLING_GUARD_TIERS:
            d.guard = [{ creature: d.creature, count: DWELLING_GUARD_GROWTH_FACTOR × growth }]

visitDwelling(state, hero, d):
    if d.owner ≠ hero.owner:
        if d.guard has creatures: encounter → battle (target kind "guard"); on win: d.guard = []; on loss/retreat: d.guard = survivors
        if d.guard is empty: d.owner = hero.owner; events: dwellingCaptured
    if d.owner = hero.owner: open the recruit dialog for (hero, d)

recruitAtDwelling(state, heroId, dwellingId, count, toSlot?):
    refuse "rule": hero not standing at d, d.owner ≠ hero.owner, count < 1 or count > d.available,
                  no stack of d.creature and no free slot in hero.army, or toSlot holds another creature
    refuse "invalid": toSlot is no place of an army (0 … MAX_ARMY_SLOTS − 1)
    price = tier(d.creature) = DWELLING_FREE_TIER ? {} : CREATURES[d.creature].cost × count
    refuse "resources": player cannot pay price
    pay; d.available −= count; add count to hero.army: into the stack at toSlot or as a stack of their own there when it is free,
                                       without toSlot into the first stack of d.creature, else a free slot; events: dwellingRecruited

weeklyGrowth(state, town, tier) term 4 (creature-growth.md):
    + EXTERNAL_DWELLING_GROWTH × |{ d : d.owner = town.owner, d.creature = basic creature of (town.faction, tier) }|
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `EXTERNAL_DWELLING_GROWTH` | 1 | [growth](https://heroes.thelazy.net/index.php/Growth); named in `creature-growth.md`, added in stage 7 |
| `DWELLING_FREE_TIER` | 1 | [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling): tier-1 creatures free |
| `DWELLING_GUARD_TIERS` | `[5, 6, 7]` | [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling) |
| `DWELLING_GUARD_GROWTH_FACTOR` | 3 | [creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling): guards are growth × 3 |

## Content tables

Dwellings exist for tiers 1–7 of both factions and for the neutrals: one dwelling kind per basic, recruitable creature — **7** for `order`, **7** for `forest`, **9** for the neutrals — **23** in all (derived: 7 + 7 + 9). The four summoned spirits have none (`summonOnly`). Growth and price are the creature's own (`content/creatures.ts`, the final values); the guard is derived: 3 × growth for tiers 5–7.

| Faction | Tier | Creature id | Weekly stock | Price per creature | Guard |
|---|---|---|---|---|---|
| order | 1 | `slinger` | 14 | free | — |
| order | 2 | `shieldbearer` | 8 | 110 gold | — |
| order | 3 | `wolfhound` | 7 | 200 gold | — |
| order | 4 | `crossbowman` | 4 | 295 gold | — |
| order | 5 | `standardBearer` | 3 | 395 gold | 9 `standardBearer` |
| order | 6 | `templar` | 2 | 805 gold | 6 `templar` |
| order | 7 | `sunLion` | 1 | 2240 gold | 3 `sunLion` |
| forest | 1 | `hornetSwarm` | 14 | free | — |
| forest | 2 | `falconer` | 8 | 120 gold | — |
| forest | 3 | `boar` | 7 | 230 gold | — |
| forest | 4 | `brownBear` | 4 | 295 gold | — |
| forest | 5 | `druid` | 3 | 385 gold | 9 `druid` |
| forest | 6 | `werewolf` | 2 | 950 gold | 6 `werewolf` |
| forest | 7 | `emeraldSerpent` | 1 | 2340 gold | 3 `emeraldSerpent` |
| neutral | 1 | `militia` | 14 | free | — |
| neutral | 1 | `boneWarrior` | 14 | free | — |
| neutral | 2 | `archer` | 8 | 105 gold | — |
| neutral | 2 | `bandit` | 8 | 95 gold | — |
| neutral | 2 | `cultist` | 8 | 120 gold | — |
| neutral | 2 | `marauder` | 8 | 110 gold | — |
| neutral | 3 | `swordsman` | 7 | 175 gold | — |
| neutral | 3 | `sentinel` | 7 | 185 gold | — |
| neutral | 3 | `warden` | 7 | 185 gold | — |

The stock, price and guard columns are read from `content/creatures.ts` as it stood when the brief was written (they are our creatures' values, not reference numbers); the rules that turn them into a stock, a price and a guard are the reference's (*What we adopt*). If a later balance change alters a creature, the table follows the creature, not the reverse.

Persisted shape as proposed here (the built one is in `core/types.ts`, where `guard` is optional): `DwellingObject { kind: "dwelling"; creature: string; owner: number | null; available: number; guard: ArmySlot[] }`.

## Tests

The user's acceptance: growth and recruitment tests. Expected values are literals with `// brief: docs/mechanics/creature-dwellings.md#…`; inputs marked `example` are ours.

- **Weekly refill without accumulation**: a tier-4 dwelling (`example`: growth **4**) with **4** left at the week's end holds **4** after the week start; with **1** left, also **4**.
- **Price**: hiring **3** of a tier-2 creature (`example`: 110 gold each) costs **330**; hiring **10** tier-1 creatures costs nothing; with too little gold: refused, state unchanged.
- **Stock limit**: hiring more than `available` is refused; hiring **2** of **4** leaves **2**.
- **Army room**: a hero with seven other creatures cannot hire; with a stack of the same creature it can.
- **A named place**: beside a stack of the same creature the hired may stand in a free place of their own or join another stack of the creature; the place of another creature, or what is no place, is refused and changes nothing.
- **Only at the dwelling, only the owner**: a hero not standing at it, or of another player, cannot hire.
- **Capture**: an unguarded dwelling visited by player 1 becomes player 1's; visited by player 2 later, player 2's.
- **Growth term** (`creature-growth.md`): a town whose tier-1 basic growth is **14** (`example`) gets **15** with one owned dwelling of that creature and **16** with two; a dwelling owned by another player adds nothing; a neutral creature's dwelling adds nothing; the term counts for the upgraded form's stock too.
- **Guards**: a tier-7 dwelling with growth **1** has a guard of **3**; tier 5 with growth **3** → **9**; tier 4 → none; a won fight clears the guard and flags the dwelling; after a lost fight the survivors stay; at the week start the guard is full again; the owner's hero is not stopped.

## Sources

Study line of T-72: `Creature_generator`. The page name was opened and answers "not found"; the dwelling page is its counterpart.

- https://heroes.thelazy.net/index.php/Creature_generator — not found (404).
- https://heroes.thelazy.net/index.php/Creature_Generator — other spelling, not found (404).
- https://heroes.thelazy.net/index.php/Creature_dwelling — map dwellings: stock without accumulation, only basic creatures, price with tier 1 free, hiring by visit, +1 growth per flagged dwelling, guards of tiers 5–7 and their weekly return, allied visits, the table of all external dwellings with growth and price, later-edition changes.
- https://heroes.thelazy.net/index.php/Growth — growth at the week start in map dwellings, the one-week cap, +1 per flagged dwelling for the whole kingdom, rounding per step.
- https://heroes.thelazy.net/index.php/Flagged — redirect to the flag page.
- https://heroes.thelazy.net/index.php/Flag — what flagging an object means.
- https://heroes.thelazy.net/index.php/List_of_adventure_map_objects — the dwelling row: +1 growth, guards 9/6/3.
- https://heroes.thelazy.net/index.php/Template_Editor — the generator's dwelling placement and value formula; the guard rule by value.
- https://heroes.thelazy.net/index.php/Troop_stack — seven stacks in an army.

Project files read: `docs/mechanics/creature-growth.md` (the growth formula, step 4, `EXTERNAL_DWELLING_GROWTH`), `docs/mechanics/neutral-creatures.md` (neutral line-up), `src/game/content/creatures.ts` (tiers, growth, cost).
