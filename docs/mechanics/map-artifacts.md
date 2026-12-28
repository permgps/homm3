# Artifacts on the map: lying and guarded artifacts, guard strength by value class, picking up, treasure chests, and combinations on generated maps

> Roadmap stage 7 · T-73 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes how artifacts appear on the map and reach a hero: artifacts lying free and artifacts with a guard, which value classes are guarded and how strong the guard is, what picking one up does, the treasure chest with its gold-or-experience choice and its rare artifact, whether a combination artifact is ever placed whole, and that no artifact merchant is built. The rules are built (`ArtifactObject` in `core/types.ts`, `adventure/mapArtifacts.ts`, `ChestObject.artifact`, the `guard` battle target), the map generator places the objects (`artifactPlacementPool(cls)`, `guardPool(tier)`). Slots, backpack, value classes and combinations are `artifacts.md`'s; our artifacts and their classes are `content/artifacts.ts`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Lying artifacts.** Artifacts lie on the map and a hero picks one up by stepping on it; it leaves the map ([artifact](https://heroes.thelazy.net/index.php/Artifact)). (The study name `Artifacts` redirects to the [list of artifacts](https://heroes.thelazy.net/index.php/List_of_artifacts), whose raw text only includes the slot tables; the rules are on the [artifact](https://heroes.thelazy.net/index.php/Artifact) page.)
- **Picking up.** A picked-up artifact goes into its slot when that slot is free, otherwise into the backpack; the backpack holds up to **64** artifacts, and with a full backpack nothing more can be picked up ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **Guarded artifacts.** An artifact on the map may carry a guard that is not drawn on the map. When a hero tries to pick it up, the player is asked whether to fight the guard; a won battle gives the artifact; after a retreat or a lost battle the guards killed stay dead (only the survivors guard it). A map maker may make the guard attack at once without the question ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **Value classes and guards.** The four classes — treasure, minor, major, relic — have AI values **2000**, **5000**, **10000**, **20000**; the class sets how strong the map guards are ([artifact](https://heroes.thelazy.net/index.php/Artifact)). On random maps the generator places random-artifact objects of each class with exactly these values ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), ordinary objects; [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects), artifact row) and guards every valuable object with a monster stack whose total AI value follows from the object's value ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), objects and connections guards):
  - a protection index from **1** to **5** is the map's monster strength (weak **2**, normal **3**, strong **4**) plus the zone's (weak **−1**, average **0**, strong **+1**);
  - total AI value = (value − m1) × c1 + (value − m2) × c2, each difference taken as 0 when negative, with (m1, c1, m2, c2) = (**2500**, **0.5**, **7500**, **0.5**), (**1500**, **0.75**, **7500**, **0.75**), (**1000**, **1**, **7500**, **1**), (**500**, **1.5**, **5000**, **1**), (**0**, **1.5**, **5000**, **1.5**) for indexes 1–5;
  - below **2000** no guard is placed; otherwise a random creature is chosen whose average count total ÷ AI value is not too small for that creature and below **100**; the average is rounded to the nearest whole number; under **4** it is the count, otherwise the count is the average plus one draw minus another, each from 0 to a quarter of the average, so between **75 %** and **125 %** of it.
- **How strong, by class, on a normal map in an average zone** (index **3**; derived from the rule above with the class values): treasure (2000 − 1000) × 1 = **1000** < 2000 → unguarded; minor (5000 − 1000) × 1 = **4000**; major (10000 − 1000) × 1 + (10000 − 7500) × 1 = **11500**; relic (20000 − 1000) × 1 + (20000 − 7500) × 1 = **31500** AI value of guards. On weak settings most artifacts stand unguarded, on strong settings every artifact is guarded ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **Treasure chest.** A chest lies on the map and disappears when a hero takes it. It holds, with these chances: **32 %** — **1000** gold or **500** experience; **32 %** — **1500** gold or **1000** experience; **31 %** — **2000** gold or **1500** experience; **5 %** — an artifact ([treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). With gold or experience the player chooses one of the pair: gold for the kingdom or experience for the hero. A chest with an artifact gives no choice: a random artifact of the treasure class goes into the hero's backpack; if the backpack is full, the chest offers the gold-or-experience choice instead ([treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest)).
- **Combinations are never placed whole.** By default every assembled combination artifact is barred from the generated map: they can be assembled from their parts but are never found on the map already assembled ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), artifacts). The special artifacts — the spell book, scrolls, war machines, the grail — have their own ways in and are not drawn as random artifacts ([artifact](https://heroes.thelazy.net/index.php/Artifact); [template editor](https://heroes.thelazy.net/index.php/Template_Editor)).
- **Merchants.** Artifacts can also be bought from artifact merchants, a building of some town kinds ([artifact](https://heroes.thelazy.net/index.php/Artifact); [random map](https://heroes.thelazy.net/index.php/Random_Map)); it is a town building, not part of this brief's map rules.

## Edge cases

- **The slot is taken**: the artifact goes to the backpack ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **A part that completes a combination when equipped** at pick-up: the reference pages read say nothing; our rule is in *What we adopt*.
- **Declining the guard's fight**: the artifact stays, the hero does not pick it up and stays on its tile ([artifact](https://heroes.thelazy.net/index.php/Artifact): the player is asked first).
- **A lost or fled guard fight**: the guard keeps only its survivors; the next try faces fewer ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **A chest with an artifact and a full backpack** falls back to the gold-or-experience choice ([treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest)); with our unlimited backpack (`artifacts.md`) this never happens.
- **Experience from a chest** is earned experience and gets the learning skill's bonus (`mana-and-experience.md`).
- **A guard total under 2000** means no guard: a treasure-class artifact on a normal map is free (*How*, derived row). Mines are the exception: each has a guard ([map-generator](map-generator.md#guards-of-mines)).
- **The average count rounds half up**: a tie between two whole numbers goes to the larger ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)).
- **The challenge of the combination** (`our value`, [challenges](challenges.md)): the pools of map artifacts and chests leave out its three parts, which the generator places by itself with the guard of their class; a part that fell lies on the map without a guard.

## Reference edition vs later edition

- The later edition makes the strength of treasure guards that block a road configurable in its template editor ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), treasure generation). Not adopted.
- The later edition adds **4** combination artifacts and new ordinary ones ([artifact](https://heroes.thelazy.net/index.php/Artifact); `artifacts.md`). Not adopted; our set is our own.
- The page that records the generator's guard formula and the ban on assembled combinations is the later edition's template editor page; it names no difference from the reference generator for these two rules ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). We take both as the reference's.
- Treasure chest chances and contents, picking up, the four class values: no known differences on the pages read.

## What we adopt

Boundary: lying and guarded artifacts, picking up into a free slot or else the backpack, the guard question before the fight and the guard that keeps only its survivors, the four class values as the measure of guard strength and the generator's rule from value to guard total and count, the chest's three gold-or-experience pairs with their chances and its 5 % treasure-class artifact into the backpack, and that combinations are reached only through their parts are game rules and numbers adopted as facts; no artifact, artifact name, picture or text of the reference game is copied — every artifact placed is one of our own (`content/artifacts.ts`), and the dialogs' texts are ours in `src/i18n/ru.ts`.

- **`ArtifactObject { kind: "artifact"; artifact: string; guard?: ArmySlot[] }`** (`core/types.ts`): a lying artifact has no guard; a guarded one carries its guard on the object (shown on its information card as a stack size word, like a neutral stack).
- **Picking up** (`adventure/mapArtifacts.ts`): stepping on an unguarded artifact gives it to the hero through `giveArtifact`: into a free fitting slot, else to the end of the backpack ([artifact](https://heroes.thelazy.net/index.php/Artifact)); the object is removed; event `artifactFound` with the location the artifact went to. When equipping a part this way completes a combination, the combination assembles and its `artifactAssembled` events follow `artifactFound` (`assembleCompleted`, the automatic assembly of `artifacts.md`). Our backpack has no limit (`artifacts.md`), so a pick-up never fails.
- **Guarded artifacts**: stepping on one opens the encounter question (fight or leave); fighting starts a battle against the guard (`BattleTarget` kind `guard`, `BattleSideState.guardObjectId`); a won battle removes the guard and gives the artifact as above; after a loss or a retreat `guard` keeps the survivors ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **Which classes are guarded, and how strongly**: the generator gives an artifact of class `cls` a guard of total AI value `guardTotal(ARTIFACT_CLASS_VALUE[cls])` at the protection index `GUARD_PROTECTION_INDEX` = **3** (the reference's normal map strength **3** in an average zone **0**, [template editor](https://heroes.thelazy.net/index.php/Template_Editor)): treasure **1000** → no guard; minor **4000**; major **11500**; relic **31500** (derived, *How*). The guard is one stack of one creature drawn by the map generator's `guardPool(tier)`; its count follows the reference rounding and spread (*Formula*). Our creatures' `aiValue` is on the reference scale (`creature-balance.md`), so the totals apply unchanged.
- **Treasure chest** (`ChestObject { gold, exp, artifact? }`, `resolveChest`): when the map is made, each chest draws its contents — **32**: 1000 gold / 500 experience, **32**: 1500 / 1000, **31**: 2000 / 1500, **5**: an artifact (weights out of 100, [treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest)); the artifact is one of our treasure-class artifacts (the spell book excluded). A chest with gold and experience asks the player (gold for the player or experience for the hero, the existing dialog); a chest with an artifact asks nothing and puts the artifact at the end of the hero's backpack ([treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest)). The chest is removed.
- **Combinations are not placed whole** — the answer to the open question of `artifacts.md`: the generator's pools never hold a combination (`ArtifactDef.parts` set) or the spell book; our combination `stargazerRegalia` (relic class) is **not** in the relic placement pool and is reached only by equipping its three parts, which are placed as ordinary artifacts of their own class ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). `artifactPlacementPool(cls)` = every `ARTIFACTS` id of class `cls` without `parts` and other than `spellbook`, weight **1** each (`our value`: the reference draws a random artifact of the class and gives no weights).
- **No artifact merchant** (`fixed by the user`: «торговец артефактами не нужен»): no town building or map object buys or sells artifacts.

## What we change and why

- **The guard is visible on the card, not hidden** (`our value`): the reference's editor guard is invisible until the question, and the reference generator puts a separate monster stack in front of the object instead. Our guard travels with the artifact object (`ArtifactObject.guard`), so one object is one battle target; showing its size on the information card keeps the player as informed as a visible stack would.
- **One protection index for every game** (`our value`): the game's setup has no monster-strength option; index **3** is the reference's default normal strength in an average zone. The map generator adds the zone's monster strength to it, and the difficulty of the game does not change it; the formula takes the index as input.
- **The guard creature's lower count bound**: the reference rejects a creature whose average count is below the middle of that creature's own random-count range, data we do not have; ours rejects a creature whose average count is below `GUARD_MIN_AVERAGE_COUNT` = **4** (`our value`, the count under which the reference stops spreading the count) or at least **100** ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)).
- **No full-backpack fallback** for the chest: our backpack is unlimited (`artifacts.md`).
- **Equal weights in the class pool** (`our value`, above).
- **Pick-up assembles a combination**: a part that completes it is put on and the pick-up runs `assembleCompleted`, as `artifacts.md` → *What we change and why* says of every gift. A first plan sent such a part to the backpack; this decision is the later one. The chest's artifact still goes to the backpack as in the reference.

No part of this brief was stopped.

## Formula

```
ARTIFACT_CLASS_VALUE = { treasure: 2000, minor: 5000, major: 10000, relic: 20000 }

guardTotal(value, index = GUARD_PROTECTION_INDEX):           // reference generator rule
    (m1, c1, m2, c2) = GUARD_PROTECTION[index]
    t = max(0, value − m1) × c1 + max(0, value − m2) × c2
    return t < GUARD_MIN_TOTAL ? 0 : t                       // 0 = no guard

guardStack(total, rng):                                     // the map generator picks the creature from guardPool(tier)
    repeat: c = pick(rng, candidates); avg = roundHalfUp(total / CREATURES[c].aiValue)
            until GUARD_MIN_AVERAGE_COUNT ≤ avg < GUARD_MAX_AVERAGE_COUNT
    if avg < GUARD_SPREAD_FROM: count = avg
    else: q = floor(avg / GUARD_SPREAD_DIVISOR); count = avg + rng(0…q) − rng(0…q)
    return [{ creature: c, count }]

pickUp(state, hero, obj: ArtifactObject):
    if obj.guard non-empty: encounter → fight (target kind "guard") or leave
        win: obj.guard = []; then pick up;  loss/retreat: obj.guard = survivors
    loc = giveArtifact(state, hero, obj.artifact)           // free fitting slot, else backpack
    remove obj; events: artifactFound { location: loc }, then artifactAssembled… if a combination completed

chest at generation: r = rng(0…99)
    r < 32 → (1000, 500); r < 64 → (1500, 1000); r < 95 → (2000, 1500); else artifact = pick(rng, treasure pool)
resolveChest: artifact → backpack end, no choice; else the player's choice: gold to the player or exp via addExperience
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `ARTIFACT_CLASS_VALUE` | `{ treasure: 2000, minor: 5000, major: 10000, relic: 20000 }` | [artifact](https://heroes.thelazy.net/index.php/Artifact); [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `GUARD_PROTECTION` | index 1–5: `[2500, 0.5, 7500, 0.5]`, `[1500, 0.75, 7500, 0.75]`, `[1000, 1, 7500, 1]`, `[500, 1.5, 5000, 1]`, `[0, 1.5, 5000, 1.5]` | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `GUARD_PROTECTION_INDEX` | 3 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor): normal **3** + average **0**; one index for every game is `our value` |
| `GUARD_MIN_TOTAL` | 2000 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `GUARD_MIN_AVERAGE_COUNT` | 4 | `our value` (*What we change and why*) |
| `GUARD_MAX_AVERAGE_COUNT` | 100 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) (exclusive) |
| `GUARD_SPREAD_FROM` | 4 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor) |
| `GUARD_SPREAD_DIVISOR` | 4 | [template editor](https://heroes.thelazy.net/index.php/Template_Editor): each draw 0 … a quarter of the average |
| `CHEST_CONTENTS` | `[{ weight: 32, gold: 1000, exp: 500 }, { weight: 32, gold: 1500, exp: 1000 }, { weight: 31, gold: 2000, exp: 1500 }]` | [treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest) |
| `CHEST_ARTIFACT_WEIGHT` | 5 | [treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest) |
| `CHEST_ARTIFACT_CLASS` | `"treasure"` | [treasure chest](https://heroes.thelazy.net/index.php/Treasure_Chest) |

The guard keys serve every guarded object of the generator (`map-objects.md`'s values, `creature-dwellings.md`'s generator note); they live here because the artifact classes are the first users.

## Content tables

Our artifacts by placement pool (`content/artifacts.ts` when the brief was written):

| Class | Value | Guard total at index 3 | Placement pool | Count |
|---|---|---|---|---|
| treasure | 2000 | none (1000 < 2000) | every treasure artifact except `spellbook` | 13 |
| minor | 5000 | 4000 | every minor artifact (the three parts of `stargazerRegalia` included) | 12 |
| major | 10000 | 11500 | every major artifact | 9 |
| relic | 20000 | 31500 | every relic artifact except the combination `stargazerRegalia`: `ravagerAxe`, `dawnPlate`, `kingsCoffer` | 3 |

Class values: [artifact](https://heroes.thelazy.net/index.php/Artifact). Guard totals: derived from the class values and `GUARD_PROTECTION[3]` ([template editor](https://heroes.thelazy.net/index.php/Template_Editor)). The counts are derived from `content/artifacts.ts` (treasure 14 − the spell book; relic 4 − the combination); the chest's artifact pool is the treasure pool.

## Tests

The user's acceptance: pick-up and guard tests. Expected values are literals with `// brief: docs/mechanics/map-artifacts.md#…`; inputs marked `example` are ours; a fixed seed for every draw.

- **Pick-up into a slot**: a hero with an empty head slot steps on a head artifact: it is equipped there, the object is gone, `artifactFound` names the slot.
- **Pick-up into the backpack**: the same with the head slot taken: the artifact is at the end of the backpack.
- **Pick-up completes a combination**: a hero wearing two parts picks up the third (fitting free slot): `artifactFound` then `artifactAssembled`.
- **Guarded artifact**: stepping on it asks; leaving changes nothing; a won battle gives the artifact and removes the object; after a lost battle with **3** of **10** guards killed (`example`) the guard holds **7**.
- **Guard totals**: `guardTotal(2000)` = **0**; `guardTotal(5000)` = **4000**; `guardTotal(10000)` = **11500**; `guardTotal(20000)` = **31500** at index 3; at index 5 `guardTotal(9000)` = **19500** and at index 1 `guardTotal(9000)` = **4000** (the page's two worked examples, [template editor](https://heroes.thelazy.net/index.php/Template_Editor)); at index 1 `guardTotal(5000)` = **0** (1250 < 2000, the page's prison example).
- **Guard count**: total **4000** with a creature of AI value **1000** (`example`) → **4**, spread **3**…**5**; with AI value **2000** → **2** (under 4, no spread); the rounding of 2.5 is **3**.
- **Chest draws**: over the fixed-seed generator, the four outcomes occur and only these pairs appear; a chest with gold and experience: choosing gold adds **1500** gold (`example` pair), choosing experience adds **1000** experience; a chest with an artifact puts a treasure artifact at the end of the backpack and asks nothing.
- **Pools**: `artifactPlacementPool("relic")` holds no artifact with `parts` and no `spellbook`; `artifactPlacementPool("treasure")` has no `spellbook`; every pool member has the asked class.
- **No merchant**: no building or map object type sells artifacts (a scope check over `TOWN_BUILDINGS` and `MAP_OBJECTS`).

## Sources

Study line of T-73: `Artifacts`, the treasure chest page.

- https://heroes.thelazy.net/index.php/Artifacts — redirect to the list of artifacts.
- https://heroes.thelazy.net/index.php/List_of_artifacts — the slot tables only (transclusions), no map rule.
- https://heroes.thelazy.net/index.php/Artifact — picking up, slot or backpack, the 64 limit, guarded artifacts and the question, survivors after a lost fight, the four classes and their values, special artifacts, merchants.
- https://heroes.thelazy.net/index.php/Combination_artifacts — redirect to the combination page.
- https://heroes.thelazy.net/index.php/Combination_artifact — the combinations; nothing on map placement.
- https://heroes.thelazy.net/index.php/Treasure_Chest — the chances and contents, the choice, the artifact into the backpack, the full-backpack fallback, the chest disappears.
- https://heroes.thelazy.net/index.php/List_of_adventure_map_objects — the chest and artifact rows with their generator values.
- https://heroes.thelazy.net/index.php/Template_Editor — the generator's random-artifact objects by class, the ban on assembled combinations, special artifacts, the guard formula with its five protection levels and worked examples.
- https://heroes.thelazy.net/index.php/Random_Map — which artifacts are guarded under weak and strong monster settings.
- Wiki search for "random map generator", "combination artifacts random maps" and "guard strength artifact" (https://heroes.thelazy.net/index.php?search=…) — located the template editor and random map pages.

Project files read: `docs/mechanics/artifacts.md` (classes, backpack, combinations, `giveArtifact`), `docs/mechanics/mana-and-experience.md` (chest experience, learning), `docs/mechanics/creature-balance.md` (AI values on the reference scale), `src/game/content/artifacts.ts` (classes, the combination and its parts), `src/game/core/types.ts` (`ChestObject`), `src/game/adventure/objects.ts` (`resolveChest`), `src/game/mapgen/generate.ts` (today's chest pairs).
