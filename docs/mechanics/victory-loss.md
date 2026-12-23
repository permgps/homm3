# Victory and defeat: the turn order of the players, the day start, the standard victory and defeat, the seven days without a town and the end of a game

> Roadmap stage 8 · T-83 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes how a game of 2–4 players runs from its first turn to its end: in which order the players move, when a new day starts, when a player is defeated, how long a player without a town may go on, what happens to a defeated player's heroes and property, and when the game is over. Task 33 builds it in the core module `session` (`turns.ts` `endTurn`, `victory.ts` `checkSession`, `cheats.ts` `eliminatePlayer`) with the persisted `GameState.session`, `Player.eliminated` and `Player.daysWithoutTown`; the shell's summary screen and townless warning are designed in `session-screens.md`. A number from the reference game sits next to a link to its wiki page; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **Turn order.** Players do not move at the same time: each player takes a turn, beginning with the human player, then hands play to the next; once the last player is done, the calendar moves on by one day ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), adventure map, game play). The end-turn button ends the player's turn and lets the opponents take theirs (same page, control buttons).
- **The day start.** When a day starts, the mines and towns a player controls add to its resources, and town dwellings produce creatures on the first day of a week ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), game play).
- **Standard victory.** A scenario is usually won by taking every enemy town and defeating every enemy hero ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), victory/loss conditions; [victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)).
- **Standard defeat.** A player loses when it controls no town at the moment its last hero is defeated, or when it has controlled no town for **7** days ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions); [original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual)).
- **Seven days without a town.** A player who loses its last town, or who starts the game without one, has **7** days to take a town; otherwise it is out of the game ([town](https://heroes.thelazy.net/index.php/Town)). Taking any town ends the countdown ([town](https://heroes.thelazy.net/index.php/Town): "conquer at least one town").
- **Kingdom.** A player's kingdom is everything flying its flag: heroes, towns and mines, and possibly creature dwellings and other flagged places ([kingdom](https://heroes.thelazy.net/index.php/Kingdom)).
- **Special conditions.** A map may add its own victory conditions (an artifact, an amount of creatures or resources, a town's upgrade, a grail building, a given hero, town or creature defeated, every dwelling or mine flagged, an artifact carried to a town) and loss conditions (a given hero or town lost, a time limit) ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)).
- **End of a game.** A won game plays a victory sequence and a lost one a defeat sequence ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions), gallery); a won scenario gets a score: (**200** − (days + **10**) ÷ (towns + **5**) + grail bonus **25** + bonus **25** if every other player was defeated) × the difficulty multiplier ([score](https://heroes.thelazy.net/index.php/Score)).

## Edge cases

- **Heroes that are not on the map**: a hero away on a task counts as a hero of its player for the defeat, a held one does not (`our value`, [captivity](captivity.md)).
- **Last hero lost while a town is held**: not a defeat; the player keeps playing with its towns and may hire a hero ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual): defeat needs both).
- **Last town lost while heroes live**: the seven-day countdown starts at once; the heroes keep playing ([town](https://heroes.thelazy.net/index.php/Town)).
- **A player that starts without a town** is counted from the start ([town](https://heroes.thelazy.net/index.php/Town)). Our generator gives every player a town; the rule still applies to any state without one (tests build such states on purpose).
- **Town retaken on the seventh day**: the countdown ends as soon as a town is held again, before the day start that would have ended the player.
- **The human defeated while two or more computers remain**: the game is lost for the human; the computers' fight is not played on (*What we adopt*).
- **The last two players**: the moment one is defeated the other wins.
- **A computer-only game** (only core tests make one): it runs until one player remains.
- **A defeated player in the turn order** is skipped; its heroes no longer exist, so nothing of it moves.
- **A one-player state** (test fixtures with one player) is never won or lost: the rules compare players, and with one there is no rival.
- **A challenge**: the human may have another goal beside the ordinary victory, and a time limit; which end counts when several meet, and `SessionState.outcome`, are in [challenges](challenges.md).

## Reference edition vs later edition

- The later edition adds two special victory conditions, defeating every wandering monster and surviving a number of days ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions)). Not adopted: our maps have the standard conditions only.
- The later edition changes the score formula ([score](https://heroes.thelazy.net/index.php/Score)). Not adopted: no score.
- Turn order, day start, standard victory, standard defeat and the seven days: no known differences on the pages read.

## What we adopt

Boundary: the turn order with one day start after every player's turn, the standard victory, the standard defeat and the seven days without a town are game rules and numbers adopted as facts; no text, sequence, picture or name of the reference game is copied — the warning, the defeat notice and the summary are our own words (`ru.summary`) and our own screens (`session-screens.md`).

- **Session state** (`GameState.session: SessionState`): `difficulty`, `size`, `phase` (`"playing"` | `"over"`), `winner` (a player id or `null`), `turnOrder` (the player ids in setup order). `Player.eliminated` (false at creation) and `Player.daysWithoutTown` (`null` while the player holds a town).
- **Turn order** (`session.endTurn`): the end of a turn passes `currentPlayer` to the next player of `turnOrder` that is not eliminated. When the order wraps past its end, the day starts once for every player together (`startNewDay`: day number, weekly processing, income, movement points and spell points) — the reference's single day start after the last player ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual)). Then the player whose turn begins gets the event `playerTurnStarted`. The setup puts the human player in the first seat (`session-screens.md`), so the human moves first each day, as in the reference.
- **Check after every command** (`checkSession`, called by `dispatch` after every accepted command): for each player not yet eliminated —
  - no heroes and no towns → **defeated** (`playerDefeated`);
  - heroes but no town and no countdown yet → the countdown starts: `daysWithoutTown = 0`, warning `townlessWarning` with **7** days left;
  - a town again while counting → the countdown ends (`daysWithoutTown = null`, no event);
  - `daysWithoutTown` reached `TOWNLESS_DAYS` → **defeated**.
- **The countdown advances once per day start**: the end of a turn that starts a new day adds **1** to every counting player's `daysWithoutTown` and warns while days remain (`townlessWarning` with `TOWNLESS_DAYS − daysWithoutTown` days left). A player that loses its last town on day d is warned with **7** days at the loss, with 6 … 1 at the next six day starts, and is defeated by the day start of day d + **7** (**7** = `TOWNLESS_DAYS`, `fixed by the user (CL-180)`, the reference's seven days of [town](https://heroes.thelazy.net/index.php/Town)).
- **A defeated player** (`our value`: the pages read do not say what becomes of its property): `eliminated = true`, `daysWithoutTown = null`; its remaining heroes leave the map and go back to the hero pool as fresh heroes (any tavern may offer them again), its heroes away on a task and its saved ones in the pool too, and its tavern places are emptied; what becomes of its captives and of its heroes held by others is [captivity](captivity.md)'s; its towns, mines and map dwellings become unowned (`owner = null`). It stays in `players` and `turnOrder` and is skipped.
- **End of the game**: when exactly one player is not eliminated, `phase = "over"` and `winner` = that player; when the only human player is defeated while two or more computer players remain, `phase = "over"` and `winner = null` (the human's defeat). The event `gameOver { winner }` is emitted once. From then on every command is refused with `"gameOver"`; the state is still saved and loaded.
- **Debug elimination** (`cheatEliminatePlayer`, games with cheats only): takes every hero of a player off the map and every town and mine of it out of its hands; the next check defeats the player as above (the user's end-to-end scenario may end a game this way, CL-196 step 10).

## What we change and why

- **The countdown advances at the day start, not inside the check after a command**: `checkSession` runs after every command and cannot tell a day start from any other command without a new persisted marker; the end of turn that starts a day already knows it. The observable rule is the reference's (seven day starts).
- **The human's defeat ends the game** even when computers remain: there is nothing left for the person to play. The reference shows its defeat at the same moment.
- **Remaining property becomes unowned and heroes return to the pool**: the pages read are silent; unowned towns and mines can be taken by anyone, and the heroes stay available to the taverns, as a hero defeated in battle does.
- **No special conditions of a map, no score, no victory or defeat sequence**: a random map has the standard conditions, and the human may choose a goal beside them ([challenges](challenges.md)); the summary screen of `session-screens.md` shows the result instead.
- **No per-player day start**: the reference starts each day once, for all players, after the last turn; so does ours. The pages read show no per-player difference.

## Formula

```
endTurn(state):
  order = session.turnOrder; i = indexOf(order, currentPlayer); wrapped = false
  repeat order.length times:
    i += 1; if i >= order.length: i = 0; wrapped = true
    if not players[order[i]].eliminated: break
  events = []
  if wrapped:
    events += startNewDay(state)
    for p in players where not p.eliminated and p.daysWithoutTown != null:
      p.daysWithoutTown += 1
      left = TOWNLESS_DAYS - p.daysWithoutTown
      if left > 0: events += townlessWarning(p, left)
  currentPlayer = order[i]
  events += playerTurnStarted(order[i], day)

checkSession(state):            // after every accepted command, before the caches are rebuilt
  if session.phase != "playing" or len(turnOrder) < 2: return []
  for p in players (in id order) where not p.eliminated:
    heroes = heroes of p; towns = towns owned by p
    if heroes == 0 and towns == 0:                      defeat(p)
    else if towns == 0 and p.daysWithoutTown == null:  p.daysWithoutTown = 0; townlessWarning(p, TOWNLESS_DAYS)
    else if towns > 0 and p.daysWithoutTown != null:   p.daysWithoutTown = null
    else if towns == 0 and p.daysWithoutTown >= TOWNLESS_DAYS: defeat(p)
  alive = players in turnOrder not eliminated
  if len(alive) <= 1:                                  over(winner = alive[0] or null)
  else if a human exists and every human is eliminated: over(winner = null)

defeat(p): p.eliminated = true; p.daysWithoutTown = null
           heroes of p leave the map → hero pool (fresh); towns, mines, dwellings of p → owner null
           playerDefeated(p)
over(w):   session.phase = "over"; session.winner = w; gameOver(w)
```

## config.ts keys

- `TOWNLESS_DAYS = 7` — `fixed by the user (CL-180)`; the reference's seven days ([town](https://heroes.thelazy.net/index.php/Town)).

## Content tables

None: the rules read the players, heroes and towns of the state.

## Tests

- `src/game/session/victory.test.ts`:
  - destroying the last rival hero and town ends the game with the human as winner (`gameOver { winner: 0 }`, `phase "over"`);
  - losing every hero and town ends it with defeat (`winner: null` with two computers left);
  - losing the last town with heroes alive: `townlessWarning` with **7** days left at the loss, **6** … **1** at the next six day starts, a recaptured town resets `daysWithoutTown` to `null`, and the seventh day start without a town defeats the player (`playerDefeated`);
  - `endTurn` skips eliminated players in `turnOrder` and starts the day once per wrap;
  - `checkSession` sets `phase` and `winner` and emits `gameOver` exactly once (a second call emits nothing);
  - a one-player state is never ended;
  - `eliminatePlayer` refuses an unknown or already eliminated player, the state JSON unchanged.
- `src/game/commands.test.ts`: `describe("game over")` — every command refused with `"gameOver"` after the end; `describe("cheats")` — `cheatEliminatePlayer`.

## Sources

- https://heroes.thelazy.net/index.php/Victory_conditions?action=raw — a redirect to the next page (the index row's Study line).
- https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions — standard victory and defeat, seven days without a town, special conditions, later-edition conditions, end sequences.
- https://heroes.thelazy.net/index.php/Loss_conditions?action=raw — no such page (HTTP 404); the loss conditions are on the page above.
- https://heroes.thelazy.net/index.php/Town — seven days to take a town after losing the last one or starting without one.
- https://heroes.thelazy.net/index.php/Kingdom — what a player's kingdom holds.
- https://heroes.thelazy.net/index.php/Score — the score of a won game.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual — turn order, day start, end-turn button, standard victory and loss.
