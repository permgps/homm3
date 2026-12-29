# Town screen: layout study of the town view, the building screen, the building dialogs, the garrison rows and the stack-upgrade card

> Roadmap stage 3 · T-38 · Layout study: the reference screens studied by function only, from the wiki's copy of the original manual and the wiki's building pages; no image stored and no look copied · Research date: 2026-12-07

This study covers every town screen and dialog of index row T-38 (*UI studied*): the town screen with its panorama and its hall, the building screen with the building card, the recruit dialog (later also used by map dwellings), the marketplace, the tavern, the mage guild with its level shelves, the blacksmith, the garrison rows and the stack-upgrade card. The study was written before the screens (`src/ui/town/`, `src/render/TownScene.ts`, `src/app/town/townController.ts`). The hall screen was redrawn for row T-189 («Существа» and «Город», *Our design → Building screen*). The rules they show come from `town-buildings.md`, `town-hall-fort.md`, `creature-growth.md`, `upgrade.md`, `marketplace.md`, `tavern.md`, `mage-guild.md`, `blacksmith.md` and `garrison.md`.

## Reference layout (by function)

The wiki has no page of its own for the town screen (`Town_screen`: HTTP 404). The functions below come from the original manual's interface pages copied on the wiki ([manual page 49](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49) to [manual page 54](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)), the tutorial's town page ([tutorial page 7](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)) and the building pages. Their annotated pictures were looked at for what each area does; nothing of them is stored and only functions are recorded here, in our words.

### 1. Town screen with its panorama

- **How it opens**: when one of the player's heroes enters one of its towns, or from the town buttons on the adventure map ([manual page 49](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49)).
- **Areas**:

| Area | Shows | Player's action |
|---|---|---|
| Town view (panorama, most of the screen) | every building the town has, in place | pointing outlines a building and names it in a status line; secondary click: what the building gives; click: the building's own window ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)) |
| Town info (bottom left) | town picture and name, hall level, fortification level, daily income | — |
| Creature growth (bottom left) | the seven tiers with each one's weekly growth | — |
| Garrison row (bottom middle) | the garrison hero's portrait or an empty banner, then seven stack slots | see 8 |
| Visiting row (under it) | the visiting hero's portrait, then its seven stacks | see 8 |
| Side column (bottom right) | split button, the list of the player's towns, exit | switch town; split a stack; leave |

  (Areas from the annotated picture of [manual page 49](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49).)
- **The fortification** opens a summary of what every dwelling has for hire ([manual page 52](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)); **the hall** opens the construction screen (2).
- **What is animated**: a new building is shown being built when the player returns from the hall ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)); buildings are outlined under the pointer ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)). The pages read describe no other motion of the town view.

### 2. Hall: construction grid and building card

- **Grid**: a picture of every building of the town kind with its name under it; the name's frame tells the state — can be built now; cannot be built now (for any reason: a missing requirement or missing resources, marked with a cross on the picture); already built and with no further step ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)). The kingdom's resources and the date run along the bottom.
- **Building card**: the building's picture, what it gives, the list of buildings it requires, its cost in each resource, and two buttons, build and cancel ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)). A secondary click on a grid picture shows the same information without the build button.
- **After building**: the hall closes, the town view shows the new building; one building per town per day ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)).

What the hall screen does, by function, as the start of our building screen ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50), read again for it):

| Function | In the reference | In ours |
|---|---|---|
| One overview of what the town can still become | a picture per building, a building and its upgrade in one place | every step of every chain has its own place, so the distant ones are seen too |
| State at a glance | three marks: can be ordered, cannot (one mark for every reason), built with nothing further | an icon and a word for each reason |
| Price and requirements | only in the card | the price on a building that may be ordered, the lacking resource marked; requirements in the card |
| Details before ordering | a click opens the card, a secondary click the same without the order | a tap or a long press opens the card |
| Ordering | one building a day; the screen closes and the town view shows the new building | the same |
| Finding what can be ordered | by looking over the grid | a count at the top that jumps to the next one |

### 3. Recruit dialog

- The creature's name and picture, the cost of one creature, how many are available, how many to recruit, the total cost, a slider, a maximum button (all available or as many as the kingdom can pay), recruit and exit; recruits go into the garrison ([manual page 51](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51), [manual page 52](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)).
- Opened by clicking a dwelling in the town view, or from the fortification's summary ([manual page 52](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)).

### 4. Marketplace

- Two panels: the kingdom's resources with their amounts, and the market's resources with the rate for the chosen pair under each; a line describing the current offer; the amounts to give and to receive; a slider, a maximum button, trade and exit ([manual page 53](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)).
- The player picks one resource on each side, then the amount ([manual page 53](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)). Further buttons give resources to another player and, in two town kinds, trade artifacts or creatures ([manual page 53](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53)).

### 5. Tavern

- A picture of the tavern's interior at the top, a rumour line, the two heroes for hire as portraits with an information line about the selected one, the price, hire, a button for the players' standings and exit; a secondary click on a portrait opens that hero's screen ([manual page 51](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)).
- **What is animated**: the manual page names no motion; the picture at the top shows the tavern's interior (the annotated picture of [manual page 51](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51)). Our window has no such picture (*Our design*).

### 6. Mage guild with level shelves

- One room picture whose niches and shelves hold the guild's spells, one group per level from the first to the fifth, and a close button ([manual page 52](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)); levels not built are empty places. The visiting hero without a spell book is offered one to buy ([manual page 52](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52)).

### 7. Blacksmith

- The pages read have no picture of this window. The building lets the visiting hero buy the town's war machine ([blacksmith](https://heroes.thelazy.net/index.php/Blacksmith)); the map location that sells machines asks the visitor whether to buy ([machine factory](https://heroes.thelazy.net/index.php/War_Machine_Factory)). So by function: the machine on offer, its price, buy and cancel.

### 8. Garrison rows

- The two rows of 1 above: a hero place and seven stack slots each ([manual page 49](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49)). Click a stack, then a slot: move, merge or swap; split with the split button; a stack's information by a double click ([manual page 54](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54); [manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)). Click the visiting hero's portrait, then the empty banner of the garrison row: the hero and its army move up; the reverse moves it down; click one hero then the other: they swap ([manual page 54](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54); [tutorial page 7](https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7)).

### 9. Stack-upgrade card

- The stack's information window (picture, name, count, the creature's numbers) with buttons to dismiss the stack and, in a town with the upgraded dwelling, to upgrade it ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)). The upgrade button shows the cost — the price difference times the count — with confirm and cancel ([manual page 54](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54)). The window's full content is studied in `hero-screen.md`.

### Sources of the study

Study line of T-38: the reference town and hall screens by function. Pages and pictures studied:

- https://heroes.thelazy.net/index.php/Town_screen — no such page (HTTP 404).
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49 — the town screen's areas and its two army rows, and its annotated picture `RoE1_49.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50 — the town view, the hall's construction grid, the building card, one building a day, and its picture `RoE1_50.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_51 — the tavern window and the recruit dialog, and its picture `RoE1_51.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_52 — the fortification summary, the mage guild window and the spell book offer, and its picture `RoE1_52.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_53 — the marketplace window, and its picture `RoE1_53.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_54 — the garrison rows, the hero moves and the stack upgrade, and its picture `RoE1_54.png`.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29 — the stack information window with dismiss and upgrade, and the stack gestures.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_17 — opening the town screen by visiting a town.
- https://heroes.thelazy.net/index.php/Tutorial_Manual_Page_7 — the town screen walk-through: moving a hero into and out of the garrison.
- https://heroes.thelazy.net/index.php/Tavern — the tavern's offer (two heroes, the weekly change), read for the tavern window's function.
- https://heroes.thelazy.net/index.php/Blacksmith and https://heroes.thelazy.net/index.php/War_Machine_Factory — what the blacksmith and the machine-selling location offer.
- Two building pictures of the wiki's town pages (a knights' town silo and a woodland town guild, `*_large.gif`), opened only to see whether the town view's buildings are animated: both are single still frames.

The pictures were looked at in the session's scratchpad and deleted; none is stored in the repository.

## Our design

Boundary: we take the functions of the reference town screens as facts — a town view of the built buildings that opens each building's function, the town's income, levels and growth at a glance, a construction grid with the states of each building and a card with requirements and cost, one recruit dialog with a slider and a maximum, a market with give and get sides and rates, a tavern with two candidates and a price, a guild with one shelf per level, a blacksmith offering its machines, two army rows with the garrison and the visiting hero, and the upgrade from a stack's card. Their expression is not copied: no reference image is stored, and the layout proportions, frames, icons (apart from some taken from game-icons.net, see `CREDITS.md`), colours, pictures and every text are our own — the project's stained wood, gilt frames and bronze buttons (`public/assets/ui/painted/`), our own painted buildings in the panorama, and all labels in `src/i18n/ru.ts`.

### Opening, switching, closing

- **Open**: a hero of the player entering its own town (the existing `showTown`), or a tap on a town in the town list (`TownList`, in the side panel on `desktop`, in the drawer on `compact-landscape` and `portrait`).
- **Switch town**: ‹ › buttons next to the town name cycle through the player's towns (the reference's town list); on `desktop` the town list beside the screen stays tappable too.
- **Close**: «Закрыть» in every layout (and `Esc` on `desktop`, same effect). While the town screen or any of its dialogs is open, the adventure hotkeys are blocked. No new hotkey is required; any hotkey added later gets its button.
- The screen reads the town and its heroes from the state on every render, so a build, a hire or a move shows at once.

### Town screen with its panorama (`TownScreen`)

| Part | Shows | Touch path |
|---|---|---|
| `TownScene` panorama | our painted buildings of the town, each built building at its `TOWN_LAYOUT` place; unbuilt ones absent | tap a building: its function (hall → building screen, dwelling → recruit, market, tavern, guild, blacksmith; a building without a window → its information card); long-press: its information card |
| Town header | name, faction, hall and fort level icons, daily income | ‹ › to switch; long-press income: its breakdown |
| Growth strip | the seven tiers: creature picture, available now, weekly growth | tap a tier: the recruit dialog of that tier |
| `GarrisonRows` | the garrison row (hero badge + 7 slots) and the visiting row (hero badge + 7 slots), the mark «▲» on a stack ready to advance with a line naming them, the line «Власть» of each hero (`hero-meeting.md`) | below |
| Quick buttons | «Строительство», «Найм», «Рынок», «Таверна», «Гильдия», «Кузница», «Разделить», «Закрыть» | tap; a button whose building is not built is shown disabled, and a tap on it opens a one-line reason and the way to build it |

The quick buttons are the always-available path to every function, so nothing depends on finding a small building in the panorama.

### Layouts

- **`desktop`**: one screen over the map. The panorama across the top, about the upper 55–60 % of the window; under it a band with the town header and growth strip on the left, the two garrison rows in the middle, and the quick buttons in a column at the right. The construction grid and the dialogs open as windows over the town screen.
- **`compact-landscape`**: full screen. The panorama is scaled to the screen's height and fills the left part; a side column on the right holds the town header (name, ‹ ›, income) and the quick buttons, with an «Армия» button that opens the garrison rows; the column scrolls inside if it is taller than the screen. The construction grid, every dialog and the garrison rows open full screen with «Назад» at the top.
- **`portrait`**: full screen, one vertical scroll. A reduced panorama strip at the top (about a quarter of the height, still tappable: the same tap and long-press as on the full panorama); under it the town header; then the two garrison rows, each a horizontally scrollable row of the hero badge and 7 slots; then the quick buttons as a two-column grid; the growth strip as a list of seven rows (picture, available, growth, tap → recruit). The construction grid and the dialogs open full screen; small confirmations open as bottom sheets.
- **Safe areas** and size: the full-screen forms keep their content inside `env(safe-area-inset-*)`; no horizontal scroll of the page in any layout (only the garrison rows scroll sideways on `portrait`, inside their own box); every part taller than its box scrolls inside it.

### Building screen and building card (`BuildScreen`, `BuildingCard`)

One scrolling list under two headings; its rows come from `buildRows` (`src/app/town/buildRows.ts`), the states from `canBuild` and the phase of the turn.

- **«Существа»**: seven rows, always from level 1 to level 7. Each row: the level as a large digit, the portrait and name of the base creature, the name of its dwelling and «Существа N уровня»; then the four steps «Жилище → I → II → III», all of them always, however far. Under I, II and III «для отрядов 10 / 20 / 30 уровня». A step own stacks wait for carries the mark «отряды ждут: N», built or not. The growth building of the level stands in the same row, under the steps.
- **A dwelling** bears one name through its stages: the row names it, the step says the stage. The full name with its line, «Казарма · улучшение I», «Существа 2 уровня · улучшение I», is the name of the step's button for a screen reader and the words of the card, the requirements, the hint of the panorama, the message after building, the hiring window and the kingdom overview.
- **«Город»**: five groups — «Управа», «Защита», «Магия», «Торговля и ремесло», «Особые постройки» — each a row of the same kind; the steps of a chain stand in their order, four in a line (the fifth guild level of the Forest goes to a second line). A building here shows our picture and its name.
- **States**, each an icon and a word (colour and frame only repeat them): «построено», «можно построить», «не хватает ресурсов», «не выполнены требования», «сегодня уже строили» (in «Война земель» «на этой неделе уже строили»), and, in a phase that takes no order, «не в этой фазе». The price stands on a building that can be built, lacks resources or waits for the phase; a lacking resource has a frame and «!».
- **«Можно построить: N»** stays at the top; each press scrolls to the next building that can be built, in the order of the screen, and after the last to the first.
- **Card**: a tap or a long press → the card with the picture, what the building gives (our text), each requirement with a met / not met mark, the cost per resource with what the kingdom has, «Построить» (enabled only when the building can be built; otherwise the reason) and «Закрыть». The list stays under the card and is where it was on return. «Построить» closes card and list, and the panorama shows the new building appearing. The card of an upgrade says what the stage allows and how many own stacks wait for it (`town-buildings.md`). The panorama draws the highest upgrade only.
- **Layouts**: `desktop` — a window, the creature at the left of its four steps; `portrait` — a row in two storeys, the creature over the steps, no sideways scroll down to 360 px; `compact-landscape` — full screen, the creature in a narrow column at the left, title and count in one line. Every target is at least 44 × 44 CSS px.
- The click the browser adds after the tap that opened the screen lands on nothing (`GhostClickGuard`).

### Recruit dialog (`RecruitDialog`)

- The creature's picture and name, available count, cost of one creature (each resource), the amount with a slider and − / + buttons (one per tap, held to repeat) and «Макс» (all available or all the kingdom can pay), the total cost, the destination — the garrison or the visiting hero (only when a hero visits; the merge and free-slot rules of `creature-growth.md`) — and «Нанять» / «Закрыть».
- Only the base creature of a tier is offered, whatever upgrades of the dwelling stand (`creature-growth-paths.md`). Under the creature the dwelling is named with its highest upgrade.
- «Найм» on the town screen opens a list of the seven tiers (picture, available, cost), each row opening this dialog — the reference's fortification summary.
- Map dwellings (stage 7) reuse the dialog with the visiting hero as the only destination.

### Market dialog (`MarketDialog`)

- Two groups of resource cells: «Отдать» (the kingdom's seven resources with amounts) and «Получить» (the market's resources, each with the rate for the chosen pair as "N : M"), the number of marketplaces owned, the amount as lots with a slider, − / + and «Макс», a line with the resulting give and get amounts (our wording), and «Обменять» / «Закрыть». The chosen resource of «Отдать» is not offered on the other side.
- `desktop` and `compact-landscape`: the two groups side by side; `portrait`: «Отдать» above «Получить», the amount controls and the button in a footer fixed at the bottom.

### Tavern dialog (`TavernDialog`)

- Two candidate cards (portrait, name, level, class with its emblem, faction, primary skills, secondary skills), each with its own «Нанять» button that names the price; «Закрыть». «Нанять» hires; a tap or a long press on a card opens the hero's information card. When hiring is not possible, «Нанять» is disabled with one line of reason under it (no free visiting place, 8 heroes on the map, not enough gold). No rumour line.
- `portrait`: the two cards stacked; «Закрыть» fixed at the bottom.

### Mage guild dialog (`MageGuildDialog`)

- One shelf per guild level up to the faction's maximum (4 for `order`, 5 for `forest`), level 1 at the bottom as on a bookcase (`desktop`, `compact-landscape`) and level 1 first in a vertical list (`portrait`). Each shelf holds its spell cards (icon, name, school mark); a level not built is an empty shelf with a lock and the level number. Tap or long-press a spell: its card (our description, level, school, mana cost). With a visiting hero, each spell shows whether the hero knows it, can learn it, or needs more Wisdom; «Купить книгу» (with its price) appears when the visiting hero has no spell book.
- In stage 3 the shelves exist and are empty (spells arrive in stage 4); the dialog says so in one line.

### Blacksmith dialog (`BlacksmithDialog`)

- One card per machine the faction sells (`blacksmith.md`): picture, name, price, the controlling skill, and whether the visiting hero already has one; «Купить» per card, disabled with one line of reason (already has one, no visiting hero, not enough gold); long-press: the machine's information card. «Закрыть».
- `portrait`: cards stacked; `desktop` and `compact-landscape`: side by side.

### Garrison rows (`GarrisonRows`)

- Two rows, each a hero badge followed by 7 slots: the garrison row (the garrison hero's portrait or an empty badge) above the visiting row (the visiting hero's portrait or an empty badge).
- **Stacks**: tap a stack (selected, highlighted), then tap a slot in either row — empty: move; same creature: merge; other creature: swap. A second tap on the selected stack, or a tap elsewhere, clears the selection. «Разделить» with a stack selected, then a tap on an empty slot or a same-creature stack: the existing split dialog (`hero-screen.md`). Long-press a stack: the stack card. A refused move (a hero's last stack, a full row) shakes the slot and shows one line why.
- **Those who stay** (`garrison.md`): while a hero leads the garrison and stacks did not fit into its army, a third row «Остаются в гарнизоне» stands between the two; its stacks go out to either hero by the same taps, and nothing is put in.
- **Too heavy** (`creature-growth-paths.md`): a move that Authority does not take whole opens the choice of the number, set to the most that fits; when nothing fits, the reason alone is shown.
- **Heroes**: tap a hero badge (selected), then tap the other row's badge — the empty garrison badge: the hero moves in; the empty visiting badge: moves out; the other hero: they swap. A second tap on a selected hero badge opens its hero screen; long-press does the same.
- Sizes: slots and badges at least 44 × 44 px; on `portrait` each row scrolls sideways inside its own box when 8 cells do not fit the width.

### The advancement window

The window of a stack of a town (a second tap on the picked stack of a garrison row) and of an own hero's stack on the hero screen. `AdvanceWindow` draws the view model of `advanceModel` (`src/app/town/advanceModel.ts`), which asks the core for every price, weight and refusal. It replaces the comparison table of the earlier card (`our value`; `creature-growth-paths.md` holds the rules).

- **The stack now** on the left: picture, name, the numbers, the names of its abilities, the gold in the treasury and the line «Власть X из Y» of its hero.
- **A card per direction** on the right, «Натиск» and «Стойкость»: the look of the creature, its name, every number with ▲ or ▼ against the stack now, the new trait in one phrase, the price of the stack, the weight of the stack before and after, the Authority used after the step, and the button. The head of a card opens the creature's card (tap or long press).
- **The same lines in every column**, so that numbers stand side by side. «Скорость» and «Ход» stand one under the other, and one line under the cards says what each is for.
- **«Развить N из M»**: when Authority takes only a part, the button names it, and the price, the weight and the refusal are those of N. It splits N into a free place and advances that part; both are checked before the first, so nothing is left half done. With no free place the button is off and says why.
- **Refusals** are words under the button: the building, the gold, Authority, the level, the phase of the turn.
- **«Что ждёт дальше»**: for each direction, the creatures of the later stages and the trait of each.
- **Two parts**: a stack that has advanced switches between «Развитие» and «Пополнение» in the same window.
- **Buttons**: «Разделить», «Дерево линии» (`hero-screen.md`), «Закрыть».
- **Layouts**: in `portrait` the two cards and their buttons are on the screen at once, down to 360 × 640; in the other layouts the body of the window scrolls inside when it is taller than the screen. Every target is at least 44 × 44 CSS px.

### Kingdom towns

- The existing kingdom overview lists the player's towns with their built buildings and income; a tap on a town opens its town screen. Its own layout study is `kingdom-overview.md` (stage 8); stage 3 adds only this list.

### Touch rules for every screen above

- Every action by tap: tap = act or select, a second tap = confirm (build, hire, buy, trade, upgrade each have one confirming button), long-press about 0.5 s = the information card, a move = tap the source then tap the destination, an amount = slider with − / + and «Макс».
- Every tap target is at least **44 × 44** CSS px; nothing is reachable only by hover; no information sits only in a `title` attribute; safe areas respected; disabled actions always show their reason as visible text.

### Animation

- Ours, minimal in stage 3: a newly built building fades and rises into its place in the panorama; the selected stack or hero is highlighted; resource amounts change with a short count. Idle loops of the painted buildings (smoke, flags, water) are stage 9's painting work (`visual-study.md`).
