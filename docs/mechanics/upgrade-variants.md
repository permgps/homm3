# Upgrade variants: some creatures have two upgrades to choose from

> T-134, T-135 · Rules studied: the reference edition · Research date: 2026-12-24

> **Replaced in part by [creature-growth-paths](creature-growth-paths.md).** The variants of an upgrade are the two directions of stage I, onslaught and fortitude, offered in this order; `FACTIONS[faction].creatures[tier]` is `{ base, stages }`. Only base creatures are hired, by the computer player too: the hire of variants from one dwelling and the choice of the computer player below are gone. The numbers of the creatures are in force.

This brief fixes the second variant of an upgrade: how it is hired and upgraded into, the four creatures that have one, and how the computer player chooses. The rule of the upgrade itself stays in [upgrade](upgrade.md), the method of the numbers in [creature-balance](creature-balance.md). A number of our own is marked `our value`.

## How the reference game does it

- **One upgrade per creature.** Every level of a town has a basic creature and one upgrade of it ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)); the upgraded dwelling hires the upgraded form ([town](https://heroes.thelazy.net/index.php/Town)). A choice between two upgrades is a departure from this.
- **The fifth game of the series** gives one. Its second add-on has an alternate upgrade for every creature ([the game](https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_V)); an upgraded dwelling offers both forms whenever creatures are hired, and an upgraded creature may be changed into the other form for a small fee ([the add-on](https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_V:_Tribes_of_the_East)).

### The idea from another game

That a creature may grow along one of several branches is also the idea of Brigandine: a trained monster may take another form there, and some abilities belong to one form only ([the basics of Grand Edition](https://gemelog.jp/games/brigandine-grand-edition/basics/)). The page on [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia) tells only of monsters that rise in level, so that link is a general one. Only the idea is taken. Changed: a branch is paid for in a town and does not come with experience, because our stacks have veteran ranks for that ([stack-experience](stack-experience.md)); there are two branches of one step, not a tree; the creatures, their numbers, names and texts are ours.

## Edge cases

- **One dwelling, one stock.** The upgraded dwelling of the tier opens every variant; there is nothing more to build. The basic creature and all variants are hired from the one weekly stock of the tier.
- **A variant never becomes another variant**, nor the basic creature again: refused by the rule.
- **Two variants in one army** are two different creatures: each takes a slot, they do not merge, and an army of one faction does not lose morale by them.
- **The specialist** of the basic creature strengthens every variant, each by its own attack and defense.
- **Kin.** For the reaction of a neutral stack every variant is of the kind of its basic creature.
- **Neutral guards** may be of any variant, each with the weight of any other creature. A map dwelling, a reward of an errand, a starting army and the guard of a neutral town give basic creatures, as before.
- **Not enough resources** for one variant does not close the other: each has its own price and its own refusal.
- **Old armies and saves.** Today's upgrades keep their ids, their numbers and their place as the first variant, so nothing in a save changes; its upgraded stacks are upgraded for good.

## Reference edition vs later edition

- No known differences: a creature of a town has one upgrade in both ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)).

## What we adopt

Boundary: that an upgraded dwelling opens a choice of two forms, and the price as a difference of two prices, are rules, adopted as facts ([upgrade](upgrade.md)); no name, text, picture or table of another game is copied.

- The choice is made at every hire and at every upgrade, not once for the town.
- The price of an upgrade is the difference to the price of the basic creature, for each variant its own.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| creatures with a second variant | **4**: tiers 4 and 6 of the order, tiers 4 and 5 of the forest | the user's list. In the fifth game every creature has one; four are enough for a choice of army and are seen as something special |
| changing a variant into the other | never | the choice should weigh something; a small fee would make it a detail |
| price of the second variant | within **10 %** of the first | the choice is between two uses, not between dear and cheap |
| worth of a variant that brings a lacking role, for the computer | × **1.15** | the user's starting number: it turns a choice between near variants and never makes a clearly weaker one win |
| an army lacks a role below | **a quarter** of its AI value | the user's starting number |

### The four creatures

| Creature | Beside | What it is for | Abilities |
|---|---|---|---|
| `siegeCrossbowman` | `heavyCrossbowman` | besieging: a wall does not weaken its shot, its bolt ignores a fifth of the defense; weak hand to hand | `shooter`, `noObstaclePenalty`, `defenseReduction` 20 % |
| `oathkeeper` | `paladin` | holding a line and guarding neighbours from magic; the enemy may strike back at it | `mindImmunity`, `magicResistanceAura` 20 %, `retaliations` 2 |
| `stoneBear` | `rogueBear` | holding: sturdier and slower, strikes back twice, strikes once | `fearless`, `retaliations` 2 |
| `thornDruid` | `archdruid` | weakening the enemy where its sibling blesses its own | `shooter`, `spellOnHit`: `weakness`, chance 20 %, school level 2, power 3 |

The four abilities and their parameters already exist in the library ([creature-abilities](creature-abilities.md)); the parameters of `spellOnHit` are those of the tier 1 upgrade of the forest.

### How the numbers were found

Each row went through the steps of the method ([creature-balance](creature-balance.md)): stats inside the corridor of its tier, `aiValue` and `fightValue` by the formula (±1), the price from the ratio of the tier, and at last the two limits of this brief. None of the four equals a row of the reference. All stats are `our value`.

| Creature | att/def/dmg/hp/speed/shots | AI / fight value | Price | First variant: AI value, price | Why so |
|---|---|---|---|---|---|
| `siegeCrossbowman` | 13/8/7–9/32/5/14 | 576 / 473 | 355 | 593, 365 | the attack for the bolt, a defense below the basic creature's, slower than its sibling |
| `oathkeeper` | 15/17/14–27/113/7/0 | 1899 / 1802 | 1090 | 2026, 1160 | the formula pays nothing for its three abilities, so its health is far above its sibling's; one hex slower |
| `stoneBear` | 11/10/6–8/52/5/0 | 564 / 600 | 345 | 590, 360 | nearly twice the health of its sibling, one hex slower |
| `thornDruid` | 15/15/10–16/31/6/12 | 828 / 631 | 505 | 797, 485 | more attack and damage than its sibling, less defense and health |

**Faction strength** (Σ AI value × weekly growth of the upgraded creatures) keeps `FACTION_STRENGTH_TOLERANCE` for every combination of variants: the order has 22 442 with the first variants, 22 374 with `siegeCrossbowman`, 22 188 with `oathkeeper` and 22 120 with both; the forest 23 882, 23 778 with `stoneBear`, 23 975 with `thornDruid` and 23 871 with both. The limits are 19 760.7 and 24 152.0.

### Bench

- **The pair of the bench** fights with basic creatures only (`npm run sim -- battles --baseline`), so the variants do not move it: the first faction wins **70.50 %**, as before them.
- **Whole games** (`npm run sim -- games --baseline`, 160 games of seed 1): **24** without a winner by day 112 against 26 of the baseline; the limit of the bench is 35.
- **Variant against sibling.** The computer fights an army of the other faction in the field, 200 battles a row, the tier under test five weeks of growth strong and the others three. Read only the difference inside a row; it has an error of about five points.

| Tier | With the first variant | With the second |
|---|---|---|
| order 4 | 86.0 % | 87.5 % |
| order 6 | 99.5 % | 100 % |
| forest 4 | 61.0 % | 39.5 % |
| forest 5 | 39.0 % | 41.5 % |

The bench figures above were measured with the stats before the revaluation of [creature-balance](creature-balance.md). `stoneBear` was the weaker one in an open field: the formula of that time gave nothing for the double strike of `rogueBear` (it now weighs 0.2), so equal values were not equal blows. Three other rows with the same value (more damage or attack for less health) won 38.7–43.3 % against 38.7 % of this one over 150 battles, so no split of its stats closed the gap, and a greater value would have made the computer hire it always.

## Formula

```
line(town, creature)    = the tier whose basic creature or variants hold the creature        // none: refused "rule"
recruit(creature)       : the basic creature needs the dwelling, a variant the upgraded dwelling of its tier;
                          price = CREATURES[creature].cost × count; stock of the tier −= count
upgradeCheck(stack)     = for each variant of the stack's creature, when that is a basic one of the town's faction:
                          { to, cost = (cost of the variant − cost of the basic creature) × count,
                            refusal: "rule" without the upgraded dwelling, "resources" when unpaid, else null }
upgradeStack(stack, to) : `to` must be in that list without a refusal

role(creature)          : shooter: `shooter`; support: `moraleAura` or `luckAura` for its own side, `magicResistanceAura`,
                          `reviveAlly`, or `spellcaster` aimed at allies; holding: `retaliations` of 2 or more
army                    = the garrison row of the town and the stacks of the hero visiting it
lacks(role)             = Σ value of stacks with the role < AI_ROLE_MIN_SHARE × Σ value of all stacks      // value = count × aiValue
worth(variant)          = aiValue × (AI_LACKING_ROLE_FACTOR if it has any role the army lacks, else 1)
```

An empty army lacks nothing. The factor counts once, however many lacking roles a variant brings.

**The computer player** hires the variant of the greatest worth, the earlier one of the table when equal; when there is no gold or no room for it, the next one. It chooses at every hire anew, and it does not upgrade stacks. The roles are read from the abilities, so a new creature needs no setting of its own. `heavyCrossbowman` and `siegeCrossbowman` have the same one role and the first has the greater value, so the computer hires `siegeCrossbowman` only when it cannot hire the other.

**What the player sees.** Each of the four variants has a figure, a map figure and a portrait of its own, told from its sibling by silhouette: a wide war hat and a tall mantlet on the back, a peaked cowl and a shield from shins to chin, a back of rock slabs, a crown and a fan of thorns. The row of the tier, in the hire window and in the kingdom overview, names all variants.

**The two windows.** Where a tier has several upgrades, both windows set the creatures side by side in one table, a column each: the price, the characteristics and the abilities by name, a value heavier where it differs from the first column. The head of a column is the button that chooses the creature. The hire window has the basic creature and each variant, with the price of one; the card of an upgrade has the stack as it is and each variant, with the price of the whole stack and why it cannot be had. Above the buttons, always in sight, stand the reason of a refusal and, for an upgrade, the price of the chosen variant with what the player has. A stack that can become only one creature is shown as a pair, with nothing to choose. On a phone held upright nothing scrolls sideways; held sideways, the hire window puts the table and the count side by side. Where a table goes on below, its lower edge fades under an arrow.

## config.ts keys

None any more: `AI_LACKING_ROLE_FACTOR = 1.15` and `AI_ROLE_MIN_SHARE = 0.25` went with the choice of a variant.

## Content tables

- `FACTIONS[faction].creatures[tier] = { base, upgraded: string[] }` (`src/game/content/factions.ts`): the first entry is the upgrade the creature always had.
- `CREATURES` (`src/game/content/creatures.ts`): four rows more, each with `upgradeOf` its basic creature.

A further variant is data only: a row of `CREATURES`, its id in the list of its tier, a name and a line in the texts, a sound and its art.

## Tests

1. `src/game/town/variants.test.ts`: for each of the four tiers: hiring and upgrading into each variant, the offer with its prices and refusals, a variant refused as a target for another, one stock, nothing without the upgraded dwelling; the specialist strengthens all.
2. `src/game/content/balance.test.ts`: corridors, values and prices of the four rows, the price beside the first variant, faction strength over every combination of variants.
3. `src/game/ai/variants.test.ts`: the greater value; the factor; the factor once; the edge of a quarter; garrison and visiting hero together; an empty army; no gold; no room.
4. `src/game/battle/variants.test.ts`: every ability of the four at work, the morale of an army with two variants, and a battle of heroes with all four.
5. `src/game/content/extensibility.test.ts`: a variant added as data alone.
6. `src/game/save.samples.test.ts` and `src/game/commands.test.ts`: an old save keeps its armies; a log with every variant and a siege replays byte-identically.
7. `src/ui/town/variants.test.ts`: the windows and the real controller.
8. `src/app/town/variantModel.test.ts`: the numbers and abilities of the comparison. `src/render/sprites.test.ts`: every creature has a figure, a portrait and a map figure of its own.

## Sources

- https://heroes.thelazy.net/index.php/List_of_creatures — one upgrade for every creature of a town.
- https://heroes.thelazy.net/index.php/Town — basic and upgraded dwellings.
- https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_V — the add-on with alternate upgrades.
- https://en.wikipedia.org/wiki/Heroes_of_Might_and_Magic_V:_Tribes_of_the_East — the choice at every hire, the change between the two for a fee.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — the branches of a monster.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — a general link: monsters gain levels.
