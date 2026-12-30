# Challenges: the goal of a game, its time limit, the hunted ruler and the parts of a combination on the map

> T-125 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-24

This brief fixes the five goals a game against computer players may have, the time limit, how days are counted, how a game ends and what its end is called, whom the human hunts when the first target is lost, and how the parts of `stargazerRegalia` come to the map and return to it. The table is `CHALLENGES` (`src/game/content/challenges.ts`); the rules are in `src/game/session/challenge.ts` and `src/game/session/victory.ts`, the parts in `src/game/adventure/regalia.ts` and `src/game/mapgen/parts.ts`. The score, the medals and the best results are in [victory-loss](victory-loss.md#score); the screens (T-126) are told under *What the player sees*. A number from the reference game sits next to a link to its wiki page; a number the user fixed is marked `fixed by the user`, a number of our own `our value`.

Words: a *challenge* is the goal chosen when a game is made (`SessionState.challenge`); the *time limit* is the number of its day by which the goal must be reached; the *target* is the hero of an opponent that the human hunts; a *part* is one of the three artifacts of the combination; a *carrier* is a hero with a part.

## How the reference game does it

All from [victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions) unless another page is named.

- **A map brings its conditions.** Ordinarily a player wins by taking every enemy town and beating every enemy hero. A map's author may set one special way to win and one special way to lose.
- **An artifact**: the player wins once one of its heroes has the given artifact in its backpack.
- **Resources**: the player wins once its kingdom has gathered the given amount of one resource.
- **A hero**: the player wins by beating the given hero.
- **A town**: the player wins by occupying the given town; there is no condition of holding a number of towns for some time.
- **A time limit** is a way to lose: the scenario is not won within the given number of days.
- **Random maps** have none of these: their games are won in the ordinary way ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **A beaten hero's artifacts** go to the hero that won; those of a hero that retreated, was dismissed or lost to neutrals come back with it from a tavern ([artifact](https://heroes.thelazy.net/index.php/Artifact)). The pages read know no artifact that returns to the map.

## Edge cases

All of them are our own rule (`our value`) unless marked.

**The end of a game.**

- The human is out of the game and the goal is reached in the same command: a defeat. The last opponent falls and the goal is reached in the same command: conquest.
- The goal is reached at the start of the limit's day (income fills the treasury, the seventh day of holding): a victory by the challenge, not a defeat by time.
- A defeat by time takes nothing from the human: it is not eliminated, the game is over as it stands.
- A game without a human has the last ruler as its goal and no limit, whatever its setup said.
- A game of version 10 that had already ended has no outcome: how it ended was not recorded.

**Holding the towns.** Towns of nobody count among the towns of the map. The majority lost in a computer player's turn and taken back in the human's starts the count again. The count goes on during a battle at a town: only its owner matters.

**The combination.** It counts worn or in the backpack; it must have been assembled once. Three parts on one hero that are not assembled do not win. An opponent with the combination wins nothing.

**The hunt.**

- The target is remembered by the hero's definition, so a hero hired again after a retreat is the same target. The same hero in the service of another player is no target, and beating it there does not win.
- A retreat from the human or a surrender to it is no capture, and the target stays; while it waits in a tavern its days off the map are counted.
- A target beaten by the human without a town goes to the pool, not into captivity; it counts all the same.
- An escape, a ransom or a release after the capture change nothing: the game has ended with the capture.
- A hero in a garrison stands on the map; one on an errand does not, and it is not chosen as a new target either.
- An opponent without a hero has no target. It gets one in the command in which it has a hero again, a hired one included.
- An opponent that leaves the game leaves the hunt silently, also when its target would have changed in that very command.

**The parts.**

- The winner of a battle takes the parts as it takes every artifact; they fall only when no hero took them: the carrier lost to a stack, a guard or a garrison without a hero, retreated, surrendered, was dismissed, or came back from an errand to no town.
- The tile where the carrier stood counts as free once the carrier is gone, unless an object is there. In a town the search starts at the entrance, which is never free.
- A part never falls where one cannot walk to it from there: the search goes over free tiles. When stacks, heroes or objects close every way, it goes on past them, and at last over anything, so a part is never lost.
- A tile that a stack threatens is free. Decorations of the ground are no objects.
- A captive never has a part: it was taken or fell before the hero was held.
- The other artifacts of a hero stay with it as in every game.

## Reference edition vs later edition

- The later edition adds two ways to win to its map editor: beating every wandering monster and surviving a number of days ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)). Not adopted.
- The conditions used here: no known differences on the page read.

## What we adopt

Boundary: conditions of victory, a time limit and numbers are rules and free. The names of the goals, their texts and messages are ours; no scenario, map or text of another game is used.

- **An artifact, an amount of gold and a beaten hero as goals, and the time limit as a way to lose**, by the reference's conditions ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)).
- **The ordinary victory stays** under every goal: the last player left has won ([victory-loss](victory-loss.md)).
- **From Brigandine**, the idea only: beside the long game there is a mode with a goal, a limit of time and a score of how well it was played ([Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia) tells of such a mode and of limits by difficulty). The pages of [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)) and of [the basics](https://gemelog.jp/games/brigandine-grand-edition/basics/) do not describe one: general links. Changed: with us it is no mode of its own but a choice for any game on a random map, the limit is a choice too, and the goals are built from our towns, treasury, artifacts and captivity.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| goals of random maps | five, chosen with the new game | the reference has goals on drawn maps only; ours are all random |
| for whom | the human only (`fixed by the user`) | computer players are rivals and win in the ordinary way |
| holding towns | more than half of the map's towns, **7** day starts in a row (`fixed by the user`) | half a map held for a week is a won war without its last sieges |
| gold | **50 000 / 100 000 / 150 000** on S / M / L (`fixed by the user`) | the income grows with the towns of the map |
| time limit | none, or **56 / 84 / 112** days on S / M / L (`fixed by the user`); the core takes any whole number from 1 on | two, three and four months |
| the hunted hero | the starting hero of any opponent, taken in battle (`fixed by the user`) | one hero of several leaves a choice of whom to go for |
| a new target | the strongest hero of the same opponent, when others beat the first or it is off the map **7** day starts in a row (`fixed by the user`) | the goal must not vanish with somebody else's battle or in a tavern |
| what the human knows of the target | its name and player, never its place | the search is the game |
| the parts on the map | all three, guarded, in zones that are nobody's start (`fixed by the user`); one in the centre, the others in zones of their own while there is room (`our value`) | a way through the whole map, the same for every player |
| guard of a part | that of its class in its zone (`our value`) | the parts are minor artifacts here as anywhere; the centre's guard is the strongest |
| other sources of parts | none: the pools of objects, chests and errands leave them out | three parts and no more, so that a lost part matters |
| a lost part | falls on the nearest free tile, for every player's hero alike (`fixed by the user`) | the goal stays within reach; in the reference it would go with its hero |

## Formula

```
newGame(challenge = lastRuler, dayLimit = null):   unknown id, or a limit that is no whole number ≥ 1 → throws
    no human                → lastRuler, null
    a goal of kind hunt     → hunts = for each opponent { its starting hero, daysOff 0 }

needed towns = floor(towns of the map / 2) + 1                       3 of 4 on S with two players

end of a turn that starts a day, right after startNewDay (returns and escapes included):
    hold:  daysHeld = human holds ≥ needed ? daysHeld + 1 : 0
    hunt, each opponent with a target that does not leave the game in this command:
        daysOff = target is among its owner's heroes on the map ? 0 : daysOff + 1
        daysOff = CHALLENGE_HUNT_DAYS_OFF → new target

checkSession(state, beaten heroes of the command):
    eliminations and the countdown without a town (victory-loss.md)
    hold:  human holds < needed → daysHeld = 0
    the first that holds:
        human out of the game, or nobody left          defeat      winner: the one player left, else null
        one player left                                conquest    winner: that player
        goal reached                                   challenge   winner: the human
        dayLimit ≠ null and day ≥ dayLimit             timeLimit   winner: null
    still playing: opponents out of the game leave the hunt;
        target beaten, also by retreat or surrender, and not by the human → new target
        no target and the opponent has a hero                             → new target

goal reached:   outlast   never (conquest does it)
                hold      daysHeld ≥ CHALLENGE_HOLD_DAYS
                assemble  a hero of the human has the combination, worn or in the backpack
                hoard     gold ≥ CHALLENGE_GOLD[size]
                hunt      a target beaten by the human in this command, captured or gone to the pool

new target = the opponent's hero on the map or in a garrison with the highest armyStrength, the smaller id on a tie,
             else null;  daysOff = 0;  event huntTargetChanged { playerId, heroDefId }

parts, when the goal is to assemble a combination:
    map:   one part in the centre, each other in a different intermediate zone (the order of both drawn);
           finished map: a part that cannot be walked to is moved to a tile that can, outside the starting zones
    fall:  carriers by hero id, a carrier's parts in the order of the combination, each searching anew:
           fewest steps (8 directions) from the hero's last tile over free tiles, that tile included;
           a tie: smaller y, then smaller x;  event regaliaPartFell { artifact, x, y }
```

`challengeProgress(state)` gives the screens the goal, how much is done, the days left, the towns held and needed (for the goal of holding, and in the regions mode for the last ruler: all regions), and the targets; null without a human.

| Goal | `done` of `goal` |
|---|---|
| outlast | opponents out of the game of all opponents |
| hold | day starts held of 7 |
| assemble | the most parts on one hero of the human (one on an errand included) of 3 |
| hoard | gold of the amount |
| hunt | 0 of 1, 1 once won |

**What the player sees.** A message when another hero is hunted, or when an opponent has no hero to hunt; a message when a part falls, with its place (the direction from the nearest explored town) only when the human has explored that tile. Both are told in a computer player's turn too.

**The screens** (our own, `our value`). The new-game screen offers the five goals and the limit (none, or the number of the map's size), each with a line that says what it means. In play the goal, its progress, the days left and the hunted heroes stand on the map: a panel on the computer and the tablet, a panel pulled out by its button on a phone; the panel is itself a button, for a mouse and a finger alike, and opens the rule of the goal in its place (nothing is told by a `title` alone); the kingdom overview shows the same. When 14, 7 and 1 days are left, a window warns at the start of that day. The summary names the goal and how the game ended (conquest, the goal reached, the time limit, defeat), and for a won game the score, the medal and the previous best.

**The computer player** has no goal of its own. A part is an artifact like any other to it, so it picks parts up and loses them by the same rules.

## config.ts keys

- `CHALLENGE_DAY_LIMITS = { S: 56, M: 84, L: 112 }`
- `CHALLENGE_GOLD = { S: 50000, M: 100000, L: 150000 }`
- `CHALLENGE_HOLD_DAYS = 7`
- `CHALLENGE_HUNT_DAYS_OFF = 7`
- `CHALLENGE_WARNING_DAYS = [14, 7, 1]` — the days left at which the human is warned, `fixed by the user`.

## Content tables

`CHALLENGES` (`src/game/content/challenges.ts`): id → `kind` (`outlast`, `hold`, `assemble` with its `artifact`, `hoard`, `hunt`) and `lands`, whether the goal is one of the regions mode too.

| Id | Name | Kind | `lands` |
|---|---|---|---|
| `lastRuler` | «Последний правитель» | outlast | yes |
| `crownLands` | «Земли короны» | hold | yes |
| `collector` | «Собиратель» | assemble `stargazerRegalia` | no |
| `treasury` | «Казна» | hoard | no |
| `huntRuler` | «Охота на правителя» | hunt | no |

`DEFAULT_CHALLENGE` is the goal when none is chosen; `goalParts(id)` gives the parts a challenge keeps for itself. Names and texts are in `src/i18n/ru.ts` (`challenges`).

## Tests

`src/game/session/challenge.test.ts`: victory and defeat under every goal, the limit, the order of the ends, the hunt, the progress, the options of a new game. `src/game/mapgen/parts.test.ts`: 100 seeds per size, and every other map as it was. `src/game/adventure/regalia.test.ts`, `src/game/session/parts.test.ts`: every way a carrier is lost, the tile, an eliminated player. `src/game/town/errandParts.test.ts`: no part from an errand. `src/game/commands.test.ts`: the hunt and a dismissal through commands, the replay of a log. `src/game/save.samples.test.ts`: old saves. `src/game/content/extensibility.test.ts`: a goal added as data. `src/i18n/challenges.test.ts`, `src/app/presenters/challenge.test.ts`: texts and messages.

## Sources

- https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions — the special conditions and the time limit.
- https://heroes.thelazy.net/index.php/Random_Map — random maps, for which it names no special condition.
- https://heroes.thelazy.net/index.php/Artifact — what becomes of a beaten hero's artifacts.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — a mode with a score, limits of time by difficulty.
- https://en.wikipedia.org/wiki/Brigandine_(video_game) — a general link: it does not describe such a mode.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — a general link: it does not describe such a mode.

Project files read: `src/game/session/victory.ts`, `src/game/session/turns.ts`, `src/game/adventure/battles.ts`, `src/game/adventure/turn.ts`, `src/game/town/errands.ts`, `src/game/town/captivity.ts`, `src/game/hero/artifacts.ts`, `src/game/mapgen/objects.ts`, `src/game/mapgen/scenery.ts`, [artifacts](artifacts.md), [captivity](captivity.md), [errands](errands.md), [victory-loss](victory-loss.md).
