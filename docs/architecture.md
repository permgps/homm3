[← Controls](controls.md) · [Back to README](../README.md) · [Game Rules →](game-rules.md)

# Architecture

A modular functional core with a layered shell around it. `src/architecture.test.ts` checks the dependency rules on every `npm test`.

## Layers

```
 ┌──────────── React UI (src/ui) ────────────┐
 │ panels, dialogs, minimap, resource bar     │  reads the Zustand store,
 └───────────────┬────────────────────────────┘  calls controller.*
                 │
        ┌────────▼────────┐   input callbacks   ┌──────────────────────┐
        │ GameController  │◄────────────────────│ PixiJS (src/render)  │
        │ + presenters    │────────────────────►│ MapRenderer, Battle… │
        │   (src/app)     │   what to show      └──────────────────────┘
        └────────┬────────┘          text: src/i18n
                 │ dispatch(command) ▼   ▲ events / refusal
        ┌─────────────────────────────────────┐
        │ Core (src/game) — pure TS, modules  │
        └─────────────────────────────────────┘
```

| Layer | Folder | Responsibility | May import |
|-------|--------|----------------|------------|
| Core | `src/game` | State, rules, battle, map generation, saves format | Nothing outside `src/game` |
| Text | `src/i18n` | Every player-facing string | `game` (ids, types) |
| Render | `src/render` | PixiJS scenes, camera, terrain shader, frames and colors | `game` |
| Shell | `src/app` | Owns the World, sends commands, presents events, audio, saves (`app/saves.ts`: SaveStore over IndexedDB (slots + autosave)), settings, UI store | `game`, `i18n`, `render` |
| UI | `src/ui` | React components and CSS | `app`, `game`, `i18n`, `render` |

Outside code imports the core only from `src/game/index.ts`.

## Core modules

| Module | Contents | Depends on |
|--------|----------|------------|
| `core/` | State schema (`types.ts`, `SAVE_VERSION`), command data types (`commands.ts`: `Command`, `BattleAction`, `Rejection`, `CommandOutcome`), army stacks with their levels and paths (`army.ts`, the only place that makes, merges and splits them), map grid and battlefield hex geometry (`hex.ts`), RNG | — |
| `content/` | Definition tables by id: creatures, factions, town building trees, hero classes, heroes, secondary skills, spells, errands (`errands.ts`), rank titles (`rankTitles.ts`), bonds of heroes (`heroBonds.ts`), challenges (`challenges.ts`), terrain, map relief, the relief of a battlefield (`battleRelief.ts`), resources, name pools | `core` |
| `config.ts` | Scalar balance numbers | `core` |
| `world/` | `World` = state + `Occupancy` cache; fog of war; what a wandering stack is made of (`packs.ts`: pools, totals, the stage of a creature) and the guards of mines (`mineGuards.ts`: totals, the tiles they may stand on), shared by the generator and the week start | `core`, `content`, `config` |
| `bonus/` | Bonus records: collecting them for a hero or a battle unit, totals, breakdowns, durations | `core`, `content`, `config` |
| `hero/` | Hero construction, experience and level-ups with skill offers, secondary skills, rank titles (`ranks.ts`), what a merge costs the level of a stack (`levelLosses.ts`), bonds (`bonds.ts`), spell points, timed effects, raising the dead, movement points, sight, `HeroEvent` | `core`, `content`, `config`, `world`, `bonus` |
| `magic/` | Spell book, school level and mana cost, spell power, spell targets, immunity and resistance, learning spells, `MagicEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero` |
| `battle/` | Setup, rules, the damage a surrounded target takes (`surround.ts`), the relief of the field (`relief.ts`), the banner of a hero and the one way a unit dies (`banner.ts`), where a strike is made from (`stance.ts`), the types of strikes with their queries (`strikes.ts`, tried out by `rehearsal.ts`), the damage formula every strike shares (`damage.ts`), the breath along a line with what it leaves behind (`lineBreath.ts`, `breathEffects.ts`), the way of a move (`movePath.ts`), the computer's way to a goal (`walk.ts`), AI (`ai.ts`, what a creature casts in `aiCast.ts`), result, `BattleEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic` |
| `town/` | Building tree and `build`, hall income, weekly growth, recruitment, advancement and replenishment of stacks, visit bonuses, town defenders, the tavern and the return of a hero to it, held heroes (`captivity.ts`), errands and the heroes away (`errands.ts`), guild spell rolls and the spell book purchase, `TownEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic` |
| `adventure/` | Movement, routes, objects, heroes, calendar/income, battle bridge, the experience stacks win (`veterans.ts`) and what a command would cost their levels (`levelLoss.ts`), the scenes and meetings of bonded heroes (`bonds.ts`), the parts of a challenge's combination (`regalia.ts`), what a new week puts on the map (`weeklyPacks.ts`), `AdventureEvent` | `core`, `content`, `config`, `world`, `battle`, `bonus`, `hero`, `town`, `magic` |
| `mapgen/` | Seeded zone generator from `MapGenOptions` (size, density, 2–4 players, difficulty): `generate.ts` (validation, step order, players and heroes), `zones.ts` (zone layout), `terrain.ts`, `objects.ts` (towns, mines, objects by zone value, placement pools), `guards.ts` (stacks and guards of mines on the new map), `parts.ts` (the parts of a challenge's combination), `density.ts` (thins out or fills up the finished map to the chosen density, from a stream of its own), `scenery.ts` (builder, roads by zone, obstacles, reachability) | `core`, `content`, `config`, `world`, `bonus`, `hero`, `town` |
| `session/` | A new game from its setup (`newGame`: size, players, difficulty, seed, challenge, time limit), the human's challenge (`countChallengeDay`, `challengeProgress`), the score and medal of a won game (`score.ts`), the players' turn order and the day start (`endTurn`), victory and defeat with the seven days without a town (`checkSession`, run by `dispatch` after every accepted command), the debug elimination of a player, `SessionEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic`, `battle`, `town`, `adventure`, `mapgen` |
| `lands/` | The regions mode «Война земель»: the graph of twelve regions from the seed (`generateRegions`, `outline.ts`), a new game on it (`newLandsGame`: every region a town of a small service map that is never shown), the two phases of a turn (`landsRefusal`, `beginCampaign`), a hero's way between own regions (`moveHeroToRegion`), `LandsEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic`, `battle`, `town`, `adventure`, `mapgen`, `session` |
| `ai/` | The adventure AI: `nextAiCommand(world, playerId)` — a computer player's next command from a read-only world (pending choices, then captives, then towns, then errands, then heroes walking to scored goals); the growth of its stacks has files of its own: which stacks may be poured together (`stacks.ts`), the armies in a town (`armies.ts`), the upgrades of the dwellings (`upgrades.ts`), advancing, replenishing and handing over (`growth.ts`), the way to a town (`growthWalk.ts`), or `null` when its turn is done; pure, no events, ties drawn from `createRng(hashSeed(seed, day, player, commandCount))` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic`, `battle`, `town`, `adventure`, `session`, `lands` |
| `testing/` | Test-only fixtures, recorded version 10 saves (`saves/`), reference creature rows, balance method; imported only by `*.test.ts` files under `src/game/`; never re-exported by `index.ts` | `core`, `content`, `config`, `world`, `battle`, `adventure`, `mapgen`, `bonus`, `hero`, `town`, `magic`, `session`, `lands`, `ai` |
| root | `commands.ts` (`dispatch()`, `aiStep()`, `runAiTurn()`), `events.ts` (`GameEvent` = `AdventureEvent \| BattleEvent \| HeroEvent \| TownEvent \| MagicEvent \| SessionEvent \| LandsEvent`, `GAME_EVENT_TYPES`), `save.ts`, `sim.ts` (the balance bench, see [Balance bench](#balance-bench)), `index.ts` | all modules |

### Heroes and bonuses

Every modifier of a hero or a creature stack is a bonus: a record with a type, a value, a mode, its source, a duration and an optional limiter (such as a radius of hexes around the stack that gives it, as the banner does). Two modules hold this, one below the other, and both sit below `battle` and `adventure`:

- `bonus` collects the bonuses that apply (`heroBonuses(state, heroId)`, `unitBonuses(state, battle, unitId)`, `creatureBonuses(creature)`), adds them up (`total`, `breakdown`) and ends timed ones (`tickRounds`, `tickDays`, `expire`). It holds no rule of its own beyond stacking and limiters.
- `hero` builds on it: hero construction, skills, level-up, specialties, spell points, experience, artifacts and the army.

Rules never read a creature's base attack, defense, speed or hit points, or a hero's primary skills, directly: they ask for a total (`src/game/bonus/bypass.test.ts` checks this).

## Where a hero is

A hero that has been in play, until it is dismissed, is in exactly one place of `GameState`: on the map (`heroes`), held by another player (`captives`), away on an errand (`absences`), or saved in the pool (`heroPool`), from which a tavern place may offer it. A map prison holds a hero that has not played yet. Each player also keeps its errand board and chains (`errands`, `errandChain`, `errandChainsDone`), the marks of its tavern places (`tavernMarks`) and the week it last released a captive (`mercyWeek`). The rules that move a hero between these places are in `town/captivity.ts`, `town/errands.ts` and `town/tavern.ts`; the day start runs the escapes and the returns, then the meetings of bonded heroes in towns and the counting of the challenge's days.

What the game remembers of people and goals is part of the state too: the titles a hero has picked (`Hero.ranks`), the experience of a stack (`ArmySlot.exp`, `BattleUnit.exp`), the bonds that have met and the scenes already told (`GameState.bondsMet`, `scenesShown`), the goal with its limit, days held and hunted heroes (`SessionState.challenge`) and how the game ended (`SessionState.outcome`).

In the regions mode heroes stand in the same places, always at or in a town. `GameState.lands` (null in an ordinary game) holds what this mode adds: the regions with their terrain, neighbours and outline (`Region.townId` is the town), the phase, the number of the turn and the heroes that have attacked in it. `dispatch` asks `landsRefusal` right after the check for a battle, so a command of the other phase or of a walked map never reaches its rule; `endTurn` opens the next gathering and passes seven days instead of one.

## The relief and the banner of a battle

A field battle keeps its relief in `BattleState.relief`, a list of hexes with their kinds placed by `createBattle` from the battle's own RNG; the table of what a kind does is `BATTLE_RELIEF`. Each side led by a hero keeps `BattleSideState.banner`: the carrying unit, whether the banner has fallen and whether it may still be handed over. Both are part of the saved state; a version 10 save gets an empty list and no banners.

Handing the banner over is the battle action `passBanner`: it takes no turn and reports `bannerPassed`. Every death goes through `unitFell` (`battle/banner.ts`), which drops the banner with its bearer and then reports `bannerFallen` beside `unitDied`. The bonuses of the banner are collected by `bonus` for a unit like any other (the radius is a limiter, the morale after a fall a bonus of both sides), so damage, morale and the unit card need no rule of their own.

In the shell, `app/battle/relief.ts` says what a hex does, `app/battle/banner.ts` which stacks may take the banner, whose zone to outline and what to add to the status line, and `app/battle/statusLine.ts` composes that line; `app/battle/zoneView.ts` turns the core's answers about zones and the way of a move into marks and words, and `render/battle/battleZones.ts` draws them; `render/battleRelief.ts` draws the relief and `render/battleBanner.ts` the flag and the dashed outline. The button that hands the banner over is `ui/battle/BannerButton.tsx`.

## Data flow

1. The player clicks or taps the map; `MapRenderer` recognises the gesture and reports the tile to the controller.
2. The controller sends a command: `dispatch(world, { type: "planRoute", heroId, target })`, then `{ type: "moveStep", heroId }` step by step.
3. `dispatch` validates the command, calls the module function (`stepHero`), counts it (`commandCount`), runs the session rules (`checkSession`: defeats, the townless countdown, the challenge, the end of the game; it is given the heroes beaten in this command, which `battleFinished` names), refreshes the occupancy cache and returns `GameEvent[]` — or `{ ok: false, reason }` without changing anything. Once the game is over every command is refused with `"gameOver"`.
4. The controller syncs the scene (`heroMoved` → animation, `fogChanged`, `objectsChanged`) and passes the events to `presentEvents` (`app/presenters/index.ts`), which routes each event to its module's presenter (`app/presenters/adventure.ts`, `app/presenters/hero.ts`, `app/presenters/town.ts`, `app/presenters/magic.ts`, `app/presenters/session.ts`, `app/presenters/lands.ts`); the presenter shows toasts and dialogs with text from `src/i18n`.
5. A choice in a dialog becomes another command (for example `resolveChest`, `startBattle`, `quickBattle`, `chooseLevelUpSkill`, `chooseRank`).

A decision the game waits for is part of the state or follows from it, never only of the shell: a level-up waits in `Hero.levelUps` until `chooseLevelUpSkill` resolves it, and a title of level 5 or 10 is not stored at all but read from the hero's level and titles (`pendingRank`) until `chooseRank`; `dispatch` refuses the hero's other commands and its owner's end of turn meanwhile (`"pendingChoice"`). The level-up dialog is opened by the hero presenter through `app/hero/heroController.ts` (its own store `useHeroUI`), which rebuilds the dialogs from the state after a new game or a load. The town screen is driven the same way by `app/town/townController.ts` (its store `useTown`: the open town, the dialog over it, the picked stack); its actions are commands sent through the game controller, and a refused command's reason is shown as text in the dialog. The spell book and spell targeting are driven by `app/magic/magicController.ts` (its store `useMagicUI`: the open book, the spell being aimed and its previewed hex or tile, the town jump's list); a battle cast is a battle action sent through the battle session, a map cast a `castAdventureSpell` command, and the first tap only previews through the core's pure queries (`validTargets`, `affectedUnits`, `adventureSpellCheck`).

In the regions mode the shell has `app/lands/`: `models.ts` (the map and the card of a region from `regionView` and the refusals of the core), `news.ts` (what attacks did that no battle screen showed, a store with its part of the unread snapshot), `shell.ts` (the order of an attack, the income of a turn, of the kingdom and of one town, and `phaseReason`: the words beside a button the phase refuses and of the message with which the hero screen answers such a move, asked from `landsRefusal`), `starters.ts` (`starterSeats`: the hero of each seat for the next game, checked against the record of a save, which may hold anything) and `ui.ts` (the open card). `ui/lands/` draws the screen over the map canvas, which stays mounted to play the battles. A region that changes hands is told by the event `regionTaken`, after a battle or without one. `controller.fight` sends `attackRegion` there, the autosave is written also when the human's campaign begins, and `SaveMeta` carries `mode`, `turn` and `starters` (for each seat the hero chosen on the new-game screen, which the next game with the same seats begins with, or null when it was drawn: then the core draws it anew) for such a game.

What happens between two turns of the human is told in windows, not only in toasts. `app/captivity/news.ts` and `app/errands/news.ts` collect from each command's events what concerns the human (captures, ransoms, releases, escapes, a captive that joins its holder and one ready to serve; heroes back from errands) into their own stores, and the windows of `ui/captivity/` and `ui/errands/`, built on `ui/NewsWindow.tsx`, show them at the start of the human's turn, also when the day started inside a computer player's run. The sentence of each captivity event is in `app/captivity/messages.ts`, for the window and for the toasts of the human's own commands. When several come on one day, the order is: the new week's dialog, the captivity messages, the returns, the scenes of bonded heroes (`app/bonds/news.ts`), the level-ups. The warnings that no town is left and that the time limit is near are dialogs of the day start too (`app/session/warnings.ts`). The screens of both rules are views of the state (`app/captivity/models.ts`, `app/errands/models.ts`; `app/town/tavernModel.ts` for the heroes on offer, `app/kingdomModel.ts` for the heroes and the garrison of a town in the kingdom overview): prices, chances and refusals are asked of the core.

What the player has not read yet of all this lives in the memory of the shell, not in `GameState`, so it goes with every save. `app/unread.ts` makes one snapshot of plain data of the stores of messages (captivity, returns, scenes, regions) and of the unread warnings (`takeUnread`) and gives it back to them after a load (`bringBackUnread`), before a level-up is offered, so that the order of the windows stays. Each store gives, checks and takes its own part (`UnreadPart`), and a new kind of message that waits for the player gets one too. A snapshot that is missing, damaged in any part or of another shape means that nothing is unread; the game loads all the same. A new game, the summary, the menu and the load of another slot forget what was unread (`forgetUnread`). The log of a battle, the short messages at the edge of the screen, and what was open, selected or being aimed are not kept.

Battles follow the same path: the battle lives in `GameState.battle`; `app/battle/session.ts` asks the player or `chooseAction` (AI) for an action (for the player's side in auto-battle with the tactic of `app/settings.ts`, read before every decision; a quick battle carries it in its command, and no state keeps it) and sends it as `{ type: "battleAction", action }`, then plays the battle events through `BATTLE_HANDLERS` (`app/presenters/battle.ts`); the command that ends the battle also applies the result to the map, including the experience of the winner's stacks. The scene of two bonded heroes who lead the two sides is read before the battle is shown, and a command whose merge would cost a stack an increase of its level or its readiness is asked about first (`app/stackLevels.ts`, from the core's `levelLosses`).

The figures of a battle come from atlases loaded for it alone. `render/figureLoader.ts` counts who holds an atlas (`FigureStore`, a `FigureLease` for each battle scene), loads it once and unloads it when nobody does; `render/creatureAtlases.ts` names the creatures, each with an atlas of its own, and `creatureFigures` (`render/sprites.ts`) lists the figures a creature may be drawn with, the best first. `render/battle/battleFigure.ts` plays one stack: its movements, the frame its blow lands at, the held defence, the walk that follows the ground. The scene calls back at those moments (`StrikeCues`), and `app/presenters/battle.ts` gives the sounds. The battle opens when every figure or its stand-in is there. The map holds the stances of its packs in the same way (`render/map/stances.ts`): it opens at once, a pack stands there as the base of its line, and its own stance takes the place when its small atlas is loaded; the atlas goes with the last pack that shows it. [Visual study](mechanics/visual-study.md#marked-frames-and-the-walk).

A strike is told before it is made. What is aimed at (the type, the target, the place) is one state for the mouse and for a finger, changed only by the pure `aimReduce` (`app/battle/aim.ts`); `aimContext.ts` answers its questions with the core's `strikeOptions`, `strikePlaces` and `strikePreview`, `strikeAim.ts` turns the state into what is shown, and `app/battle/session.ts` passes the input in and sends the action. A breath is aimed by its direction instead of a place: `AimContext.lines` gives the lines with those on them. `render/battle/battleAim.ts` draws the ghost, the arrow, the line of a breath and the markers, `render/battle/fieldView.ts` keeps the zoom of the field, and `aimFrame.ts` says how near it comes under a finger. The row «Чем бить» is `ui/battle/StrikeTypes.tsx`. The numbers come from `strikeForecast` (`app/battle/forecast.ts`), asked about the strike from the place it would be made from. The answer is the core's `strikePreview` (`battle/strikes.ts`): it tries the strike on copies of the battle with the rules of the strike itself, so its ranges cover the whole action. A type of strike is a record of `STRIKE_TYPES`, and `isLegal`, `applyAction` and the battle AI go through the same handlers. The named causes with their percents come from `strikeTerms`. The causes that change the damage beyond attack and defense (surround, relief) are one list that both read, so what is shown and what is dealt cannot differ. The line of the banner tells how much of that damage comes from the banners; it is information, the bonus is already in the numbers. The session writes the damage and the kills to the status line, puts the forecast into the store `useBattleUI` (`app/battle/battleUI.ts`), from which `ui/battle/StrikeForecast.tsx` draws the window with a line per cause (`app/battle/forecastPlace.ts` finds its place: off the status line, and off the target and the stacks beside it as far as the field allows), and has `BattleScene.markHelpers` outline the stacks that help; all of it goes when the aim is left or the strike is made. The `strike` event then carries the number of stacks counted (`surround`), and the battle log names the percent from it.

### Session and computer players

`app/session/sessionController.ts` starts a new game from the setup screen (`newGame` with the chosen size, players, difficulty, seed, challenge and time limit; random factions and heroes are resolved before the call by `app/session/newGameRows.ts`), decides at each `playerTurnStarted` whether a computer run starts or the human's turn is focused, resumes after a load or a battle (battle screen, then the human's pending choices, then the next computer run), shows the summary when the game is over (after `app/challenge/models.ts` has offered the score to the records; the messages of the day are dropped, and later ones are drawn inside the summary panel) and returns to the main menu. The goal panel and the summary are views of `challengeProgress`, `gameScore` and `medalOf`. `useUI.screen` (`menu`, `setup`, `game`, `summary`) picks what `App.tsx` shows; the interface always shows what the human player sees, also while a computer player moves.

Computer players use the same door as the human; how a run works is described in [Adventure AI turn](#adventure-ai-turn), and the save format and the slots in [Saves](#saves).

## Screen layouts and input

The same game runs on desktop and phones. Everything about it lives in the shell; the core never knows the screen.

- `src/ui/useLayoutWatcher.ts` listens to resize, orientation and pointer-type changes and calls `controller.setViewport()`. `src/app/layout.ts` picks the layout — `desktop`, `compact-landscape` (phone sideways) or `portrait` (phone upright) — and the input mode (`mouse` / `touch`). Both are stored in `useUI` and exposed as `.app[data-layout]` / `[data-input]` for CSS, and as `__game.layout` / `__game.inputMode` for debugging. `[data-input="touch"]` is the one way the styles tell a touched screen: 44 px targets, the wide side panel of the `desktop` layout, and the words (`t.ui.heroMoving` / `heroMovingMouse` and the like). On a device with a mouse and a finger `PointerMode` (`layout.ts`) follows the pointer used last, and only after its press has ended.
- `src/app/mapFocus.ts` decides where the map looks when the game and not the player moves it (a new or loaded game, the human's turn, `Space`, «След. герой»): the selected or first hero, else the capital or first town, else the middle of the explored land. `src/app/walkLine.ts` holds the line of a walking hero, silent while a window waits.
- `src/ui/More.tsx` is the sign «▾» of a box that scrolls: the last child of every such box; it marks the box with `data-more` while something lies below. Shown on phones and under a finger.
- `src/ui/useWalkStop.ts` gives every press in the window to `controller.pressDuringWalk()` before anything else sees it. While a step of the player's hero is animated, the press only stops the hero; `src/app/walkStop.ts` holds the rule, including the quick presses that follow. While a dialog or a battle opened by a step is on screen, presses work as usual.
- `App.tsx` renders the desktop `SidePanel` or, on phones, `ui/mobile/ActionBar` + `ui/mobile/Drawer`; both are built from the parts in `ui/adventure/`. The battle panel has a compact variant and the log opens in a sheet.
- The controller tunes the renderer per layout: camera zoom range and default zoom, canvas pixel density (≤ 1.5 on phones), battlefield fit (thin margin, top-aligned in portrait).
- Pointer events on the canvas go through `render/gestures.ts` (`GestureTracker`, DOM-free and tested): tap = click, long-press or right click = info, drag = pan, pinch = zoom. In battle a finger tap previews and a confirming tap acts (`app/battle/touch.ts`); mouse clicks act at once.
- Browser services for phones live in `app/`: `haptics.ts` (Vibration API, a setting), `fullscreen.ts` (Fullscreen API). `public/manifest.webmanifest` makes the game installable (no service worker).

Every UI change is checked on desktop and mobile — see [Testing → Mobile verification](testing.md#mobile-verification).

## Core principles

- **No browser in `src/game`:** no React, PixiJS, DOM, `Math.random()`, `Date.now()`, `import.meta.env` (the shell passes flags such as `cheats` in through the state); the core runs in tests, workers and (later) servers.
- **One door:** every change is a JSON command through `dispatch`, so AI, replays and multiplayer can produce the same commands.
- **One serializable state:** saving is `serializeGame(state)`; a save of an earlier version opens when a chain of migrations leads from it to the present one (`canReadSave`) and is refused as incompatible otherwise (`SaveFormatError`, listed in the saves window and deletable); a change to a persisted shape bumps `SAVE_VERSION` with a migration and its test in `save.ts` (see [Saves](#saves)). Derived data lives in `World` and is never saved.
- **Determinism:** same seed and same command log → same state.
- **Data by id:** balance in `config.ts`, definitions in `content/`, words in `i18n/`, frames and colors in `render/sprites.ts`.
- **Render decides nothing:** it shows state and reports input.

## Adventure AI turn

A computer player plays with the same commands as the human; no AI code writes the real state.

- **`nextAiCommand(world, playerId): Command | null`** (`src/game/ai/`) reads a world and returns one command per call: pending choices first (level-ups and titles, `ai/ranks.ts`), then captives (ransom, service: `ai/captivity.ts`), then towns (build, recruit, hire), then errands (send an idle hero: `ai/errands.ts`), then heroes walking to scored goals. `null` means the turn is done. It is pure: no events, no state change, and its ties are drawn from `createRng(hashSeed(state.seed, state.day, playerId, state.commandCount))`, so a game replays identically. The `Command` data types live in `src/game/core/commands.ts`, so `ai` imports no root file.
- **`aiStep(world, playerId)`** (root `commands.ts`) dispatches exactly one such command, or `endTurn` when there is none, and reports a stop: `endTurn`, `humanBattle` (a battle with a human side started and stays in progress), `gameOver` or `refused`. **`runAiTurn`** is the synchronous loop over `aiStep` that the tests use.
- **In the browser** `src/app/ai/aiWorker.ts` runs in a Web Worker: it deserializes the serialized real state (`createWorld(deserializeGame(text))`), loops `aiStep` on that copy and posts each command. The main thread (`src/app/ai/aiDriver.ts`) dispatches the posted commands on the real state in order and animates the moves the human can see. Without Worker support `aiDriver.ts` loops on such a copy on the main thread and yields to the event loop after every step.
- **While a run is active** the controller holds every other command and dispatches it after the run. After a `humanBattle` stop the battle and the human's level-up choices are resolved first, and the next run starts from a fresh serialization of the current real state, never from the stopped copy.

## Balance bench

`src/game/sim.ts` plays the computer against itself and counts what happened: `simBattles` (single battles between equal heroes with armies of equal strength, in the field and as sieges), `simGames` (whole games of two computer players on size S), `simLands` (whole games of the regions mode), `simArmies` (equal armies of one faction, melee stacks only against half shooters), `simDuels` (one creature with its path against another at equal value), `mergeReports` (one report from the parts of a run) and `formatReport` (the printed text). It is a root file of the core, pure like the rest: the seed comes from the options, and one seed gives one report however the run was split. `index.ts` does not export it, so the shell cannot import it (`src/architecture.test.ts`). What it counts and draws for one subject has a file of its own in the folder `src/game/bench/` (`damage.ts`, `armies.ts`, `duels.ts`, `stages.ts`, `neutrals.ts`, `growth.ts`), which only `sim.ts` and `scripts/sim.mjs` import; the same test checks it.

`scripts/sim.mjs` is its command line; it loads the core through Vite's `ssrLoadModule` and spreads the work over parallel processes. It is not part of `npm test`:

- `npm run sim -- battles [--n 1200] [--seed 1] [--levels] [--heroes might]`: `--levels` gives both heroes level 10 with two titles and the stacks the levels of their stage in turn (1, 5 and 10 for a base creature), `--heroes might` lets a marshal and a hunter lead the armies (no baseline was measured for that pair)
- `npm run sim -- armies [--n 200] [--seed 1]`: an army of melee stacks against one with half of its strength in shooters ([battle-zones](mechanics/battle-zones.md#bench)); no `--baseline` either
- `npm run sim -- tactics [--n 700] [--seed 1]`: the tactics of auto-battle on the same battles, `n` battles spread over seven meetings ([battle-ai](mechanics/battle-ai.md#bench-of-the-tactics)); no `--baseline`
- `npm run sim -- battles --stage 0…3 [--direction onslaught]`: armies of that stage, the ways of a line in turn; with a direction both armies are of one faction and each went one way at every stage. No `--baseline`
- `npm run sim -- duels --a <creature>[:<path>] --b <…> [--stacks 3] [--n 200] [--seed 1]`: what a trait of the path is worth ([creature-growth-paths](mechanics/creature-growth-paths.md#what-a-trait-of-the-path-is-worth))
- `npm run sim -- games [--n 160] [--seed 1] [--days 112]`
- `npm run sim -- lands [--n 50] [--seed 1]`: whole games of the regions mode up to turn 40 (`simLands`); it takes no `--baseline`, which has no figures for it
- every mode: `--jobs k` processes and `--json <file>`
- `battles` and `games`: `--baseline`, which sets every figure beside the one in `scripts/sim/baseline.json`. The baseline was measured once, before the rules of the new mechanics; it is never measured anew.

## Saves

`SAVE_VERSION = 12` (the value in `src/game/core/types.ts`, its only home). Saves of versions 10 and 11 open: `MIGRATIONS[10]` in `src/game/save.ts` gives the new fields of version 11 their defaults, `MIGRATIONS[11]` changes only the number (every new field of version 12 may be absent: a stack that says nothing of its breaths has them all), and `src/game/save.samples.test.ts` loads recorded saves of both versions (`src/game/testing/saves/`) and plays them on. `canReadSave(version)` tells whether a chain of migrations leads to the present version; `deserializeGame` and the save store ask it, so an older save that can be read is listed and loaded like any other. Loading never rewrites the stored record; the next save writes the present version.

Versions up to 10: the number was 2 at first and rose by one with each of these changes: the road kinds, the RNG state and cheat flag, two-hex creatures and neutral reactions, towns and players, spells, battle sides and exits, new map objects, and the session. Together that makes a new line of saves: saves of versions 1–9 are listed as incompatible (`SaveFormatError` with `reason: "version"`; invalid JSON gives `"format"`) and can only be deleted, and no migration was written for them. The old migration from version 1 to 2 remains in `src/game/save.ts` too, with the comment table of what each version changed.

A change to a persisted shape bumps `SAVE_VERSION` and adds a migration and its test in `src/game/save.ts`. Slots live in the shell: `app/saves.ts` keeps five slots and the autosave as `{ text, meta }` records in the IndexedDB database `realmforge`; `sessionController` writes the `auto` slot at the start of each of the human's days and opens the saves window (`ui/session/SavesDialog.tsx`). Beside them a record has the optional field `unread`, the snapshot of the messages not read yet (above): it is no part of `GameState` and needs no new `SAVE_VERSION`. The `auto` slot is written after the windows of the day have opened, so they come back with it. Whether the game can be saved now is decided in one place, `sessionController.saveHold()`, which the hotkey, the buttons and the window ask: not during a computer player's run, and in a battle only on the human's own move, because while events are played the state is ahead of the picture. When the window opens over a battle, `putDownAim` drops what was being aimed. A load makes the saved state the game, brings the unread messages back and goes on from there (`resumeFromState`): a battle in progress, then on the human's own turn the windows not read yet, then the human's pending choices, then the computer players' run. The best results of won games are not saves: `app/records.ts` keeps them in `localStorage` under `realmforge.records.v1`, one `BestResult` per mode, challenge and map size, and reads damaged or refused storage as "no record".

## Stages of a creature in a town

The building screen is drawn from a view model, `buildRows` (`app/town/buildRows.ts`): a row per creature level and per group of the other buildings, each building with the state of `canBuild` and of the phase of a turn; the components decide nothing.

A tier of a faction holds the line of a creature: its base and, by stage, one creature a direction (`creatures[tier]` in `FACTIONS`). `recruit` takes the base alone (`town/recruit.ts`). `town/advance.ts` and `town/replenish.ts` hold the two commands of a stack and the checks that the screens and the computer player ask before them; the building effect `{ kind: "advancement", tier, stage }` opens a stage. The upgrades of the dwellings are generated by `dwellings` of `content/buildings.ts`, one for every row of `STAGES`; `dwellingStage` and `buildingChain` tell the stage of an upgrade and the chain of a building. A dwelling and its upgrades share one entry of `ru.buildings`: `buildingName`, `buildingLine`, `buildingInline` and `buildingDescription` of `src/i18n/index.ts` make their words, and no screen reads the names itself. The advancement window is `ui/town/AdvanceWindow.tsx` with `ReplenishPart.tsx`, its models are `app/town/advanceModel.ts` and `stackModel.ts`. The tree of a line is `app/lineTree.ts` (its store says which line is open) drawn by `ui/LineTreeWindow.tsx`, mounted once in `ui/Overlays.tsx`; a card dialog that carries `line` gets the button to it.

Authority is one rule in `hero/authority.ts`. A stack comes to a hero through `fitsAuthority`, `takeStacks` or `leadArmy`; `src/game/authorityGuard.test.ts` reads the sources of the core and refuses a place that writes an army and is not in its list with a reason. What the screens with two armies show before a move (the line «Власть», the weights of the swaps, the names of ready stacks) comes from `app/authorityView.ts` and is drawn by `ui/Authority.tsx`. A move refused with `most` is offered again in part by `app/partMove.ts` and `ui/hero/PartMoveDialog.tsx`, on every screen that moves stacks.

## Adding content

A creature of a later stage is a creature with its `upgradeOf`, stage and direction, its id in the line `creatures[tier]` of its faction, a line in `ru.creatureNotes` and its own frames in `src/render/sprites.ts`, or an atlas of its own named in `src/render/creatureAtlases.ts`.

A new creature, spell, artifact, building or map object is data in `src/game/content/`, a text in `src/i18n/ru.ts` and frames in `src/render/sprites.ts`; no rule changes. An errand is an entry of `ERRANDS` and its texts, a challenge of a known kind an entry of `CHALLENGES` and its texts, a rank title an entry of `RANK_TITLES` with its name and icon, a bond an entry of `HERO_BONDS` with its lines. Rules branch on ability ids, effect kinds, building kinds, map-object effect kinds, errand reward kinds, bonus types and `FactionDef` fields, never on a content id. The generic vocabularies are `AbilitySpec`, `BonusSpec`, `SpellEffectSpec`, `BuildingEffect`, `MapObjectEffect`, `ErrandReward` and `SpecialtySpec`; a behavior that none of them can express is a new kind with parameters, added to the vocabulary and to the one rule that reads it.

A new faction is a recipe of data:

1. One `FACTIONS` entry (`src/game/content/factions.ts`): `nativeTerrain`, `creatures` per tier, `heroClasses`, `mageGuildMax`, `blacksmithMachines`, `buildings`, `startingBuildings`.
2. Its creatures in `CREATURES`: a base one and one or more of stage I for each of seven tiers, inside the tier corridors of the balance brief.
3. Its tree in `TOWN_BUILDINGS[faction]`.
4. Two `HERO_CLASSES` and its `HEROES`.
5. Its `FACTION_SPELL_WEIGHTS` row in `src/game/town/guild.ts` — a data table kept beside the guild rule, the one entry outside `content/`.
6. Names in `src/game/content/names.ts`.
7. Texts in `src/i18n/ru.ts`: `ru.factions`, `ru.creatures`, `ru.buildings[faction]` (a dwelling once, without its upgrades), `ru.heroClasses`, `ru.heroes.bio`.
8. Frames in `src/render/sprites.ts`: `TOWN_ART`, `BUILDING_SPRITES`, `FACTION_COLORS`, the creature and portrait frames.

No type and no rule logic is edited. The tests that prove it: `src/game/content/extensibility.test.ts` (a source scan that finds no content id in rule code) and the `describe("content extensibility")` block of `src/game/commands.test.ts`.

## Architecture changes

The dependency rules of the first build changed four times, always together with this document and `src/architecture.test.ts`.

- **`CORE_DEPS` rows.** Each new module got its row in the commit of its first file, and a grown permission in the commit of its first import; nothing was ever removed. In order: `testing` (core, content, config, world, battle, adventure, mapgen); then `bonus` and `hero` with `battle`, `adventure`, `mapgen` and `testing` growing to read them; `town` with `adventure`, `mapgen` and `testing` growing; `magic` with `town`, `battle`, `adventure` and `testing` growing; `session`; and `ai`, with `testing` growing to read both. The regions mode added `lands` later, with `ai` and `testing` growing to read it. The final table is "Core modules" above. Never allowed: `mapgen` → `adventure`, `battle` → `town`, `world` → `bonus`, `ai` → `mapgen`.
- **Test-only modules.** A new test case: every file outside `src/game/testing/` that imports into `game/testing` is a `*.test.ts` under `src/game/`, and `src/game/index.ts` does not re-export `testing`.
- **No `import.meta.env` in the core.** `FORBIDDEN_IN_CORE` gained `import.meta.env`; the shell passes flags such as `cheats` in through the state. The layer rules list it among the things `game` must not touch.
- **Documentation only.** The architecture text was brought to the built shape: the command data types in `core/commands.ts`; `dispatch()`, `aiStep()` and `runAiTurn()` in the root `commands.ts`; the adventure AI, hero/bonus and saves descriptions; the split of `mapgen/` into `generate.ts`, `zones.ts`, `terrain.ts`, `objects.ts`, `guards.ts` and `scenery.ts`; the controllers of `src/app/` (`hero/`, `town/`, `magic/`, `session/`, `ai/`) and the presenter of every module; the `app/saves.ts` line (SaveStore over IndexedDB, slots and autosave); and the event unions the root `events.ts` composes as modules join `GameEvent`.

What stayed unchanged: the list of root files (`CORE_ROOT`; `sim` joined it later, see [Balance bench](#balance-bench)), the rule that no module file imports a root file (no module has an exception), the deep-import rule, the layer table (`LAYER_DEPS`), the places allowed to hold Cyrillic text (`TEXT_ALLOWED`), the browser-only packages (`BROWSER_PACKAGES`) and every earlier `FORBIDDEN_IN_CORE` entry.

## Why PixiJS without `@pixi/react`

The map has thousands of objects that change on game events, not on React renders. An imperative renderer is simpler and faster; React only owns the interface around the canvas.

## See Also

- [Game Rules](game-rules.md) — adding commands and events
- [Testing](testing.md) — how the core and the boundaries are tested
- [Assets](assets.md) — what the renderer draws
