# Upgrading stacks: a creature becomes its upgrade for the price difference

> Roadmap stage 2 (code in stage 3) · T-23 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

> **Replaced in part by [creature-growth-paths](creature-growth-paths.md).** `CreatureDef.upgradeOf` and `upgraded` are gone: a creature has a line, a stage and a direction, and an upgrade is the step from stage 0 to stage I. The upgraded stack begins with the least experience of that stage, whatever it had. Place, price and refusals below are in force until stacks advance by their level.

This brief fixes how a stack of creatures is upgraded to the upgraded creature of the same dwelling: what it costs, where and for whom it is allowed, and what is refused. It is built in stage 3, after the town model: `town/upgrade.ts`, the command `upgradeStack`, the town event `stackUpgraded`, `upgrade.test.ts` and the «Улучшить» action; the creature field `CreatureDef.upgradeOf` already exists (stage 2). Every number from the reference game sits next to a link to its wiki page. A rule fixed by the user is marked `fixed by the user`, a rule of our own `our value`, and a test input `example`.

## How the reference game does it

- **Two forms per dwelling.** Each town creature has a basic and an upgraded form; the town's dwelling can itself be upgraded, and the upgraded dwelling produces the upgraded form. A default neutral town starts with basic creatures only ([town](https://heroes.thelazy.net/index.php/Town)). Map dwellings hire only basic creatures ([creature dwelling](https://heroes.thelazy.net/index.php/Creature_dwelling)).
- **The price.** Upgrading costs the difference between the two recruit prices. Example: the reference's first-tier pikeman costs **60** gold and its upgrade **75** ([pikeman](https://heroes.thelazy.net/index.php/Template:Creature/Pikeman), [pikemen and halberdiers](https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier)), so the upgrade costs **15** gold per creature (derived). The upgrade map location charges its own price — free for tier **1**, **25 %** for tier 2, **50 %** for tier 3, **75 %** for tier 4 and the normal price for tiers **5–7** — and the page notes that tiers 1–4 are cheaper there than in the creature's own town ([upgrade location](https://heroes.thelazy.net/index.php/Hill_Fort)). The town therefore charges the normal price, the full difference.
- **Where.** In a town whose dwelling of that tier is upgraded, for creatures of that town's kind ("associated town", [upgrade location](https://heroes.thelazy.net/index.php/Hill_Fort)); at the upgrade map location, for any basic creature of any town ([upgrade location](https://heroes.thelazy.net/index.php/Hill_Fort)). Both the town garrison's stacks and the stacks of a hero visiting the town are upgraded there; a town's garrison can even get a free upgrade of every stack of one basic creature in a random event ([town](https://heroes.thelazy.net/index.php/Town)).
- **What is upgraded.** A whole stack at once: the creature in a slot changes to its upgraded form and keeps its count. The pages read do not describe upgrading a part of a stack; a player who wants only part splits the stack first.
- **Outside towns.** The hero screen on the open map shows a stack's information but offers no upgrade; upgrades happen in a town or at the upgrade map location ([upgrade location](https://heroes.thelazy.net/index.php/Hill_Fort): the location exists to upgrade away from towns).

## Edge cases

- **Resources other than gold.** A creature that costs gold and a rare resource is upgraded for the difference of each resource separately; a resource the base creature does not need is paid in full (`our value`, the only reading of "the difference of the costs" when the costs hold several resources; the user's rule says "за разницу стоимости").
- **Already upgraded.** An upgraded creature has no further upgrade: refused. That holds for each variant where a creature has several ([upgrade-variants](upgrade-variants.md)): none becomes another.
- **No upgraded form.** A creature without an upgrade (no creature names it in `upgradeOf`) cannot be upgraded.
- **Another faction's creature** in the town: refused, even when that town has an upgraded dwelling of the same tier ([upgrade location](https://heroes.thelazy.net/index.php/Hill_Fort), "associated town").
- **Not enough resources** for the whole stack: refused; nothing is upgraded in part.
- **Merging.** The upgraded stack stays in its slot; it does not merge with another stack of the upgraded creature in the same army (the player can merge them afterwards with `moveStack`).
- **A hero outside the town** (on the map next to it, or anywhere else) cannot upgrade its stacks there.
- **Upgrade map location.** Stage 7 decides whether our map has one (`map-objects.md`); its prices above are recorded for that brief.

## Reference edition vs later edition

- The later edition adds a second upgrade map location that upgrades tiers **1–5** at **double** the normal price and cannot upgrade tiers 6–7, and stops generating the old one on random maps ([new upgrade location](https://heroes.thelazy.net/index.php/New_Hill_Fort)). Not adopted.
- The town upgrade itself: no known differences on the pages read.

## What we adopt

Boundary: the cost rule (the difference of the two recruit prices), the condition of an upgraded dwelling, the faction condition, upgrading the garrison and the visiting hero's army, and whole-stack upgrades are game rules adopted as facts. No text, picture or proper name of the reference game is copied: the reference creature above is named only in this brief's link text as an example of its price, and our creatures, factions and texts are our own.

- Cost of upgrading a stack = (upgraded creature's cost − base creature's cost) × count, for each resource of either cost (`fixed by the user`: «за разницу стоимости»).
- Allowed only in a town that has built the upgraded dwelling of the creature's tier (`fixed by the user`: «в городе с построенным улучшенным жилищем»), for a creature of the town's faction.
- The stacks that can be upgraded there: the town's garrison and the army of a hero visiting the town, that is standing at its entrance (`fixed by the user`: «Улучшение армии героя, гостящего в городе»).
- A whole stack is upgraded; a part is upgraded by splitting it off first (the existing `splitArmyStack`).
- The hero screen opened away from a town offers no upgrade.

## What we change and why

- **Several variants.** Some creatures have two upgrades to choose from, and the command names the one wanted; the rule and its reasons are in [upgrade-variants](upgrade-variants.md).
- **No upgrade map location in stage 3.** The town upgrade is what the user asked for; a map location is a map-object question for stage 7.
- **No part-stack slider.** The pages read show no partial upgrade; splitting first gives the same result with an existing command and keeps one confirmation on a phone.
- **Garrison stacks** become upgradable with the garrison of stage 3 (`ArmyRef { kind: "garrison"; townId }`); until then only the hero's army exists.

No part of this brief was stopped. The study line's page `Upgrade` does not exist on the wiki (HTTP 404); the rule was read from the pages under *Sources*.

## Formula

```
upgradeCheck(state, ref: ArmyRef, slot): a list, one entry for each variant
    town   = the town whose garrison ref is, or at whose entrance the hero stands   // none: an empty list
    stack  = army(ref)[slot]                                                        // none: an empty list
    line   = the tier of the town's faction whose basic creature is stack.creature  // none (also for an upgraded creature): an empty list
    for each up in FACTIONS[town.faction].creatures[line].upgraded:
        cost[r] = (CREATURES[up].cost[r] ?? 0 − CREATURES[stack.creature].cost[r] ?? 0) × stack.count   for every resource r
        refusal = "rule"      without the upgraded dwelling of the tier
                  "resources" when the owner has less than cost of any r
                  null        otherwise
upgradeStack(ref, slot, count, to): the entry of `to`, refused when it is missing or has a refusal, or count is not the whole stack;
    pay cost; stack.creature = to; count unchanged; event stackUpgraded
```

## config.ts keys

None. The prices come from `CREATURES` (`cost`), the variants from `FACTIONS[faction].creatures[tier].upgraded`, the dwellings from `TOWN_BUILDINGS` (stage 3).

## Content tables

- `FactionDef.creatures[tier] = { base, upgraded: string[] }`: the basic creature of the tier and every variant of its upgrade, most often one.
- `CreatureDef.upgradeOf` (exists since stage 2): an upgraded creature names its base creature.
- `TOWN_BUILDINGS`: each tier's basic and upgraded dwelling of a faction; the upgraded dwelling is what allows the upgrade.
- `CreatureDef.cost` of both forms: the difference is never negative in our tables (an upgrade never costs less than its base); `balance.test.ts` keeps both inside their corridors.

## Tests

For stage 3, `src/game/town/upgrade.test.ts`, with `example` creatures of a test faction: base cost 60 gold, upgraded cost 75 gold; a tier-7 pair with base 3000 gold + 1 gem and upgrade 5000 gold + 3 gems.

- **Cost:** 10 base creatures → **150** gold ((75 − 60) × 10); 2 tier-7 creatures → **4000** gold and **4** gems ((5000 − 3000) × 2, (3 − 1) × 2); the player's resources drop by exactly that.
- **Result:** the stack keeps its slot and its count and becomes the upgraded creature.
- **Refused, state unchanged:** without the upgraded dwelling of that tier (only the basic one built); for a creature of another faction; for an already upgraded creature; without the resources (149 gold for the 150-gold case → `resources`); for a hero not standing at the town's entrance (one tile away → refused).
- **Allowed:** a visiting hero's stack and a garrison stack both upgrade in the same town.
- **Variants:** see the tests of [upgrade-variants](upgrade-variants.md).
- **Hero screen away from a town** shows no upgrade action (the hero screen checks it).

## Sources

Study line of T-23: `Upgrade`.

- https://heroes.thelazy.net/index.php/Upgrade — no such page (HTTP 404); the wiki has no page whose title starts with "Upgr".
- https://heroes.thelazy.net/index.php/Hill_Fort — the upgrade map location: its price table, "cheaper than in the associated town".
- https://heroes.thelazy.net/index.php/New_Hill_Fort — the later edition's upgrade location.
- https://heroes.thelazy.net/index.php/Town — basic creatures in neutral towns, garrison reinforcement, the free garrison upgrade.
- https://heroes.thelazy.net/index.php/Creature_dwelling — map dwellings hire basic creatures only.
- https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier and https://heroes.thelazy.net/index.php/Template:Creature/Pikeman — the price pair used as the example.
- Also opened without a fact for this brief: `Creature`, `Castle`, `Garrison`, `Troop_stack`; the manual pages 18–53 of the first release (hero army, town screen, dwellings) on the second wiki of `PROJECT.md` §9.

Project files read: `src/game/content/creatures.ts` (`upgradeOf`, `cost`), `src/game/hero/army.ts` (`splitArmyStack`, `moveStack`).
