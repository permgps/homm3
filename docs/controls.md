[← Getting Started](getting-started.md) · [Back to README](../README.md) · [Architecture →](architecture.md)

# Controls

The interface is in Russian; button names below are given in Russian with a translation.

## Adventure map

| Action | Input |
|--------|-------|
| Plan a route | Left-click a tile |
| Move along the route | Left-click the same tile again, the «Идти» (Move) button, or `M` |
| Stop moving | Left-click while the hero walks |
| Object info | Right-click |
| Scroll | Arrow keys, drag with the mouse, or move the cursor to the map edge |
| Zoom | Mouse wheel |
| Next hero / center on hero | `H` / `Space` |
| End turn | `E` |
| Quick save / load | `S` / `L` |
| Toggle grid | `G` |
| Kingdom overview | `K` |
| Sleep / wake hero | `Z` |
| Adventure options / system options | `A` / `O` (or `Esc` when no dialog is open) |
| Dialog: primary button / cancel | `Enter` / `Esc` |
| Hero screen | Click the selected hero in the list, or «Герой» in the hero panel; `Esc` closes it (a card or dialog on top first) |
| Hero screen: move a stack or artifact | Click it, then click the destination (empty cell: move; same creature: merge; other: swap; slot: equip; «Убрать в рюкзак»: unequip) |
| Hero screen: information card | Right-click, or hold the button down ~0.5 s |
| Town screen | Enter your own town with a hero, or click its tiles on the map, or click a town of the list twice (first click selects, second opens); the kingdom overview opens a town by a click on its row |
| Town screen: functions | Click a building in the panorama, or a quick button («Строительство», «Найм», «Рынок», «Таверна», «Гильдия магов», «Кузница»); «Выйти» or `Esc` leaves (a card or dialog on top first); other hotkeys are blocked while it is open |
| Town: building or creature information | Right-click, or hold ~0.5 s |
| Town: move a stack | Click the stack, then a slot of either row (empty: move, same creature: merge, other: swap); click the picked stack again for its card with «Улучшить» and «Разделить»; «Поменять героев» swaps the two heroes |

Hotkeys use physical keys, so they work in any keyboard layout (Russian included).

## Touch (phones and tablets)

The game picks a layout from the screen size (`src/app/layout.ts`):

- **Phone held sideways** (`compact-landscape`): map, a vertical button rail on the right, a slide-over adventure panel, resources in a strip at the top.
- **Phone held upright** (`portrait`): map, a button bar at the bottom, the adventure panel as a bottom sheet, resources at the top.
- **Tablet** (`desktop` layout with touch): the desktop panel with touch gestures.

| Action | Touch |
|--------|-------|
| Plan a route | Tap a tile (the status line shows what it is and how many days it takes) |
| Move along the route | Tap the same tile again, or «Идти» (Move) |
| Stop moving | Tap while the hero walks |
| Object info | Long-press a tile (~0.5 s) |
| Scroll / zoom | Drag with one finger / pinch with two fingers (two-finger drag also scrolls) |
| Center on hero | Tap the hero's portrait in the panel (or `Space`) |
| Hero screen | Tap the selected hero in the list, or «Герой» in the panel; «Закрыть» closes it; tabs «Герой», «Артефакты», «Армия» |
| Hero screen: move a stack or artifact | Tap it, then tap the destination; tap the picked one again to cancel |
| Hero screen: information card (value sources, artifact, stack) | Long-press (~0.5 s) or tap a value cell; «Понятно» closes the card |
| Split a stack | Tap the stack, «Разделить», set the count with the slider or − / +, confirm |
| Town screen | Tap the town on the map (or enter it with a hero); in the town list tap a town twice (first tap selects, second opens), or tap its row in the kingdom overview; «Выйти» leaves |
| Town: functions | Quick buttons («Строительство», «Найм», «Рынок», «Таверна», «Гильдия магов», «Кузница», on a sideways phone also «Армия»); on an upright phone the panorama is a reduced strip, the buttons and lists are the main path; a tap on a building opens its function, a long-press its information card |
| Town: build | «Строительство», tap a cell (state: built / can build / not enough resources / missing requirements / already built today), «Построить» |
| Town: recruit, trade, hire, buy | «Найм» / «Рынок» / «Таверна» / «Кузница»; amounts by the slider, − / + and «Макс» |
| Town: move a stack, swap heroes, upgrade | Tap the stack, tap the destination slot; tap the picked stack again for the card («Улучшить» asks to confirm, «Разделить»); «Поменять героев»; a tap on a hero portrait opens its hero screen |
| Dismiss a hero | «Уволить» in the «Армия» tab, then confirm |
| Adventure panel (minimap, heroes, towns, commands, hero) | «Панель» (Panel); close with a tap outside, a swipe on its header or ✕ |
| Next hero / end turn / system options | «Герой» / «Конец хода» / «Меню» in the action bar |
| Kingdom, sleep, adventure and system options | Labelled buttons in the panel |
| Stack info / resource income | Tap an army slot / a resource |
| Fullscreen | «Экран» (Screen) in the action bar or system options; on iPhone add the game to the home screen instead |

Short vibrations accompany a long-press, a refused action and the battle result; turn them off in system options («Вибрация при касаниях»). The game can be installed as a web app (browser menu → Install, or Share → Add to Home Screen on iPhone); it then starts fullscreen.

### Route display

- Green arrows: the part reachable today; orange: following days.
- Target marker: cross = move, ring = visit, red cross = attack.
- The status line under the cursor (or for the last tapped tile) shows what the tile is and how many days it takes to reach.

### Encounters

Entering a monster's zone of control or attacking it opens a choice: «В бой» (Fight), «Быстрый бой» (Quick battle: AI plays both sides, no battle screen), or «Отступить» (Retreat).

## Battle

| Action | Input |
|--------|-------|
| Move / attack / shoot | Left-click; the attack side follows the cursor position on the target hex |
| Unit info | Right-click |
| Wait (act at the end of the round) | `W` |
| Defend (+30% defense until the unit's next turn) | `D` |
| Toggle auto-battle | `A` |

The status line previews damage and expected kills; the right panel shows the log and turn queue.

### Battle by touch

| Action | Touch |
|--------|-------|
| Move / attack / shoot | Tap a hex to aim: it is highlighted and the status line shows the action and damage. Tap the same hex again to act. For a melee attack, the side is taken from where you tap inside the target hex; tapping another side re-aims |
| Unit info | Long-press a unit, tap the active-unit line or a unit in the turn queue |
| Wait / defend / auto-battle | «Ждать» / «Защита» / «Автобой» buttons |
| Battle log | «Журнал» (Log) opens the full log |

On a phone held upright the battlefield is small; the game suggests turning the phone (the hint can be dismissed).

## Right-hand panel buttons

«Обзор королевства» (Kingdom overview), underground, quest log and spellbook (not available yet), sleep/wake, move, adventure options (map and battle pace), system options (sound, vibration, fullscreen, save, load, new map). Settings persist between sessions. On phones the same commands live in the action bar and the adventure panel.

## See Also

- [Getting Started](getting-started.md) — install and debug helpers
- [Game Rules](game-rules.md) — how the mechanics are implemented
