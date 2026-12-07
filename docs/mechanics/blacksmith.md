# Blacksmith: which war machines a town sells, their prices, one of each kind, and the skill that controls each

> Roadmap stage 3 (battle behaviour of the machines in stage 5) · T-36 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes what a town's blacksmith sells: which war machines each of our factions offers, at what price, the rule that a hero carries at most one machine of each kind, what happens to a machine destroyed in battle, and which secondary skill controls each machine in battle. Task 16 builds `content/warMachines.ts` (`WAR_MACHINES`, `WarMachineId`, `price`, `controlledBy`) and the command `buyWarMachine`; `FactionDef.blacksmithMachines` is task 15's field; the machines' battle behaviour is stage 5's (task 26); task 17 builds the blacksmith dialog from `town-screen.md`. The blacksmith building's cost and requirement are in `town-buildings.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **What it does.** A blacksmith lets the hero visiting the town buy war machines ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)). It has no requirement beyond the village hall ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith); `town-buildings.md`).
- **The machines and their prices.** Four machines exist: the ballista, the ammo cart, the first aid tent and the catapult ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). A blacksmith charges **2500** gold for a ballista, **1000** gold for an ammo cart and **750** gold for a first aid tent ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)); the same three prices stand in the manual's machine table ([manual, war machines](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117)) and at the map location that sells all three ([machine factory](https://heroes.thelazy.net/index.php/War_Machine_Factory)). The catapult is never sold: every hero carries one from the start ([war machines](https://heroes.thelazy.net/index.php/War_Machine); [manual, war machines](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117)).
- **One machine per town kind.** Each town kind's blacksmith sells a single machine: the knights' town, the dungeon town and the elemental town a ballista; the woodland town, the undead town and the swamp town a first aid tent; the wizards' town, the demon town and the barbarian town an ammo cart ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith); the knights' and woodland blacksmiths also in the manual's town pages, [knights' town buildings](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_84), [woodland town buildings](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_104)). The barbarian town can add a second building that sells the ballista ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **One of each kind.** A hero has four slots reserved for war machines, one per kind, and may carry only one machine of each kind ([manual, hero inventory](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31); [manual, war machines](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117); [war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Trading and dismissing.** Machines other than the catapult can be passed between heroes; they cannot be dismissed or put into the backpack ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Destroyed in battle.** The ammo cart's endless shots stop once the cart is destroyed ([war machines](https://heroes.thelazy.net/index.php/War_Machine)), and the siege notes say a destroyed catapult is back after the battle ([combat: siege](https://heroes.thelazy.net/index.php/Combat)) — which singles out the catapult as the machine that returns. The pages read do not say outright that the other machines are lost.
- **Which skill controls which machine.** with Artillery the hero aims the ballista itself (and a defended town's arrow towers); with First Aid it directs the tent and the tent heals more; with Ballistics it aims the catapult ([artillery](https://heroes.thelazy.net/index.php/Artillery), [first aid](https://heroes.thelazy.net/index.php/First_Aid), [ballistics](https://heroes.thelazy.net/index.php/Ballistics)). No skill controls the ammo cart: it works on its own, and no skill page names it ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). A machine whose skill the hero lacks is run by the computer ([war machines](https://heroes.thelazy.net/index.php/War_Machine), first aid tent part); the battle options list the catapult, the ballista and the tent as machines the computer can run ([manual, combat options](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48)).
- **In battle** (for stage 5): machines stand on their owner's side and do not move; the ballista is not set up by a defender in a siege; machines are absent from fights at creature banks ([war machines](https://heroes.thelazy.net/index.php/War_Machine); [manual, war machines](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117)).

## Edge cases

- **A second machine of the same kind**: refused ([manual, war machines](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117): one of each type).
- **A machine the town does not sell**: refused (the faction's list, below).
- **No visiting hero**: nothing to buy for; refused (the [blacksmith](https://heroes.thelazy.net/index.php/Blacksmith) sells to the hero visiting the town).
- **A garrison hero** does not stand at the entrance; it buys after moving to the visiting row (`our value`, from the same rule).
- **Not enough gold**: refused; nothing is bought in part.
- **A machine lost in battle** can be bought again at a blacksmith that sells it, since the slot is free again (derived from the one-of-each rule and the blacksmith's offer).
- **The catapult** can never be bought or lost; a hero always has it.
- **A war-machine specialist hired with its machine** (`tavern.md`) already holds one; buying a second of that kind is refused like any other.

## Reference edition vs later edition

- The later edition sells the ballista for **1500** gold instead of **2500** ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith); [ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista)). Not adopted.
- The later edition adds a fifth machine sold by one new town kind for **3000** gold, sharing the ballista's slot ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith); [war machines](https://heroes.thelazy.net/index.php/War_Machine)), and its new towns' blacksmiths ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)). Not adopted.
- The later edition lets a hero dismiss its machines except the catapult ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). Not adopted.
- The later edition changes what the skills do to the machines in battle ([artillery](https://heroes.thelazy.net/index.php/Artillery), [first aid](https://heroes.thelazy.net/index.php/First_Aid), [ballistics](https://heroes.thelazy.net/index.php/Ballistics)); that is stage 5's (`secondary-skills.md` already follows the reference edition). Which skill controls which machine: no known differences.

## What we adopt

Boundary: the three prices, the catapult that is never sold, one machine of each kind per hero, a destroyed machine bought again, and the controlling skill of each machine are game rules and numbers adopted as facts; no machine picture, window, text or proper name of the reference game is copied — the machines are generic kinds with our own Russian names (`ru.warMachines`) and our own painted look, and the blacksmith dialog is our design.

- **Prices** (the user asked for the reference prices, CL-115): ballista **2500** gold, ammo cart **1000** gold, first aid tent **750** gold ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)); the catapult is not sold.
- **What each faction sells** (assumption A8, confirmed below with one recorded departure): `order` — `ballista` and `ammoCart`; `forest` — `firstAidTent` and `ammoCart` (`FactionDef.blacksmithMachines`).
- **Who buys**: the hero visiting the town (standing at its entrance), owned by the current player, in a town of that player with `blacksmith` built.
- **One of each kind**: refused when the hero's slot of that kind (`ballista`, `ammoCart`, `firstAidTent`) is already filled.
- **Where it goes**: into the hero's war-machine slot of the same name (`HeroArtifacts.equipped`, `artifacts.md`); the paper doll's machine slots show it (task 17).
- **Destroyed in battle**: the machine leaves the hero's slot at the end of that battle and can be bought again (`our value`, the reading of the ammo cart note with the catapult as the stated exception; stage 5 builds it). The catapult stays.
- **Controlling skill** (`controlledBy`): `ballista` → `artillery`; `firstAidTent` → `firstAid`; `catapult` → `ballistics`; `ammoCart` → none (`null`) ([artillery](https://heroes.thelazy.net/index.php/Artillery), [first aid](https://heroes.thelazy.net/index.php/First_Aid), [ballistics](https://heroes.thelazy.net/index.php/Ballistics), [war machines](https://heroes.thelazy.net/index.php/War_Machine)).

## What we change and why

- **A8 confirmed for the faction machine, with the ammo cart added to both.** The reference pattern of the trees our factions follow (`town-buildings.md`) gives the knights' town a ballista and the woodland town a first aid tent ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)), exactly A8's faction machines. Neither of those two blacksmiths sells the ammo cart; we keep it in both, because the user lists the ammo cart among the machines sold (CL-115: «баллиста, палатка лекаря, повозка с боеприпасами») and with only two factions it would otherwise be sold nowhere — the reference itself sells it in three of its town kinds and has a town that sells two machines.
- **No machine factory on the map in stage 3**; its three prices are the same as the blacksmith's and it is recorded for the map-object brief of stage 7.

No part of this brief was stopped. The study line's page `War_machines` is a redirect to `War_Machine`, read under that name.

## Formula

```
buyWarMachine(state, townId, heroId, machine: WarMachineId):
    town is the current player's and "blacksmith" in its active buildings          // else refused
    machine in FACTIONS[town.faction].blacksmithMachines                            // else refused (catapult never listed)
    hero is the current player's and stands at the town's entrance (visiting row)   // else refused
    hero.artifacts.equipped[machine] is empty                                       // else refused (one of each kind)
    player.gold >= WAR_MACHINES[machine].price                                      // else refused "resources"
    gold -= price; hero.artifacts.equipped[machine] = machine; event warMachineBought

after a battle (stage 5): each machine destroyed in it is removed from its hero's slot, except the catapult
```

## config.ts keys

None: the prices and controlling skills are fields of the content table `WAR_MACHINES` (task 16), the per-faction lists are `FactionDef.blacksmithMachines` (task 15).

## Content tables

`WAR_MACHINES` (`content/warMachines.ts`, task 16):

| `WarMachineId` | `price` (gold) | `controlledBy` | Sold by |
|---|---|---|---|
| `ballista` | [2500](https://heroes.thelazy.net/index.php/Blacksmith) | `artillery` ([artillery](https://heroes.thelazy.net/index.php/Artillery)) | `order` |
| `ammoCart` | [1000](https://heroes.thelazy.net/index.php/Blacksmith) | none — `null` ([war machines](https://heroes.thelazy.net/index.php/War_Machine)) | `order`, `forest` |
| `firstAidTent` | [750](https://heroes.thelazy.net/index.php/Blacksmith) | `firstAid` ([first aid](https://heroes.thelazy.net/index.php/First_Aid)) | `forest` |
| `catapult` | not sold (task 16 stores `price: 0`) | `ballistics` ([ballistics](https://heroes.thelazy.net/index.php/Ballistics)) | nobody; every hero has one |

`FactionDef.blacksmithMachines`: `order` = `["ballista", "ammoCart"]`, `forest` = `["firstAidTent", "ammoCart"]`.

Battle numbers of the machines (attack, defense, health, damage) are stage 5's; the reference cards are [ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista), [ammo cart card](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) and [first aid tent card](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent).

## Tests

For task 16, `src/game/town/blacksmith.test.ts` (the user's acceptance: buying and the ban on a second machine of the same kind, CL-117); expected values as literals with `// brief: docs/mechanics/blacksmith.md#content-tables`.

- **Buy**: a visiting hero in an `order` town with `blacksmith` buys `ballista` for **2500** gold and `ammoCart` for **1000** gold; in a `forest` town `firstAidTent` for **750** gold and `ammoCart` for **1000** gold; each lands in the slot of its name and the gold drops by exactly the price ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)).
- **Second of the same kind**: buying `ballista` again with the slot filled is refused and the state is unchanged (`JSON.stringify` equal).
- **Not sold here**: `firstAidTent` in an `order` town and `ballista` in a `forest` town are refused; `catapult` is refused everywhere.
- **Refusals, state unchanged**: no `blacksmith` built; no hero at the entrance; the hero standing next to the town (not at its entrance); a garrison hero; **2499** gold for a ballista (`example`); another player's town.
- **Table**: `WAR_MACHINES.ballista.price` **2500**, `ammoCart.price` **1000**, `firstAidTent.price` **750**, `catapult.price` **0**; `controlledBy` `artillery`, `null`, `firstAid`, `ballistics` (*Content tables*; [blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)).
- **Bought again after loss** (stage 5, task 26): a ballista destroyed in battle is gone from the slot afterwards and the next purchase succeeds; the catapult is still there.

## Sources

Study line of T-36: `Blacksmith`, `War_machines`.

- https://heroes.thelazy.net/index.php/Blacksmith — the machine each town kind sells and the prices, per edition.
- https://heroes.thelazy.net/index.php/War_machines — a redirect to https://heroes.thelazy.net/index.php/War_Machine — the four machines, the catapult every hero has, the slots, trading and dismissing, where each is sold, specialists.
- https://heroes.thelazy.net/index.php/War_Machine_Factory — the map location selling the three machines at the same prices.
- https://heroes.thelazy.net/index.php/Artillery, https://heroes.thelazy.net/index.php/First_Aid, https://heroes.thelazy.net/index.php/Ballistics — the controlling skill of each machine.
- https://heroes.thelazy.net/index.php/Template:Creature/Ballista, https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart, https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent — the machines' cards and prices per edition.
- https://heroes.thelazy.net/index.php/Combat — the catapult is destroyed only until the end of the battle.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31 — the four machine slots, one machine of each kind.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48 — the computer operates machines the hero does not control.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_84 and https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_104 — the knights' and woodland blacksmiths.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_117 — the machine table: one of each type, prices, the catapult every hero has.

Project files read: `docs/mechanics/town-buildings.md` (the blacksmith row, the reference trees), `src/game/core/types.ts` (`SlotId` machine slots), `src/game/content/skills.ts` (skill ids).
