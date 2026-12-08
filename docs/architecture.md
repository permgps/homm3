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
| `core/` | State schema (`types.ts`, `SAVE_VERSION`), command data types (`commands.ts`: `Command`, `BattleAction`, `Rejection`, `CommandOutcome`), grid geometry, RNG | — |
| `content/` | Definition tables by id: creatures, factions, town building trees, hero classes, heroes, secondary skills, spells, terrain, relief, resources, name pools | `core` |
| `config.ts` | Scalar balance numbers | `core` |
| `world/` | `World` = state + `Occupancy` cache; fog of war | `core`, `content`, `config` |
| `bonus/` | Bonus records: collecting them for a hero or a battle unit, totals, breakdowns, durations | `core`, `content`, `config` |
| `hero/` | Hero construction, experience and level-ups with skill offers, secondary skills, spell points, timed effects, raising the dead, movement points, sight, `HeroEvent` | `core`, `content`, `config`, `world`, `bonus` |
| `magic/` | Spell book, school level and mana cost, spell power, spell targets, immunity and resistance, learning spells, `MagicEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero` |
| `battle/` | Hex geometry, setup, rules, AI, result, `BattleEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic` |
| `town/` | Building tree and `build`, hall income, weekly growth, recruitment, stack upgrades, visit bonuses, town defenders, guild spell rolls and the spell book purchase, `TownEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic` |
| `adventure/` | Movement, routes, objects, heroes, calendar/income, battle bridge, `AdventureEvent` | `core`, `content`, `config`, `world`, `battle`, `bonus`, `hero`, `town`, `magic` |
| `mapgen/` | Seeded zone generator from `MapGenOptions` (size, 2–4 players, difficulty): `generate.ts` (validation, step order, players and heroes), `zones.ts` (zone layout), `terrain.ts`, `objects.ts` (towns, mines, objects by zone value, placement pools), `guards.ts` (guard pools and totals), `scenery.ts` (builder, roads by zone, obstacles, reachability) | `core`, `content`, `config`, `world`, `bonus`, `hero`, `town` |
| `session/` | A new game from its setup (`newGame`: size, players, difficulty, seed), the players' turn order and the day start (`endTurn`), victory and defeat with the seven days without a town (`checkSession`, run by `dispatch` after every accepted command), the debug elimination of a player, `SessionEvent` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic`, `battle`, `town`, `adventure`, `mapgen` |
| `ai/` | The adventure AI: `nextAiCommand(world, playerId)` — a computer player's next command from a read-only world (pending choices, then towns, then heroes walking to scored goals), or `null` when its turn is done; pure, no events, ties drawn from `createRng(hashSeed(seed, day, player, commandCount))` | `core`, `content`, `config`, `world`, `bonus`, `hero`, `magic`, `battle`, `town`, `adventure`, `session` |
| `testing/` | Test-only fixtures, reference creature rows, balance method; imported only by `*.test.ts` files under `src/game/`; never re-exported by `index.ts` | `core`, `content`, `config`, `world`, `battle`, `adventure`, `mapgen`, `bonus`, `hero`, `town`, `magic`, `session`, `ai` |
| root | `commands.ts` (`dispatch()`, `aiStep()`, `runAiTurn()`), `events.ts` (`GameEvent` = `AdventureEvent \| BattleEvent \| HeroEvent \| TownEvent \| MagicEvent \| SessionEvent`, `GAME_EVENT_TYPES`), `save.ts`, `index.ts` | all modules |

### Heroes and bonuses

Every modifier of a hero or a creature stack is a bonus: a record with a type, a value, a mode, its source, a duration and an optional limiter. Two modules hold this, one below the other, and both sit below `battle` and `adventure`:

- `bonus` collects the bonuses that apply (`heroBonuses(state, heroId)`, `unitBonuses(state, battle, unitId)`, `creatureBonuses(creature)`), adds them up (`total`, `breakdown`) and ends timed ones (`tickRounds`, `expire`). It holds no rule of its own beyond stacking and limiters.
- `hero` builds on it: hero construction, skills, level-up, specialties, spell points, experience, artifacts and the army.

Rules never read a creature's base attack, defense, speed or hit points, or a hero's primary skills, directly: they ask for a total (`src/game/bonus/bypass.test.ts` checks this).

## Data flow

1. The player clicks or taps the map; `MapRenderer` recognises the gesture and reports the tile to the controller.
2. The controller sends a command: `dispatch(world, { type: "planRoute", heroId, target })`, then `{ type: "moveStep", heroId }` step by step.
3. `dispatch` validates the command, calls the module function (`stepHero`), counts it (`commandCount`), runs the session rules (`checkSession`: defeats, the townless countdown, the end of the game), refreshes the occupancy cache and returns `GameEvent[]` — or `{ ok: false, reason }` without changing anything. Once the game is over every command is refused with `"gameOver"`.
4. The controller syncs the scene (`heroMoved` → animation, `fogChanged`, `objectsChanged`) and passes the events to `presentEvents` (`app/presenters/index.ts`), which routes each event to its module's presenter (`app/presenters/adventure.ts`, `app/presenters/hero.ts`, `app/presenters/town.ts`, `app/presenters/magic.ts`, `app/presenters/session.ts`); the presenter shows toasts and dialogs with text from `src/i18n`.
5. A choice in a dialog becomes another command (`resolveChest`, `startBattle`, `quickBattle`, `chooseLevelUpSkill`).

A decision the game waits for is part of the state, never only of the shell: a level-up waits in `Hero.levelUps` until `chooseLevelUpSkill` resolves it, and `dispatch` refuses the hero's other commands and its owner's end of turn meanwhile (`"pendingChoice"`). The level-up dialog is opened by the hero presenter through `app/hero/heroController.ts` (its own store `useHeroUI`), which rebuilds the dialogs from the state after a new game or a load. The town screen is driven the same way by `app/town/townController.ts` (its store `useTown`: the open town, the dialog over it, the picked stack); its actions are commands sent through the game controller, and a refused command's reason is shown as text in the dialog. The spell book and spell targeting are driven by `app/magic/magicController.ts` (its store `useMagicUI`: the open book, the spell being aimed and its previewed hex or tile, the town jump's list); a battle cast is a battle action sent through the battle session, a map cast a `castAdventureSpell` command, and the first tap only previews through the core's pure queries (`validTargets`, `affectedUnits`, `adventureSpellCheck`).

Battles follow the same path: the battle lives in `GameState.battle`; `app/battle/session.ts` asks the player or `chooseAction` (AI) for an action and sends it as `{ type: "battleAction", action }`, then plays the battle events through `BATTLE_HANDLERS` (`app/presenters/battle.ts`); the command that ends the battle also applies the result to the map.

### Session and computer players

`app/session/sessionController.ts` starts a new game from the setup screen (`newGame` with the chosen size, players, difficulty and seed; random factions and heroes are resolved before the call), decides at each `playerTurnStarted` whether a computer run starts or the human's turn is focused, resumes after a load or a battle (battle screen, then the human's pending choices, then the next computer run), shows the summary when the game is over and returns to the main menu. `useUI.screen` (`menu`, `setup`, `game`, `summary`) picks what `App.tsx` shows; the interface always shows what the human player sees, also while a computer player moves.

Computer players use the same door as the human. The `ai` module reads a read-only `World` and returns one command per `nextAiCommand(world, playerId)` call, or `null` when the turn is done; no AI code mutates the real state. The root `aiStep(world, playerId)` dispatches one such command on the world it is given and says whether the run stops (end of turn, a battle with a human side, the end of the game, a refused command); `runAiTurn` is the tests' loop over `aiStep`. In the browser, `app/ai/aiDriver.ts` serializes the current real state and hands it to a Web Worker (`app/ai/aiWorker.ts`), which deserializes it, loops `aiStep` on that copy and posts each command; the main thread dispatches the posted commands on the real state in order, animating the moves the human can see. Without Worker support the driver runs the same loop on a copy in the main thread and yields to the event loop after every step. While a run is active the controller holds every other command and dispatches it after the run; the next run always starts from a fresh serialization of the real state, never from the stopped copy.

Saves: `app/saves.ts` keeps five slots and the autosave as records `{ text, meta }` in the IndexedDB database `realmforge`; `sessionController` writes the `auto` slot at the start of each of the human's days and opens the saves window (`ui/session/SavesDialog.tsx`). A load makes the saved state the game and goes on from the state alone (`resumeFromState`): a battle in progress, then the human's pending choices, then the computer players' run.

## Screen layouts and input

The same game runs on desktop and phones. Everything about it lives in the shell; the core never knows the screen.

- `src/ui/useLayoutWatcher.ts` listens to resize, orientation and pointer-type changes and calls `controller.setViewport()`. `src/app/layout.ts` picks the layout — `desktop`, `compact-landscape` (phone sideways) or `portrait` (phone upright) — and the input mode (`mouse` / `touch`). Both are stored in `useUI` and exposed as `.app[data-layout]` / `[data-input]` for CSS, and as `__game.layout` / `__game.inputMode` for debugging.
- `App.tsx` renders the desktop `SidePanel` or, on phones, `ui/mobile/ActionBar` + `ui/mobile/Drawer`; both are built from the parts in `ui/adventure/`. The battle panel has a compact variant and the log opens in a sheet.
- The controller tunes the renderer per layout: camera zoom range and default zoom, canvas pixel density (≤ 1.5 on phones), battlefield fit (thin margin, top-aligned in portrait).
- Pointer events on the canvas go through `render/gestures.ts` (`GestureTracker`, DOM-free and tested): tap = click, long-press or right click = info, drag = pan, pinch = zoom. In battle a finger tap previews and a confirming tap acts (`app/battle/touch.ts`); mouse clicks act at once.
- Browser services for phones live in `app/`: `haptics.ts` (Vibration API, a setting), `fullscreen.ts` (Fullscreen API). `public/manifest.webmanifest` makes the game installable (no service worker).

Every UI change is checked on desktop and mobile — see [Testing → Mobile verification](testing.md#mobile-verification).

## Core principles

- **No browser in `src/game`:** no React, PixiJS, DOM, `Math.random()`, `Date.now()`, `import.meta.env` (the shell passes flags such as `cheats` in through the state); the core runs in tests, workers and (later) servers.
- **One door:** every change is a JSON command through `dispatch`, so AI, replays and multiplayer can produce the same commands.
- **One serializable state:** saving is `serializeGame(state)`; a save of another version is refused as incompatible (`SaveFormatError`, listed in the saves window and deletable); `save.ts` keeps only its old 1→2 migration. Derived data lives in `World` and is never saved.
- **Determinism:** same seed and same command log → same state.
- **Data by id:** balance in `config.ts`, definitions in `content/`, words in `i18n/`, frames and colors in `render/sprites.ts`.
- **Render decides nothing:** it shows state and reports input.

## Why PixiJS without `@pixi/react`

The map has thousands of objects that change on game events, not on React renders. An imperative renderer is simpler and faster; React only owns the interface around the canvas.

## See Also

- [Game Rules](game-rules.md) — adding commands and events
- [Testing](testing.md) — how the core and the boundaries are tested
- [Assets](assets.md) — what the renderer draws
