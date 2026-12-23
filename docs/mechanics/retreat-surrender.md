# Retreat and surrender: leaving a battle, the surrender price, and the hero's return to the tavern

> Roadmap stage 5 · T-51 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes the two ways a hero leaves a battle before it is decided: retreat (the hero escapes, the army is lost) and surrender (the hero pays gold and keeps the army). It fixes when each is allowed, what the hero keeps, where it goes, the surrender price with Diplomacy, where the gold goes, and the departure that surrender needs no consent from the other side. Task 26 builds the battle actions `retreat` and `surrender`, the pure query `exitCheck(state, battle, side, kind)` with its reasons `noHero`, `neutralEnemy`, `gold`, `notNow`, `surrenderCost`, `sides[s].exit`, and the hero's return to its owner's tavern in `finishBattle` (`adventure/battles.ts`); task 27 builds the «Бежать» and «Сдаться» buttons and their confirmations (`battle-interface.md`) and the AI's use of them (`battle-ai.md`). The tavern side — which place the hero takes and the army it brings — is owned by `tavern.md`; the hero lost without an exit by `battle-heroes.md` and, when a player beat it, by [captivity](captivity.md): leaving in time is what saves a hero from being held. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### Who may leave

- A battle ends when one army is destroyed or when a hero retreats or surrenders; only heroes can leave — wandering stacks, guards and event creatures cannot ([combat](https://heroes.thelazy.net/index.php/Combat); [manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)).
- A hero defending a town can neither retreat nor surrender; one town kind has a building that lets its defending hero retreat (not surrender) ([combat](https://heroes.thelazy.net/index.php/Combat)). An artifact on either hero can forbid retreat ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)).
- Surrender happens only in a battle between two heroes ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)).

### When

- A player may retreat from almost any battle with its hero, also during its tactics phase ([combat: retreat](https://heroes.thelazy.net/index.php/Combat); [combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)). The retreat and surrender buttons sit on the battle screen's control bar ([manual, combat screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)), used when the player's stack is to act.

### Retreat

- The hero keeps all its artifacts and loses its whole army. It can be hired again at once in its player's tavern, with **1** creature of its default first stack. It gets no experience from the battle ([combat: retreat](https://heroes.thelazy.net/index.php/Combat); [experience](https://heroes.thelazy.net/index.php/Experience)).
- A hero that retreats on the last day of a week after its player's turn is over takes one of the player's tavern places at the new week instead of a fresh candidate ([combat: retreat](https://heroes.thelazy.net/index.php/Combat); `tavern.md`).
- A side whose only surviving units are summoned counts as retreated ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)).

### Surrender

- The hero pays the enemy player gold and leaves; it can be hired again like a retreated hero, but it keeps its surviving army as well as its artifacts ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)).
- **Price**: half of the recruitment cost of the creatures left in the hero's army; resources other than gold are not counted. Without enough gold the player cannot surrender ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)).
- **Diplomacy** lowers the price by **20 %**, **40 %**, **60 %** at basic, advanced, expert ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)); some artifacts lower it further ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)).
- **Consent**: the other side may refuse the offer, and the battle then goes on ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)).
- The surrendering hero gets no experience; the winner gets the points for the creatures it killed but no bonus for the hero ([experience](https://heroes.thelazy.net/index.php/Experience)).

### The computer player

- The computer may offer the human side a retreat when it judges the battle lost; computer heroes retreat by their own estimate of the battle and the hero's value, and never surrender ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)). The battle AI's rule is in `battle-ai.md`.

## Edge cases

- **Against a wandering stack or an unled garrison**: retreat is allowed (the hero's side has a hero); surrender is not — the enemy has no hero to pay ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)). Our refusal reason: `neutralEnemy`.
- **A side without a hero** (a wandering stack, an unled garrison) can do neither: refusal `noHero` ([combat](https://heroes.thelazy.net/index.php/Combat)).
- **Town defenders**: the visiting hero and the garrison hero of an attacked town can do neither, siege or not ([combat](https://heroes.thelazy.net/index.php/Combat): a town's defending hero may neither flee nor buy its way out); refusal `notNow`. The escape building of the reference is not in our trees.
- **Not enough gold**: surrender refused with `gold`; the price is still shown (derived from [combat: surrender](https://heroes.thelazy.net/index.php/Combat)).
- **Wounded top creature**: a stack with a hurt top creature counts its full number of living creatures (`our value`; the page counts creatures, not hit points).
- **Summoned stacks, clones and war machines** are not in the hero's army and are not priced (`our value`: the page prices "creatures in the hero's army"); they vanish when the hero leaves.
- **Price 0** (a fully free army, `example`): surrender costs **0** gold and is allowed (derived from the formula).
- **Diplomacy and artifacts stack** by adding their percentages (the `surrenderCostPercent` total, `bonus-system.md`); a total below −100 % is held at −100 % so the price never turns negative (`our value`).
- **Retreat while only summoned stacks remain** is the reference's automatic retreat (above); `battle-heroes.md` applies it.
- **The last day of a week**: the returning hero keeps its tavern place through the coming refresh when its player's turn was over (`tavern.md`; `Player.tavernMarks`).
- **The challenge of the combination**: a hero that retreats or surrenders leaves the parts of the combination on the map at its last tile and keeps its other artifacts (`our value`, [challenges](challenges.md)): otherwise a retreat would carry a part out of everybody's reach.
- **A protected hero in place 1**: a hero that came back the same day, or one whose hire is free, is not pushed into the pool by a retreat; it moves to place 2 ([captivity](captivity.md), *Return to a tavern*).
- **No tavern town**: the hero still goes to its player's tavern places, which belong to the player, not to a town (`tavern.md`); it can be hired once the player has a town with a tavern.
- **Experience**: the leaving hero gets none; the winner gets the points of the creatures it killed, without the **500** hero bonus ([experience](https://heroes.thelazy.net/index.php/Experience)).

## Reference edition vs later edition

- The later edition does not let the enemy refuse a surrender ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)). Not adopted as an edition rule; our own departure (*What we change and why*) has the same effect for a different reason.
- The later edition forbids the attacker to retreat or surrender in the first round after casting a spell ([combat: hit and run ban](https://heroes.thelazy.net/index.php/Combat)). Not adopted.
- The later edition adds an artifact that lets a siege defender retreat and lowers the surrender price ([combat](https://heroes.thelazy.net/index.php/Combat)). Not adopted.
- Diplomacy's surrender reduction, the price formula, what the hero keeps and the tavern return: no known differences on the pages read.

## What we adopt

Boundary: when a hero may leave a battle, what it keeps and loses, its return to its player's tavern, the surrender price of half the gold cost of the surviving creatures, Diplomacy's [20](https://heroes.thelazy.net/index.php/Diplomacy), [40](https://heroes.thelazy.net/index.php/Diplomacy) and [60](https://heroes.thelazy.net/index.php/Diplomacy) % reduction and the gold paid to the enemy player are game rules and numbers adopted as facts; no window, text, video, picture or proper name of the reference game is copied — the buttons «Бежать» and «Сдаться» (`fixed by the user (CL-149)`), their confirmations and every message are our own, in `src/i18n/ru.ts`.

- **Who**: a side with a hero (`sides[s].heroId`) that is not defending a town (`sides[s].townId` unset on the defender side, task 25's `BattleSideState`).
- **When**: in the battle phase (not the tactics phase), while the active unit belongs to the side — one of its creatures or its war machines (*What we change and why*).
- **Retreat** (`{ type: "retreat" }`): the battle ends at once; the other side wins. The hero's army is lost (its units leave the field and its army slots are emptied). The hero keeps level, experience, primary and secondary skills, artifacts, spell book, spells and current mana; it leaves the map and takes its player's tavern place (`tavern.md`: place 1, army `RETREAT_ARMY_COUNT` **1** creature of its first default stack ([combat: retreat](https://heroes.thelazy.net/index.php/Combat))); its war machines go with it (`war-machines.md`). It gains no experience.
- **Surrender** (`{ type: "surrender" }`): allowed only when the enemy side has a hero and the player holds at least the price in gold. The price is paid to the enemy hero's player; the battle ends and the other side wins; the hero leaves with its surviving creature stacks (counts as they are now, hit points restored — damage heals at the end of a battle, [manual, troop actions](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_43)), its artifacts and everything a retreat keeps, and takes its player's tavern place like a retreat; it gains no experience.
- **Surrender price** (`surrenderCost`): half of Σ (gold cost × living count) over the hero's surviving creature stacks ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)), reduced by the `surrenderCostPercent` total of the hero (Diplomacy **−20**, **−40**, **−60** ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)); `secondary-skills.md` rows), rounded down once at the end (`our value`).
- **No surrender against a side without a hero** (`fixed by the user (CL-138)`: «Для нейтралов капитуляции нет», which the reference rule also gives).
- **Winner's experience**: as `battle-heroes.md`, without the hero bonus.
- **`exitCheck(state, battle, side, kind)`**: `{ ok: true; cost }` (cost 0 for a retreat) or `{ ok: false; reason }`, reasons checked in this order: `notNow` (tactics phase, another side's turn, battle over, or the side defends a town), `noHero`, then for a surrender `neutralEnemy` (the enemy side has no hero) and `gold`. `isLegal` of both actions uses it.

## What we change and why

- **Deviation (a): surrender consent is not modelled.** In the reference the other side may accept or refuse an offer ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)); here a permitted surrender is accepted at once at the reference price with Diplomacy, with no offer, no answer and no pending field stored in the battle. Reason, in our words: the other side is either the computer — an acceptance policy would be one more AI rule whose choice the player never sees — or a human, whose accept-or-decline dialog would interrupt a computer side's battle turn and need a persisted pending offer inside a battle in progress. The price stays the reference formula with Diplomacy.
- **No exit during the tactics phase** (`notNow`). The reference allows it ([combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)). Reason: the run's interface for `exitCheck` names the tactics phase as `notNow`; the phase is a placement step before any blow, and leaving from the first round gives the same result one action later (`battle-heroes.md`).
- **When exactly**: on any turn of the side's own unit, its war machines included (`our value`). Reason: the reference control bar is used when the player's unit acts, and the computer's retreat prompt may come on a machine's turn ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)).
- **Town defenders never leave**, siege or not, and no building lifts it (`our value` for the missing building). Reason: our town trees have no escape building.
- **Rounding**: the price is rounded down once, after the reduction (`our value`). Reason: the page gives no rounding; one rounding at the end keeps two-step and one-step computations equal.
- **Floor of the reduction** at −100 % (`our value`). Reason: a negative price would pay the surrendering side.
- **Mana is kept** by a retreating or surrendering hero (`our value`). Reason: it is the same hero (`tavern.md`), and the page lists nothing it loses but the army.
- **A wounded top creature counts in full** in the surrender price (`our value`, *Edge cases*). Reason: the page prices creatures, not hit points; counting every living creature keeps the price equal to the count the player sees on the stack and needs no health arithmetic.
- **Summoned stacks, clones and war machines are not priced** (`our value`, *Edge cases*). Reason: the page prices only the creatures of the hero's army; summoned stacks and clones exist for this battle only, and war machines are slot items, not army creatures — those still standing go with the hero (`war-machines.md`).

No part of this brief was stopped. The study line's pages `Retreat` and `Surrender` are redirects to sections of `Combat`, read there.

## Formula

```
exitCheck(state, b, side, kind):
    if b.phase != "battle" or b.winner != null or ownerSide(activeUnit(b)) != side   → notNow
    if sides[side] defends a town (side == 1 and sides[1].townId set)               → notNow
    if sides[side].heroId == null                                                    → noHero
    if kind == "retreat": return { ok: true, cost: 0 }
    if sides[other].heroId == null                                                   → neutralEnemy
    cost = surrenderCost(state, b, side)
    if player(sides[side].owner).resources.gold < cost                              → gold
    return { ok: true, cost }

surrenderCost(state, b, side):
    S = Σ over living units u of side, not summoned, not a clone, not a war machine:
            CREATURES[u.creature].cost.gold × u.count
    p = max(−100, total(heroBonuses(state, hero), "surrenderCostPercent"))        // Diplomacy −20/−40/−60, artifacts
    return floor(S × SURRENDER_COST_PERCENT × (100 + p) / 10000)                  // integer arithmetic, one floor

retreat:    sides[side].exit = "retreat"; battle ends, winner = other side
surrender:  pay cost from the side's player to the enemy hero's player;
            sides[side].exit = "surrender"; battle ends, winner = other side
finishBattle (adventure/battles.ts), for an exited side's hero:
    retreat:   hero.army = []                         // tavern place army: RETREAT_ARMY_COUNT of first default stack
    surrender: hero.army = surviving stacks by army slot, summoned and clones removed
    remove hero from the map; player's tavern place 1 = hero (saved state kept; returnToTavern, captivity.md);
    no experience for the hero; the winner: battle-heroes.md battleExperience without the hero bonus
```

## config.ts keys

- `SURRENDER_COST_PERCENT = 50` — the share of the army's gold cost paid to surrender ([combat: surrender](https://heroes.thelazy.net/index.php/Combat): "half"). Section: *What we adopt → Surrender price*.
- `SURRENDER_REDUCTION_MAX_PERCENT = 100` — the largest total reduction (`our value`, *What we change and why*). Section: *Formula*.
- Already decided elsewhere: `RETREAT_ARMY_COUNT = 1` (`tavern.md`, [combat: retreat](https://heroes.thelazy.net/index.php/Combat)); Diplomacy's `surrenderCostPercent` rows **−20**, **−40**, **−60** (`secondary-skills.md`, [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)).

## Content tables

No new table. The price reads `CreatureDef.cost.gold`; the reduction reads the Diplomacy rows of `SKILLS` (`secondary-skills.md`) and any artifact row of `surrenderCostPercent` (`artifacts.md`).

## Tests

For task 26, `src/game/battle/retreat.test.ts` (the user's acceptance: tests of the surrender price and of the hero's fate, CL-140). Expected values are literals with `// brief: docs/mechanics/retreat-surrender.md#tests`; the creatures are test-defined by their gold cost; every input below is `example`.

**Surrender price** (half of the gold cost of the survivors, reduced by Diplomacy **0**, **20**, **40**, **60** % ([diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)), rounded down once):

| Army | Σ gold × count | none | basic | advanced | expert |
|---|---|---|---|---|---|
| A: 20 creatures of cost 60, 5 of cost 300 | 1200 + 1500 = **2700** | **1350** | **1080** | **810** | **540** |
| B: 13 creatures of cost 85, 2 of cost 1203 | 1105 + 2406 = **3511** | **1755** (1755.5) | **1404** (1404.4) | **1053** (1053.3) | **702** (702.2) |
| C: army A after 10 of the cost-60 creatures died | 600 + 1500 = **2100** | **1050** | **840** | **630** | **420** |

- A stack of 5 whose top creature has lost half its health is still priced as **5** creatures.
- A summoned stack and a war machine on the side add **0**.
- With 1079 gold, basic Diplomacy and army A: surrender refused `gold`, the state unchanged; with 1080 it succeeds, the player has **0** gold left and the enemy player **1080** more.

**Who and when** (`exitCheck`):

- A hero against a wandering stack: retreat `{ ok: true, cost: 0 }`; surrender `neutralEnemy`.
- The wandering stack's side: both `noHero`.
- A visiting hero defending its town: both `notNow`; the attacking hero may retreat.
- During the tactics phase: both `notNow`; on the enemy's turn: `notNow`; on the side's ballista turn: allowed.

**The hero's fate** (`finishBattle`):

- After a retreat: the hero is off the map, in its player's tavern place 1, with its level, skills, artifacts, spell book, spells and mana unchanged and an army of **1** creature of its first default stack when hired; it gained **0** experience; the winner gained the points of the creatures it killed and not **500**.
- After a surrender with army C left: the hero is in tavern place 1 with those **10** + **5** creatures, at full health.
- A retreat on the week's last day, after the player's turn: the hero is still in place 1 after the week-start refresh.

## Sources

Study line of T-51: `Retreat`, `Surrender`.

- https://heroes.thelazy.net/index.php/Retreat — a redirect to https://heroes.thelazy.net/index.php/Combat#Retreat — who may retreat, what the hero keeps, the tavern return with one creature, the week's last day, the summoned-only side.
- https://heroes.thelazy.net/index.php/Surrender — a redirect to https://heroes.thelazy.net/index.php/Combat#Surrender — hero against hero only, the price, consent, the price reducers, the computer's retreat and its refusal to surrender, the later edition's ban.
- https://heroes.thelazy.net/index.php/Diplomacy — the 20, 40, 60 % reduction.
- https://heroes.thelazy.net/index.php/Tavern — the tavern's offer (the return itself is on the combat page).
- https://heroes.thelazy.net/index.php/Experience — no experience for an exit, no hero bonus for an escaped enemy.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 — a battle ends by retreat, surrender or destruction.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41 — the retreat and surrender buttons on the combat screen.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_43 — damage heals at the end of a battle.

Project files read: `docs/mechanics/tavern.md` (place 1, the one-creature army, the week's last day), `docs/mechanics/secondary-skills.md` (Diplomacy rows), `docs/mechanics/bonus-system.md` (`surrenderCostPercent`), `docs/mechanics/battle-heroes.md` (the defeated hero, the tactics phase).
