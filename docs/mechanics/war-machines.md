# War machines in battle: the ballista, the first aid tent, the ammo cart and the catapult

> Roadmap stage 5 · T-52 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how the four war machines act in battle: their battle numbers, what each does on its own and what changes when its hero has the controlling skill, where each stands on our field, which can be attacked and by what, and what happens to a destroyed machine. Buying them, their prices, one of each kind and the controlling skill are owned by `blacksmith.md` (the implementation built `WAR_MACHINES`, `WarMachineId`, `price`, `controlledBy`); the skill levels by `secondary-skills.md`; the catapult's targets and hit chances by `siege.md`; the computer's choices for an uncontrolled machine by `battle-ai.md`. The implementation adds the battle fields `creatureStats` and `action` to `WAR_MACHINES` (P-5), the machine behaviour, `healPreview`, the event `unitHealedByTent`, and the loss of a destroyed machine; the implementation builds the machine actions on the screen (`battle-interface.md`). A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### The four machines

- A hero's war machines take part in its battles on its side of the field; they stay away from creature-bank fights; the catapult appears only in a siege of a town with walls ([war machines](https://heroes.thelazy.net/index.php/War_Machine); [manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)). Every hero has a catapult ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- Machines do not move and are not touched by morale; the ballista is touched by luck ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). The computer treats the ballista and the catapult as ranged units ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- Battle numbers, from each machine's card:

| Machine | Attack | Defense | Damage | Health | Speed | Shots | Size | AI value | Source |
|---|---|---|---|---|---|---|---|---|---|
| ballista | 10 | 10 | 2–3, scaled | 250 | 0 | 24 shown, unlimited | 2 | 600 | [ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista), [war machines](https://heroes.thelazy.net/index.php/War_Machine) |
| ammo cart | 0 | 5 | 0 | 100 | 0 | — | 1 | 400 | [ammo cart card](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) |
| first aid tent | 0 | 0 | 0 | 75 | 0 | — | 2 | 300 | [first aid tent card](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) |
| catapult | 10 | 10 | 0 | 1000 | 0 | 24 shown | 2 | 500 | [catapult card](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) |

### Ballista

- It shoots at an enemy stack, can shoot with enemies next to it, never retaliates, and has unlimited shots ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine)).
- Its damage range is **2–3** times (hero's attack + **1**), then put through the normal damage formula; archery and artillery raise its base damage ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine); [archery](https://heroes.thelazy.net/index.php/Archery); [artillery](https://heroes.thelazy.net/index.php/Artillery)).
- It acts at the end of the round, followed only by the tent ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine); [combat](https://heroes.thelazy.net/index.php/Combat)).
- Without artillery the computer aims it; with artillery the hero does, and it has a **50 %**, **75 %**, **100 %** chance of double damage and fires twice from the advanced level ([artillery](https://heroes.thelazy.net/index.php/Artillery)).

### First aid tent

- It restores **1–25** hit points to the top creature of an allied stack, chosen by the computer; with first aid the hero chooses, and the amount is **1–50**, **1–75**, **1–100** ([war machines: first aid tent](https://heroes.thelazy.net/index.php/War_Machine); [first aid](https://heroes.thelazy.net/index.php/First_Aid)). It heals one creature, the top one, so it brings no creature back ([first aid](https://heroes.thelazy.net/index.php/First_Aid)). It acts last in the round ([war machines: first aid tent](https://heroes.thelazy.net/index.php/War_Machine)).

### Ammo cart

- While it stands, shooters and war machines of its side never run out of shots; once it is destroyed, shots run down as normal ([war machines: ammo cart](https://heroes.thelazy.net/index.php/War_Machine)). No skill controls it ([war machines](https://heroes.thelazy.net/index.php/War_Machine); `blacksmith.md`).

### Catapult

- Only in a siege of a town with a fort, citadel or castle; it attacks walls and arrow towers, never creatures; it shoots after the arrow towers and before every other unit ([war machines: catapult](https://heroes.thelazy.net/index.php/War_Machine); [combat: war machines](https://heroes.thelazy.net/index.php/Combat)). Without ballistics it aims itself; with ballistics the hero aims it ([ballistics](https://heroes.thelazy.net/index.php/Ballistics); [manual, siege combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)). The numbers of its shots are in `siege.md`.
- It can be destroyed only until the end of the battle ([combat: siege](https://heroes.thelazy.net/index.php/Combat)).

### Control and automatic play

- The battle options let the computer run the catapult, the ballista and the tent for a player ([manual, combat options](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48)); a machine whose skill the hero lacks is always run by the computer ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).

### Immunities

- Machines are immune to a list of spells — implosion, clone, bloodlust, every mind spell, death ripple, destroy undead, slow, haste, teleport, resurrection, sacrifice, counterstrike — and to the life-draining and status-inflicting hits of creatures; they are touched by cure, dispel and anti-magic, fortune and misfortune, bless and curse, slayer, prayer and precision (the damage spells only on the ballista), shield, stone skin, air shield, magic mirror, the four protections and fire shield ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).

## Edge cases

- **Machines can be attacked** in melee and at range by any enemy unit, and hit by damage spells; they never retaliate ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine) for the ballista; `our value` for the other three, which have no attack).
- **Destroyed ammo cart**: from then on, every shot counts again ([war machines: ammo cart](https://heroes.thelazy.net/index.php/War_Machine)).
- **Destroyed tent or ballista**: no more heals or shots this battle; the machine is lost from the hero's slot after the battle (`blacksmith.md`, `our value`).
- **Destroyed catapult**: back after the battle ([combat: siege](https://heroes.thelazy.net/index.php/Combat)).
- **The tent heals no creature back**: a stack whose top creature is unhurt gains nothing (derived from [first aid](https://heroes.thelazy.net/index.php/First_Aid)).
- **Tent targets**: any own creature stack; not a war machine, not an enemy (`our value`; the page says "allied stack").
- **Uncontrolled tent with nothing to heal** skips its turn (`our value`).
- **Ballista with no hero attack**: a hero with attack **0** (`example`) still deals 2–3 × 1 = **2–3** (derived from [war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine)).
- **Machines in battle experience** are not counted ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **A side whose only units left are war machines** has lost: machines do not fight on alone (`our value`, from the reference's rule that a battle ends when an army is destroyed — the army being its creatures, [manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)).
- **A defender in a siege** sets up no ballista ([artillery](https://heroes.thelazy.net/index.php/Artillery) remarks; `blacksmith.md`); the towers stand in for it. Ours: the defending hero brings its tent and ammo cart, not its ballista (`our value` for the two).
- **Retreat and surrender**: the machines still standing go with the hero (`our value`: they sit in the hero's slots like its artifacts, which it keeps — [combat: retreat](https://heroes.thelazy.net/index.php/Combat)).
- **Two-hex machines.** Three machines are two hexes wide in the reference ([cards](https://heroes.thelazy.net/index.php/Template:Creature/Ballista)); ours take one hex (*What we change and why*).

## Reference edition vs later edition

- The later edition sells the ballista for **1500**, scales its damage by (hero's attack + **5**) and limits its shots; it adds a cannon ([war machines](https://heroes.thelazy.net/index.php/War_Machine); [ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista)). Not adopted.
- The later edition's tent heals **20–25** without the skill and **40–50**, **60–75**, **80–100** with it ([war machines](https://heroes.thelazy.net/index.php/War_Machine); [first aid](https://heroes.thelazy.net/index.php/First_Aid)). Not adopted.
- The later edition caps the damage a controlled machine takes from one source at **40 %** of its health ([artillery](https://heroes.thelazy.net/index.php/Artillery), [ballistics](https://heroes.thelazy.net/index.php/Ballistics), [first aid](https://heroes.thelazy.net/index.php/First_Aid)). Not adopted.
- The later edition lets heroes dismiss machines and gives specialists their machine always ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). Not adopted (stage 3 decided the same, `blacksmith.md`).

## What we adopt

Boundary: the four machines' battle numbers, the ballista's scaled damage, unlimited shots and double-damage chance, the tent's heal ranges on the top creature, the ammo cart's endless shots, the catapult only in sieges, the order in the round, immobility, the immunities and the computer running a machine whose skill the hero lacks are game rules and numbers adopted as facts; no machine picture, card, text or proper name of the reference game is copied — the machines are generic kinds with our own Russian names (`ru.warMachines`) and our own painted look.

- **Battle numbers** (`WAR_MACHINES[id].creatureStats`, *Content tables*) are the reference cards' attack, defense, damage, health, speed and AI value; shots are unlimited for the ballista. A machine is a `BattleUnit` with `machine` set (the two-hex field), `count` **1**, its health from `creatureStats`.
- **Placement** (`our value`, *What we change and why*): each machine on its side's edge column, `x` = **0** for the attacker and **14** for the defender (the field's last column, `BATTLE_WIDTH` − 1), in a fixed row: ammo cart **1**, ballista **3**, catapult **7** (attacker in a siege only), first aid tent **9**. Creature stacks then deploy over the edge column's other rows.
- **When they act**: the catapult at the start of a siege round, after the tower (`siege.md`); the ballista and then the tent at the end of the round (speed **0**, [combat](https://heroes.thelazy.net/index.php/Combat)); the ammo cart never takes a turn — it acts by standing (`action: "supply"`).
- **Ballista** (`action: "shoot"`): one target enemy unit per shot, also with enemies adjacent; base damage range [2, 3] × (A + **1**) where A is the hero's attack total ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine)), then the normal damage formula with the ballista's attack (**10** + the hero's attack) against the target's defense, with archery and luck; shots per turn **1**, **1**, **2**, **2** for artillery none, basic, advanced, expert; with artillery each shot doubles its base damage with chance **50**, **75**, **100** % ([artillery](https://heroes.thelazy.net/index.php/Artillery)); shots never run out.
- **First aid tent** (`action: "heal"`): heals the top creature of one own creature stack by a roll in [1, H], H = **25** without first aid, **50**, **75**, **100** with it ([war machines](https://heroes.thelazy.net/index.php/War_Machine), [first aid](https://heroes.thelazy.net/index.php/First_Aid)), never above that creature's full health; event `unitHealedByTent { tentId, unitId, hp }`. `healPreview(state, battle, unitId, targetId)` = min(H, the top creature's missing health): the most the next heal can restore.
- **Ammo cart** (`action: "supply"`): while it stands, a shot of an own shooter or ballista spends no shot.
- **Catapult** (`action: "siegeShot"`): only for the attacking hero in a siege of a town with a fort; it shoots wall parts, the gate and towers only, never units (`siege.md`); the hero's catapult slot is never emptied.
- **Who controls**: a machine is player-controlled when its hero has the skill `controlledBy` names (`artilleryControl`, `firstAidHeal` from first aid, `ballisticsControl` totals > 0); otherwise its turn is played by the battle AI (`chooseAction`, `battle-ai.md`) for either side, human or computer. A computer side plays its controlled machines with the same AI.
- **Morale and luck**: machines get no morale roll; the ballista gets luck; the others never strike ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Attacks on machines**: any enemy unit may attack or shoot a machine, and damage spells hit them; machines never retaliate; the immunity list above holds (*Content tables → Machine immunities*).
- **Destroyed**: a machine killed in battle (catapult excepted) is removed from its hero's slot when the battle ends, and can be bought again (`blacksmith.md`). A machine that survives stays, also when its hero retreats or surrenders.
- **Experience**: killing a machine gives none ([experience](https://heroes.thelazy.net/index.php/Experience)).

## What we change and why

- **One hex per machine** (`our value`). Reason: in the reference the three wide machines put their back half in a column outside the playable field; our field is the 15 playable columns only ([combat](https://heroes.thelazy.net/index.php/Combat)), so a two-hex machine would take a creature hex in front of it.
- **Positions on the edge column**, rows **1**, **3**, **7**, **9** (`our value`). Reason: the reference shows machines on the back line between the stacks; with one hex each, four machines on rows 1, 3, 7, 9 leave rows **0**, **2**, **4**, **5**, **6**, **8**, **10** — seven rows, room for a full army of seven stacks. The creature setup spreads the stacks over the free rows of the edge column instead of all eleven (`battle/setup.ts`).
- **Tent targets only own creature stacks**, not machines (`our value`). Reason: the tent heals creatures; a machine is repaired by nothing in the reference edition.
- **The uncontrolled tent and ballista choose by the battle AI's rule** (`battle-ai.md`), with no separate random rule (`our value`). Reason: the reference says only "the computer" chooses; one rule keeps auto-battle, quick battle and uncontrolled machines the same.
- **Defending hero in a siege** brings its tent and cart but no ballista (`our value` for tent and cart). Reason: the reference states only the ballista's absence.
- **Machines that survive go with a retreating or surrendering hero** (`our value`). Reason: they are slot items like the artifacts the hero keeps.
- **Ballista double damage adds to the base like luck** (`our value`): a double shot adds **1** to the increaser sum, as a lucky strike does (`LUCK_DAMAGE_INCREASER` **1**, `morale-luck.md`), so luck and a double together give **3** × base. Reason: the artillery page says the skill raises base damage and is not a final multiplier ([artillery](https://heroes.thelazy.net/index.php/Artillery)); the reference edition adds luck the same way ([damage](https://heroes.thelazy.net/index.php/Damage)).
- **Machines beside nothing lose**: a side with only machines left has lost (`our value`, *Edge cases*). Reason: a battle is decided by the armies' creatures.
- **The tent, the ammo cart and the catapult never retaliate** (`our value`, *Edge cases*). Reason: the reference page states it for the ballista only; the other three have no attack, so a retaliation from them would deal nothing.
- **An uncontrolled tent with nothing to heal skips its turn** (`our value`, *Edge cases*). Reason: the reference names no other action for it, and a skip keeps the turn order unchanged without inventing one.
- **A destroyed tent or ballista is lost from the hero's slot after the battle** (`our value`, *Edge cases*; the same rule as `blacksmith.md`). Reason: a machine destroyed in battle has to be bought again, as the ammo cart note reads; only the catapult, by the reference's siege note, is back after the battle.

No part of this brief was stopped. The study line's page `War_machines` is a redirect to `War_Machine`; the machine pages `Ballista`, `Ammo_Cart`, `First_Aid_Tent` and `Catapult` are redirects to its sections; the cards were read on their template pages.

## Formula

```
placement (createBattle, setup with the side's hero):
    for machine m in hero's slots (ballista, ammoCart, firstAidTent; catapult only for a siege attacker):
        unit at { x: side == 0 ? 0 : BATTLE_WIDTH − 1, y: WAR_MACHINE_ROWS[m] }, count 1, hp creatureStats.hp
    (siege defender: no ballista)
    creature stacks: deployRows over the edge column's rows not taken by a machine

ballista shot (action shoot, active unit is the ballista):
    A = hero attack total (≥ 0)
    base = roll in [BALLISTA_DAMAGE[0] × (A + BALLISTA_ATTACK_OFFSET), BALLISTA_DAMAGE[1] × (A + BALLISTA_ATTACK_OFFSET)]
    I += 1 if artillery level ≥ 1 and roll() × 100 < ARTILLERY_DOUBLE_CHANCE_PERCENT[level]      // like luck
    damage = the normal formula (core-numbers.md) with I, archery's rangedDamagePercent, the target's armorer
    shots this turn = BALLISTA_SHOTS_PER_TURN[artillery level]; shots are not spent

tent heal (action heal, target own creature stack t):
    H = TENT_HEAL_MAX[first aid level]
    hp = roll in [TENT_HEAL_MIN, H]; t.hp = min(t.hp + hp, top creature's full health)
    healPreview = min(H, full health − t.hp)

ammo cart: shot spent by an own shooter or ballista only if the side has no living ammo cart

control(machine) = hero has the controlledBy skill (level ≥ 1); else chooseAction plays its turn

after the battle: each destroyed machine except the catapult is removed from its hero's slot
```

## config.ts keys

All are new; the implementation transcribes them.

- `BALLISTA_DAMAGE = [2, 3]` ([ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista); also in `creatureStats`). Section: *What we adopt → Ballista*.
- `BALLISTA_ATTACK_OFFSET = 1` — the "+ 1" of (hero's attack + 1) ([war machines: ballista](https://heroes.thelazy.net/index.php/War_Machine)). Section: *What we adopt → Ballista*.
- `BALLISTA_SHOTS_PER_TURN = [1, 1, 2, 2]` by artillery level 0…3 ([artillery](https://heroes.thelazy.net/index.php/Artillery)). Section: *What we adopt → Ballista*.
- `ARTILLERY_DOUBLE_CHANCE_PERCENT = [0, 50, 75, 100]` by artillery level 0…3 ([artillery](https://heroes.thelazy.net/index.php/Artillery); level 0 has no double: the uncontrolled ballista has none). Section: *What we adopt → Ballista*.
- `TENT_HEAL_MIN = 1` and `TENT_HEAL_MAX = [25, 50, 75, 100]` by first aid level 0…3 ([war machines](https://heroes.thelazy.net/index.php/War_Machine), [first aid](https://heroes.thelazy.net/index.php/First_Aid); the 50, 75, 100 equal the `firstAidHeal` rows of `secondary-skills.md`). Section: *What we adopt → First aid tent*.
- `WAR_MACHINE_ROWS = { ammoCart: 1, ballista: 3, catapult: 7, firstAidTent: 9 }` (`our value`, *What we change and why*). Section: *What we adopt → Placement*.

## Content tables

`WAR_MACHINES` battle fields (`content/warMachines.ts`, the implementation; `price` and `controlledBy` stay as the implementation built them). `creatureStats` from the cards ([ballista card](https://heroes.thelazy.net/index.php/Template:Creature/Ballista), [ammo cart card](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart), [first aid tent card](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent), [catapult card](https://heroes.thelazy.net/index.php/Template:Creature/Catapult)); `size` **1** for all four is `our value`.

| `WarMachineId` | `action` | attack | defense | minDamage | maxDamage | hp | speed | shots | aiValue | size |
|---|---|---|---|---|---|---|---|---|---|---|
| `ballista` | `"shoot"` | [10](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | [10](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | [2](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | [3](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | [250](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | unlimited ([war machines](https://heroes.thelazy.net/index.php/War_Machine)) | [600](https://heroes.thelazy.net/index.php/Template:Creature/Ballista) | 1 |
| `ammoCart` | `"supply"` | [0](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | [5](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | [100](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | — | [400](https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart) | 1 |
| `firstAidTent` | `"heal"` | [0](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | [0](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | [0](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | [0](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | [75](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | [0](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | — | [300](https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent) | 1 |
| `catapult` | `"siegeShot"` | [10](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | [10](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | [1000](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | [0](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | per `siege.md` | [500](https://heroes.thelazy.net/index.php/Template:Creature/Catapult) | 1 |

"Unlimited" is stored as `Number.MAX_SAFE_INTEGER`, the convention of `castsLeft`.

### Machine immunities

Every machine is immune to these spells of `SPELLS` ([war machines](https://heroes.thelazy.net/index.php/War_Machine)): `implosion`, `clone`, `bloodlust`, `berserk`, `blind`, `forgetfulness`, `frenzy`, `hypnotize`, `mirth`, `sorrow`, `deathRipple`, `destroyUndead`, `slow`, `haste`, `teleport`, `resurrection`, `sacrifice`, `counterstrike`; and to the creature-only spells cast on hit (`spellOnHit`: aging, disease, paralyze, petrify, poison) and to `lifeDrain` ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). Damage-raising spells (bless, curse, fortune, misfortune, slayer, prayer, precision) take effect only on the ballista ([war machines](https://heroes.thelazy.net/index.php/War_Machine)); the protective ones on every machine.

## Tests

In `src/game/battle/machines.test.ts` (the user's acceptance: tests of the machines' actions). Expected values are literals with `// brief: docs/mechanics/war-machines.md#tests`; target creatures are test-defined by their numbers; inputs are `example` unless linked.

- **Table**: `WAR_MACHINES.ballista.creatureStats` attack **10**, defense **10**, damage **2–3**, hp **250**; `ammoCart` defense **5**, hp **100**; `firstAidTent` hp **75**; `catapult` hp **1000**; `action` `shoot`, `supply`, `heal`, `siegeShot` (*Content tables*).
- **Placement**: an attacking hero with all four machines in a siege: cart at (0, 1), ballista (0, 3), catapult (0, 7), tent (0, 9); a seven-stack army on rows **0**, **2**, **4**, **5**, **6**, **8**, **10** of column 0; outside a siege there is no catapult; a defender's ballista at (14, 3) in a field battle and absent in a siege.
- **Ballista damage range**: hero attack **4** → base **10–15** ([2, 3] × 5); attack **0** → **2–3**.
- **Ballista shots per turn**: artillery none **1**, basic **1**, advanced **2**, expert **2**; after 30 shots it still shoots (unlimited).
- **Artillery double**: with expert artillery every shot's base doubles: against a target with equal attack and defense and no other modifier, a base roll of 12 deals **24**; with a lucky strike as well, **36**.
- **Ballista with an adjacent enemy** still shoots (no melee penalty).
- **Tent heal ranges**: none **1–25**, basic **1–50**, advanced **1–75**, expert **1–100**; a stack of 5 creatures of health 40 whose top creature has **10** hp left: an expert heal of 90 restores **30** (to 40), never more; the count stays **5**.
- **No resurrection**: a stack that lost 2 of 5 creatures keeps 3 after any heal.
- **healPreview**: the stack above with basic first aid → **30**; with none → **25**; a full-health stack → **0**.
- **Uncontrolled tent** heals the own stack the battle AI chooses (`battle-ai.md`); with nothing hurt it skips.
- **Ammo cart**: a shooter with 12 shots shoots once: **12** left while the cart stands; after the cart is destroyed the next shot leaves **11**.
- **Morale**: a machine never rolls morale; the ballista can roll luck.
- **Attacked machines**: a melee attack on the ballista draws no retaliation; a mind spell on a machine is refused as immune.
- **Destroyed and lost**: a ballista killed in a won battle is gone from the hero's slot after it, and buying a new one succeeds (`blacksmith.md`); a destroyed catapult is still in its slot.
- **Side with only machines**: when the last creature stack of a side dies, the side loses although its ballista stands.
- **Experience**: killing the enemy ballista adds **0**.

## Sources

Study line of T-52: `War_machines`.

- https://heroes.thelazy.net/index.php/War_machines — a redirect to https://heroes.thelazy.net/index.php/War_Machine — the four machines, immobility, morale and luck, immunities, the ballista's damage and shots, the tent, the ammo cart, the catapult, the later edition's cannon.
- https://heroes.thelazy.net/index.php/Ballista, https://heroes.thelazy.net/index.php/Ammo_Cart, https://heroes.thelazy.net/index.php/First_Aid_Tent, https://heroes.thelazy.net/index.php/Catapult — redirects to the sections of the page above.
- https://heroes.thelazy.net/index.php/Template:Creature/Ballista, https://heroes.thelazy.net/index.php/Template:Creature/Ammo_Cart, https://heroes.thelazy.net/index.php/Template:Creature/First_Aid_Tent, https://heroes.thelazy.net/index.php/Template:Creature/Catapult — the cards.
- https://heroes.thelazy.net/index.php/Artillery, https://heroes.thelazy.net/index.php/First_Aid, https://heroes.thelazy.net/index.php/Ballistics, https://heroes.thelazy.net/index.php/Archery — control and the skills' effects on machines.
- https://heroes.thelazy.net/index.php/Combat — the order in the round, the catapult destroyed only until the battle's end, retreat keeping slot items.
- https://heroes.thelazy.net/index.php/Experience — machines give no experience.
- https://heroes.thelazy.net/index.php/Damage — luck as an addition to the base.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 — machines on their side of the field.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46 — the catapult in a siege, aimed with ballistics.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48 — the computer running the catapult, ballista and tent.

Project files read: `docs/mechanics/blacksmith.md` (prices, slots, controlling skill, loss), `docs/mechanics/secondary-skills.md` (control rows), `docs/mechanics/morale-luck.md` (`LUCK_DAMAGE_INCREASER`), `src/game/battle/setup.ts` (deployment), `src/game/config.ts`.
