# Garrison and visiting hero: the two army rows of a town, moving stacks and heroes between them, and who defends the town

> Roadmap stage 3 (the defenders are used from stage 5) · T-37 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

> **Replaced in part by [creature-growth-paths](creature-growth-paths.md).** A hero's entry into the garrison is no longer refused when the armies do not fit together: it takes what its places and its Authority allow, and the rest stays in `TownObject.garrison`, shown as a row of its own, open only outwards, and defending beside the garrison hero. A hero back from an errand no longer waits for room. An `ArmyRef` of a garrison always means `TownObject.garrison`; the garrison hero's army is named by the hero.

This brief fixes the two army rows of a town: the garrison row, with an optional garrison hero, and the visiting hero's row; how stacks move, merge, swap and split within and between them; how a hero moves into or out of the garrison and how the two heroes swap; the rule that a hero keeps at least one stack; and who defends a town that is attacked. In the code these are the fields (`TownObject.garrison`, the garrison hero, the `ArmyRef` member `{ kind: "garrison"; townId }`), `townDefenders` in `town/defense.ts`, which a siege uses, and the moves in `town/garrison.ts`. The two rows on the town screen are designed in `town-screen.md`. The stack-move rules of one army are those of `hero-screen.md` and `hero/army.ts`. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`, and a test input `example`.

## How the reference game does it

- **Two rows.** The town screen shows two rows of **7** stack slots each, with a hero portrait at the left of each row: the upper row is the town's garrison with an optional garrison hero, the lower row is the visiting hero and its army ([manual, town screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49); [manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)). A town has room for a single visiting hero ([manual, visiting towns](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17)).
- **The garrison.** A town can hold an army of up to **7** stacks with no hero at all; its stacks can be moved, split, merged or dismissed, and freshly recruited creatures arrive in a free garrison slot ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)).
- **Trading stacks.** While a hero visits, its stacks and the garrison's can be traded freely ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)); the gestures are those of the hero screen: an empty slot receives a stack, a stack of the same creature absorbs it, a different stack swaps places with it, and a split moves part of a stack ([manual, hero army](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29), [manual, hero army](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30)).
- **At least one stack.** A hero's army must hold at least one stack and at most **7** ([heroes](https://heroes.thelazy.net/index.php/Hero)); a hero's last stack cannot be dismissed or given away ([manual, hero army](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)). The garrison without a hero may be empty.
- **A hero into the garrison.** The visiting hero moves into the garrison row and becomes its leader; its army and the garrison's are combined, and it now leads them in defending the town ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)). The hero and all its troops move up to the garrison row, and the visiting place becomes free, so another hero can be hired or enter the town ([tutorial, town screen](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)).
- **A hero out of the garrison.** The garrison hero moves back down and its whole army goes with it to the visiting row ([tutorial, town screen](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)). A player may have at most **8** heroes on the map; others must lead garrisons ([heroes](https://heroes.thelazy.net/index.php/Hero)) — so a garrison hero is not on the map, and leaving the garrison makes it one.
- **Swapping the heroes.** With a hero in each row, selecting one and then the other swaps them, each with its own army ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)).
- **Who defends the town.** Towns are defended by their walls and by the garrison troops, which a garrison hero may lead; a visiting hero also lends its army, and the attacker meets the visiting hero's army first and the garrison's after it ([manual, town screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49)). A garrison hero fights from inside the town's fortifications ([tutorial, town screen](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)). An attack on a visiting hero whose town holds an unled garrison becomes a siege battle — the players' tips page uses it as a lure: a weak-looking hero in front, the strong troops in the garrison ([tricks: castle siege](https://heroes.thelazy.net/index.php/Tricks)). The pages read do not say how the garrison's stacks are fitted into the visiting hero's **7** slots in that battle.
- **Upgrades in the rows.** Both the garrison's stacks and the visiting hero's can be upgraded from the stack's information card in a town with the upgraded dwelling ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)); the rule is in `upgrade.md`.

## Edge cases

- **Moving a hero into the garrison when the combined army does not fit** in **7** slots after merging equal creatures: the pages read give no rule; ours takes what fits and leaves the rest in the garrison (`our value`).
- **A hero into the garrison while a garrison hero is there**: that is the swap.
- **The garrison hero out while a visiting hero stands in the town**: no free visiting place; the only move is the swap.
- **The garrison hero out when the player already has 8 heroes on the map**: refused ([heroes](https://heroes.thelazy.net/index.php/Hero): at most **8** on the map).
- **The swap** keeps the number of heroes on the map unchanged (one in, one out), so it is allowed at **8** (derived from the [heroes](https://heroes.thelazy.net/index.php/Hero) limit).
- **A visiting hero's last stack** cannot be moved to the garrison, merged into a garrison stack, or dismissed; a swap of the last stack with a garrison stack is allowed (the hero still has one) ([manual, hero army](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **A garrison hero's last stack** is likewise kept; with a garrison hero the garrison row is that hero's army.
- **A full row**: a stack moved to a row with no free slot and no stack of the same creature can only swap with a chosen stack.
- **A split** puts the split-off part into an empty slot of either row or onto a stack of the same creature; the source keeps at least **1** creature (`hero-screen.md`; [manual, hero army](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **A hero back from an errand** while another hero visits the town: it goes straight into the garrison, taking what fits of its stacks, when no garrison hero is there; else it waits outside ([errands](errands.md)). It does not pass through the visiting place, and the **8** heroes on the map do not stand in the way, because it was counted while it was away.
- **A garrison hero sent on an errand** leaves with its whole army, so the garrison row is empty after it; refused when the player already has **8** heroes on the map or away.
- **An empty town** (no hero, no garrison stack) is taken by the first enemy hero who enters it, without a battle (the existing capture rule).
- **The visiting hero leaves** the town: the garrison stays as it is.

## Reference edition vs later edition

- No known differences on the pages read for the two rows, the moves, the swap or the defenders.

## What we adopt

Boundary: the two rows of seven, the optional garrison hero, free stack trading between the rows, the hero who keeps one stack, moving a hero into and out of the garrison with its whole army, the swap of the two heroes, the limit of eight heroes on the map that leaves garrison heroes out, and the order in which a town's defenders fight are game rules adopted as facts; no screen, picture, text or proper name of the reference game is copied, and the rows' look and labels are our own (`town-screen.md`, `src/i18n/ru.ts`).

- **Rows** (the user: «Два ряда как в HoMM3: гарнизон и гостящий герой»): the garrison row is `TownObject.garrison` (at most `MAX_ARMY_SLOTS` **7** stacks, [manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)) or, when the town has a garrison hero, that hero's army; the visiting row is the army of the hero standing at the town's entrance.
- **Stack moves** between and within the rows, through `ArmyRef` (`{ kind: "garrison"; townId }` or a hero), with the existing `moveStack` and `splitArmyStack` semantics: empty slot → move; same creature → merge; other creature → swap; split → empty slot or same creature. Allowed only in a town of the current player with a visiting hero of that player, except garrison-only moves (no hero in the town), which are allowed from the town screen of any own town.
- **Dismissing a garrison stack** is allowed when no garrison hero is there, or when that hero keeps another stack.
- **At least one stack** for every hero, as above.
- **Hero into the garrison**: the visiting hero becomes the garrison hero; the garrison stacks merge into its army — equal creatures combined, the others in free slots in garrison order — and `TownObject.garrison` keeps what does not fit the **7** slots or the hero's Authority (`our value`); refused if a garrison hero is already there (use the swap). The visiting place is then free.
- **Hero out of the garrison**: the garrison hero with its whole army becomes the visiting hero at the town's entrance; the garrison row keeps only the rest that had stayed in it; refused if a hero is visiting or the player already has `MAX_HEROES_PER_PLAYER` **8** heroes on the map (`fixed by the user`, `tavern.md`).
- **Swap**: the visiting hero and the garrison hero exchange places, each with its own army; event `townHeroesSwapped`.
- **Artifacts between the two heroes** of one town pass by `transferArtifact` as between two heroes who meet (`our value`: the pages read show no such trade on the town screen).
- **Defenders of an attacked town** (the user: «защита города гарнизоном с героем или без»; the composition follows the pages above). `townDefenders(state, townId)` returns the defender of the next battle:
  1. **No hero in the town, garrison stacks present**: the garrison stacks defend alone, without a hero (`heroId: null`, `army`: a copy of `town.garrison`).
  2. **A garrison hero, no visiting hero**: the garrison hero defends with its army, and the rest that stayed in the garrison fights as units of the town, in the places its army leaves of the seven (`heroId`: the garrison hero, `army`: a copy of those stacks). When the hero is beaten the town falls and the whole rest is lost.
  3. **A visiting hero, no garrison hero**: the visiting hero defends with its own army, and the garrison stacks fight in the same battle as their own units beside it (`heroId`: the visiting hero, `army`: a copy of `town.garrison`); the garrison's survivors return to `town.garrison` after the battle.
  4. **Both heroes**: the visiting hero fights first, with its own army only (`heroId`: the visiting hero, `army: []`); if it loses, the next call returns the garrison hero as in case 2, and the attacker fights a second battle.
  In every case the battle is a siege when the town has a fort (`town-hall-fort.md`); stage 5 builds it.

## What we change and why

- **Case 3 is one battle with the garrison beside the hero, not a merge into its seven slots.** The pages show that the unled garrison joins the visiting hero's siege but not how its stacks are fitted into seven slots; fighting as separate units keeps every garrison stack in the battle and sends the survivors back to the garrison (`townDefenders` names the hero and the garrison's stacks apart).
- **The rest stays in the garrison** (`our value`): a refusal kept a hero out of its own town, and dropping stacks would lose creatures without the player's choice.
- **No garrison-hero artifact trade restriction**: the two heroes of one town trade artifacts like two heroes who meet; the town screen opens the exchange (`hero-meeting.md`).

No part of this brief was stopped. The study line's page `Town_screen` does not exist on the wiki (HTTP 404); the town screen's garrison part was read from the first-release manual pages and the tutorial pages copied on the wiki (under *Sources*).

## Formula

```
rowArmy(state, town, row):
    row == "garrison": town has a garrison hero ? that hero's army : town.garrison
    row == "visiting": the visiting hero's army (refused if none)

moveStack / splitArmyStack between ArmyRefs (hero.army rules of hero/army.ts):
    every hero keeps >= 1 stack; town.garrison may become empty; each army <= MAX_ARMY_SLOTS stacks

heroToGarrison(state, townId):
    a visiting hero v of the current player; no garrison hero                     // else refused (swap instead)
    merged = v.army merged with town.garrison (equal creatures add, others appended in order)
    each stack as far as the seven places and Authority allow, the next ones still tried
    v.army = merged; town.garrison = what did not fit; v becomes the garrison hero; the visiting place is free

heroToVisiting(state, townId):
    a garrison hero g of the current player; no visiting hero                      // else refused (swap instead)
    heroesOnMap(player) < MAX_HEROES_PER_PLAYER                                    // else refused
    g becomes the visiting hero at the entrance with its whole army; town.garrison keeps its rest

swapTownHeroes(state, townId): both present → exchange rows, armies follow; event townHeroesSwapped

townDefenders(state, townId): { heroId, army }
    v = visiting hero, g = garrison hero
    v and g:         { heroId: v, army: [] }                 // g defends next, after v is beaten
    v only:          { heroId: v, army: copy(town.garrison) }
    g only:          { heroId: g, army: the first of town.garrison, up to 7 − g.army.length }
    neither:         { heroId: null, army: copy(town.garrison) }
```

## config.ts keys

None new: `MAX_ARMY_SLOTS` (**7**, exists) bounds both rows ([manual, town garrison](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)); `MAX_HEROES_PER_PLAYER` (**8**) is `tavern.md`'s.

## Content tables

None.

## Tests

In `src/game/town/garrison.test.ts` (the user's acceptance: moving stacks and heroes), with the cases of the defenders in the same file; refusals leave `JSON.stringify(state)` unchanged.

- **Move**: a visiting hero with **2** stacks moves one into an empty garrison slot; the hero keeps **1**, the garrison has it (`example`).
- **Merge**: **10** creatures of a kind (`example`) from the hero onto **5** of the same kind in the garrison make **15** there.
- **Swap**: moving a hero stack onto a garrison stack of another creature swaps them, counts unchanged.
- **Split**: **4** of **10** (`example`) split into an empty garrison slot leaves **6** with the hero.
- **Last stack**: moving, merging away or dismissing the hero's only stack is refused; swapping it with a garrison stack is allowed.
- **Full row**: with **7** different garrison stacks (`example`), a move of a new creature to the garrison row without a target slot is refused.
- **Hero into the garrison**: a hero with **3** stacks and a garrison with **2** others (`example`) becomes the garrison hero with **5** stacks and `town.garrison` empty; the visiting place is free, so a hire in that town succeeds; with **5** + **3** different stacks one stays in the garrison.
- **Hero out**: the garrison hero with its army becomes the visiting hero, the garrison row is empty; refused while another hero visits; refused when the player has **8** heroes on the map; allowed at **7** (`example`).
- **Swap the heroes**: each keeps its own army; the map count is unchanged; allowed at **8** heroes on the map (`example`).
- **Defenders, four cases** (`townDefenders`): garrison only → `heroId` null and the garrison's stacks in garrison order; garrison hero only → that hero and the rest that has a place; visiting hero only → that hero and a copy of the garrison; both → the visiting hero and `[]`, and after the visiting hero is removed (`example` of a lost battle), the garrison hero and `[]`.

## Sources

Study line of T-37: `Town_screen` (garrison).

- https://heroes.thelazy.net/index.php/Town_screen — no such page (HTTP 404).
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49 — the town screen's two rows; the defenders and the order in which they fight.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54 — the town garrison: seven stacks, trading, a hero into the garrison, the swap, upgrades in both rows.
- https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7 — a hero into and out of the garrison with its whole army; the freed visiting place; defending from inside the walls.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17 — one visiting hero per town.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29 and https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30 — the stack gestures (move, merge, swap, split) and the hero's last stack.
- https://heroes.thelazy.net/index.php/Hero — at most 8 heroes on the map, the rest in garrisons; one to seven stacks.
- https://heroes.thelazy.net/index.php/Tricks — an unled garrison joins the visiting hero's siege.
- Also opened without a fact for this brief: `Garrison` (the map location of that name), `Town` (neutral town garrisons, used by `town-hall-fort.md`), `Combat` (the siege section; its retreat rules are used in `tavern.md`).

Project files read: `src/game/hero/army.ts` (`moveStack`, `splitArmyStack`), `docs/mechanics/hero-screen.md` (stack gestures), `docs/mechanics/upgrade.md`.
