[← Getting Started](getting-started.md) · [Back to README](../README.md) · [Architecture →](architecture.md)

# Controls

The interface is in Russian; button names below are given in Russian with a translation. Every action has a mouse path, a touch path and, where one exists, a hotkey; no action needs hover or the keyboard. On a touched screen every button and tap target is at least 44 px, in every layout; a click, a tap or keyboard focus (`Tab`, then `Enter` or `Space`) works the same on a button.

On a phone and under a finger a list, a card or a window that goes on below its lower edge shows the sign «▾» there; it scrolls, and the sign goes at the end.

## Hotkeys

Hotkeys use physical keys, so they work in any keyboard layout (Russian included). A modal screen (town, hero, exchange, spell book, visit choice, level-up, saves) blocks every hotkey except its own `Esc`, and while a computer player's turn is played the map and battle hotkeys do nothing (`S` answers that the turn has to end first). The message windows at the start of your turn block them too and close with `Enter` or `Esc`. Each hotkey has the visible button or touch path in the last column.

| Key | Where | What it does | Button or touch path |
|-----|-------|--------------|----------------------|
| `E` | Map | End turn | «Конец хода» (End turn) in the panel; «Конец хода» in the phone action bar |
| `H` | Map | Next hero; when none of your heroes is on the map, shows your town | «След. герой» (Next hero) in the panel; «Герой» in the phone action bar |
| `Space` | Map | Center the map on the selected hero; when none of your heroes is on the map (away on an errand, held captive), on your capital or first town | Click or tap the selected hero's portrait in the panel; without a hero «След. герой» |
| `M` | Map | Move along the planned route | «Идти» (Move); click or tap the target tile again |
| `K` | Map | Kingdom overview | «Обзор королевства» in the panel or the phone panel |
| `Z` | Map | Sleep / wake the hero | «Спать / разбудить» in the panel or the phone panel |
| `A` | Map | Adventure options | «Параметры приключения» in the panel or the phone panel |
| `O` | Map | System options | «Системные параметры» in the panel; «Меню» in the phone action bar |
| `G` | Map | Toggle the grid | Checkbox «Показывать сетку» in the adventure options |
| `S` | Map, battle | Saves window, save mode; in a battle on your move | «Сохранить» in the system options; in a battle by touch «Сохранить» in the «…» sheet (on a tablet in the panel) |
| `L` | Map | Saves window, load mode | «Загрузить» in the system options and in the main menu |
| Arrow keys | Map | Scroll | Drag with the mouse or one finger; the cursor at the map edge |
| `Esc` | Map, no dialog open | System options; closes the phone panel first | «Системные параметры» / «Меню» |
| `Esc` | Any window or card | Close it (a card or dialog on top first); the last button of a dialog, and in the window of the last hero lost «Продолжить» while the game goes on | «Закрыть», «Выйти», «Отмена» or the dialog's last button |
| `Enter` | Dialog | The dialog's primary button | The primary button of the dialog |
| `W` | Battle | Wait | «Ждать» |
| `D` | Battle | Defend | «Защита» |
| `A` | Battle | Toggle auto-battle | «Автобой» |
| `C` | Battle | Open the spell book | «Колдовать» |
| `R` | Battle | Retreat, with a confirmation | «Бежать» |
| `1`, `2`, `3`, … | Battle, for a stack with more than one kind of strike | Choose what to strike with, in the order of the buttons | The row «Чем бить» |
| `Esc` | Battle, no window open | Takes back one thing a press: an aim made by touch, the chosen kind of strike, then opens the system options | «Отмена»; the row «Чем бить»; «…» |

## Main menu

The game opens on the main menu.

| Action | Input |
|--------|-------|
| Resume the last autosave | «Продолжить» (Continue; shown only when an autosave exists) |
| Set up a new game | «Новая игра» (New game) |
| Load a saved game | «Загрузить» (Load) |
| Sound, vibration and the other options | «Настройки» (Settings); `Esc` also opens them, «Закрыть» closes |
| Leave the current game | System options (`O`, `Esc`, or «Меню» on a phone) → «В главное меню» → confirm «В главное меню» or «Отмена» (Cancel) |

## New game

| Action | Input |
|--------|-------|
| Map size, number of players, difficulty | Click or tap a segment: «S · Малая» / «M · Средняя» / «L · Большая», «2» / «3» / «4», «Лёгкая» … «Невозможная» |
| How much is met on the map («Частота объектов на карте») | Click or tap one of the five stops of the scale or its name, «Очень редко» … «Очень часто», or move along it with the arrow keys; the chosen one is written above the scale. The screen opens with the level of the last game. Not in «Война земель» |
| A player's colour | Click or tap the colour button: it moves to the next colour no other player uses |
| A player's faction | Click or tap a segment of the row; «Случайная» (Random) is resolved when the game starts |
| A player's starting hero | The hero button opens the list of the faction's heroes with portrait, class and specialty; pick one, or «Случайный» (Random); «Закрыть» closes. On an upright phone the list is a sheet at the bottom of the screen |
| Challenge («Испытание») | Click or tap one of the five goals; the line under the row explains the chosen one |
| Time limit («Срок») | «Без срока» or the number of days of the chosen map size; the line under explains it |
| Map seed | Type a number, or «Случайный» for a new one |
| Start / go back | «Начать» (Start) / «Назад» (Back) |

The first player row is always you; the other rows are computer players and no control changes that.

In the row «Режим» choose «Обычная партия» or «Война земель · пробный режим». The regions mode has two player rows (yours and the computer's), its own two goals («Все области», «Земли короны»), the difficulty and the seed; it has no map size, player count or time limit.

## The war of lands

| Action | Input |
|--------|-------|
| See a region | Click or tap it on the map: its card opens (beside the map on a computer, over it on a phone); «Закрыть» or `Esc` closes it |
| Open your town | «Открыть город» in the card of your region |
| Move a hero (gathering) | In the card of another region of yours, «Перевести сюда» beside the hero |
| Exchange between two heroes of a region (gathering) | «Обмен между героями» in the card of the region, or under the garrison rows of its town |
| Open a hero | «Герой» in the card of the region it stands in, or the hero's row in the kingdom overview (which opens its region) |
| End the gathering | «В поход» |
| Attack (campaign) | In the card of a neighbouring region, «Напасть» (on the battle screen) or «Быстрый бой» beside a hero that has not attacked; the card says the defenders' strength against it |
| End the turn | «Конец хода» (`E`) |
| Kingdom overview, system options | «Обзор королевства» («Обзор» on a phone, `K`) and the gear button (`O`, `Esc`) |
| News of the regions | A window at the start of your turn, or at once after an attack that needed no battle; «Понятно», `Enter` or `Esc` closes it |

A button the rules refuse stays on the screen with the reason under it; after the gathering that holds for building, hiring, the market, the tavern, the smith, the guild and the stacks and artifacts of a hero as well, and a tap on a stack of a town opens its card. Beside the turn a short piece of the thick line says what it means on the map: «Прохода нет». The keys of the walked map (`H`, `M`, `Z`, `G`, `Space`) do nothing in this mode. «Новая партия» in the system options starts another game of regions with the same seats, factions and goal; a hero chosen on the new-game screen stays, and one left to «Случайный» is drawn anew for every game, also after a save and a load. On the hero screen the game answers a move the campaign refuses with a short message that says so: «Сбор окончен: это можно сделать в следующем ходу».

## Game summary

A finished game that is loaded opens its summary again. The summary names the goal and how the game ended (conquest, the goal reached, the time limit, defeat) and, for a won game, the score, the medal and the previous best of this goal and map size. The short messages of the last day go when it opens; a message that comes later stands above its buttons and covers nothing.

| Action | Input |
|--------|-------|
| After the game has ended | «В главное меню» (To main menu) or «Новая игра» |
| Your last hero on the map is beaten in your own turn, but a town of yours or a hero away on an errand is left | A dialog says what is left: «Продолжить» (Continue) plays on, «Новая карта» (New map) starts a new game |
| Townless warning (no town: seven days to take one) | A dialog with one confirming button; `Enter` or `Esc` closes it |

### Opponents' turns

After «Конец хода» the computer players move one after another. A banner «Ход соперника: …» shows whose turn it is, and their heroes' moves are animated where you can see them. Your input is held until your turn comes back: clicks and taps on the map, the panel's move and end-turn buttons and the hotkeys do nothing meanwhile; messages about what concerns you (a town you lost, a player out of the game, the new day and week) still appear, and a battle an opponent starts against you opens the battle screen for you to fight. Saving, loading and «В главное меню» are unavailable while an opponent moves; loading, «Новая карта» and «В главное меню» also while a battle is under way. A battle can be saved on your move, one that an opponent started too (see [Saves](#saves)).

## Saves

| Action | Input |
|--------|-------|
| Save into a slot (`S`, system options «Сохранить») | Click or tap a slot row or its «Сохранить», confirm; a filled slot asks before it is replaced; the autosave row cannot be saved into; `Esc` or «Закрыть» closes |
| Save in the middle of a battle | On your move, the placing of stacks included: `S`, `Esc` and «Сохранить» in the system options, or by touch «Сохранить» in the «…» sheet (on a tablet in the panel). The window lies over the battle; a spell, a strike or a stack for the banner that was being chosen is put down. While a blow is played, the enemy acts or «Автобой» is on, a short message says when saving is possible; after the last blow that is when the window of the result has been closed. The loaded game opens the same battle at the same move |
| Load a game (`L`, system options «Загрузить», main menu «Загрузить») | Click or tap an «Автосохранение» or slot row, or its «Загрузить»; with a game on the screen it asks to confirm |
| Delete a save | «Удалить», confirm; a save of version 10 or 11 loads like a present one; a save of versions 1–9 is marked incompatible and offers only «Удалить» |

## Errands

| Action | Input |
|--------|-------|
| Read about a hero on offer | In the section «Герои» of the tavern, click or tap its card (a long press or a right click does the same) |
| See the board | In the tavern of a town: the section «Поручения»; on a phone the tab «Поручения» |
| Send a hero | On an errand's card, click or tap the hero standing in the town (the button shows the chance), then «Отправить» in the confirmation; «Отмена» or `Esc` leaves the hero in town |
| Hire a hero offered for nothing | Section «Герои» of the tavern, «Нанять · Бесплатно» |
| A hero away, in the list on the map | Click or tap its marked portrait (once): the hero's screen opens read-only and the map does not move |
| A hero's screen, read-only | Tap or click a value, artifact or stack for its card; «Закрыть» or `Esc` closes |
| Heroes back from errands | A window «Вернулись с поручений» at the start of your turn lists all who came back that day; drag or scroll the list; «Понятно», `Enter` or `Esc` closes it, and a level-up or a title that waited is offered at once |

## Goal and time limit

| Action | Input |
|--------|-------|
| See the goal, the progress and the days left | Computer and tablet: the panel in the map's upper left corner; click or tap it and the rule of the goal opens in its place. Phone: the button «Цель» in that corner pulls the panel out; a press on the button again closes it. «Закрыть» or a press outside closes it everywhere. The count and the days come first, the rule after them |
| The same in the overview | It stands above the tabs of the kingdom overview |
| Days are running out | A window at the start of the day 14, 7 and 1 days before the limit; «Понятно», `Enter` or `Esc` closes it |

## Kingdom overview

| Action | Input |
|--------|-------|
| Open (`K`, panel or system button «Обзор королевства») | Tabs «Герои», «Города», «Доход» |
| Heroes tab | Click or tap a hero row to select the hero and show it on the map |
| Heroes away (Heroes tab) | After the heroes stand the rows «На поручении» with the days left or «ждёт у ворот»; click or tap one to open the hero's screen, read-only; the map does not move |
| Towns tab | Each town is a card: click or tap its upper part to open the town (hold it for the building names), «Герой в гарнизоне» or «Герой в гостях» to open that hero's screen; the garrison's stacks are shown only |
| Captives (Heroes tab) | After the heroes stand «Пленник у вас» and «В плену у соперника» rows; click or tap one for its card with the actions of the tavern's captives; «Закрыть», `Esc` or a press outside closes the card |
| Close | `Esc`, `Enter` or «Закрыть» |

## Adventure map

| Action | Input |
|--------|-------|
| Plan a route | Left-click a tile |
| Move along the route | Left-click the same tile again, the «Идти» (Move) button, or `M` |
| Stop moving | Press any mouse button anywhere in the window while the hero walks: it stops after the step under way. The press does nothing else, nor do quick clicks right after it (less than 0.4 s apart). The route stays: «Идти», `M` or a click on the target goes on |
| Meet another own hero | With a hero selected, left-click the other hero (route), then again (go); the hero exchange screen opens next to it. A hero no route reaches is selected instead |
| Object info | Right-click (a visitable object shows «посещено» / «не посещено» for the selected hero) |
| Scroll | Arrow keys, drag with the mouse, or move the cursor to the map edge |
| Zoom | Mouse wheel |
| Next hero / center on hero | `H` / `Space` |
| End turn | `E` |
| Save / load a game | `S` / `L` open the saves window (also «Сохранить» / «Загрузить» in system options, and «Загрузить» in the main menu) |
| Toggle grid | `G` |
| Kingdom overview | `K` |
| Sleep / wake hero | `Z` |
| Adventure options / system options | `A` / `O` (or `Esc` when no dialog is open) |
| Dialog: primary button / cancel | `Enter` / `Esc` |
| Cast a map spell | The spell book (see «Adventure spells») |

## Hero screen

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | Click a hero of the list twice (the first click selects it and centres the map on it, the second opens the screen; after another hero or a town was chosen the next click is a first one again), or «Герой» in the hero panel | Tap a hero in the list twice (first: select and centre, second: open; the same rule after another choice), or «Герой» in the panel |
| Close | `Esc` (a card or dialog on top first) or «Закрыть» | «Закрыть»; tabs «Герой», «Артефакты», «Армия» |
| Move a stack or artifact | Click it, then click the destination (empty cell: move; same creature: merge; other: swap; slot: equip; «Убрать в рюкзак»: unequip) | Tap it, then tap the destination; tap the picked one again to cancel |
| What the hero's titles give | Click the class line or the titles under it | Tap them |
| Information card (value sources, artifact, stack) | Right-click, or hold the button down ~0.5 s | Long-press (~0.5 s) or tap a value cell; «Понятно» closes the card |
| A stack's level | The number on its picture is its level, I, II or III beside it its stage; its card tells what the level gives and how much experience the next one needs | The same: the card opens by a long press |
| Split a stack (split dialog) | «Разделить» for the picked stack, set the count, confirm | Tap the stack, «Разделить», set the count with the slider or − / +, confirm |
| Dismiss a hero (confirmation) | «Уволить» in the army view, then confirm | «Уволить» in the «Армия» tab, then confirm |
| Take a combination artifact apart | Pick the assembled artifact, «Разобрать»; its parts go to the backpack | Tap the artifact, «Разобрать» |
| Open the spell book | «Книга заклинаний» | «Книга заклинаний» |
| Who a hero is bonded to | The line «Связи» in the header of the screen: click a portrait | Tap a portrait in the line «Связи» of the tab «Герой»; «Понятно» closes the card |

## Level-up

A dialog opens for every pending level; it cannot be closed without a choice and no hotkey acts while it is open. During a battle, a loaded one too, it waits for the return to the map. Click or tap a skill card to take that skill; where only one choice is left, «Продолжить путь» (Continue) confirms. At levels 5 and 10 a second step follows: two titles side by side, each with what it gives; click or tap one to take it for good. A hero of a loaded game that is still owed a title is asked right after the load. Touch and mouse work the same.

## Merging stacks of different levels

A hire, a move, an exchange, a stack that joins or a hero's entry into the garrison may merge stacks so that one loses an increase of its level or is no longer ready for its next stage: experience is shared by all creatures of the new stack. Such an action first opens the window «Отряд потеряет опыт» with «отряд, ур. 10 → 5» for every stack that loses. «Объединить» (`Enter`) goes on; «Отмена» (`Esc`) leaves everything as it was. A level that costs neither is not asked about. The window works by click and by tap.

## Hero exchange

Two own heroes standing next to each other: select one, click or tap the other (route), click or tap it again (go); the exchange screen opens.

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Move a stack or artifact | Click it, then a place at either hero (army cell, equipment slot, «В рюкзак») | Tap a stack or artifact, then a place at either hero |
| Split a stack | «Разделить» for the picked stack | «Разделить» for the picked stack |
| Card | Right-click or hold | Long-press |
| Give away a hero's last stack | The last stack of a hero does not go whole: «Последний отряд героя: хотя бы одно существо должно остаться с ним» comes as a short message. «Разделить» it first and give a part, or swap it | The same |
| Switch whose equipment shows | Both heroes are visible | In portrait the hero names switch it |
| Close | `Esc` (a card or split dialog first) or «Закрыть» | «Закрыть» |

## Neutral encounter

Entering a monster's zone of control or attacking it opens a choice: «В бой» (Fight), «Быстрый бой» (Quick battle: AI plays both sides, no battle screen), or «Отступить» (Retreat). A stack that wants to join offers «Принять» (Accept) or «Отказаться» (Decline), or for gold «Заплатить N» (Pay N) or «Отказаться»; one that leaves offers «Отпустить» (Let go) or «В бой». The dialog's primary button answers on `Enter`, and its last button on `Esc`; by touch every answer is a button. Stepping onto a guarded mine opens the same choice with its guard.

The card of a wandering stack (right-click, or hold the button or a finger ~0.5 s) shows its size, the threat to the selected hero and whether a victory brings the hero's stacks experience. The card of a mine that is not yours says when it is guarded.

At the start of a week a window says that new monsters have come to the map; «Продолжить», `Enter` or `Esc` closes it.

## Visit choice

| Action | Input |
|--------|-------|
| Answer an object's choice (arena, paying tree, witch hut, chest) | Click or tap an option button; «Отказаться» (Decline) when the object allows it; no hotkey acts while it waits |
| Object information card | Right-click on the map, or long-press a tile; it shows whether the selected hero has visited |

## Town screen

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | Enter your own town with a hero, click its tiles on the map, click a town of the list twice (first selects it and centres the map on it, second opens; after a hero or another town was chosen the next click is a first one again), or click the upper part of its card in the kingdom overview | Tap the town on the map (or enter it with a hero); tap a town in the list twice (the same rule), or tap the upper part of its card in the kingdom overview |
| Functions | Click a building in the panorama, or a quick button («Строительство», «Найм», «Рынок», «Таверна», «Гильдия магов», «Кузница») | The quick buttons (on a sideways phone also «Армия»); on an upright phone the panorama is a reduced strip and the buttons and lists are the main path; a tap on a building opens its function |
| Building name | The panorama has no labels: hover a building and its name shows in the hint line under the army rows, for a dwelling with the level of its creatures and its upgrade | Long-press the building (its card carries the name and that line) |
| Information | Right-click, or hold ~0.5 s, a building or a creature | Long-press a building or a creature |
| Leave | «Выйти» or `Esc` (a card or dialog on top first); other hotkeys are blocked while the screen is open | «Выйти» |

## Construction

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Строительство», or the town hall in the panorama | the same |
| Read the screen | «Существа»: a row per creature level with the dwelling and its upgrades «Жилище → I → II → III». «Город»: the other buildings by groups. Each building shows an icon and a word (built, can be built, not enough resources, requirements not met, already built today; in «Война земель» already built this week, and not in this phase), its price while it may be ordered and, on an upgrade, how many of your stacks wait for it | Scroll with a finger |
| Go to what can be built | «Можно построить: N», again for the next one | the same |
| Open the card of a building | Click or hold a building; on return the list is where it was | Tap or long-press |
| Build | «Построить» in the card (one building per day, per turn in «Война земель») | «Построить» |
| Back | `Esc` or «Закрыть» | «Закрыть» |

## Recruitment

Also used by external dwellings on the map: stepping on a captured dwelling opens the same dialog.

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Найм», or a dwelling building | «Найм» |
| Choose a creature and an amount | Click a creature; slider, − / + and «Макс» | Tap a creature; slider, − / + and «Макс» |
| Choose who gets them | «В гарнизон» or «Герою» (the visiting hero) | The same buttons |
| Hire | «Нанять» | «Нанять» |
| Close | `Esc` (a card first) or «Назад» | «Назад» |

## Marketplace

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Рынок» | «Рынок» |
| Trade | Click a resource on the left (give) and one on the right (take); the rate is shown; set the lots by slider, − / + and «Макс»; «Обменять» | Tap the same; amounts by slider, − / + and «Макс» |

## Tavern

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Таверна» | «Таверна» |
| Hire a hero | Click a hero for the card (level, characteristics, skills), «Нанять за N» («Нанять · Бесплатно» for a hero offered for nothing) | Tap a hero, «Нанять за N» |
| Captives | The section «Пленники», the last one, under «Поручения» | The tab «Пленники» |
| Take a captive into service | «Взять на службу за N», confirm; a button that is off says why under it | The same |
| Release a captive | «Отпустить», confirm | The same |
| Forbid or allow a ransom | The switch «Выкуп разрешён» | The same |
| Ransom an own captured hero | «Выкупить за N» (also in the kingdom overview, where it names the town the hero comes to) | The same |

## Captivity messages

What happened to captives since the end of your last turn (a capture, a ransom, a release, an escape, a service, a captive ready to serve) is listed in one window at the start of your turn: click or tap «Понятно», or press `Enter` or `Esc`.

## Scenes of bonded heroes

Two bonded heroes say a line each before a battle between them, and when they are first together in a town at a day start. The window opens before the battle, or at the start of your turn after the captivity messages and the returns, and «Дальше», `Enter` or `Esc` closes it: one click or tap. A quick battle is not interrupted: its result window tells the two lines.

## Mage guild

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Гильдия магов»: spells by level; the visiting hero's known spells are marked | «Гильдия магов» |
| Spell description | Right-click a spell | Tap or long-press a spell |
| Buy a spell book | «Купить книгу» for a visiting hero who has none | «Купить книгу» |

## Blacksmith

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open | «Кузница» | «Кузница» |
| Buy a war machine | Click a machine, «Купить» (the visiting hero keeps it in its slot) | Tap a machine, «Купить» |

## Garrison

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Move a stack | Click the stack, then a slot of either row (empty: move, same creature: merge, other: swap) | Tap the stack, then the destination slot |
| Take a stack too heavy for the hero | The same clicks open «Сколько передать»: slider, − / + set to the most that fits, then «Передать» or «Отмена» (`Esc`) | The same taps; slider, − / + and «Передать» |
| Fetch those who stayed («Остаются в гарнизоне», the row between the two) | Click the stack, then a slot of either hero; nothing is put into this row | Tap the stack, then a slot of either hero |
| Give away a hero's last stack | The last stack of a hero does not go whole: «Последний отряд героя: хотя бы одно существо должно остаться с ним» stands under the rows. «Разделить» it first and give a part, or swap it | The same |
| Swap the garrison hero and the visiting hero | «Поменять героев» | «Поменять героев» |
| Open a hero's screen | Click the hero portrait | Tap the hero portrait |
| Split a stack | Click the picked stack again, «Разделить» | Tap the picked stack again, «Разделить» |

## Advancement and replenishment of a stack

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open the window | In a town, click the picked stack again; on the hero screen of a hero standing in your town, pick the stack and press «Развитие» | Tap the same places |
| Change between the two parts (an advanced stack) | «Развитие», «Пополнение» | The same buttons |
| Read what a direction gives | Each card names the creature, its numbers with ▲ or ▼, the new trait, the price in gold and the weight of the stack before and after; a button that is off says why | The same cards |
| Open the card of an offered creature | Click the head of its card | Tap or long-press the head |
| Advance | «Развить» on the card of a direction, then confirm; with too little Authority «Развить N из M» sends that part into a free place | The same buttons |
| Choose where recruits come from | Click the stock or a stack | Tap the stock or a stack |
| Choose their number | Slider, − / +; the new level and the price of that number stand beside «Пополнить» | Slider, − / +; the same |
| Replenish | «Пополнить» | «Пополнить» |
| Open the tree of the line | «Дерево линии» in the window or on the card of any stack of a line (map, hero screen, kingdom overview, town, battle) | The same button; the card of a stack opens as usual: tap, or long-press where a tap picks the stack |
| Close | «Закрыть» or `Esc` | «Закрыть» |

A stack ready to advance carries «▲», and a line «▲ можно развить» names it in a town, on the hero screen, on the exchange screen and in the kingdom overview.

## Authority

The hero screen, the exchange screen, the rows of a town and the advancement window show «Власть X из Y». Pick a stack (click or tap): the line says what a transfer would leave, and each stack it could swap with carries the resulting weight («✕»: past the limit). Nothing has to be hovered or confirmed to see it.

## Spell book

The spell book opens from the panel's spell-book button, the phone action bar («Книга»), the hero screen («Книга заклинаний») or, in battle, «Колдовать».

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Choose a school | Tabs «Воздух», «Земля», «Огонь», «Вода» or «Все» | Same tabs |
| Battle or map spells | «Бой / Карта» switch | Same switch |
| Select / cast | Click a card to select; click it again or «Колдовать» to cast | Tap a card to select; tap it again or «Колдовать» |
| Description | Right-click a card | Long-press a card |
| Dimmed spells | They cannot be cast here; the reason is written on the card | Same |
| Close | `Esc` (an open card first) | «Закрыть» |

## Adventure spells

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Spells without a target | Cast at once from the spell book | Same |
| Targeting (the jump spell) | Click a tile to check it (green: allowed; red: the status line says why), click it again to cast | Tap a tile to check, tap it again to cast |
| Leave targeting | «Отмена» or `Esc` | «Отмена» |
| Town Portal | A list of your towns opens when your earth school allows a choice (click a town, then «Перенестись»); otherwise the nearest town is named and a confirmation asks | Tap a town, then «Перенестись» |

## Touch (phones and tablets)

The game picks a layout from the screen size (`src/app/layout.ts`):

- **Phone held sideways** (`compact-landscape`): map, a vertical button rail on the right, a slide-over adventure panel, resources in a strip at the top.
- **Phone held upright** (`portrait`): map, a button bar at the bottom, the adventure panel as a bottom sheet, resources at the top.
- **Tablet or touch laptop** (`desktop` layout with touch): the desktop panel with touch gestures. The panel is wider: the commands stand beside the minimap, and the lists of heroes and towns are squares of four with their arrows under them, so that every target is 44 px.

A device with both a mouse and a finger follows the one used last: after a press of the finger the panel takes the wide form and the words of the finger, after a click the form of a mouse. The change comes a moment (0.4 s) after the press has ended, so the first press lands where it was aimed. After the change the panel's buttons have their other sizes, so a second press at the old place can meet another button.

| Action | Touch |
|--------|-------|
| Plan a route | Tap a tile (the status line shows what it is and how many days it takes) |
| Move along the route | Tap the same tile again, or «Идти» (Move) |
| Stop moving | Touch anywhere, buttons and the drawer included, while the hero walks: it stops after the step under way. The touch does nothing else, nor do quick taps right after it. The route stays: «Идти» or a tap on the target goes on |
| Meet another own hero | With a hero selected, tap the other hero (route), then tap it again (go); the exchange screen opens |
| Object info | Long-press a tile (~0.5 s); a visitable object shows «посещено» / «не посещено» for the selected hero |
| Scroll / zoom | Drag with one finger / pinch with two fingers (two-finger drag also scrolls) |
| Center on hero | Tap the hero's portrait in the panel (or `Space`); without a hero on the map «Герой» or «След. герой» shows your town |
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

## Battle

| Action | Input |
|--------|-------|
| Move / shoot | Left-click |
| Strike from a chosen side | Point at the enemy: a half-transparent figure shows where the stack will stand, an arrow whom it strikes. Move the pointer round inside the enemy to change the side, then click once |
| Choose what to strike with | «Чем бить» in the panel (a stack with more than one type), or `1`, `2`, `3` in the order of the buttons. The usual type is a shot when the stack can shoot; «Ближний бой» may be chosen all the same. The chosen type holds until the stack has acted or its turn has ended. A type that cannot be used says why («враг рядом», «нет выстрелов», «нет выдохов», «нет чар»), and the button tells how many shots, breaths or spells are left |
| Breathe along a line | «Дыхание» in the row «Чем бить»: the line follows the pointer round the stack, with the damage over everyone on it, own stacks too. Click once to breathe; on a grey line there is no enemy and a click does nothing |
| What burning ground does | Point at the hex: the status line tells the damage; right-click it for when it goes out |
| Go back to the usual type | `Esc` (a second press opens the system options) |
| The way of a move | Point at a hex the stack can reach: dots show the way, and the enemy stack whose zone ends the move there is outlined and named in the status line |
| Unit info, and where an enemy can get | Right-click; an enemy's card also marks with diamonds the hexes it could reach, until the next click. The card tells «Скорость», the place in the order of turns, and «Ход», the hexes of one turn, and what is left of a breath; for a stack on relief it also says what the hex does to it, for the bearer of the banner what the banner gives |
| What a forest, hill or swamp hex does | Right-click the hex |
| Wait (act at the end of the round) | `W` — same as «Ждать» |
| Defend (+20% defense until the unit's next turn; a figure with a movement of defence stays in it as long) | `D` — same as «Защита» |
| Toggle auto-battle | `A` — same as «Автобой» |
| Tactic of auto-battle | «Охранять стрелков», «Все вперёд» or «Бить их стрелков»: in «Параметры приключения» on the map, in the system options of «Война земель» and of the main menu, and in a battle with «Тактика автобоя» in the panel or, on a phone, in the «…» sheet. It is one choice for all your stacks: a change acts on every one of them from the next decision, also while «Автобой» is on, and stays for the battles after it. «Охранять стрелков» is in force until you choose another. Under «Охранять стрелков» the stacks that are out come back to the shooters; pressing the lit tactic again begins it anew. Opened while the last blow is shown, the options stay over the battle, and the window of the result comes when they are closed; quick battles follow the same choice |
| Hero card | Click a hero beside the field or in the panel's hero row; it names the hero's titles and what they give |
| The level of a stack | The number above its count, with the sign of its stage. On a small field, as on a phone, one low plate shows the count alone with a gold tick for each stage; the level is then in the turn queue, and on the field again when you zoom in. Its card (right-click, long press by touch) names the level, the stage, what the level gives and the experience |
| Leave spell targeting | «Отмена» or `Esc` |
| Hand the banner over | «Передать знамя» (before the first action of your side and while you place your stacks), then click an own stack |
| Leave the choice of the stack for the banner | «Оставить как есть» or `Esc` |
| Save the game | `S` on your move, or `Esc` and «Сохранить» in the system options |
| While the last blow of a battle is shown | Nothing can be ordered any more: a click on the field and the buttons and keys of the battle do nothing, and a save answers that the battle is over. The options, the log and the cards of heroes and of stacks (right-click) still open. The window of the result comes by itself after the blow, or when the options are closed |

A battle opens behind «Готовим поле боя…» until the figures of its creatures are there. A figure that cannot be loaded is replaced by another one, and a short message names it.

The bodies of the fallen stay lying on the field, darker than the living and without a number. A click, a tap or a long press on such a hex does what it does on an empty one.

The status line previews damage and expected kills; the right panel shows the log and turn queue. While a strike is aimed, a window over the field tells the damage and the losses, the enemy's answer, what changes the damage, everyone else it hits (own stacks with «!», a colour of their own and the word «Свои») and how many other enemies hold the place in their zone («рядом ещё N врага»). An enemy that cannot be struck says why in the status line: «не дойти», «держит зона врага», «место занято». When other own stacks around the target make a strike stronger, the window says so («Окружение +N%»), and the field outlines the helping stacks while it is aimed; after the strike its log line ends with «(окружение +N%)». The same window names the relief that changes the strike or the shot, with its percent. The banner has a line there too («Знамя +N%»). The flag stands beside the stack that carries it, the dashed outline shows how far it reaches. While the outline is shown, pointing at an own stack or a hex inside it adds «Зона знамени: +1 к атаке и защите» to the status line, also while a spell is aimed. The marked hexes of a move already count the price of a swamp. The hatched area inside a saw-toothed line is the zone of the enemy, and a hex with two bars is one where a move ends because of it. A stack that begins its turn in a zone has one hex; the status line says so once, and the stacks that hold it are outlined.

### Casting in battle

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Open the spell book (hero) | `C` or «Колдовать» | «Колдовать» (the first button of the bar or column) |
| Choose and aim | Choose a spell, then «Колдовать» (or click the selected card again). Click a highlighted hex to preview the affected units and the damage in the status line; click the same hex again to cast. A spell without a target is previewed at once and cast with the next click on the field. One hero cast per round | Choose a spell, «Колдовать» (or tap the selected card again), tap a hex to aim (affected units are outlined, the status line shows the damage), tap the same hex again to cast |
| Leave aiming | «Отмена» or `Esc` | «Отмена» |

### Creature casting

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Cast with an acting creature | «Колдовать N» in the row «Чем бить» of an acting creature that casts spells (N = casts left), or its number key: choose its spell, then aim as for a hero's spell | «Колдовать N» in the same row, then the same taps |
| Raise the fallen (a creature with «Поднять павших») | «Колдовать N», the first card «Поднять павших», its button, then a click on the lit place of a stack that has losses or fell whole: the status line says what it gets back; a second click raises it. N counts the spells and the raising together | The same taps; the place of a fallen stack is lit though nobody stands there |

### Retreat

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Retreat | `R` or «Бежать», then confirm «Бежать» (or «Остаться»); the army is lost, the hero goes to the tavern. A disabled exit button shows its reason under it | «Бежать» button, confirm with «Бежать» |

### Surrender

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Surrender | «Сдаться — N» (N = the price in gold): a confirmation with the price and your treasury. Only against a hero; a disabled button shows its reason | «Сдаться — N» (in the bar on a phone held upright, in the «…» sheet when held sideways), confirm with «Сдаться» |

### Tactics

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| Place stacks | Click your stack, then a hex in the highlighted columns | Tap your stack, tap a hex in the highlighted columns to aim, tap it again to place |
| Start the fight | «Тактика: начать бой» starts round 1 | «Тактика: начать бой» |

### War machines

| Action | Mouse and keyboard | Touch |
|--------|--------------------|-------|
| First aid tent | Click an ally (the status line shows the heal) | Tap an ally to see the heal, tap again to heal |
| Ballista | Click an enemy | Tap an enemy to see the damage, tap again to shoot |
| Catapult | Click a wall, the gate or the tower (the status line shows the hit chance) | Tap a wall, the gate or the tower to see the hit chance, tap again to throw |

### Siege

In an attack on a town with a fort the walls, gate and tower stand on the field. The catapult is the way through (see «War machines»); the status line shows the hit chance of the part under the cursor. Creatures behind an intact wall are shot at reduced damage; the gate lets only the defenders pass while it stands. Moving, attacking and casting work as in an ordinary battle.

### Battle by touch

| Action | Touch |
|--------|-------|
| Move | Tap a hex to see the way, tap it again to go |
| Strike | Tap an enemy to aim: the figure of the stack shows where it will stand, an arrow whom it strikes. The first tap takes the place with the best strike. Tap the enemy again, or «Ударить» («Выстрелить»), to strike |
| Strike from another side | While an enemy is aimed at, tap one of the round markers beside it: the figure moves there. A marker never strikes |
| First the place, then the enemy | Tap a hex beside an enemy, then the enemy: the aim starts from that hex, for a shooter as a melee strike |
| Leave the aim | «Отмена», or a tap elsewhere on the field. A tap on another enemy aims at it. A window over the battle, «Автобой», a spell and the choice of a stack for the banner put the aim down too; a card does not |
| Choose what to strike with | The row «Чем бить»: above the bottom panel on a phone held upright, in the panel otherwise. The usual type, how long a chosen one holds, what is left and the reasons are the same as with a mouse |
| Breathe along a line | «Дыхание» in that row: round markers appear around the stack, grey ones where no enemy is on the line. Tap a marker or an enemy to choose the direction, then the enemy again or «Выдохнуть». A marker never breathes; «Отмена» or a tap elsewhere takes the direction back |
| What burning ground does | Tap the hex: the status line tells the damage; hold it for when it goes out |
| The way of a move | The first tap on a hex shows the way and the enemy whose zone ends the move there; the second tap goes |
| Forecast | The first tap on the target opens the same window as the mouse and outlines the helping stacks. The window lets touches through. On a phone held sideways several stacks hit are given as totals; the card of the target (long press) names each |
| Relief forecast | The same window on the first tap: «цель в лесу −25%», «с холма +15%», «цель на холме −10%» |
| Hand the banner over | «Передать знамя» in the «…» sheet, then one tap on an own stack; «Оставить как есть» leaves it. The button is there only while the banner may be handed over |
| What the dashed outline gives | The first tap on an own stack or a hex inside it adds «Зона знамени: +1 к атаке и защите» to the status line, also while a spell is aimed |
| What a forest, hill or swamp hex does | Long-press the hex; on a hex with a unit its card has a line about it |
| Unit info, and where an enemy can get | Long-press a unit; an enemy's card also marks with diamonds the hexes it could reach, and they stay on the field after the card is closed until the next tap. The card tells «Скорость» and «Ход» as with a mouse. Or tap the active-unit line or a unit in the turn queue |
| Wait / defend / auto-battle | «Ждать» / «Защита» / «Автобой» buttons (on a phone held upright they are in the «…» sheet); «Тактика автобоя» stands beside «Автобой» and acts on all your stacks at once, as with a mouse |
| Battle log | «Журнал» (Log) opens the full log (in the «…» sheet) |
| Save the game | «Сохранить» in the «…» sheet, on your move (on a tablet the button stands in the panel) |
| While the last blow of a battle is shown | Nothing can be ordered any more: a tap on the field and the buttons of the battle do nothing, and a save answers that the battle is over. «Журнал», the options and the cards of heroes and of stacks (long press) still open. The window of the result comes by itself after the blow, or when the options are closed |
| Hero card | Tap or long-press a hero beside the field, or «Герой» in the «…» sheet (on a tablet the panel's hero row) |
| A small field comes closer | While you aim, the field enlarges by itself until the enemy and the places around it are large enough to tap, and returns after the strike or «Отмена», unless you have moved it meanwhile. No window lies over the enemy, the figure or the markers, in the last row of the field too |
| Zoom the field | Pinch with two fingers: the field enlarges around the fingers until a hex is about 60 px wide; pinch closed to return to the whole field |
| Move the zoomed field | Drag with one finger (two fingers also drag while pinching). A pinch or drag never moves, attacks or casts |

On a phone held upright the battlefield is small; the game suggests turning the phone (the hint can be dismissed, and gives way while you aim), and the field can be zoomed so every hex is a comfortable touch target. The battle starts with the whole field in view; the zoom stays through the turns. The same zoom works on a tablet. With a mouse the field always fits the window.

## Right-hand panel buttons

«Обзор королевства» (Kingdom overview), underground and quest log (not available yet), sleep/wake, move, spell book, adventure options (map and battle pace, tactic of auto-battle), system options (sound, vibration, fullscreen, save, load, new map, «В главное меню»). Settings persist between sessions. On phones the same commands live in the action bar («Книга» opens the spell book) and the adventure panel.

## See Also

- [Getting Started](getting-started.md) — install and debug helpers
- [Game Rules](game-rules.md) — how the mechanics are implemented
