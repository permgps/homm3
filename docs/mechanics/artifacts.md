# Artifacts: slots, backpack, value classes, combinations and transfer

> Roadmap stage 1 · T-15 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief gives the artifact mechanics: the slots of the hero's paper doll and what fits where, equipping and unequipping, the backpack, the value classes with the value corridors our own artifacts are designed against, combination artifacts, transfer between heroes, and the special handling of the spell book and the war machines. Artifact effects are bonuses of the bonus system (`bonus-system.md`); no artifact changes a characteristic around it. Our 36 artifacts and the combination are stage 6 content (T-63); the stage-1 tables hold only what the tests need. Every number from the reference game sits next to a link to its wiki page. A number fixed by the user is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### Slots

- The hero screen shows a figure with the artifact slots around it ([artifact](https://heroes.thelazy.net/index.php/Artifact), [manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)): head, cape (shoulders), neck, right hand (the weapon), left hand (the shield), torso, **2** rings, feet and **5** miscellaneous slots (**4** in the first two editions). Each slot holds one artifact.
- **4** more slots are reserved for war machines — ballista, ammo cart, first aid tent, catapult — and **1** for the spell book ([artifact](https://heroes.thelazy.net/index.php/Artifact)). A hero carries at most one machine of each type ([manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)).
- An artifact has one slot type. A weapon goes only into the right hand and a shield only into the left; a ring into either ring slot; a miscellaneous artifact into any miscellaneous slot ([artifact](https://heroes.thelazy.net/index.php/Artifact), [manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)).
- Only equipped artifacts give their bonuses ([manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)). Two copies of the same artifact do not stack, except one ring and the resource-producing artifacts ([artifact](https://heroes.thelazy.net/index.php/Artifact)).

### Picking up, the backpack

- A picked-up artifact goes into its slot if that slot is free, else into the backpack ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- The backpack holds up to **64** unequipped artifacts and scrolls; with a full backpack nothing more can be picked up, and artifacts won from a creature bank or a defeated hero without room are lost ([artifact](https://heroes.thelazy.net/index.php/Artifact), [manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)).
- Equipping means moving an artifact from the backpack onto the matching slot of the figure; information on an item is shown by a secondary click ([manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)). The pages read describe moving to an empty slot only.

### Value classes

- Artifacts fall into **4** classes: treasure, minor, major and relic. The class is not shown in the game; it sets how likely an artifact is in a creature bank and how strong its map guards are, and a map may hold a random artifact of a given class. The AI values of the classes are **2000**, **5000**, **10000** and **20000** ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- Each artifact also has a gold cost, listed in the artifact tables by slot ([list of artifacts](https://heroes.thelazy.net/index.php/List_of_artifacts)). Spell scrolls have no class ([artifact](https://heroes.thelazy.net/index.php/Artifact)).

### Combination artifacts

- The reference edition has **12** combination artifacts, each made of **2** to **9** ordinary artifacts ([artifact](https://heroes.thelazy.net/index.php/Artifact), [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).
- **What the reference game does when all parts are equipped:** nothing by itself. The player combines them by equipping every part and then using the secondary click on one of the parts; the same action on the assembled artifact takes it apart again ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).
- The assembled artifact sits in the slot of one main part (marked in the artifact tables) and keeps all the other parts' slots occupied, so nothing else can go there. In the backpack it takes a single place ([artifact](https://heroes.thelazy.net/index.php/Artifact), [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact), [artifact table, torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso)).
- **Bonuses add:** the parts keep giving their own bonuses, and the combination's bonuses come on top ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)). Example: a 9-part set whose parts give +10 to each primary skill and +1 morale and luck, with **+6** more to each primary skill from the combination ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).

### Transfer between heroes

- Two allied heroes that meet on the map — one moves onto the other — open a trade screen with both heroes' slots, backpacks and armies. Artifacts can be moved to an empty backpack place or to a matching empty slot of either hero ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)). Between allied players the trade is one-way ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)).
- The pages read do not describe a trade between a hero in a town's garrison and a visiting hero.

### Spell book and war machines

- **Spell book.** Needed to cast spells; bought in a mage guild for **500** gold; it cannot be traded to another hero and is never lost, even in defeat. One combination artifact adds a permanent spell book ([spell book](https://heroes.thelazy.net/index.php/Spell_Book), [mage guild](https://heroes.thelazy.net/index.php/Mage_Guild)).
- **War machines.** Each has its own reserved slot. Every hero has a catapult. Every machine except the catapult may change hands at a hero meeting; none of them may be thrown away or stored in the backpack ([war machine](https://heroes.thelazy.net/index.php/War_Machine)).

## Edge cases

- **Equipping onto an occupied slot.** Not covered by the pages read (they describe moving to an empty slot). Our rule: a swap (*What we change and why*).
- **One part, one combination.** In the reference edition each part belongs to exactly one combination ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)). We keep this as a content rule, so the last part equipped can complete only one combination.
- **Parts with interchangeable slots.** A combination can need two ring parts or several miscellaneous parts ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact), [artifact table, miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)); any ring slot or miscellaneous slot holding the part counts.
- **A part in the backpack** does not count: all parts must be equipped.
- **One part of an assembled combination** cannot be moved alone; the combination moves as one artifact, and taking it off frees the slots it held ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- **Equipping an assembled combination from the backpack.** Not covered by the pages read. Our rule: allowed only when its own slot and one free slot for each other part are empty; those slots then become locked.
- **Picking up the last part** (stage 7 map artifacts, `giveArtifact`): with its slot free it is put on like any artifact. `giveArtifact` emits no event and does not assemble by itself; the caller runs `assembleCompleted` and forwards its `artifactAssembled` events (a map pick-up after `artifactFound`) — see *What we change and why*.
- **Two copies of one artifact equipped** (two equal rings): its bonuses count once (`bonus-system.md` → *Stacking*); resource artifacts are the exception and add up.
- **A dismissed or defeated hero.** In the reference a dismissed hero keeps its artifacts and may come back in a tavern, and a defeated hero's artifacts go to the winner ([artifact](https://heroes.thelazy.net/index.php/Artifact)). These belong to the tavern brief (stage 3) and the battle-heroes brief (stage 5).
- **A negative bonus.** Some reference artifacts lower one primary skill while raising another ([artifact table, weapons](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon)); totals are clamped by `primary-skills.md`.
- **The challenge of the combination** (`our value`, [challenges](challenges.md)): the three parts of `stargazerRegalia` lie guarded on the map and come from nowhere else. A part whose carrier leaves the map, with no winning hero to take it, falls on the map again; the combination falls as its three parts and releases the slots it held. In every other game artifacts stay with their hero.

## Reference edition vs later edition

- The later edition adds **4** combination artifacts and new ordinary ones, and a cannon that shares the ballista's slot ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact), [artifact](https://heroes.thelazy.net/index.php/Artifact)). Not adopted.
- In the later edition war machines other than the catapult can be dismissed ([war machine](https://heroes.thelazy.net/index.php/War_Machine)).
- Several individual values differ: movement boots +600 in the reference edition and +400 in the later one, movement gloves +300 and +200, the raising-the-dead artifacts give half as much in the later edition ([artifact table, feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [artifact table, rings](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [artifact table, necklaces](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace)). The corridors below use the reference values.
- The later edition raises the AI value of high-level spell scrolls ([artifact](https://heroes.thelazy.net/index.php/Artifact)). Not relevant here.
- Slots, backpack, classes and the combination rules: no known differences on the pages read.

## What we adopt

Boundary: we take as facts the slot layout of the paper doll (`fixed by the user (CL-76)`), which kind fits which slot, the backpack, the four value classes with their AI values and the reference's gold values as corridors, the combination rules (parts occupy their slots, the parts' bonuses stay and the combination's add), the trade between two heroes who meet, and the special status of the spell book and the war machines. We copy no artifact, no artifact name and no description: our artifacts are our own designs (T-63), built against the corridors below, and every rule here is written in our words.

- 14 artifact slots plus 4 war-machine slots and the spell book, 19 slots in all (derived: the sum of the slot list), as our `SlotId` values (`fixed by the user (CL-76)`).
- Bonuses only while equipped; the same artifact counts once.
- Four classes treasure, minor, major, relic.
- Combinations: parts' slots locked, bonuses of parts and combination together, assembled and taken apart on the doll.
- Transfer between two own heroes on adjacent tiles.
- The spell book stays in its slot; war machines are not artifacts.

## What we change and why

- **Automatic assembly (F-65, the user's decision).** A combination assembles **automatically** inside `equip` when its last missing part is equipped (event `artifactAssembled`); it is taken apart by the command `disassembleArtifact` (event `artifactDisassembled`). There is no assembly prompt and no assembly command. The reference needs a secondary click on a part (*How the reference game does it*); a secondary click is a long-press on a touch screen, and an automatic step removes one hidden action.
- **One `hand` kind.** The reference keeps weapons in the right hand and shields in the left. Our slot kinds (specification) have one `hand` kind that fits either hand, so a hero may hold two weapons or two shields; our artifacts are designed with this in mind (T-63).
- **Unlimited backpack.** The reference stops at 64 ([artifact](https://heroes.thelazy.net/index.php/Artifact)). Our backpack has no limit (the run's interface fixes "the unlimited bag"); with 36 artifacts and one combination in our set the limit could never matter, and no pick-up is ever lost.
- **Backpack order.** New and unequipped artifacts go to the end; taking one out keeps the order of the rest (`our value`).
- **Swap.** Equipping onto an occupied slot swaps: the artifact that was there goes where the new one came from — its backpack place, or the other slot if it fits there, else the end of the backpack (`our value`).
- **Assembly after a gift is the caller's.** `giveArtifact` (pick-ups, rewards, loot) puts the artifact into the first free fitting slot, else at the end of the backpack, and emits no event, as the run's interface fixes it for tasks 08 and 31; a part that completes a combination is put on like any other. It never assembles by itself: a caller that may have put on a last part runs `assembleCompleted` straight after and passes on its `artifactAssembled` events (a map pick-up after `artifactFound`, stage 7). So the F-65 rule holds for gifts too, and `giveArtifact`'s result type stays a location (`our value`).
- **Disassembly on the doll only.** `disassembleArtifact` takes apart an equipped combination; the parts go back to the combination's slot and the slots it locked. A combination in the backpack must be equipped first (`our value`, as the reference's action is on the figure).
- **Transfer.** Between two own heroes on adjacent tiles (8 neighbours), from a slot or the backpack to the receiver's backpack or to a matching empty slot; a part put on the receiver's doll goes through the same `equip` rule and may assemble. No allied one-way trade (no alliances in this run).
- **Town transfer.** In a town, the garrison hero and the visiting hero trade artifacts through the same `transferArtifact`, with the same refusals and the same `equip` rule on the receiver's doll, as if they stood on adjacent tiles (`our value`; `garrison.md` fixes it for the town screen, stage 3).
- **The spell book is an artifact entry (`ARTIFACTS.spellbook`, slot `spellbook`)** that cannot be unequipped, put into the backpack or transferred.
- **War machines are not artifacts in our tables.** They occupy their slots but are defined in `WAR_MACHINES` (stage 5, `war-machines.md`); `equip`, `unequip` and `transferArtifact` refuse the four machine slots, and trading machines is `war-machines.md`'s.

Stopped: the reference rule for an artifact trade between a town's garrison hero and its visiting hero — the pages read do not describe one, and the item's budget of about 30 page loads is spent (28 by the first attempt, 10 more by the review repair: `Town`, `Garrison`, `Town_screen` (no page) and manual pages 35–38 and 40–42, none of which covers it). Our rule is the *Town transfer* line above (`our value`).

## Formula

### Which kind fits which slot

```
fits(kind, slot):
  head → head        neck → neck        shoulders → shoulders     torso → torso
  hand → rightHand | leftHand           ring → ring1 | ring2      feet → feet
  misc → misc1 | misc2 | misc3 | misc4 | misc5                    spellbook → spellbook
  (ballista, ammoCart, firstAidTent, catapult: war machines only, never an artifact)
```

### Equip, unequip, assemble, disassemble

```
equip(hero, from: backpack index | slot, to: slot):
  refuse if fits(def.slot, to) is false, to is locked, to is a machine slot, or the artifact is the spell book
  if def has parts (an assembled combination):
    refuse unless to is empty and, for each other part, a free unlocked slot of its kind exists
    place it; lock those slots for it; done (no assembly check)
  if to holds an artifact Y: swap — Y goes to from (if from is a slot and Y does not fit it: end of backpack)
  place the artifact in to
  C = the combination that has this artifact among its parts (at most one)
  if C exists and every part of C is in an unlocked slot of the doll:
    main = the slot of the first part (in C.parts order) whose kind equals C.slot
    remove all parts of C; put C in main; lock every other part's slot for C
    event artifactAssembled { heroId, artifact: C }

unequip(hero, slot):
  refuse if slot is empty, locked, a machine slot, or holds the spell book
  move the artifact to the end of the backpack; if it is a combination, unlock its slots

disassembleArtifact(hero, slot):
  refuse unless slot holds an assembled combination C
  free = slot + the slots locked for C; unlock them
  for each part P in C.parts order: put P in the first slot of free that fits P; remove that slot from free
  event artifactDisassembled { heroId, artifact: C }

giveArtifact(hero, id):           // no event; never assembles by itself
  if a free unlocked slot of its kind exists: place it in the first such slot (slot order of SlotId)
  else: end of the backpack
  // a caller that may have put on a last part runs assembleCompleted(hero) and passes on its events
```

### Bonuses of equipped artifacts

```
artifact bonuses of a hero = for each equipped artifact A (not the backpack):
    A.bonuses with source { kind: "artifact", id: A }
    if A is an assembled combination: also each part P's bonuses with source { kind: "artifact", id: P }
```

The parts' bonuses stay and the combination's add ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)).

### Transfer

```
transferArtifact(from hero F, to hero T, location in F, target: T's backpack | slot of T):
  refuse unless F and T belong to the current player and are on adjacent tiles (Chebyshev distance 1)
         or are the garrison hero and the visiting hero of one town
  refuse if the location is empty, locked, a machine slot, or holds the spell book
  target backpack: append; target slot: must be empty and fit, then the equip rule (may assemble)
  moving an assembled combination moves it as one artifact and unlocks F's slots
```

## config.ts keys

| Key | Value | Mark |
|---|---|---|
| `ARTIFACT_CLASS_AI_VALUE` | `{ treasure: 2000, minor: 5000, major: 10000, relic: 20000 }` | ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| `ARTIFACT_CLASS_GOLD` | the *Class corridor table* below (min / median / max per class) | derived from the artifact tables ([list of artifacts](https://heroes.thelazy.net/index.php/List_of_artifacts)) |

The slot list is a type (`SlotId`), not a number. The backpack has no capacity key (unlimited). The spell book's price belongs to the mage-guild brief (`mage-guild.md`, stage 3).

## Content tables

### Shapes

```
SlotId = "head" | "neck" | "shoulders" | "torso" | "rightHand" | "leftHand" | "ring1" | "ring2" | "feet"
       | "misc1" | "misc2" | "misc3" | "misc4" | "misc5"
       | "ballista" | "ammoCart" | "firstAidTent" | "catapult" | "spellbook"        // fixed by the user (CL-76)
ArtifactSlotKind = "head" | "neck" | "shoulders" | "torso" | "hand" | "ring" | "feet" | "misc" | "spellbook"
ArtifactClass = "treasure" | "minor" | "major" | "relic"
ArtifactDef = { slot: ArtifactSlotKind; class: ArtifactClass; value: number;   // value = gold value
                bonuses: BonusSpec[];                                          // bonus-system.md
                parts?: ArtifactId[] }                                         // a combination's parts
```

A combination's `slot` is the kind of one of its parts (its main part), and `bonuses` holds only its own extra bonuses. A part appears in at most one combination. The hero records, for each locked slot, which combination locks it.

### Slot fits

| SlotId | Fits kind | Reference slot |
|---|---|---|
| `head` | `head` | head ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| `neck` | `neck` | necklace |
| `shoulders` | `shoulders` | cape |
| `torso` | `torso` | torso |
| `rightHand` | `hand` | right hand (weapons only in the reference) |
| `leftHand` | `hand` | left hand (shields only in the reference) |
| `ring1`, `ring2` | `ring` | 2 rings ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| `feet` | `feet` | feet |
| `misc1` … `misc5` | `misc` | 5 miscellaneous ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| `ballista`, `ammoCart`, `firstAidTent`, `catapult` | — (war machines) | 4 machine slots ([war machine](https://heroes.thelazy.net/index.php/War_Machine)) |
| `spellbook` | `spellbook` | spell book ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)) |

### Class corridor table

Gold values of the **122** ordinary (non-combination) artifacts of the reference edition, from the cost column of the nine artifact tables by slot; later-edition-only artifacts are excluded ([list of artifacts](https://heroes.thelazy.net/index.php/List_of_artifacts); the tables: [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon), [shield](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield), [torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso), [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet), [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous)). Derived: min, median (the middle value, or the mean of the two middle ones) and max per class.

| Class | Count | Gold min | Gold median | Gold max | AI value |
|---|---|---|---|---|---|
| treasure | 37 | 500 | 1500 | 5000 | 2000 ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| minor | 21 | 3000 | 4000 | 6000 | 5000 ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| major | 39 | 2000 | 6000 | 10000 | 10000 ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| relic | 25 | 6000 | 16000 | 50000 | 20000 ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |
| combination (all relic) | 12 | 3000 | 20000 | 84000 | 20000 ([artifact](https://heroes.thelazy.net/index.php/Artifact)) |

### Value corridor per bonus type

Gold value per unit of bonus, over the reference artifacts whose effect is that bonus alone (or an even pair), from the same nine tables. "Per unit" divides the gold value by the bonus amount (by the sum of points for a pair). This is the table our 36 artifacts are designed against (T-63).

| Bonus | Our type | Artifacts (amounts) | Gold per unit min / median / max | Classes | Source |
|---|---|---|---|---|---|
| attack | `attack` | 5 (+2 … +6) | 1000 / 1000 / 1000 per point | treasure – major | [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon) |
| defense | `defense` | 5 (+2 … +6) | 1000 / 1000 / 1000 | treasure – major | [shield](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield) |
| spell power | `spellPower` | 5 (+1 … +5) | 1000 / 1250 / 1500 | treasure – major | [torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso) |
| knowledge | `knowledge` | 5 (+1 … +5) | 1000 / 1250 / 1500 | treasure – major | [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet) |
| attack and defense, equal | `attack` + `defense` | 4 (+1 … +4 each) | 1000 / 1000 / 1000 per point of the sum | treasure – relic | [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon), [shield](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield), [torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring) |
| power and knowledge, equal | `spellPower` + `knowledge` | 4 (+1 … +4 each) | 1000 / 1000 / 1000 per point of the sum | treasure – relic | [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet) |
| all four primary, equal | four primary types | 6 (+1 … +6 each) | 1000 / 1000 / 1000 per point of the sum | minor – relic | [torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso), [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [shield](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield), [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon), [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet) |
| one skill up, another down | two primary types | 4 (+12/−3, +10/−2) | 1111 / 1180.5 / 1250 per net point | relic | [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon), [shield](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield), [torso](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso), [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet) |
| morale | `morale` | 3 (+1) | 1000 / 1000 / 1000 | treasure | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| luck | `luck` | 3 (+1) | 1000 / 1000 / 1000 | treasure | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| morale and luck, equal | `morale` + `luck` | 2 (+1/+1, +3/+3) | 1000 / 1083 / 1167 per point of the sum | treasure – major | [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace) |
| creature speed | `speed` | 3 (+1, +1, +2) | 5000 / 5000 / 5000 | treasure – major | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape) |
| creature hit points | `hp` | 3 (+1, +1, +2) | 5000 / 5000 / 5000 | treasure – major | [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| land movement | `movementLand` | 2 (+300, +600) | 10 / 10 / 10 per point | minor | [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring) |
| sea movement | `movementSea` | 1 (+1000) | 10 per point | major | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace) |
| spell points a day | `manaRegen` | 3 (+1, +2, +3) | 500 / 500 / 500 | treasure | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| spell duration | `spellDuration` | 3 (+1, +2, +3 rounds) | 500 / 500 / 500 per round | treasure | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape) |
| spell damage of one school | `spellDamagePercent` (school) | 4 (+50 %) | 120 / 120 / 120 per percentage point | major | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| magic resistance | `magicResistance` | 3 (+5, +10, +15 %) | 400 / 400 / 400 per percentage point | major – relic | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet) |
| raising the dead | `necromancyPercent` | 3 (+5, +10, +15 %) | 400 / 400 / 400 per percentage point | treasure – major | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet) |
| learning a seen spell | `eagleEyeChance` | 3 (+5, +10, +15 %) | 200 / 200 / 200 per percentage point | treasure – minor | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| ranged damage (archery) | `rangedDamagePercent` | 3 (+5, +10, +15 %) | 400 / 400 / 400 per percentage point | treasure – major | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| cheaper surrender | `surrenderCostPercent` | 3 (−10 %) | 500 / 500 / 500 per percentage point | major | [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring) |
| sight radius | `scoutingRadius` | 2 (+1) | 1000 / 1000 / 1000 | treasure | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| gold a day | `goldPerDay` | 3 (+500, +750, +1000) | 10 / 10 / 10 per gold a day | major – relic | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |
| other resource a day | `resourcePerDay` | 6 (+1 of wood, ore, mercury, sulfur, crystal or gems) | 5000 / 5000 / 5000 per unit a day | minor – major | [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous), [ring](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape) |
| immunity to one spell (two for one artifact) | `immunity` | 9 | 1000 / 2500 / 7500 per artifact | treasure – major | [necklace](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace), [miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous) |

Reference effects with no bonus type yet (`bonus-system.md`), with their gold values from the same tables: weekly growth of one creature tier (5 artifacts, 5000 each), negating the army's positive luck or morale (2 × 2000), no range or obstacle penalty (8000), every spell of one school (4 × 20000), every level-5 spell (30000), flight (20000), water walking (10000), a ban on casting high-level spells (8000) or all spells (20000), negating creatures' spell immunity (25000), +5 attack and defense to one creature family (20000), no retreat or surrender (5000), a spell-casting relic weapon (50000) ([miscellaneous](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous), [cape](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape), [feet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet), [helmet](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet), [weapon](https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon)). Stage 6 adds a type only for an effect one of our artifacts uses.

### Combination shapes of the reference edition

The 12 combinations by the slot kinds of their parts; the main part's kind first ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact), slot marks from the nine tables above):

| Parts | Slot kinds (main first) | Gold value | Source |
|---|---|---|---|
| 2 | head, neck | 25000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 3 | misc, misc, misc | 3000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 3 | misc, misc, misc | 12000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 3 | shoulders, neck, feet | 12000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 3 | misc, ring, ring | 20000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 3 | ring, neck, shoulders | 3000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 4 | torso, hand, hand, head | 12000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 4 | hand, head, torso, hand | 40000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 4 | misc, shoulders, ring, ring | 20000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 5 | misc × 5 | 25000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 6 | hand, torso, neck, head, hand, feet | 84000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |
| 9 | torso and every other non-misc kind | 42000 | [combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact) |

## Tests

Hand-computed; inputs `example`. Tests in `src/game/hero/*.test.ts` through `equip`, `unequip`, `disassembleArtifact`, `transferArtifact`, `giveArtifact` and `heroBonuses`; refusals leave `JSON.stringify(state)` unchanged. Example artifacts: `helmA` (head, +1 knowledge), `amuletB` (neck, +1 spell power), `crownC` (combination of `helmA` and `amuletB`, slot head, +2 attack), `ringD` (ring, +1 defense), `charmE` (misc, +1 luck), `swordF` (hand, +2 attack).

- **Equip into a matching slot**: `ringD` from the backpack to `ring2` → in `ring2`, backpack empty. `swordF` to `leftHand` → accepted (a `hand` fits either hand). `charmE` to `misc4` → accepted.
- **Refused into a non-matching slot**: `ringD` to `head` → refused; `swordF` to `ballista` → refused.
- **Unequip to the backpack**: with `charmE` already in the backpack, unequip `ringD` → backpack `[charmE, ringD]`, `ring2` empty.
- **Bonus after equip, gone after unequip**: hero attack 2 → equip `swordF` → **4** → unequip → **2**; an artifact in the backpack gives nothing.
- **Swap**: `helmA` in `head`, a second head artifact `hoodG` (head, `example`) at backpack index 0 → equip `hoodG` to `head` → `head` holds `hoodG`, backpack index 0 holds `helmA`.
- **Automatic assembly**: equip `helmA` to `head` → no event; equip `amuletB` to `neck` → event **`artifactAssembled`** for `crownC`; `head` holds `crownC`, `neck` is locked by `crownC`; the hero's knowledge **+1**, spell power **+1** and attack **+2** (parts and combination together). Equipping another neck artifact (`amuletB2`, `example`) into `neck` is refused (locked).
- **Assembly with interchangeable slots**: a combination of three misc parts (`example`) in `misc2`, `misc4`, `misc5` (the last equipped into `misc5`) → the combination in `misc2`, `misc4` and `misc5` locked.
- **`disassembleArtifact`**: on `crownC` in `head` → event **`artifactDisassembled`**; `helmA` in `head`, `amuletB` in `neck`, nothing locked; attack **−2** back to the base, knowledge and spell power stay **+1**; no new `artifactAssembled`. Unequip `amuletB` and equip it again → assembles again.
- **An assembled combination moves as one**: unequip `crownC` → backpack holds `[crownC]`, `head` and `neck` free and unlocked. Equip `crownC` to `head` with `amuletB2` (`example`, neck) in `neck` → refused; with `neck` empty → `crownC` in `head`, `neck` locked.
- **Transfer**: heroes A and B on adjacent tiles; `charmE` from A's backpack to B's backpack → moved; the same with B two tiles away → refused; A's `spellbook` → refused; a transfer of `amuletB` into B's empty `neck` while B wears `helmA` → B assembles `crownC` (event `artifactAssembled`). The garrison hero and the visiting hero of one own town: `charmE` from the garrison hero's backpack to the visiting hero's backpack → moved (a transfer between them, at distance 0).
- **Spell book**: `unequip(spellbook)` → refused; equipping anything into `spellbook` → refused.
- **giveArtifact**: `ringD` with both rings free → `ring1`; with both rings full → end of the backpack; `amuletB` given to a hero wearing `helmA` with `neck` free → `neck`, no event and no assembly by `giveArtifact` itself; the caller's `assembleCompleted` then gives `crownC` in `head`, `neck` locked (event `artifactAssembled`).

## Sources

The study line of T-15 (CL-617) is `Artifacts`, `Combination_artifacts`, `Artifact_slot`. Pages were opened as raw wiki text (`?action=raw`), 28 loads:

- Artifacts (redirect): https://heroes.thelazy.net/index.php/Artifacts → https://heroes.thelazy.net/index.php/List_of_artifacts
- Artifact (slots, backpack, classes, AI values): https://heroes.thelazy.net/index.php/Artifact
- Combination_artifacts (redirect): https://heroes.thelazy.net/index.php/Combination_artifacts → https://heroes.thelazy.net/index.php/Combination_artifact
- Artifact_slot: https://heroes.thelazy.net/index.php/Artifact_slot — no page (empty answer); also tried Artifact_slots (no page). The slots are described on the Artifact page.
- Artifact tables by slot (cost, class, slot, effect, combination): https://heroes.thelazy.net/index.php/Template:At, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Weapon, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Shield, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Armor → https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Torso, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helm → https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Helmet, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Boots → https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Feet, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Cape, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Necklace, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Ring, https://heroes.thelazy.net/index.php/Template:Artifact_table_-_Miscellaneous
- Spell book (redirect): https://heroes.thelazy.net/index.php/Spell_book → https://heroes.thelazy.net/index.php/Spell_Book
- War machine (redirect): https://heroes.thelazy.net/index.php/War_machine → https://heroes.thelazy.net/index.php/War_Machine
- Hero_meeting and Trade: no pages (empty answers); the trade screen is described in the original manual: https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32
- Original manual, hero inventory and the slots: https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31
- Mage guild (spell book price): https://heroes.thelazy.net/index.php/Mage_Guild (opened for `mana-and-experience.md`)
- Review repair (town transfer), 10 more loads, none describing a garrison/visiting trade: https://heroes.thelazy.net/index.php/Town, https://heroes.thelazy.net/index.php/Garrison (the map location), https://heroes.thelazy.net/index.php/Town_screen (no page), manual pages https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_35 to https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_38 and https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 to https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42 (secondary skills)
