# Kingdom overview: layout study of the heroes, towns and income lists

> Roadmap stage 8 · T-85 · Layout study: the reference screen studied by function only, from the wiki's copy of the original manual; no image stored and no look copied · Research date: 2026-12-08

This study covers the kingdom overview of index row T-85 (*UI studied*). The study was written before the screen, which is `src/ui/KingdomDialog.tsx`, with `kingdomIncome` in `adventure/turn.ts` for the income list. The overview only reads the state; every action it offers opens another screen (hero screen, town screen).

## Reference layout (by function)

The wiki has no page of its own for the screen (`Kingdom_Overview`: no such page). The functions come from the original manual's kingdom overview pages ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), "Kingdom overview") and the wiki's [kingdom](https://heroes.thelazy.net/index.php/Kingdom) page; only functions are recorded, in our words.

- **How it opens**: from a button on the side of the adventure map, or its hotkey.
- **Always shown**: the resource bar along the bottom with every resource and the date; above it a row with how many mines of each kind the player holds; along the right side the icons of the other places that fly the player's flag (dwellings, lighthouses and the like), with scroll arrows.
- **Two views toggled by two buttons** at the bottom right:
  - **Heroes**: one block per hero — portrait (a click opens the hero screen), name, attack, defence, power, knowledge, morale, luck, the seven troop slots; secondary skills, experience, spell points and specialty; the artifacts, switching between equipped, miscellaneous and backpack with three buttons; arrows scroll the artifact rows.
  - **Towns**: one block per town, four visible and the rest by a scroll bar — the town's picture (a click opens the town screen), name, hall level, fortification level, daily gold income; the creatures it receives from map dwellings; the garrison hero (portrait, name) and garrison army; the visiting hero and its army; the creatures available for hire.
- What the player holds is the kingdom: heroes, towns, mines and other flagged places ([kingdom](https://heroes.thelazy.net/index.php/Kingdom)).

## Our design

Boundary: the functions — lists of every hero, every town and the kingdom's income, each row leading to its screen — are taken as functions; no picture, frame, layout proportion or wording of the reference screen is copied. Our dialog uses the project's own panels, icons (apart from some taken from game-icons.net, see `CREDITS.md`) and texts (`ru.kingdom.*`).

Common rules: every action by tap, no hover and no key needed (the `K` hotkey has the side-panel and phone-drawer buttons); tap targets at least **44 × 44** CSS px; safe-area insets respected; a list taller than its box scrolls inside; no information only in a `title`. Layouts from `src/app/layout.ts`.

- **Tabs** «Герои», «Города», «Доход», always at the top; the resource bar with the date stays visible below the tabs.
- **«Герои»**: one row per own hero (map heroes first, then garrison heroes, in id order): portrait, name and level, the four primary skills, morale and luck, spell points, movement points left, and the army as up to seven small stacks. A tap on the row opens the hero screen.
- **«Города»**: one row per own town: picture, name, hall and fortification level, daily gold income, the garrison and visiting heroes (names), the garrison army, and the creatures available for hire per tier. A tap opens the town screen; a long press lists the active buildings (as today).
- **Heroes away on errands in «Герои»**: after the heroes on the map and in garrisons, before the captives, a row for each hero away: the mark «На поручении», the days left (or «ждёт у ворот» once the day of return has come), level and errand. A tap opens the hero screen read-only: cards of values, artifacts and stacks open, nothing can be moved, split, upgraded or dismissed, and the map stays where it is. The list of heroes on the map shows the same heroes last, with the mark and the days left ([errands](errands.md)).
- **Captives in «Герои»**: after the heroes, a row for each captive held («Пленник у вас», level, the town) and for each own hero held by another player («В плену у соперника», level, the holder and the town). A tap opens the card of [captivity](captivity.md) with the same actions as the tavern's captives: «Взять на службу», «Отпустить», the switch «Выкуп разрешён», or «Выкупить», which names the town the hero comes to (the first own town by id that accepts the ransom).
- **A town card in «Города»** has separate targets, each at least 44 px: the town (opens its screen), the garrison hero and the visiting hero (each opens its hero screen); the garrison's stacks are shown and are no targets; a town without a hero or a garrison says so in words.
- **«Доход»**: the kingdom's income per day, one line per resource: towns, mines and heroes as separate columns and the total (`kingdomIncome`); below, the number of mines of each kind held and the map dwellings flying the player's flag.
- **desktop**: a dialog about **720** px wide and up to **80** % of the window high, tabs as a row of buttons at the top, rows **64** px tall, the list scrolls inside the dialog.
- **compact-landscape**: full screen; tabs in a row along the top; one row per item using the full width, two-column grid for the income lines; the list scrolls.
- **portrait**: full screen; tabs along the top (each a third of the width, **48** px tall); rows stack their parts in two lines (name and figures, then the army); the list scrolls; a close button in the header above the safe area.
