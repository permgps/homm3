[← Getting Started](getting-started.md) · [Back to README](../README.md) · [Architecture →](architecture.md)

# Controls

The interface is in Russian; button names below are given in Russian with a translation.

## Main menu, new game and summary

The game opens on the main menu. Every control on these screens is a button at least 44 px high; a click, a tap or keyboard focus (`Tab`, then `Enter` or `Space`) works the same, and nothing needs hover.

| Screen | Action | Input |
|--------|--------|-------|
| Main menu | Resume the last autosave | «Продолжить» (Continue; shown only when an autosave exists) |
| Main menu | Set up a new game | «Новая игра» (New game) |
| Main menu | Load a saved game | «Загрузить» (Load) |
| Saves window | Save into a slot (`S`, system options «Сохранить») | Click or tap a slot row or its «Сохранить», confirm; a filled slot asks before it is replaced; the autosave row cannot be saved into; `Esc` or «Закрыть» closes |
| Saves window | Load a game (`L`, system options «Загрузить», main menu «Загрузить») | Click or tap an «Автосохранение» or slot row, or its «Загрузить»; with a game on the screen it asks to confirm |
| Saves window | Delete a save | «Удалить», confirm; a save of an earlier version is marked incompatible and offers only «Удалить» |
| Kingdom overview (`K`, panel or system button «Обзор королевства») | Heroes, towns, income | Tabs «Герои», «Города», «Доход»; tap a hero row to select the hero and show it on the map, tap a town row to open the town (hold it for the building names) |
| Main menu | Sound, vibration and the other options | «Настройки» (Settings); `Esc` also opens them, «Закрыть» closes |
| New game | Map size, number of players, difficulty | Click or tap a segment: «S · Малая» / «M · Средняя» / «L · Большая», «2» / «3» / «4», «Лёгкая» … «Невозможная» |
| New game | A player's colour | Click or tap the colour button: it moves to the next colour no other player uses |
| New game | A player's faction | Click or tap a segment of the row; «Случайная» (Random) is resolved when the game starts |
| New game | A player's starting hero | The hero button opens the list of the faction's heroes with portrait, class and specialty; pick one, or «Случайный» (Random); «Закрыть» closes. On an upright phone the list is a sheet at the bottom of the screen |
| New game | Map seed | Type a number, or «Случайный» for a new one |
| New game | Start / go back | «Начать» (Start) / «Назад» (Back) |
| Summary | After the last opponent or your last hero and town are gone | «В главное меню» (To main menu) or «Новая игра» |
| Map | Leave the current game | System options (`O`, `Esc`, or «Меню» on a phone) → «В главное меню» → confirm «В главное меню» or «Отмена» (Cancel) |

The first player row is always you; the other rows are computer players and no control changes that.

### Opponents' turns

After «Конец хода» the computer players move one after another. A banner «Ход соперника: …» shows whose turn it is, and their heroes' moves are animated where you can see them. Your input is held until your turn comes back: clicks and taps on the map, the panel's move and end-turn buttons and the hotkeys do nothing meanwhile; messages about what concerns you (a town you lost, a player out of the game, the new day and week) still appear, and a battle an opponent starts against you opens the battle screen for you to fight. Saving, loading and «В главное меню» are unavailable while an opponent moves or a battle is under way.

## Adventure map

| Action | Input |
|--------|-------|
| Plan a route | Left-click a tile |
| Move along the route | Left-click the same tile again, the «Идти» (Move) button, or `M` |
| Stop moving | Left-click while the hero walks |
| Meet another own hero | With a hero selected, left-click the other hero (route), then again (go); the exchange screen opens next to it. A hero no route reaches is selected instead |
| Exchange screen: move a stack or artifact | Click it, then a place at either hero (army cell, equipment slot, «В рюкзак»); «Разделить» splits the picked stack; right-click or hold for a card; «Закрыть» or `Esc` closes |
| Visit choice (arena, paying tree, witch hut, chest) | Click an option button; «Отказаться» (Decline) when the object allows it; no hotkey acts while it waits |
| Object info | Right-click (a visitable object shows «посещено» / «не посещено» for the selected hero) |
| Scroll | Arrow keys, drag with the mouse, or move the cursor to the map edge |
| Zoom | Mouse wheel |
| Next hero / center on hero | `H` / `Space` |
| End turn | `E` |
| Save / load a game | `S` / `L` open the saves window (also «Сохранить» / «Загрузить» in system options, and «Загрузить» in the main menu) |
| Toggle grid | `G` |
| Kingdom overview | `K`; tabs «Герои», «Города», «Доход»; a click on a hero row selects the hero and shows it on the map, a click on a town row opens the town; `Esc` or «Закрыть» closes |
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
| Meet another own hero | With a hero selected, tap the other hero (route), then tap it again (go); the exchange screen opens |
| Exchange screen | Tap a stack or artifact, then a place at either hero; «Разделить» for the picked stack; long-press for a card; in portrait the hero names switch whose equipment shows; «Закрыть» closes |
| Visit choice | Tap an option button, or «Отказаться» (Decline) when the object allows it |
| Object info | Long-press a tile (~0.5 s); a visitable object shows «посещено» / «не посещено» for the selected hero |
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
| Open the spell book (hero) | `C` — same as the «Колдовать» button |
| Retreat | `R` — same as the «Бежать» button: a confirmation («Бежать» / «Остаться»); the army stays on the field, the hero goes to the tavern |
| Surrender | «Сдаться — N» (N = the price in gold): a confirmation with the price and your treasury. Only against a hero; a disabled exit button shows its reason under it |
| Hero card | Click a hero beside the field or in the panel's hero row |
| Tactics phase | Click your stack, then a hex in the highlighted columns; «Тактика: начать бой» starts round 1 |
| War machines | First aid tent: click an ally (the status line shows the heal). Ballista: click an enemy. Catapult: click a wall, the gate or the tower (the status line shows the hit chance) |
| Cast a spell (hero) | «Колдовать» opens the spell book; choose a spell, then «Колдовать» (or click the selected card again). Click a highlighted hex to preview the affected units and the damage in the status line; click the same hex again to cast. A spell without a target is previewed at once and cast with the next click on the field. One hero cast per round |
| Cast a spell (creature) | «Колдовать (N)» for an acting creature that casts spells (N = casts left): choose its spell, then aim the same way |
| Leave spell targeting | «Отмена» or `Esc` |

The status line previews damage and expected kills; the right panel shows the log and turn queue.

### Battle by touch

| Action | Touch |
|--------|-------|
| Move / attack / shoot | Tap a hex to aim: it is highlighted and the status line shows the action and damage. Tap the same hex again to act. For a melee attack, the side is taken from where you tap inside the target hex; tapping another side re-aims |
| Unit info | Long-press a unit, tap the active-unit line or a unit in the turn queue |
| Wait / defend / auto-battle | «Ждать» / «Защита» / «Автобой» buttons (on a phone held upright they are in the «…» sheet) |
| Battle log | «Журнал» (Log) opens the full log (in the «…» sheet) |
| Open the spell book (`C`) | «Колдовать» button (the first button of the bar or column) |
| Retreat (`R`) | «Бежать» button → confirm with «Бежать» |
| Surrender | «Сдаться — N» (in the bar on a phone held upright, in the «…» sheet when held sideways) → confirm with «Сдаться» |
| Hero card | Tap or long-press a hero beside the field, or «Герой» in the «…» sheet |
| Tactics phase | Tap your stack, tap a hex in the highlighted columns to aim, tap it again to place; «Тактика: начать бой» starts round 1 |
| War machines | Tent: tap an ally to see the heal, tap again to heal. Ballista: tap an enemy to see the damage, tap again to shoot. Catapult: tap a wall, the gate or the tower to see the hit chance, tap again to throw |
| Cast a spell | «Колдовать» → choose a spell → «Колдовать» (or tap the selected card again) → tap a hex to aim (affected units are outlined, the status line shows the damage) → tap the same hex again to cast. «Колдовать (N)» does the same for an acting creature caster; «Отмена» leaves aiming |

On a phone held upright the battlefield is small; the game suggests turning the phone (the hint can be dismissed).

## Right-hand panel buttons

«Обзор королевства» (Kingdom overview), underground and quest log (not available yet), sleep/wake, move, spell book, adventure options (map and battle pace), system options (sound, vibration, fullscreen, save, load, new map, «В главное меню»). Settings persist between sessions. On phones the same commands live in the action bar («Книга» opens the spell book) and the adventure panel.

## Spell book and map spells

The spell book opens from the panel's spell-book button, the phone action bar («Книга»), the hero screen («Книга заклинаний») or, in battle, «Колдовать». Tabs choose a school («Воздух», «Земля», «Огонь», «Вода») or «Все»; «Бой / Карта» switches between battle and map spells. Tap (click) a card to select it; tap it again or press «Колдовать» to cast. Long-press (right-click) a card for the spell's description. Spells that cannot be cast here are dimmed with the reason written on the card. `Esc` closes the book.

On the map, the jump spell asks for a tile: tap a tile to check it (green — allowed, red — the status line says why), tap it again to jump; «Отмена» or `Esc` leaves. The town portal opens a list of your towns when your earth school allows a choice (tap a town, then «Перенестись»), otherwise it names the nearest town and asks to confirm. Other map spells are cast at once from the book.

In a town, the mage guild shows its spells by level; spells the visiting hero knows are marked, a tap or long-press opens a spell's description, and «Купить книгу» buys a spell book for a visiting hero who has none.

## See Also

- [Getting Started](getting-started.md) — install and debug helpers
- [Game Rules](game-rules.md) — how the mechanics are implemented
