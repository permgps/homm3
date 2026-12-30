# Hero screen: layout study of the hero window, the level-up dialog, the split dialog and the dismiss confirmation

> Roadmap stage 1 · T-16 · Layout study: the reference screen studied by function only, from the wiki's copy of the original manual; no image stored and no look copied · Research date: 2026-12-07

This study covers the hero screen with its split dialog, its dismiss confirmation and the disassemble action of a combination artifact, and the level-up dialog (index row T-16, *UI studied*). The study was written before the two screens, `src/ui/hero/LevelUpDialog.tsx` and `src/ui/hero/HeroScreen.tsx`. The rules the screen shows come from `primary-skills.md`, `mana-and-experience.md`, `specialties.md`, `artifacts.md` and `bonus-system.md`.

## Reference layout (by function)

The reference hero screen is described area by area in the original manual, copied on the wiki ([manual page 26](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_26) to [manual page 34](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_34)). The wiki has no page of its own for the screen (tried: `Hero_screen`, `Hero_Screen`, `Hero_window`, `Heroes_screen`, `Hero_info`, `Army`, `Troop`, `Interface`, `User_interface`; none is a page about this screen). Only functions are recorded here, in our words.

### How it opens

- From the adventure map, by opening the hero's entry in the list of the player's heroes or the hero on the map itself (a double click in the reference), or by a click on a hero's portrait ([manual page 26](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_26), [manual page 33](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33)). The screen also has a column of the player's other heroes to switch to ([manual page 26](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_26)).

### Areas and what each shows

| Area | Shows | Player's action |
|---|---|---|
| Portrait | the hero's picture | — |
| Name, level, class | text line | — |
| Primary skills | four icons with values: attack, defense, power, knowledge | click: an explanation of the skill |
| Specialty | an icon | click: what the specialty does |
| Experience | current experience | click: the level and the experience needed for the next one |
| Spell points | current / maximum (e.g. "15/20") | click: a longer explanation |
| Morale, luck | one icon each, its picture showing the rating | click: the list of factors that make up the value |
| Secondary skills | 8 cells, each a skill icon with its level (basic, advanced, expert) | click: an explanation of the skill |
| Paper doll | a figure with the artifact slots around it: head, neck, cape, right hand, left hand, torso, two rings, feet, the miscellaneous slots, four war-machine slots and the spell book | move an artifact between a slot and the backpack; secondary click: information on the item |
| Backpack | a strip of carried, unequipped artifacts with scroll arrows | scroll; move an item to its slot |
| Army | 7 stack slots, each with the creature's picture and count | select, move, swap, merge, split (below) |
| Formation | loose / tight; a tactics switch when the hero has the skill | choose |
| Buttons | split, dismiss hero, quest log, spell book, exit | — |

(Areas from [manual page 26](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_26), [manual page 27](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_27), [manual page 28](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_28), [manual page 30](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30), [manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31); the slot list also in [artifact](https://heroes.thelazy.net/index.php/Artifact).)

### Army actions

- **Stack information.** Clicking a selected stack opens a card: picture, name, count, attack and defense with the modified value next to the base, shots left, damage, health, health of the top creature, speed, morale, luck and the spells acting on it; the card has a button to dismiss the stack and, in a town that can, to upgrade it ([manual page 28](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_28), [manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **Move, swap, merge.** Select a stack, then click: an empty slot moves it there; a stack of the same creature absorbs it; a different stack swaps places with it ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29), [manual page 30](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30)).
- **Split.** Select a stack of at least two, press split, click an empty slot or a stack of the same creature: a split dialog shows both counts and a slider that moves creatures from one to the other, with confirm and cancel ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **Rule: at least one stack.** A hero in the field always keeps one stack; its last stack cannot be dismissed or traded away ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29), [manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)).

### Artifact actions

- Move an artifact from the backpack to its matching slot and back; only matching slots accept it; the backpack scrolls ([manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)).
- Information on any item by a secondary click ([manual page 31](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_31)).
- A combination is assembled by a secondary click on one of its equipped parts and taken apart by the same action on the assembled artifact ([combination artifact](https://heroes.thelazy.net/index.php/Combination_artifact)); the assembled artifact occupies its parts' slots ([artifact](https://heroes.thelazy.net/index.php/Artifact)).

### Dismissing the hero

- A button dismisses the hero: it leaves the player's service and may later be hired again in a tavern, by this player or another ([manual page 30](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30)). Dismissal is impossible when losing this hero would lose the scenario ([heroes](https://heroes.thelazy.net/index.php/Hero)). The pages read do not show a confirmation question or the case of a player's last hero without a town.

### Level-up dialog

- At each new level a skill-advancement screen appears: one primary skill has grown by 1, and two secondary-skill offers are shown — an improvement of a known skill or a new skill at the basic level; a secondary click on an offer explains it, a click chooses it ([manual page 33](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_33)). With nothing to offer, only the primary skill grows ([secondary skill](https://heroes.thelazy.net/index.php/Secondary_skill)).
- Several levels gained together are taken one after another ([experience](https://heroes.thelazy.net/index.php/Experience)), so the screen comes once per level.

### What is animated

- The pages read describe no animation on the hero screen or its dialogs. The screen is a static panel of icons, values and slots.

### The trade screen (for comparison)

- Two own heroes who meet get a trade screen with both heroes' primary and secondary skills, armies, slots and backpacks, and the same move, split, merge and swap actions across both heroes ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)). It is studied in `hero-meeting.md` (stage 7); our hero screen only reuses its parts.

## Our design

Boundary: we take the functions of the reference hero screen as facts — which information it shows (portrait, class and level, primary skills, specialty, experience, spell points, morale and luck with their sources, 8 secondary skills, the paper doll with every slot, the backpack, a 7-stack army with move, merge, swap and split, dismissal) and the level-up choice between two skills, one dialog per level. Its expression is not copied: no reference image is stored, and the layout proportions, frames, icons (apart from some taken from game-icons.net, see `CREDITS.md`), colours and every text are our own, in the project's painted wood, gilt and bronze interface pieces (`public/assets/ui/painted/`), with all labels in `src/i18n/ru.ts`.

### Opening and closing

- **Open**: two taps (clicks) on a hero's entry in the hero list, the first selecting it and centring the map, the second, with no other hero or town chosen in between, opening the screen; and the «Герой» button of the hero info window (`HeroInfo`); both exist in every layout — on `compact-landscape` and `portrait` the hero list and the info window are in the drawer and the action bar's hero panel. A tap on the hero portrait in the info window keeps its current meaning (centre on the hero). No new hotkey: `H` keeps its meaning (next hero / centre on hero, `docs/controls.md`) and does not open this screen.
- **Close**: «Закрыть» (and `Esc` on desktop, with the same effect). While the screen is open the adventure hotkeys are blocked.
- The screen shows the hero by id; it is read from the state on every render, so a change made on it (a split, an equip) shows at once.

### Parts

| Part | Shows | Touch path |
|---|---|---|
| `HeroHeader` | portrait, name, class name, level | — |
| `PrimaryStats` | 4 values: attack, defense, power, knowledge (totals of `primary-skills.md`) | long-press a value: its breakdown by source (`breakdown(bonuses, type)`: base, each skill, each artifact, specialty) |
| `ExperienceMana` | experience and what the next level needs; spell points `current / max` | tap: a short card with the level, the experience to the next level and the daily regeneration |
| `MoraleLuck` | morale and luck values | tap: the list of their sources with values (the breakdown) |
| `Specialty` | specialty icon and one line | tap: what the specialty does at the current level |
| `SecondarySkills` | 8 cells, each the skill icon and its level; empty cells drawn empty | tap a skill: its information card |
| `PaperDoll` | every `SlotId` of `artifacts.md` around a figure: head, neck, shoulders, torso, right and left hand, 2 rings, feet, 5 misc, the spell book; the 4 war-machine slots as empty slots until stage 5 fills them; locked slots marked as held by their combination | tap to select, tap to place (below); long-press: information card |
| `Backpack` | the carried artifacts in order, scrollable | the same; the strip scrolls by swipe and by ‹ › buttons |
| `ArmyRow` | 7 slots with creature picture and count | tap to select, tap to move / merge / swap; «Разделить» for split; long-press: stack card |
| Buttons | «Уволить» (with confirmation), «Закрыть»; from stage 4 «Книга заклинаний» | tap |

### Layouts

- **`desktop`**: one window over the map. Left column: `HeroHeader`, `PrimaryStats`, `ExperienceMana`, `MoraleLuck`, `Specialty`, `SecondarySkills` (two rows of four). Right column: `PaperDoll` with the `Backpack` strip under it. `ArmyRow` across the bottom, with «Разделить», «Уволить» and «Закрыть» at its right end.
- **`compact-landscape`**: full screen with three tabs at the top — «Герой» (header, primary stats, experience and mana, morale and luck, specialty, secondary skills), «Артефакты» (paper doll and backpack side by side), «Армия» (army row, larger slots, split). The header line with name, level and «Закрыть» stays above the tabs.
- **`portrait`**: full screen, the same three tabs at the top, each tab a vertical scroll; the paper doll above the backpack; the army row wraps when its 7 cells do not fit the width; the name of the hero takes two lines where it must.
- **Names are whole** in every layout: a creature, an artifact and an empty place are named in full, in as many lines as needed. A cell of the army is at least 100 px wide, so that the longest word of a name fits, and on a phone held sideways the doll has as many columns of 83 px as fit.
- Safe areas: the full-screen forms keep their content inside `env(safe-area-inset-*)`. No horizontal scroll in any layout.

### Touch rules for every action

- Every tap target is at least **44 × 44** CSS px; nothing is reachable only by hover; no information sits only in a `title` attribute. Every action works by tap or long-press; desktop also allows dragging an artifact or a stack, with the same result as the two taps.
- **Army**: tap a stack (selected, highlighted), then tap a target slot — empty: the stack moves there; the same creature: merged; another creature: swapped. A second tap on the selected stack, or a tap elsewhere, clears the selection. A hero keeps at least one stack: a move or merge never leaves the army empty, which within one army is always true; the rule matters for the split and for the exchange screen.
- **Split**: select a stack of at least 2, tap «Разделить», tap an empty slot or a stack of the same creature: the split dialog opens with both counts, a slider, − and + buttons (one creature per tap, held to repeat) and a "half" button; confirm and cancel. The source keeps at least 1 creature.
- **Artifacts**: tap an artifact in a slot or in the backpack (selected), then tap a slot — a fitting slot equips it (a swap if occupied; `artifacts.md`), a non-fitting or locked slot shakes and stays unchanged — or tap the backpack strip to put it there. Equipping the last part of a combination assembles it at once; the screen shows the assembled artifact in its slot and the other slots as locked, with a short message.
- **Information**: long-press any artifact, skill, stack or value for its information card. A tap on a combination only selects it, as for any artifact.
- **Disassembling**: the information card of an assembled combination (long-press on it) carries a «Разобрать» button, which dispatches `disassembleArtifact`; the parts appear in their slots.
- **Spell book slot**: shows the book when the hero has one; it cannot be selected for moving.
- **Dismiss**: «Уволить» opens a confirmation with the hero's name and two buttons (confirm, cancel). The button is disabled, with a one-line reason under it, when dismissing is forbidden: the hero is the player's last hero and the player has no town (`our value`, the session rule that a player with neither loses; the reference forbids dismissing a hero whose loss loses the scenario). Dismissing closes the screen.

### Dialogs

- **Level-up dialog**: a modal over the map or any screen. It shows the new level, the primary skill gained (icon and +1), and two skill cards side by side — each card the skill icon, name, the level it gives (new at basic, or the next level) and a short description — each card a single button of at least 44 px. A tap on a card chooses it and closes the dialog; when more level-ups are pending, the next dialog opens at once, one per level, in order. With no skill to offer, the dialog shows the primary skill and a single confirm button (its label in `src/i18n/ru.ts`). On `portrait` the two cards stack vertically and the dialog scrolls inside if taller than the viewport.
- **Split dialog**: as above; fits in every layout without scrolling the page; on `portrait` a bottom sheet.
- **Dismiss confirmation**: a small dialog that fits and scrolls inside on `portrait`.
- **Combination information card**: a small dialog with the artifact's picture, name, description, its bonuses, its parts and the «Разобрать» button; it fits and scrolls inside on `portrait`.

### The card of a stack

- **What it shows**: the picture, the name and the number, attack, defense, damage, health, speed and steps, under «Особенности» the abilities by name, and the level with what it gives. The abilities (`our value`) are the creature's own and the trait of every stage the stack went through; a base stack has its own alone. They are the core's `stackAbilities` in the words of the battle card (`traitNames` in `src/app/describe.ts`), all in the text of the card, nothing by hover.
- **Where**: the hero screen, the exchange of heroes and the rows of a town. The card of a creature for hire, in a town or at a dwelling, names its own abilities; the one opened from the advancement window also those of the way that leads to it.
- **Size**: a card taller than the screen scrolls inside; held sideways its buttons stay at its lower edge.

### The tree of a line

- **What it shows** (`our value`): the base creature and, for each direction, the creatures of the stages, each with its picture, name and trait — seven for the present table. The way the stack went is marked «✓ пройдено», the creature it is now «● сейчас»: in words and by the frame, not by colour alone. `lineTree` (`src/app/lineTree.ts`) reads the stages and directions from their tables, so a further stage or direction is shown without a change.
- **Where it opens**: the button «Дерево линии» on the card of a stack — on the hero screen, the map, the kingdom overview, the town and in battle — and in the advancement window (`town-screen.md`). A creature of no line has no button.
- **Close**: «Закрыть» or `Esc`; it closes before what is under it.

### Stacks ready to advance

A stack that has all the experience of its stage, with another stage to follow, carries «▲» on its picture, and a line under the army names such stacks: «▲ можно развить: …». The same stands in the rows of a town, on the hero screen, on the exchange screen and in the kingdom overview (`our value`).

### Animation

- None required by the reference. Ours: a highlight on the selected stack or artifact, a short slide of an artifact into its slot, and a brief glow when a combination assembles. Final animation work is stage 9.
