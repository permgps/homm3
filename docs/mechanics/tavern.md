# Tavern: two hero candidates per player per week, the hire price, the hired hero's army and the hero limit

> Roadmap stage 3 · T-34 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how heroes are hired in a town's tavern: what a hire costs, which two heroes a player is offered and how they are drawn, when the offer changes, which army a hired hero brings, what a hero who left a battle by retreat or surrender keeps when hired again, and how many heroes a player may have. The implementation declares the persisted fields (`GameState.heroPool: HeroPoolEntry[]`, `HeroPoolEntry = { defId; saved?: Hero }`, `Player.tavern`); the implementation builds their behaviour (`town/tavern.ts`: `tavernCandidates`, `refreshTavern`, the command `hireHero`); the implementation returns a retreating or surrendering hero to the tavern; the implementation builds the tavern dialog from `town-screen.md`. The tavern building's cost and requirement are in `town-buildings.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Price.** Every hero costs **2500** gold to hire ([tavern](https://heroes.thelazy.net/index.php/Tavern)); the tavern window shows that price next to the two portraits ([manual, tavern window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)).
- **Two candidates, per player.** A tavern always offers **2** heroes unless the pool of hireable heroes is empty ([tavern](https://heroes.thelazy.net/index.php/Tavern)). The offer belongs to the player, not to one town: the first candidate's faction is the player's starting faction whichever of its taverns the hire is made in ([tavern](https://heroes.thelazy.net/index.php/Tavern)), and a hero who left a battle comes back to its player's tavern ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)).
- **Who is offered.** At the start of each week, including the first day of the game, the left candidate is a hero of the player's starting faction; the pages read say nothing about how the right candidate or the heroes within a faction are chosen ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **When the offer changes.** The candidates are replaced at the start of each week ([tavern](https://heroes.thelazy.net/index.php/Tavern); [manual, tavern window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)). A hire refills the emptied place with another hero at once ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **The hired hero's army.** The two candidates drawn at a week start come with their own default army; a hero who fills a place freed by a hire during the week brings only **1** basic creature of the first tier ([tavern](https://heroes.thelazy.net/index.php/Tavern)). A hero's default army is up to three stacks: the faction's first-tier creature, always; its second-tier creature, with **88 %** chance; its third-tier creature, with **25 %** chance ([hero card template](https://heroes.thelazy.net/index.php/Template:HeroNew), the default chances of the three army lines). The counts are set per hero; a typical first-release hero brings **10–20**, **4–7** and **2–3** creatures of tiers 1, 2 and 3 ([a knight's hero card](https://heroes.thelazy.net/index.php/Orrin)). A hero whose specialty is a war machine starts with that machine with **88 %** chance ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Where the hired hero appears.** In the town's visiting-hero row, that is at the town's entrance ([tutorial, town screen](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)). A hire is impossible while another hero visits the town ([manual, tavern window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)); a hero moved into the garrison row frees the place for a hire ([tutorial, town screen](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)).
- **Hero limit.** A player can keep at most **8** heroes on the adventure map; heroes beyond that must lead town garrisons ([heroes](https://heroes.thelazy.net/index.php/Hero)). So a garrison hero is not counted toward the limit.
- **A hero who left a battle.** After a retreat the hero keeps all its artifacts, loses its army, gains no experience from that battle and can be hired again at once in the player's tavern, with **1** creature of its default first stack. After a surrender (only against another hero; it costs gold) it keeps its artifacts and its surviving army. A retreat on the last day of the week after the player's own turn has passed puts the hero in one of the player's tavern places at the coming week start instead of a new candidate ([combat: retreat and surrender](https://heroes.thelazy.net/index.php/Combat)). It is the same hero, so its level, skills and spells stay with it (derived: the page speaks of hiring the hero again).
- **More in the tavern.** A rumour that changes weekly and is the same in all of the player's taverns ([manual, tavern window](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)); a comparison of the players' standings (the thieves' guild); the number of taverns owned sets how much a player sees of an enemy town's troops; a built tavern gives the defending hero's army **+1** morale in a siege ([tavern](https://heroes.thelazy.net/index.php/Tavern)). Taverns also stand on the adventure map ([tavern](https://heroes.thelazy.net/index.php/Tavern)).

## Edge cases

- **Empty pool.** With no hireable hero left, a place stays empty ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **No own-faction hero left.** The left place cannot follow its faction rule; the pages read do not say what happens. Ours draws from every faction then (*What we adopt*).
- **The same hero twice.** A hero is offered in at most one place at a time and never while a player owns it (`our value`; each hero exists once in the game, [heroes](https://heroes.thelazy.net/index.php/Hero) speaks of individual heroes on the map).
- **Hire refused** when the town has no tavern, the visiting place is taken, the player has fewer than **2500** gold ([tavern](https://heroes.thelazy.net/index.php/Tavern); a free hire does not ask for it), or the player already has **8** heroes outside garrisons ([heroes](https://heroes.thelazy.net/index.php/Hero)).
- **Garrison heroes and the limit.** With **8** heroes on the map and a ninth leading a garrison, a hire is still refused (the map count is **8**); with **7** on the map and **2** in garrisons it is allowed (`example`, rule from [heroes](https://heroes.thelazy.net/index.php/Hero)). Moving a garrison hero out to the visiting row is refused when **8** are already on the map (`garrison.md`).
- **Several hires in one day.** Each hire refills its place at once, so a player can hire again the same day in another town, or in the same town once the visiting place is free again (derived from the immediate refill, [tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **A hero who left a battle on the last day of the week** (above): ours keeps it through the coming refresh (*What we adopt*).
- **A dismissed hero** leaves the player's service and may later be offered in a tavern of that player or of another ([manual, hero screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30)); the page does not say what it keeps. Ours returns its id to `heroPool` without a saved state, so it comes back as a new hero (`our value`).
- **The challenge of the combination**: a hero that comes to the pool or to a tavern place, or is dismissed, brings no part of the combination with it: the parts fell on the map where it stood last (`our value`, [challenges](challenges.md)). Its other artifacts it keeps.
- **A hero defeated without retreat or surrender** is not covered by the pages read: beaten by a player it is held by the winner ([captivity](captivity.md)), beaten by neutrals it goes to the pool (`battle-heroes.md`).
- **Heroes that are elsewhere**: no tavern offers a captive, a hero away on a task or the hero of a map prison (`our value`: a hero is in one place at a time, [captivity](captivity.md)). A hero saved in the pool is offered to its own player only, unless that player is out of the game.

## Reference edition vs later edition

- The later edition gives a hero's second and third default stacks with **100 %** chance instead of **88 %** and **25 %** ([hero card template](https://heroes.thelazy.net/index.php/Template:HeroNew)) and raises some heroes' third-stack counts (the knight above: **4–5** instead of **2–3**, [a knight's hero card](https://heroes.thelazy.net/index.php/Orrin)). Not adopted.
- The later edition gives a war-machine specialist its machine with **100 %** chance instead of **88 %** ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). Not adopted.
- The later edition adds a tavern on water whose hired heroes appear in boats ([tavern](https://heroes.thelazy.net/index.php/Tavern)). Not adopted.
- The price, the two places, the weekly change and the refill after a hire: no known differences.

## What we adopt

Boundary: the hire price, two candidates per player, the weekly change and the refill after a hire, the default army's tiers, counts and chances, the one-creature army of a refill hero, the state a retreating or surrendering hero keeps, the limit of eight heroes on the map with garrison heroes not counted, and the free visiting place are game rules and numbers adopted as facts; no hero, name, portrait, rumour, window text or picture of the reference game is copied — our heroes are our own `HEROES`, and every label of the tavern dialog is our own, in `src/i18n/ru.ts`.

- **Price** `HERO_HIRE_COST` **2500** gold ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **Two places per player**, `TAVERN_SLOTS` **2** (`fixed by the user`: «2 кандидата в неделю на игрока»), shown in every tavern of that player.
- **Drawing the candidates** (`our value` where the reference is silent):
  - Place 0, the faction place: a hero of the player's faction (`Player.faction`), drawn with equal weight among the available heroes of that faction; if none is available, drawn as place 1.
  - Place 1, the open place: a hero of any faction, drawn with equal weight **1** (`our value`) among all available heroes.
  - *Available* means: in `GameState.heroPool`, not owned by any player, not in any player's tavern place, and not held, away on a task or in a prison of the map. Every hero of `HEROES` that is available has weight **1** > 0 in place 1, which is how "every hero is available in the game" holds (the stage-6 test `tavern.test.ts -t "every hero"`). No class weighting: might and magic heroes are equally likely (`our value`; the pages read give no class weights).
  - `tavernCandidates(state, playerId)` returns the list of place 1: every available hero with its weight **1**; place 0 draws from the entries of that list whose faction is the player's.
  - All draws use the game's stored RNG state, so the same seed gives the same candidates.
- **When**: every player's two places are redrawn at each week start (day 1 of a week, after the week's growth) and once when a new game starts; the heroes left in the places go back to the pool first. After a hire, the freed place is refilled at once by its own rule (place 0 from the faction, place 1 from all).
- **Army of a hired hero** (rolled when the hero is hired, with the stored RNG; `our value` for the moment of the roll):
  - a week-start candidate: its default army — stack 1: the faction's tier-1 basic creature, **10–20**, always; stack 2: the tier-2 basic creature, **4–7**, with **88 %** chance; stack 3: the tier-3 basic creature, **2–3**, with **25 %** chance; each chance rolled on its own (`our value`: the reference card gives one chance per stack) ([hero card template](https://heroes.thelazy.net/index.php/Template:HeroNew), [a knight's hero card](https://heroes.thelazy.net/index.php/Orrin)). The counts are each hero's `HeroDef.startingArmy` rows; this brief sets them to these three ranges for every hero (the balance pass writes the final `HEROES`).
  - a war-machine specialist also gets its machine with **88 %** chance ([war machines](https://heroes.thelazy.net/index.php/War_Machine)), once the machine table exists (`blacksmith.md`).
  - a hero who refilled a place during the week: **1** tier-1 basic creature of its faction ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **Where it appears**: as the visiting hero at the town's entrance, owned by the player, with its full mana and the movement points it would have at a day start (`our value`; the pages read do not say).
- **A free hire** ([errands](errands.md), *A new hero*): the hero an errand brought takes a place by that place's draw; the hire costs nothing, the hero brings its default army, and the place keeps it through every week refresh until it is hired. It ends early only when a hero that left a battle pushes it out (then its player gets **2500** gold, [captivity](captivity.md)) or its player leaves the game.
- **Refusals** (`hireRefusal(state, townId, slot)`, which the command and the screen both ask): no `tavern` built in the town; the visiting place taken (a garrison hero does not block); fewer than **2500** gold, unless the hire is free; the player already has `MAX_HEROES_PER_PLAYER` **8** heroes outside garrisons (`fixed by the user`: «не больше 8 героев на карте у игрока»; garrison heroes not counted, [heroes](https://heroes.thelazy.net/index.php/Hero)); the place is empty; not the current player's town.
- **A hero who left a battle** (the return itself is the implementation's, in `finishBattle`):
  - it goes back to its player's place 1 at once (the hero there returns to the pool, or moves to place 2 when it is protected: [captivity](captivity.md), *Return to a tavern*) as a `HeroPoolEntry` with `saved`: the same level, experience, primary and secondary skills, spells and artifacts;
  - after a retreat its army is **1** creature of its first default stack; after a surrender, its surviving army ([combat: retreat and surrender](https://heroes.thelazy.net/index.php/Combat));
  - a hero that came back on the last day of a week after its player's own turn keeps its place through the coming week refresh ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)); `Player.tavernMarks` keeps for each place the day of the return and whether that turn was over;
  - a hero freed from captivity comes back by the same function, `returnToTavern` ([captivity](captivity.md));
  - when it leaves the place unhired at a later refresh, it stays in the pool with its `saved` state, and whoever hires it later gets that state.
- **Rumours are not adopted** (`fixed by the user`: «Слухи не делаем»).

## What we change and why

- **Equal weights instead of the reference's hidden draw.** The pages read do not give how the open place or the heroes within a faction are chosen; equal weights make every hero reachable and are easy to test (`our value`).
- **The faction place uses `Player.faction`** (the player's own faction in this game), the same as the reference's "starting faction".
- **No thieves' guild, no troop estimates by tavern count, no taverns on the map in stage 3.** The user's tavern item asks for hiring only. The siege-morale bonus of a built tavern is recorded for the siege brief of stage 5, which decides it together with `knightsCourt`.
- **The army is rolled at the hire**, not at the draw: the dialog shows the hero, its class, level and specialty before the hire, not its counts (`our value`, it keeps `Player.tavern` small).

No part of this brief was stopped.

## Formula

```
heroesOnMap(state, playerId) = heroes h with h.owner == playerId and h not in any town's garrison row, and the player's absences

available(state) = heroPool entries e with no player owning e.defId, e.defId in no Player.tavern place, and
                   e.defId not in captives, absences or a prison of the map

tavernCandidates(state, playerId) = [{ defId: e.defId, weight: 1 } for e in available(state)]

drawPlace(state, playerId, place):
    list = tavernCandidates(state, playerId)
    if place == 0: own = entries of list with HEROES[defId].faction == player.faction; if own not empty: list = own
    if list empty: place stays empty
    pick by weight with the stored RNG

refreshTavern(state):                                    // each week start, and at new game
    for each player in order:
        an eliminated player is skipped
        return both place heroes to the pool, except a place with a free hire and one whose hero came back the day before,
            after its player's turn (tavernMarks)
        place 0 = drawPlace(0) unless kept; place 1 = drawPlace(1) unless kept; both "full army"

hireHero(state, townId, place):
    town is the current player's, "tavern" in town.built, no visiting hero at the town     // else refused
    heroesOnMap(state, player) < MAX_HEROES_PER_PLAYER                                       // else refused
    player.gold >= price, price = the place's mark is free ? 0 : HERO_HIRE_COST              // else refused "resources"
    entry = the place's hero                                                                  // empty -> refused
    hero = entry.saved ?? createHero(...) with army:
        full army:  stack t (t = 1, 2, 3) of HeroDef.startingArmy[t-1] if roll < HERO_ARMY_STACK_CHANCE_PERCENT[t-1]
                    count uniform in [min, max] of that row
                    + its war machine if a warMachine specialist and roll < WAR_MACHINE_SPECIALIST_START_PERCENT
        refill:     TAVERN_REFILL_ARMY_COUNT of the faction's tier-1 basic creature
    place the hero at the town's entrance; gold -= price
    the place = drawPlace(place), marked "refill"; event heroHired
```

## config.ts keys

- `HERO_HIRE_COST = 2500` ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- `TAVERN_SLOTS = 2` (`fixed by the user`).
- `MAX_HEROES_PER_PLAYER = 8` (`fixed by the user`; the same number in [heroes](https://heroes.thelazy.net/index.php/Hero)); counts heroes outside garrisons.
- `HERO_ARMY_STACK_CHANCE_PERCENT = [100, 88, 25]` ([hero card template](https://heroes.thelazy.net/index.php/Template:HeroNew)).
- `TAVERN_REFILL_ARMY_COUNT = 1` ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- `WAR_MACHINE_SPECIALIST_START_PERCENT = 88` ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- `RETREAT_ARMY_COUNT = 1` ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)), used by the implementation.

## Content tables

- `HEROES[*].startingArmy` (the final table; the provisional heroes follow it too): three rows in this order — the hero's faction's tier-1 basic creature with `min` **10**, `max` **20**; tier-2 basic, **4–7**; tier-3 basic, **2–3** ([a knight's hero card](https://heroes.thelazy.net/index.php/Orrin)). Row k is present with `HERO_ARMY_STACK_CHANCE_PERCENT[k]`.
- `Player.tavern` (the implementation's type): per place, the hero id or empty, and a marker: `full` (week-start candidate), `refill` (came after a hire) or `keep` (a hero that came back from a battle on the last day of a week, kept through one refresh).

## Tests

In `src/game/town/tavern.test.ts` (the user's acceptance: candidate pool, weekly refresh and the hero limit); expected values written as literals with `// brief: docs/mechanics/tavern.md#…`.

- **Cost**: a hire takes exactly **2500** gold; with **2499** gold (`example`) it is refused and the state is unchanged.
- **Limit of 8**: a player with **8** heroes on the map is refused (`MAX_HEROES_PER_PLAYER`); with **7** on the map and **2** in garrisons the hire succeeds and the map count becomes **8**; with **8** on the map and **1** in a garrison it is refused (the limit `fixed by the user`, the counts `example`).
- **Visiting place**: refused while a hero of the player stands at the town's entrance; allowed when the only hero in the town leads the garrison.
- **No tavern**: refused in a town without `tavern`.
- **Pool**: `tavernCandidates` lists every available hero with weight **1** (`our value`), so every hero of `HEROES` not owned and not offered has a weight > 0; a hero owned by a player or offered in another player's place is absent.
- **Faction place**: after `refreshTavern`, place 0 of each player holds a hero of `Player.faction` while one is available; with none available it holds a hero of another faction.
- **Weekly refresh**: on day **8** and day **15** (`example`, the first days of weeks 2 and 3) both places of every player are redrawn; on the days between they do not change; the same seed gives the same heroes.
- **Refill after a hire**: right after a hire the freed place holds a new hero marked `refill`; hiring it gives an army of exactly **1** tier-1 basic creature ([tavern](https://heroes.thelazy.net/index.php/Tavern)).
- **Starting army** (seeded, **200** hires of week-start candidates, `example`): stack 1 is always present with **10–20** tier-1 creatures; stack 2, when present, has **4–7** tier-2 creatures; stack 3, when present, has **2–3** tier-3 creatures; both "present" and "absent" occur for stacks 2 and 3; no stack is upgraded.
- **Return after a battle** (the implementation's tests, recorded here): a hero that retreated is in its player's place 1 with its level, skills and artifacts and **1** creature ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)); after a surrender with its surviving army; on the last day of a week it is still there after the refresh.

## Sources

Study line of T-34: `Tavern`, `Hero`.

- https://heroes.thelazy.net/index.php/Tavern — price, two places, the faction rule of the left place, refill and its one-creature army, rumours, troop estimates, defenders' morale, map taverns, the earlier and later edition notes.
- https://heroes.thelazy.net/index.php/Hero — up to 8 heroes on the map, extras lead garrisons; at least one and up to seven stacks.
- https://heroes.thelazy.net/index.php/Template:HeroNew — the default chances of a hero's three army stacks, per edition.
- https://heroes.thelazy.net/index.php/Orrin — one hero card read as the example of default army counts.
- https://heroes.thelazy.net/index.php/War_Machine — a war-machine specialist's chance to start with its machine.
- https://heroes.thelazy.net/index.php/Combat — retreat and surrender: what the hero keeps and the return to the tavern.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51 — the tavern window, the weekly change, the occupied visiting place.
- https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7 — the hired hero appears in the visiting row; a garrison hero frees the place.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30 — a dismissed hero may be offered again, to any player.
- Also opened without a fact for this brief: `Hero_class`, `Knight`, `Random_Map`.

Project files read: `src/game/content/heroes.ts` (`HeroDef.startingArmy`), `src/game/config.ts` (`MAX_ARMY_SLOTS`).
