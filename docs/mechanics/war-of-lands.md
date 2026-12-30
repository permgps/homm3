# The war of lands: a map of regions instead of a walked one, a turn of a week in two phases

> T-140, T-141, T-142, T-143 · Rules studied: the reference edition · Research date: 2026-12-24

This brief fixes the model of the regions mode, its turn, its battles and its computer player: how twelve regions come from the seed, what a region gives, what a player may do in which phase, how heroes go between own regions, what a week-long turn does to everything counted in days, how a region is attacked and taken, what a player may know of the others' regions, how the computer plays, and how such a game ends. The state is `GameState.lands` (null in an ordinary game); the rules are in `src/game/lands/`, the week and the goals in the files of the ordinary game (`adventure/turn.ts`, `adventure/battles.ts`, `session/`), the computer player in `src/game/ai/lands.ts` and `src/game/ai/regions.ts`. A number from the reference game sits next to a link to its page; a number the user fixed is marked `fixed by the user`, a number of our own `our value`.

Words: a *region* is one town of the service map with its terrain and neighbours; a *road* is a border between two regions that is not closed; the *gathering* and the *campaign* are the two phases of a turn; the *gates* are the visiting place of a town; the *service map* is the small map the towns stand on, never shown.

## How the reference game does it

The reference game has no such mode: its heroes walk a tile map and a turn is a day. What this mode takes over from it stands in its pages:

- **Towns grow by the week.** New creatures come to every dwelling on the first day of a week; towns of nobody have a garrison, which also grows with the weeks ([town](https://heroes.thelazy.net/index.php/Town)).
- **Mines** give 2 wood or ore, 1 of a rare resource or 1000 gold a day to their owner ([mine](https://heroes.thelazy.net/index.php/Mine)).
- **Heroes**: a player has at most 8 on the map; any more must lead garrisons ([hero](https://heroes.thelazy.net/index.php/Hero)).
- **The end**: a player wins by taking every enemy town and beating every enemy hero; one without a town loses after 7 days ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)).

- **Entering and storming a town.** Whoever enters a town with nobody in it owns it without a battle; one with a garrison or a hero has to be beaten, behind walls when it has a fort ([town](https://heroes.thelazy.net/index.php/Town), [combat: siege](https://heroes.thelazy.net/index.php/Combat)).
- **Fog.** What no own hero or town has seen is covered, and a rival's town shows its garrison only as far as scouting allows ([hero](https://heroes.thelazy.net/index.php/Hero), a general link: scouting is the radius of a hero's sight). This mode departs from it: borders decide what is seen, not a radius.
- **The computer player**: no page gives the numbers of its judgement; ours are in [adventure-ai](adventure-ai.md).

The shape of the mode has another model, read on public pages about Brigandine, for the idea only:

- A turn is a month in one game and a season in the other. It opens with a phase of organizing, in which troops go between own castles and rulers go on quests, and closes with a phase of attack against castles that border one's own ([Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [the basics](https://gemelog.jp/games/brigandine-grand-edition/basics/)).
- The game is won by holding every castle; an undefended castle is taken without a battle (Runersia).
- The computer rulers attack castles that border their own (the basics; a general link, how they choose is not told).

## Edge cases

All of them are our own rule (`our value`).

**The way between regions.**

- The way goes through own regions only; one that borders the region across a closed border, or through a neutral region, has no way (`noWay`).
- The region the hero already stands in is no target (`rule`). To step from the gates into the garrison there is the exchange of the town's heroes.
- A hero that comes while another stands at the gates goes inside, and the garrison's stacks join its army as far as places and Authority reach, the rest stays in the garrison ([garrison](garrison.md)); when a hero leads the garrison already, the move is refused (`regionFull`) and nothing changes.
- A garrison hero leaves with its army while another hero stands at the gates; that one does not hold it in.
- Coming to a region is a visit of the own town, at the gates or inside: visit bonuses, spell points in full and new spells where there is a guild. As moves are free, one guild refreshes every hero that can reach it during the gathering.
- A hero that waits for a choice (a level, a title) does not move, and the turn does not end; `beginCampaign` and the commands for other heroes stay allowed.

**The attack.**

- Refusals, in this order: an unknown hero or region, or no choice between the two ways to fight (`invalid`); one's own region (`rule`); a region no road joins to the one where the hero stands, also one across a closed border (`notNeighbour`); a hero that has attacked in this turn, whatever came of it (`alreadyAttacked`). A hero with a level or a title to choose does not attack (`pendingChoice`); before all of them stands the phase (`wrongPhase`).
- The attack is spent when it is given, not when the battle ends: a game saved in the middle of the battle and loaded has it spent.
- Two heroes defend one after the other: the one at the gates first and alone, the one inside in the next battle. A victory over the first takes nothing: the attacker stays in its own region, its attack is spent, and the captive goes to the attacker's nearest region. A hero at the gates of a garrison without a hero fights together with the garrison.
- A defending hero may be left without a stack: its last one fell while the garrison beat an attack off, and a second hero of its player then took the garrison inside; or the battle was won by a summoned stack, which leaves with it. An attack that would meet such a hero, with no stack of the garrison beside it, opens no battle, by hand and quick alike. The hero is beaten at once by the ordinary rules of defeat: held by the attacker, its artifacts taken, its war machines but the catapult lost; nobody was fought, so there is no experience. Walls and towers do not matter.
- That attack is spent. When a second defender with a stack is left, the region stays its owner's, the attacker stays where it was, the captive goes to the attacker's nearest region, and the next attacker meets the second defender. When nobody left has a stack, the region is taken in the same command as an empty one; two heroes without a stack are both beaten by the one attack and both held in the taken region.
- A battle won over the hero at the gates takes nothing while another hero is inside, also one without a stack: that one is beaten by the next attack.
- An attacker without a stack is not refused, as in an ordinary game: it enters a region with nobody in it, and loses any battle, also against a hero without a stack.
- The victor comes in after every kind of end: a battle by hand, a quick one, one between two computer players, one that the volley of the walls decides in the first round, one played on from a save.
- The victor leaves the region it came from, with its whole army; that region stays its player's, and may stand empty.
- Coming in is a visit: visit bonuses, spell points and spells of the guild, as after a move. An ordinary game keeps its rule: there the hero stays before the town it has stormed.
- The capture of a defended region gives the experience of a captured town, an empty one gives none, as in an ordinary game.
- The round limit, a retreat and a surrender take no region. Defenders neither retreat nor surrender, so a hero beaten in a region is always held.
- The last region taken ends the game in the same command, also in the middle of a computer player's turn.
- Most of the regions lost for a moment starts the count of `crownLands` again.

**What is seen.** A region taken shows its neighbours at once, one lost hides them at once; nothing is remembered. A closed border hides the region behind it. A disguised army shows what it shows to a rival anywhere.

**The computer player.** A region whose garrison is empty and whose heroes show no stack counts as an empty one; a hero that has no stack itself passes it by when a hero stands there. Its hero that has beaten off an attack in the other's turn may wait for a level or a title: that is settled first in its own next turn. A human's choice after a battle in the computer's turn is the human's own and does not hold the computer's commands back in the rules; the screen asks it before the turn goes on. An army that shows no numbers at all (a disguise) counts as strength 0 and threatens nobody.

**The limit of eight heroes** counts the garrison heroes too, so only a hero more — a hire, a ransom, a captive that enters service — meets it. Moving, stepping out of a garrison and leaving on an errand add nobody.

**A hero back from an errand** comes to the gates of the region it left, else inside by the rule of a move. Without room it waits and tries at every next turn start; the outcome is rolled when it is back. When the region is lost it comes to the nearest own one by the number of roads over any regions, the smaller id on a tie; that one full, it waits as well. Without an own region it goes to the pool (`noTown`).

A hero back at a turn start was away for six of the seven days that pass and is paid for the last of them only, the day on which the new turn opens: one day of its own income (secondary skills, specialties, artifacts) and one day of spell points; its movement is renewed once, like everybody's. The towns and the heroes that stayed are paid for all seven. A computer player's hero is paid by the percentage of that day, the first of the new week. A hero that waits for a place is still away and is paid nothing. The reason: an absent hero gives no income ([errands](errands.md)), so an errand costs its player the hero's days here as in an ordinary game.

**The tavern.** Every day start of this mode is a week start, so a hero that came back during the turn just ended keeps its place through that one, whether its player had ended its turn or not. So does one that escaped at the start of that turn: it has come back at the opening of the same turn.

**The end.**

- One owner of all regions has won at once, whoever it is, also while the other player still has heroes; the outcome is conquest under either goal.
- The majority for `crownLands` is 7 of 12. It is counted at turn starts, after the returns of the morning; the majority lost at any moment starts the count again.
- The progress of the goal of all regions (`challengeProgress`) names the human's regions and the number of all regions beside the opponents beaten; an ordinary game names no towns for that goal.
- A save this branch wrote before the mode existed has no `lands` field and opens as an ordinary game.
- A player without regions but with a hero has the ordinary seven days, and they pass at the next week. The seat that moves first and loses its last region in the other's turn therefore has no turn of its own left; the seat that moves last has one.
- A game without a human has the goal `lastRuler`, as an ordinary one.

**The map.** The border between the two middle regions is its own half turn, so it has no mirrored pair and is never closed. A pair of borders that would leave a region with one neighbour is passed over for the next one of the drawn order.

## Reference edition vs later edition

The later edition has no mode of regions either; no known differences for the weekly growth, the hero limit and the conditions of victory used here.

## What we adopt

Boundary: the turn of two phases, the attack on a neighbour and every number are rules and free. The names of the mode, its phases, regions and goals and all texts are ours; the regions are drawn by our generator, their names come from our generated names; nothing of another game's map, castles, rulers, terms or tables is used.

- **From the reference game** — the whole town: hire, tavern, guild, market, growth by the week, captivity, errands and the limit of eight run by the same code as in the ordinary game, because a region is an ordinary town.
- **From Brigandine** — the idea of two phases: first arrange the heroes among one's own regions, then attack the neighbours. Changed: a turn is a week and both seats play it one after another, not together; the unit moved is a hero with its army; several heroes attack one region in turn and never together (`fixed by the user`).

**The model.**

- Twelve regions for two players, at most one of them human (`fixed by the user`), in four columns and three rows; every region has 2 to 4 neighbours and the graph is connected.
- The map is equal to its half turn: the cell (c, r) and the cell (3 − c, 2 − r) have the same terrain, fortification and garrison, and neutral ones the same faction. So the starts are equal.
- A player starts with two regions of its faction with a fort and no garrison: a grass one with its hero at the gates and a dirt one. The first seat has the two upper cells of the left column, the second the two lower cells of the right one, or the other way round, as the seed says.

**The turn.** Each player's turn opens with the gathering. `beginCampaign` ends it; the turn may end in either phase. After the last player the week passes.

| Commands | Gathering | Campaign |
|---|---|---|
| build, hire creatures and heroes, advance and replenish a stack, trade, war machines, spell book, errands, ransom and service of captives, stacks, artifacts, the exchange of a town's heroes, `moveHeroToRegion`, `beginCampaign` | allowed | `wrongPhase` |
| `attackRegion` | `wrongPhase` | allowed |
| choices of a level or a title, release of a captive, its ransom allowed or forbidden, dismissal, end of the turn, debug commands but the revealing of the map | allowed | allowed |
| battle actions | in a battle only | in a battle only |
| everything of a walked map: routes and steps, sleep, chests and visits, battles by target, adventure spells, dwellings, offers of wandering stacks, the revealing of the map | `rule` | `rule` |

In an ordinary game the three commands of this mode are refused with `rule`.

**The battle for a region** is the ordinary battle for a town: a siege with fortification 1 to 3, a field without; on the land of the attacked region, while an attack in an ordinary game keeps the land of the attacker's tile. Who defends is the rule of a town ([garrison](garrison.md)). `quick: true` is always open to the attacker. With nobody left to defend, the region is the attacker's and the hero stands at its gates; a region with nobody in it, or only heroes without a stack, is taken without a battle. A lost battle follows the ordinary rules of defeat, retreat, surrender and captivity; a captive is held in the region of the battle when it is the captor's, else in the captor's region with the fewest roads to it, the smaller id on a tie. The event `regionTaken` tells who took which region.

**What a player knows.** Of its own regions and of those a road joins to them: owner, land, faction, fortification, buildings, income of a turn, garrison with its numbers, heroes with level, titles and the army as others see it, captives with level. Of every other region only the name and the shape. `regionView` is the one place that decides it; the screen and the computer player read the same view (`fixed by the user`, the list `our value`).

**A week in one step.** `startNewDay(state, 7)` gives what is given by the day — income, spell points — for each of the seven days, to a hero back from an errand for the one day it is back, and does the rest once: growth, tavern, errand boards, movement points. Terms in days need no other numbers: 14 days of captivity before service are 2 turns, 28 before an escape 4, a wound of 3 days and an errand of up to 7 one.

**The goals.** `lastRuler`, shown in this mode as «Все области», and `crownLands` (`fixed by the user`); no time limit.

### The computer player

It plays with the functions an ordinary game gives it and with the same conditions: titles and levels first, then ransom and service, then towns (building, advancing and replenishing stacks, hiring, handing stacks to the heroes there, a spell book), then the way of a hero to an own region where a ready stack of its can advance ([adventure-ai](adventure-ai.md#growth-of-stacks)), then errands. A hero that would leave its region without defence by going for a stage stays. New are only four steps, in this order, and what they read is `regionView` alone.

1. **Fetching.** Where the difficulty merges armies, its strongest hero goes for the stacks of an own garrison that find room in its army, if no enemy hero would threaten that region left empty.
2. **A region under threat** gets the strongest hero that may leave its own: an enemy hero seen in a neighbouring region is at least `AI_ATTACK_RATIO` times as strong as the region's defenders. A hero may leave when its region is not under threat without it.
3. **To the border.** Every hero that may leave goes to the own region beside its best target; without a target, to the nearest border.
4. **The attack**, hero by hero, always by hand (`quick: false`), so that a human defends in person. The best target is an empty region, the one with the highest value first; then, among those whose defenders the hero outweighs `AI_ATTACK_RATIO` times, the one with the highest value for the strength of its defenders; the smaller id of two alike.

After the first three it ends the gathering, after the last its turn. An errand is taken only by a hero that finds no target from any region it could go to. Strength is `armyStrength`: of its own hero with the hero's skills, of the others the armies alone, because skills are not seen; walls are not counted. It is the full strength, without the percentage by which some difficulties misjudge an army on a map. The value of a region is its income of a turn in gold by `GOLD_VALUES`. It builds in every turn in which one of the seven days is a building day of its difficulty; of the heroes on the map it counts those it sees.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| closed borders | 1 or 2 mirrored pairs of the four that can be closed (`our value`) | another graph from game to game; three pairs would leave regions with one neighbour or cut the map |
| start | 2 regions, fortification 1, no garrison (2 regions `fixed by the user`, the rest `our value`) | both are worth defending from turn one, and the hero's army is the only force |
| neutral regions | the table below (`our value`; growing towards the middle `fixed by the user`) | the first ones fall to a starting army, the middle asks for some weeks of growth |
| terrains | grass and dirt at the start, the other four once on either half (`our value`) | every resource can be had on one's own half |
| the share of mines | the table below (`our value`) | what one mine gives in two or three days: the towns stay the main income |
| holding | most of the regions at **2** turn starts in a row (`fixed by the user`) | two weeks; seven turn starts would outlast the war |
| heroes | all of a player's heroes count in the eight (`fixed by the user`) | in a map of towns the garrison is no place beside the map |
| computer's income | its difficulty's percentage, as everywhere, on the share of mines too (`our value`) | one rule for one difficulty |
| the attacker after a victory | stands in the region (`fixed by the user`) | there is no tile before the town to stay on |
| sight | own regions and their neighbours (`fixed by the user`) | exactly the regions one can attack or be attacked from |
| `AI_ATTACK_RATIO` | **1.5**, as on a map (`fixed by the user`) for the attack; for a threat too (`our value`) | one measure of «strong enough» for both sides |
| walls in the computer's judgement | not counted (`our value`) | a fort costs an attacker of 1.5 times the strength losses, seldom the battle; the bench ends its games without it |
| computer's building days | a turn counts all its seven days (`our value`) | with only the first day counted, a difficulty that builds every second day would build every second week |
| score | seven days for every turn begun; the 25 points for all regions as for all opponents (`our value`) | the mode is measured by the same scale |

| Neutral region | Fortification | Garrison |
|---|---|---|
| on the edge, its cell beside a starting one (also across a closed border) | 0–1 | 1 week of growth of tiers 1–2 |
| on the edge, beside none | 1–2 | 2 weeks of growth of tiers 1–3 |
| the two middle ones | 2–3 | 2 weeks of growth of tiers 1–5 |

| Terrain | Grass | Dirt | Rough | Swamp | Snow | Sand |
|---|---|---|---|---|---|---|
| Share of mines a turn | 4 wood | 4 ore | 2 ore, 2 gems | 2 wood, 2 mercury | 3 crystal | 3 sulfur |

## Formula

```
generateRegions(seed, factions):                    an RNG of its own from the seed; index = row * 4 + column; half turn i → 11 − i
    borders:   n = 1..2; the mirrored pairs of borders in a drawn order;
               close a pair if every region keeps ≥ 2 neighbours and the graph stays connected, until n are closed
    outlines:  every corner of the pattern moved by up to 0.12 of a cell in x and y, on the frame only inwards;
               two points on every side, at 1/3 and 2/3, up to 0.07 off it; the other half by the half turn;
               all rounded to two decimals; a side is drawn once, so its two regions share its points
    sides:     which seat has the left
    neutral:   for each cell of one half: a terrain of the four that no start has (each once), a faction,
               a fortification within its row of the table; its half turn the same
    garrison:  base weekly growth of the basic creature of the tier × weeks, a stack a tier, buildings not counted

newLandsGame:  a service map of 5 × 5 tiles a cell, the town in the middle of its cell; twelve different names;
               built = the faction's starting buildings without its fort, and its forts up to the fortification;
               a guild a faction starts with has its shelves filled as in an ordinary game;
               players, heroes, armies, taverns and boards as in an ordinary game

moveHeroToRegion:  unknown region or hero                                 invalid
                   not one's own region, or the hero is there             rule
                   no chain of own regions from here to there             noWay
                   gates taken, and a garrison hero                       regionFull

endTurn:   phase = gathering, attacked = []
           after the last player:  turn += 1;  startNewDay(state, 7);  countChallengeDay;
                                   days without a region += 7  →  out at 7

income of a turn = sum over 7 days of (towns, heroes, buildings by the day)      a hero back from an errand: the last day only
                   + weekly resources of creatures + share of the mines of every own region     once a week
           a computer's: each day by the percentage of its difficulty

nearest region = fewest roads from the region left, over any regions; a tie: smaller id

checkSession:  human out, one player left (as in an ordinary game)
               one owner of all regions               conquest    winner: that player
               crownLands: daysHeld ≥ 2 turn starts   challenge   winner: the human

score days = 7 × turn;  + 25 when the outcome is conquest
```

```
attackRegion:      unknown region or hero, `quick` not a yes or a no      invalid
                   one's own region                                       rule
                   no road from the hero's region                         notNeighbour
                   the hero has attacked this turn                        alreadyAttacked
    attacked += hero
    while the hero that would defend has no stack, nor the garrison beside it (and the attacker has one):
                     it is beaten without a battle and held                heroDefeated, heroCaptured; no experience
    nobody defends:  the hero comes in, the region is its player's        townCaptured, regionTaken
    somebody beaten, a defender with a stack left:                        nothing more, the attacker stays
    else:            the battle for the town, terrain = the region's
                     attacker won and nobody left to defend               townCaptured, regionTaken; the hero comes in

regionView(player, region):  known = own(region) or own(any neighbour)
    income = 7 × what its town gives a day + the share of the mines of its land    also of a region of nobody;
                                                                                   before a computer's percentage

defenders(region)  = armyStrength(garrison) + Σ armyStrength(army of a hero as seen, without the hero)
threat(region)     = some seen enemy hero of a neighbour: armyStrength(its army as seen) ≥ AI_ATTACK_RATIO × defenders(region)
target(hero)       : armyStrength(own army with the hero) ≥ AI_ATTACK_RATIO × defenders(target)
value(region)      = Σ income of a turn × GOLD_VALUES.resource
best target        = empty first (no garrison, no stack of a hero), by value;  then by value ÷ defenders;  a tie: smaller id
```

### The bench

`npm run sim -- lands --n 50 --seed 1`: two computer players, the seats of the factions changed every second game, difficulty 1, up to turn 40 (`fixed by the user`: at least 70 % won). Result: 50 games without an error, 49 won within 40 turns (98 %), turn of victory 11 in the median and 24 at the latest, 12.5 turns and 20.7 battles a game; the Order won 12, the Forest Union 37, so the two factions are far from even here. No number of the mode had to be tuned. Since the computer player develops its stacks ([adventure-ai](adventure-ai.md#growth-of-stacks)): 49 of 50 won, turn of victory 12 in the median and 35 at the latest; the Order won 21, the Forest Union 28; right before that 11 and 38. Since a hero stays in a region that would be left empty for a stage: 49 of 50 won, turn of victory 11 in the median and 23 at the latest; the Order won 21, the Forest Union 28. The same build over 160 games, seeds 1 / 2: 2.50 / 2.50 % without a winner by turn 40, turn of victory 11 / 11.5 in the median, the Order won 70 of 156 and 71 of 156 (44.87 / 45.51 %), so the factions stand much nearer to each other than at first ([creature-growth-paths](creature-growth-paths.md#pace-and-balance-of-growth)).

**Why the factions were uneven at first.** A town builds once a turn, that is once a week, and the Order's dwelling of tier 4 needs the blacksmith, its dwelling of tier 3 the one of tier 4; the Forest Union's tier 3 needs only its tier 1, its tier 4 the tier 3. The computer's building order (`AI_BUILD_ORDER`, [adventure-ai](adventure-ai.md#building)) has the blacksmith late, after the castle, so in this mode the Order's third and fourth tiers seldom stood before a game was decided: in 60 games, before stacks grew, the Order built tier 4 in 10 within twelve turns and tier 3 in 3, the Forest Union tier 3 in all 60, in turn 3 in the median. Over 200 games (`--n 200 --seed 1`) the Order won 61 and the Forest Union 137; a trial order with the blacksmith and tier 4 before tier 3 gave 106 to 89. The order was not changed: the ordinary game uses the same one.

## config.ts keys

- `LANDS_COLUMNS = 4`, `LANDS_ROWS = 3`
- `LANDS_CLOSED_BORDERS = { min: 1, max: 2 }`
- `LANDS_START_TERRAINS = [grass, dirt]`, `LANDS_START_FORTIFICATION = 1`
- `LANDS_NEUTRALS` — fortification, weeks and tiers by `nearStart`, `edge`, `middle`
- `LANDS_MINE_SHARE` — by terrain
- `LANDS_HOLD_TURNS = 2`
- `LANDS_CELL_TILES = 5`

Used as they are: `AI_ATTACK_RATIO` and the other keys of the computer player, `GOLD_VALUES`, `EXP_FOR_CAPTURED_TOWN`, `MAX_BATTLE_ROUNDS`, `DAYS_PER_WEEK`, `TOWNLESS_DAYS`, `MAX_HEROES_PER_PLAYER`, the terms of captivity, errands and wounds, the score.

## Content tables

None of its own. The goals are the entries of `CHALLENGES` with `lands: true`, told apart by their `kind`; a further faction, terrain share or goal of these kinds comes in as data. The name of the mode, its mark «пробный режим», the names of its goals and its messages are in `src/i18n/ru.ts` (`lands`).

### The screen, the game and the saves

The regions are one picture that fits every screen without scrolling; a phone held upright shows it turned on its side. A region shows the picture of its town and of its ground, its name, the heroes seen there and its owner by a colour and a shape (flag, crossed swords, ring; a grey region with a question mark is out of sight); a closed border is a thick dark line, and a sample of it with «Прохода нет» stands beside the turn. A tap or click opens the region's card: the facts of `regionView`, the town and the moves of own heroes, or «Напасть» and «Быстрый бой» for every own hero beside it with the defenders' strength against that hero (their garrison and heroes' armies, without walls; «слабее» and «сильнее» at `AI_ATTACK_RATIO`). Two own heroes of one region hand over stacks and artifacts on the exchange screen, opened from the card or from the town, in the gathering only. Buttons refused by a rule stand with its reason; after the gathering this holds for every order of a town and of the hero screen too, before a press. The town, its buildings and the kingdom overview tell the income of a turn, the same figure as the card, and the one building of a turn. A new game with the same seats keeps the factions and the chosen heroes, also after a load. «В поход» ends the gathering, «Конец хода» the turn. The mode is chosen on the new-game screen and marked as a trial; a save names it and its turn; the game is saved at the start of every turn and of every campaign. What a computer player does to the human's regions, or takes in its sight, is told once in a window at the start of the turn, as is an attack that needed no battle. The best result is kept apart from the ordinary game's, by goal.

## Tests

`src/game/lands/generate.test.ts`: 200 seeds — the graph, the half turn, the starts, the table of neutral regions, the outlines. `src/game/lands/setup.test.ts`: the new game, the income by terrain, refused setups. `src/game/lands.table.test.ts`: every command in both phases. `src/game/lands.turn.test.ts`: the phases, the ways and refusals, the limit, a full turn, terms in days, the returns, both goals, the score. `src/game/lands.days.test.ts`: the seven days in the score, the income on every difficulty, a wound in the pool and the pay of a hero back from an errand, the way home by roads, the progress of the goal, a save without the field. `src/game/lands.battle.test.ts`: the attack — refusals, capture by hand, quick and without a battle, the land and the walls, a beaten attack, the round limit, the volley, retreat and surrender, two defenders, defenders without a stack, where a captive is held, the capitol of a taken region, the end of the game. `src/game/town/captivity.test.ts`: where an ordinary game holds the captive of a town battle. `src/game/lands/view.test.ts`: what is known and what is not. `src/game/lands.ai.test.ts`: every line about the computer player, the fog, whole games. `src/game/lands.saves.test.ts`: the same log with and without saves, also of a war with the computer's turns and with its attack on the human saved in the middle, a lost field, ten idle turns. `src/game/sim.test.ts`: the bench of the mode. `src/game/commands.test.ts`: refusals in an ordinary game and the replay of a log. `src/game/save.samples.test.ts`: old saves. `src/game/battle/relief.test.ts`: the terrain a battle is given. `src/i18n/lands.test.ts`, `src/app/presenters/lands.test.ts`: texts and messages. `src/app/lands/models.test.ts`, `news.test.ts`, `shell.test.ts`: the screen, the news, the income, goal, record and saves row. `src/app/lands/rules.test.ts`: what is told of an attack and how often, the replay of an ended siege, the words of the last hero, the saves, the next game with the same seats. `src/ui/lands/turnWords.test.ts`: the words of a turn in a town, what the phase refuses before a press, the exchange. `src/app/lands/twin.test.ts`: one game through the controller with and without saves and loads.

## Sources

- https://heroes.thelazy.net/index.php/Town — growth by the week, towns of nobody and their garrisons.
- https://heroes.thelazy.net/index.php/Mine — what a mine gives a day.
- https://heroes.thelazy.net/index.php/Hero — eight heroes on the map, others in garrisons.
- https://heroes.thelazy.net/index.php/Combat — battles for towns, sieges.
- https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions — the ordinary victory and the days without a town.
- https://en.wikipedia.org/wiki/Brigandine_(video_game) — the phases of a month, attacks on neighbouring castles.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — the phases of a season, victory by holding every castle.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — preparation and attack, only on a neighbour.

Project files read: `src/game/adventure/turn.ts`, `src/game/session/`, `src/game/town/garrison.ts`, `src/game/town/errands.ts`, `src/game/town/tavern.ts`, `src/game/town/captivity.ts`, `src/game/mapgen/`, `src/game/battle/setup.ts`, `src/game/adventure/battles.ts`, `src/game/adventure/visibility.ts`, `src/game/ai/`, [adventure-ai](adventure-ai.md), [challenges](challenges.md), [siege](siege.md), [captivity](captivity.md), [errands](errands.md), [garrison](garrison.md), [victory-loss](victory-loss.md).
