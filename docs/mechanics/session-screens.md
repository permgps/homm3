# Session screens: layout study of the main menu, the new-game setup, the saves list, the end-of-game summary and the townless warning

> Roadmap stage 8 · T-80 · Layout study: the reference screens studied by function only, from the wiki's copy of the original manual and the wiki's pages on victory, loss and score; no image stored and no look copied · Research date: 2026-12-08

This study covers the screens of index row T-80 (*UI studied*): the main menu, the new-game setup, the end-of-game summary, the townless warning and the saves list. The study was written before the screens: the menu, the setup, the summary and the warning (`src/ui/menu/MainMenu.tsx`, `src/ui/session/NewGameScreen.tsx`, `src/ui/session/GameSummary.tsx`, `src/app/session/sessionController.ts`) and the saves list (`src/ui/session/SavesDialog.tsx`). The rules they show come from `difficulty.md` and `victory-loss.md`; the kingdom overview has its own study, `kingdom-overview.md`.

## Reference layout (by function)

The wiki has no pages of its own for these screens (`Main_menu`, `Kingdom_Overview`: no such pages). The functions below come from the original manual's interface section copied on the wiki ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), "Starting play", "Main menu", "Scenario selector", "Advanced options", "System options"), the [victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions) page and the [score](https://heroes.thelazy.net/index.php/Score) page. Only functions are recorded, in our words.

### 1. Main menu

- Shown after the opening animations; one column of large buttons, each chosen by a click ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), main menu).
- **Buttons**: new game (opens a second menu: single scenario, campaign, multiplayer, tutorial, back), load game (resume a saved game), high scores (the best scores of won games), credits, quit.
- The same game can also be left for the main menu from the in-game system options (below), which ends the current game.

### 2. New-game setup (scenario selector)

- **Areas**: the list of scenarios with a scroll bar and size filter buttons (small, medium, large, extra large, all); the selected map's description, its victory and loss conditions, its size and the number of total and human players; the enemy and ally display; the difficulty buttons; a button that shows the advanced options; begin and back ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), scenario selector). Map sizes are **36**, **72**, **108** and **144** tiles a side.
- **Difficulty**: five buttons; the setting controls the computer opponents' starting resources and intelligence ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual); [difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)); the chosen level's rating in percent is shown next to them.
- **Advanced options**, one row per player: a flag button (which person takes the seat), the player's name, whether the seat is human or computer, the starting town type, the starting hero and the starting bonus — each chosen with arrows on both sides of its picture, where the map allows a choice — and a handicap button; a slider sets the turn time limit of human players ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), advanced options). The chosen town type limits which heroes and bonuses are offered.

### 3. Save and load

- In a game the system options hold load game, save game, restart, main menu, quit and return to game; load ends the current game ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), system options). The main menu's load game resumes a saved game. The manual pages read do not describe the layout of the save and load lists themselves.

### 4. End of a game

- A won game plays a victory sequence, a lost one a defeat sequence ([victory and loss conditions](https://heroes.thelazy.net/index.php/Victory_and_Loss_Conditions), gallery). A won scenario then gets a score from the days played, the towns held, the grail and the defeat of every rival, times the difficulty multiplier, and a place in the high-score table, each score shown with a creature picture by its range ([score](https://heroes.thelazy.net/index.php/Score)).

### 5. Townless warning

- A player without a town has seven days to take one ([town](https://heroes.thelazy.net/index.php/Town)); the pages read do not describe how the warning is shown.

## Our design

Boundary: the functions — a menu of new game, continue, load and settings; a setup of map size, players, factions, starting heroes, difficulty and seed; a saves list; an end-of-game result; a warning with the days left — are taken as functions; no picture, frame, video, layout proportion, wording or name of the reference screens is copied. Our screens use the project's own panels, buttons and painted art, and our own Russian texts (`ru.menu`, `ru.setup`, `ru.summary`, `ru.saves`, `ru.difficulty`).

Common rules: every action by tap, no hover and no key needed (a hotkey always has a button); every button, cell and row tap target at least **44 × 44** CSS px; the screens respect the safe-area insets (`env(safe-area-inset-*)`); a part taller than its box scrolls inside (`overflow-y: auto`); no information only in a `title`. Layouts come from `src/app/layout.ts`: **desktop**, **compact-landscape** (phone on its side), **portrait** (phone upright).

### 1. Main menu (`src/ui/menu/MainMenu.tsx`)

- Shown at start-up instead of an automatic new map, and after «Главное меню» in a game. A title band with the game's own name, then one column of buttons: «Продолжить» (the autosave or the last loaded game; disabled when there is none), «Новая игра», «Загрузить» (the saves list in load mode), «Настройки» (the existing settings dialog's system page).
- **desktop**: a centred panel **360** px wide over a painted backdrop; buttons **56** px tall.
- **compact-landscape**: the title on the left third, the buttons in a column on the right; the column scrolls if the height is short.
- **portrait**: title on top, full-width buttons below (side margins **16** px), safe-area padding at top and bottom.

### 2. New-game setup (`src/ui/session/NewGameScreen.tsx`)

- **Sections**, in this order: map size (three toggles S / M / L); how much is met on the map (a scale of five stops with their names, the chosen one written above, one line under it; [map-generator](map-generator.md#density-of-the-map); not in the regions mode); players (2–4 rows); difficulty (five toggles, level 1 «нормальная» chosen by default); seed (a number field with a «Случайный» button that draws a new one); the buttons «Начать» and «Назад».
- **A player row**: a colour chip (tap: the next free colour), a faction picker (each faction and «Случайная»), a starting-hero picker (the faction's heroes and «Случайный»), and the seat kind. Row 1 is always the human player (it moves first each day, `victory-loss.md`); rows 2–4 are computer players. «Добавить соперника» adds a row (up to 4 players), a remove button on rows 3–4 takes one away (at least 2 players). Random choices are resolved by the shell before `newGame` is called.
- **desktop**: a dialog about **760** px wide: players on the left (rows **56** px), size, difficulty and seed on the right; «Начать» and «Назад» at the bottom right.
- **compact-landscape**: full screen, the same two columns; each column scrolls; «Начать» and «Назад» fixed at the bottom of the right column.
- **portrait**: full screen, one scrolling column in the section order; «Начать» and «Назад» in a bar fixed at the bottom above the safe area; a picker opens as a bottom sheet with one **48** px row per choice.

### 3. Saves list (`src/ui/session/SavesDialog.tsx`)

- Opened in save mode (from the in-game system menu) or load mode (main menu, system menu). Rows: the autosave (load only) and slots 1–5; each row shows the slot name, the game date (month, week, day), the map size and the human's faction, or «Пусто». Tapping a row saves into it (with a confirmation when it is not empty) or loads it. A save from an older version shows a plain «несовместимо» label and only a delete button; any filled slot has a delete button with a confirmation.
- **desktop**: a dialog **520** px wide, rows **64** px.
- **compact-landscape** and **portrait**: full screen, a header with the title and a close button, rows scroll; the delete button is a separate **44** px button at the row's end.

### 4. End-of-game summary (`src/ui/session/GameSummary.tsx`)

- Opened on `gameOver`. A headline «Победа» or «Поражение» (the human's side; when no human plays, the winner's colour), the winner's colour, the day the game ended (month, week, day), and a short table per player: colour, faction, towns and heroes at the end, the day it was defeated. Buttons «Новая игра» and «Главное меню». No score and no high-score table (`victory-loss.md`).
- **desktop**: a modal **560** px wide over the dimmed map.
- **compact-landscape** and **portrait**: full screen; the table scrolls; the two buttons fixed at the bottom.

### 5. Townless warning

- For the human only, at the loss of the last town and at each day start while the countdown runs: the existing event dialog (`showDialog`) with the title «Нет ни одного города» and a text naming the days left, and one button «Понятно». The days left also show as a small badge next to the date in the resource bar while the countdown runs.
- **desktop**: the standard dialog. **compact-landscape** and **portrait**: the standard dialog's phone form (full width, button **48** px tall).
