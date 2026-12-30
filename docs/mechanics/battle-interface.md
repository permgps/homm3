# Battle interface: layout study of the battle panel and queue, the stack and hero cards, the exit dialogs, the tactics phase, the siege view and machine targeting

> Roadmap stage 5 · T-55, T-165…T-169 · Layout study: the reference battle screen studied by function only, from the wiki's pages and its copy of the original manual; no image stored and no look copied · Research date: 2026-12-07

This study covers the battle screen of stage 5 (index row T-55, *UI studied*): the battle panel with the turn queue, the stack information card with its active effects, morale and luck, the hero card, the retreat and surrender confirmations, the tactics phase and its placement, the siege view with catapult targeting, the machine targeting of the tent and the ballista, the cast button in its final place, and the battle log's new lines. The study was written before the screens; they are built in `src/ui/BattlePanel.tsx`, `src/ui/battle/**`, `src/app/battle/**` and `src/render/BattleScene.ts`. The rules it shows come from `battle-heroes.md`, `retreat-surrender.md`, `war-machines.md`, `siege.md`, `battle-ai.md` and the spell briefs; the spell book and the spell aiming of stage 4 are studied in `spell-book.md`.

## Reference layout (by function)

The reference battle screen is described in the original manual's combat chapter, copied on the wiki ([manual page 40](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40) to [manual page 48](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48)), and in the wiki's combat and cursor pages ([combat](https://heroes.thelazy.net/index.php/Combat), [cursors](https://heroes.thelazy.net/index.php/Cursors)). Only functions are recorded here, in our words.

### Areas and what each shows

| Area | Shows | Player's action |
|---|---|---|
| Battlefield | a picture of the terrain where the fight happens, a grid of 11 rows of 15 hexes (grid lines optional), obstacles, every stack as one figure with its count | the main input: move, attack, shoot, cast, aim machines ([manual page 40](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40), [manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41), [combat](https://heroes.thelazy.net/index.php/Combat)) |
| Sides | the attacker's army on the left, the defender's on the right; in a siege the defender behind the walls ([manual page 40](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)) | — |
| Heroes | each side's hero as a figure in the top corner beyond its edge of the field ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)) | a hero cursor over it ([cursors](https://heroes.thelazy.net/index.php/Cursors)) |
| War machines | the ammo cart, ballista and first aid tent beside their side's army ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)) | aimed by cursor when the hero controls them ([cursors](https://heroes.thelazy.net/index.php/Cursors)) |
| Control bar | buttons for combat options, surrender, retreat, auto combat, cast spell, wait, defend, and a message window with scroll arrows ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)) | click a button; scroll the messages |
| Message window | one line per event of the battle, scrollable ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)) | scroll |

The pages read show no turn-order strip on this screen: the acting stack is highlighted on the field and the order follows from the speeds ([manual page 42](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42), [combat](https://heroes.thelazy.net/index.php/Combat)).

### Acting by cursor

- The cursor tells what a click will do over each hex: walk, fly, attack in melee (the cursor points from the hex where the attacker will stand, eight directions), shoot, shoot with a penalty (range or wall), cast at a target, a sacrifice target, a teleport destination, a catapult target, a first aid target, information on a stack, a hero, or "not possible" ([cursors](https://heroes.thelazy.net/index.php/Cursors)).
- Moving: click a hex in range; attacking: click an enemy in range; shooting: click the enemy to shoot; a shooter fights in melee only next to an enemy ([manual page 42](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)). Wait and defend are buttons ([manual page 43](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_43)).

### Information on a stack

- A secondary click on a stack shows its information; an option chooses whether the full statistics or only the spells acting on it appear while the cursor rests over a stack ([manual page 48](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48)). The stack card of the hero screen lists attack and defense with their modified values, shots, damage, health and remaining health, speed, morale, luck and the spells acting on the stack ([manual page 28](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_28), studied in `hero-screen.md`).
- Morale and luck show on the field when they trigger (an extra action, a frozen turn, a lucky strike) and in the message window ([manual page 44](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_44)).

### Hero and spells

- The hero casts by the cast-spell button: the book opens, a spell is chosen, then a target is clicked with the spell cursor; once per round ([manual page 43](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_43), [combat](https://heroes.thelazy.net/index.php/Combat); `spell-book.md`).

### Retreat and surrender

- Two buttons on the control bar ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)). The surrender offer names its gold price, and the other side may decline it ([combat: surrender](https://heroes.thelazy.net/index.php/Combat)); the computer may itself prompt a player to retreat, and follow with the surrender price ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)). Each outcome — win, loss, retreat, surrender, a town held or lost — ends with its own short animated scene and tune ([combat: videos and audio](https://heroes.thelazy.net/index.php/Combat)).

### Tactics phase

- Before round one, the side with the tactics advantage moves the highlighted stack anywhere in its allowed columns; a "next creature" button highlights another stack, a "start combat" button begins the battle ([manual page 42](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)). Spells cannot be cast in the phase ([combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)).

### Siege view

- The siege field shows the walls with the gate (a drawbridge), the moat, the arrow towers, the attacking hero and its catapult ([manual page 46](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46)). With ballistics the player aims the catapult by clicking a wall part or tower under the catapult cursor ([cursors](https://heroes.thelazy.net/index.php/Cursors), [fortifications](https://heroes.thelazy.net/index.php/Fortifications)); otherwise it fires on its own.

### Machine targeting and automatic play

- With first aid the player picks the tent's stack with the first aid cursor; with artillery the ballista is aimed like a shooter ([cursors](https://heroes.thelazy.net/index.php/Cursors), [war machines](https://heroes.thelazy.net/index.php/War_Machine)). The combat options choose what auto combat runs: creatures, spells, catapult, ballista, tent; they also set animation speed, the hex grid, the movement shadow and the cursor shadow ([manual page 48](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48)).

### What is animated

- Creatures move, strike, shoot and die as figures on the field; morale and luck flash on the stack; spells play on their targets; the outcome scenes above. The pages read give no further detail of the animations.

### Sources of the study

- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 — sides, heroes' role, machines, round and actions, the end of a battle.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41 — the labelled combat screen: field, sides, hero, machines, control bar, message window.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42 — the tactics phase and its buttons; moving, melee, shooting.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_43 — casting, wait, defend, counterattacks.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_44 — morale and luck in battle.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_46 — the siege screen's parts.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_48 — combat options, auto combat parts, stack information on hover.
- https://heroes.thelazy.net/index.php/Cursors — the combat cursors.
- https://heroes.thelazy.net/index.php/Combat — the field size, the phases of a round, tactics phase, retreat and surrender, outcome scenes.
- https://heroes.thelazy.net/index.php/War_Machine and https://heroes.thelazy.net/index.php/Fortifications — machine and catapult control.

## Our design

Boundary: we take the functions of the reference battle screen as facts — a field of [11](https://heroes.thelazy.net/index.php/Combat) × [15](https://heroes.thelazy.net/index.php/Combat) hexes with both sides, their heroes and machines; a bar of actions with cast, wait, defend, auto, retreat and surrender; a message log; information on a stack with its active spells, morale and luck; a tactics phase with a start button; a siege view with walls, gate and tower and an aimed catapult; aimed tent and ballista. Its expression is not copied: no reference image is stored, and the layout, proportions, frames, icons (apart from some taken from game-icons.net, see `CREDITS.md`), colours, animations and every text are our own, in the project's stained wood, gilt frames and bronze buttons (`public/assets/ui/painted/`), with all labels in `src/i18n/ru.ts`.

### Battle panel and queue

- **`desktop`** (the existing side panel, width as today): from the top — the round title; the **hero row** (own hero's portrait, name, mana `current / max`; a tap opens the hero card); the active stack's card (existing `UnitCard`, with effects added, below; its «Скорость» and «Ход» are those of the moment, with haste or slowing, as in the full card and on the field); the **turn queue** (existing list, `our value`: 9 entries as today); the **action group**: «Колдовать» first, then «Ждать», «Защита», «Автобой»; the **exit row**: «Бежать» and «Сдаться — N» (N the price in gold, from `exitCheck`); the **log** (the last lines; scrollable inside its box). In the tactics phase the action group and the exit row are replaced by «Тактика: начать бой» and the line «Тактика: расставьте отряды в подсвеченных колонках».
- **`compact-landscape`** (the existing right column `battle-compact`): round title; the active-unit line (tap: stack card); the queue strip (icons at least **44 × 44** CSS px, `our value` — today's 38 px icons are raised); a vertical button column: «Колдовать», «Ждать», «Защита», «Бежать», «…». The «…» button opens a sheet with «Сдаться — N», «Автобой», «Журнал» and the hero card. When the column has room for all (viewport height ≥ **400** CSS px, `our value`), «Сдаться» and «Автобой» stand in the column and «…» holds only the rest. The column never scrolls on the player's move: below **393** CSS px of height (`our value`) the round title is smaller and «Бежать» stands in «…» beside «Сдаться», where the cards of two heroes share a row, so that «Закрыть» is in view without scrolling; while a stack is chosen for the banner, that question and «Оставить как есть» take the place of the commands.
- **`portrait`** (the existing bar under the field): the active-unit line and queue strip above; a **bottom action bar** of four buttons: «Колдовать», «Бежать», «Сдаться», «…» — the four new battle actions of the user's list («Колдовать», «Бежать», «Сдаться», «Тактика: начать бой», `fixed by the user`), with «Тактика: начать бой» replacing the bar in the tactics phase. «…» opens a bottom sheet with «Ждать», «Защита», «Автобой», «Журнал», the hero card. When the bar is narrower than 4 × 44 CSS px plus gaps (`our value`), «Сдаться» moves into «…». Cards, the hero card and the spell book open full screen; the rotate hint stays while nothing is aimed at.
- Every disabled button shows its reason as visible text beside or under it (not in a `title`): «Нет героя», «Против нейтралов нельзя», «Не хватает золота», «Сейчас нельзя» (exact wording in `src/i18n/ru.ts`), from `exitCheck`'s reasons; «Колдовать» keeps its stage-4 reasons.

### Strike queries

What a stack can strike with, from where, and what comes of it are questions to the core (`src/game/battle/strikes.ts`), and none of them changes the state. The reference tells the player the same by its cursor; the form of queries is `our value`.

- **A type is a record** of `STRIKE_TYPES`: `melee`, `shoot`, `lineBreath`, `creatureCast`. Its handler says whether the unit has the type at all, why it cannot use it now, what is left of its supply, from which places a target can be struck, and how the strike is made. `isLegal`, `applyAction`, the forecast and the computer player go through the same handler, so an offer and the rule cannot differ. A new type is one more record.
- **`strikeOptions`** gives the types the unit has, each open or with the first true reason of `controlled`, `noShots`, `noUses`, `enemyNear`, `noTarget`. Nothing is offered during the placement and after the end.
- **`strikePlaces`** gives the places for a target: the hexes of the head for a blow, the unit's own hex for a shot, the directions of the lines the target stands on for a [breath](line-breath.md). Without a place it says the first true reason of `notEnemy`, `typeRefused`, `held` (bound), `zone` (it would be reached if there were no zones), `noRoom` (a hex beside the target lies within the steps, but the stack does not fit there), `tooFar`. A type refused with `noTarget` still answers for each target.
- **`strikePreview`** tells what comes of a strike, or null when it is not legal: the target, the answer, everyone else hit with the side they fight for now, the named causes, the helpers and the holders of zones at the place. The ranges cover the whole action, both blows or shots together.
    - It tries the strike on copies of the battle with the rules of the strike itself (`rehearsal.ts`). Every blow is tried at its least and at its greatest, and at the last amount that leaves the target alive and the first that kills it, because a second blow and the answer depend on that.
    - Luck and what abilities do by chance are left out; what is certain is in.
    - Whether a second blow can follow is asked of the stack, not of the first blow at its least: a weak first blow leaves many to answer, and they may kill the attacker where a strong one would not.
    - When health is thrown back and the attacker strikes twice, the least and the greatest sum may lie between the ends of the first blow. Then its range is halved where a better sum may still be, at most 40 times; what is left open is told by its bound. When two or more others stand in the arc and throw health back, each of them that a stronger blow would kill counts as one health more burnt off the attacker before it strikes the next. So no result lies outside the range, and the damage is hardly ever wider than what can happen.
    - Losses are told a little wider, by a creature or so, when the health of a stack shifts between two blows (thrown back damage, drained life, rising again).
    - A mine or quicksand that the enemy has hidden is left out, so the forecast does not betray it; a trap the side can see counts.
- A cast has a record for `strikeOptions` alone. Its spell and target go on being checked by `castRefusal`.
- **Tests**: `src/game/battle/strikes.test.ts` makes 240 fields (field and siege, large and small stacks, zones, relief, a ballista) and compares every hex with `isLegal`, and the forecast with the events of real strikes. For 520 fields of small stacks every amount of every blow is played: double strikes and strikes along an arc, with thrown back damage, drained life, rising again and a banner. No result lies outside the forecast.

### Aiming a strike

In the reference the cursor is the whole aim: it points from the hex where the attacker will stand to the target, and one click strikes ([cursors](https://heroes.thelazy.net/index.php/Cursors), [manual page 42](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)). We take that function — the player chooses the side, one click of the mouse strikes — and show the answer on the field instead of in the cursor, because a finger has no cursor. The form is `our value`.

- **Three questions** are answered on the field at any moment of aiming. *What with*: the pressed button of the row «Чем бить» and the sign of the type at the target, where it hides neither a marker nor the arrow. *Where I will stand*: the half-transparent figure of the stack on the chosen hexes, turned as it will stand (`strikeStance`), and the way to it. *Whom and from which side*: an arrow from that figure to the target, the outline of the target and of everyone else who will be hit; own stacks among them have another colour and an exclamation mark. A shot has no ghost, but a dashed line from the shooter to the target.
- **One state, two inputs.** `AimState` (`src/app/battle/aim.ts`) holds the type, the target, the place and a move hex touched before the target. It changes only in `aimReduce`, a pure function; the mouse and the finger are two sets of its inputs. Places, reasons and numbers come from [the queries](#strike-queries). The aim is never saved.
- **Mouse.** Over an enemy the place on the pointer's side is chosen: of the directions from the centre of the target's body to the centres of the acting body in each place, the one with the smallest angle to the direction of the pointer. So every free place can be reached without leaving the target. The choice changes only when the new angle is smaller by `AIM_SWITCH_MARGIN` (**5** degrees), otherwise it would tremble at a border. Equal angles: the lower hex index; the pointer in the very centre changes nothing. Over a hex beside an enemy it is an ordinary move, without a forecast. One click strikes what is shown.
- **Touch.** The first touch of an enemy aims at the best place: the highest mean damage to all enemies hit less the mean damage to own stacks hit; then the shorter way; then the lower hex index. The other places have markers, each in the centre of the body that would stand there, so no two share a point. A touch chooses the nearest centre among the places that cover the touched hex and those within `AIM_TOUCH_PX` (**22** CSS px, half of a tap target); it never strikes. A second touch of the target or the button «Ударить» («Выстрелить») strikes. «Отмена» or a touch elsewhere cancels and does nothing more. On a phone these two buttons stand in the place of the commands while the aim is on. A touch of a hex with an enemy is always a touch of that enemy.
- **A breath along a line** ([line-breath](line-breath.md)) is aimed by its direction alone, with or without a target; there is no ghost and no arrow. The line is lit along its whole length and the damage stands over every stack on it, own stacks in their colour with «!»; the window, the status line and the button say «заденет своих: …» with their names.
    - *Mouse.* The line follows the pointer, whatever it is over: of the directions that have a hex, the one nearest to the direction from the breather's head to the pointer, with the same `AIM_SWITCH_MARGIN`. One click breathes. A line without an enemy is drawn grey, the status line says «На этой линии нет врага», and a click does nothing, not even a move.
    - *Touch.* As soon as the type is chosen, every line has a round marker on its first hex, for a two-hex breather the backward one behind the tail. A line without an enemy has a grey marker with a bar; a direction whose first hex is outside the field or an obstacle has none. Where an enemy stands on that hex the marker is drawn on its far edge, and a touch of the figure is a touch of the enemy. A marker chooses the direction and never breathes. The first touch of an enemy, also after a marker, chooses the direction that hits it: the present one when it does, of several the one of the higher worth, then the lower number. The next touch of the same enemy or «Выдохнуть» breathes. «Отмена» or a touch elsewhere takes the direction back; the markers stay.
    - *Small field.* It comes closer to the breather with its markers and the chosen line, and to the stacks on it when there is room.
- **First the place, then the target.** A touched move hex is remembered; when the enemy touched next can be struck from it, the aim starts there, and for a shooter with the type «Ближний бой». The button «Выстрел» (or «Дыхание») pressed after that touch is the newer word: the hex is forgotten.
- **Type.** By default a shot when shooting is possible, else melee. The row «Чем бить» is seen on the player's turn when the stack has more than one type; a type that is refused stays there with its reason in words («враг рядом», «нет выстрелов», «нет выдохов» and «нет чар» for a supply used up). The choice lives until the stack's own action or the end of its turn, also through a spell of the hero and the passing of the banner. Whoever plays that action ends it: auto-battle that begins with a spell of the hero, a turn lost or taken away by a spell, waiting and the second turn of good morale all leave the default type to the next turn (`StrikeAim.newTurn`). A change of the type keeps a target that the new type can strike. «Колдовать» of a casting creature is a button of this row and opens the present choice of spells.
- **Refusals** are said in words, from the reasons of `strikePlaces`: «не дойти», «держит зона врага», «место занято».
- **What drops the aim**: a window over the battle (options, saves, spell book, log, an exit's question, the «…» sheet), auto-battle, a spell, the passing of the banner, «Отмена», the end of the turn. The cards of stacks, heroes and relief do not.
- **The forecast window** shows damage and losses, the answer, the named causes, everyone else hit — own stacks with a sign, another colour and the word «свои» — and «рядом ещё N врага» when the place lies in the zone of enemies besides the target. On a phone held sideways more than one other stack hit is given as totals; the full list is in the target's card. The window lets touches through and stands off the target, the ghost, the markers and the line of a breath: at the middle or a side of the free part of the field, below or above, else at any place there that covers none of them. Only when there is no such place does it cover the least, a place to strike from before the target or a marker (`placeForecast`).
- **Small field.** Under touch, when a hex is narrower than **44** CSS px or a part of the clash is out of sight or covered, the field smoothly comes closer until target, ghost and markers are in view beside the forecast. It is the same view as the one of the pinch, up to a hex of 60 px.
    - *What is free.* The status line (also of two lines) and the row «Чем бить» lie over the field; while the aim is on, the edges of the field stop at them and not at the edge of the screen, so the last row can be lifted over them (`frameClash`, `FieldView.clamp`). Room is kept for one more line of the status and of the forecast where there is enough. Hexes narrower than 44 px are drawn only when a long forecast leaves no other way to show everything.
    - *Another place or direction* moves the field only when something aimed at stays covered for 450 ms (`MEND_MS`), so that nothing slips away from under a second quick touch; never after the player has moved the field.
    - *A spell aimed by a finger* does not enlarge the field; it moves it when the hex or a stack the spell reaches is under a bar.
    - *The hint to turn the phone* gives way while something is aimed at (a strike, a breath, a spell, the place of a stack in the tactics phase, the banner) and comes back after it, unless it was closed. Only its cross takes touches.
    - After the strike or the cancel the former view returns, unless the player has pinched or dragged the field meanwhile. A tablet has this view too.
- **`Esc`** steps back once per press: an aim made by touch, then a type that is not the default, then the system options. An aim that is there only because the mouse points at an enemy does not hold it.
- **Tests**: `src/app/battle/aim.test.ts` — every transition by mouse and touch, and on a generated set of fields the strike against the shown place and the shown list of those hit.

### Stack card with active effects

- Opens by a long-press on a stack, a tap on the active-unit line or a queue icon, or a right-click on desktop; closes with «Понятно» or ✕ (and `Esc`).
- Shows: creature picture, name, count; attack and defense as `modified (base)`; damage range; health of the top creature `hp / max`; speed and the length of a move («Ход», [battle-zones](battle-zones.md)); shots left (∞ with an ammo cart standing); morale and luck values, each with its list of sources (the bonus `breakdown`); its abilities as short lines; **active effects**: one row per effect — the spell's icon, its name, and the rounds left (from the unit's timed bonuses, «ещё N р.»), «до конца его хода» for the cold of a breath, or «до конца боя» for an effect without rounds; what is left of a breath («Дыхание»), and what burning ground does to the stack; a war machine shows its action («стреляет», «лечит», «подвозит стрелы», «бьёт по стенам») and who controls it (the hero or «сам»).
- On `portrait` it is a full-screen sheet that scrolls inside; on the others a dialog that fits the viewport and scrolls inside.

### Morale and luck on the field

- When morale or luck triggers, an icon pops over the stack for about **0.8** s (`our value`) and the log gets a line; a frozen turn shows a grey icon. The values are on the stack card.

### Hero card

- Opens by a tap on a hero figure in its corner of the field (a tap target of at least **44 × 44** CSS px around it, `our value`), on the hero row of the desktop panel, or from the «…» sheet. Shows: portrait, name, class and level; the four primary skills (totals); mana `current / max`; whether it has cast this round; the spells it has cast in this battle (`sides[s].spellsCast`, icon and name, in order); for the own hero the battle skills that act here (tactics, artillery, ballistics, first aid levels). The enemy hero's card shows the same read-only. A hero with no book shows «Нет книги заклинаний». Closes with «Понятно» or ✕.

### Retreat confirmation («Бежать»)

- «Бежать» (button; desktop hotkey `R`) opens a confirmation dialog: title «Бежать с поля боя?»; body: the army is lost, the hero keeps level, skills, artifacts and spells and returns to the tavern of its kingdom; buttons «Бежать» (primary) and «Остаться». The panel button is «Бежать», not «Отступить» (`fixed by the user`); the adventure encounter dialog's «Отступить» is a different control and keeps its label.
- Confirm sends the `retreat` action; the battle ends with the retreat result window (our wording) and the map returns.

### Surrender confirmation («Сдаться»)

- «Сдаться — N» opens a confirmation dialog: title «Сдаться?»; body: the price «Цена: N золота», the gold on hand «В казне: M», and what is kept (the surviving army and the hero, who returns to the tavern); buttons «Сдаться» (primary) and «Остаться». No answer from the other side is awaited (`retreat-surrender.md`, deviation (a)).
- Disabled with its reason when `exitCheck` refuses: against a side without a hero, without the gold, as a town's defender, in the tactics phase, on the enemy's turn.

### Tactics phase («Тактика: начать бой»)

- On entering the phase the allowed columns are tinted on the field; the side's stacks have a thin outline. Tap a stack: it is selected; tap a tinted free hex: it moves there (`tacticsMove`); tap another stack to switch (the reference's "next creature" is the tap itself); a long-press still opens its card. Hexes outside the strip or on a wall show the "not possible" mark and the status line says why.
- «Тактика: начать бой» ends the phase (`endTactics`); every other battle button is hidden in the phase. A side without the strip sees the line «Противник расставляет войска» while the computer ends its phase.

### Siege view and catapult targeting

- The field draws the wall hexes of `SIEGE_LAYOUTS.standard` as wall pieces with three looks — whole, damaged (hit points below full), destroyed (rubble, walkable); the gate as a closed gate or a broken one; the tower beyond the right edge next to row **3** (`siege.md`), drawn with its hit points; the moat hexes are not drawn (not built). Each part's hit points show as small pips (`our value`).
- When a controlled catapult acts (attacker with ballistics), the targets are outlined and each shows its hit chance in percent (`catapultHitChance`). **First tap** on a part aims: it is highlighted and the status line reads the part, its hit points, the chance and the shots left this turn; **second tap** on the same part fires (`catapultShot`). An uncontrolled catapult fires by itself; its shot plays as an arc and a hit or miss mark, and the log names the part.
- The tower's shot plays as an arrow from the tower to its target at the start of the round, with a log line.

### Machine targeting

- **Ballista** (controlled): enemy stacks are outlined as shot targets; first tap previews the damage range and expected kills in the status line, second tap shoots, exactly as for a shooting creature.
- **First aid tent** (controlled): own hurt stacks are outlined; first tap previews «лечение до N» from `healPreview`, second tap heals; a full-health stack shows «здоров» and is not a target.
- **Defending hero's tower** (artillery): aimed like the ballista when the hero is the player's.
- An uncontrolled machine acts by itself; the log says what it did.

### Cast button in its final place

- «Колдовать» is the first button of the action group in every layout (desktop panel, compact column, portrait bar); an acting creature caster has its own «Колдовать N» in the row «Чем бить» ([aiming](#aiming-a-strike)). Disabled with its reason when the hero already cast this round, has no book or no mana, or in the tactics phase. Desktop hotkey `C` presses it (the button shows «C» in its corner while the input mode is mouse).

### Battle log

- New lines (our wording, `ru.battle`): hero casts a spell (by side and hero name), a stack resists, an effect starts and ends, a creature casts, an ability triggers (named), good or bad morale, luck, a ballista shot (damage, kills), a tent heal (hit points), a catapult shot (part, hit or miss, points), a part destroyed, the gate destroyed, the tower's shot, the tactics phase ended, a retreat, a surrender with its price. Round lines stay. On phones the full log opens from «Журнал» (in «…» on `portrait`).

### Touch and keys

- Every action has a tap path; first tap aims and previews, a second tap on the same target acts; the side of a melee strike is chosen by its marker ([aiming](#aiming-a-strike)); long-press opens a card; nothing needs hover or keys. Tap targets are at least **44 × 44** CSS px (`fixed by the user`: «цели касания от 44 px»); safe areas are respected (`env(safe-area-inset-*)`) in the portrait bar and sheets; no page scrolls sideways.
- Desktop hotkeys: `C` — «Колдовать», `R` — «Бежать» (opens its confirmation); each has its visible button. While a card, a sheet or a confirmation is open the battle hotkeys do nothing; `Esc` closes the top one and `Enter` presses its primary button. The existing `W`, `D`, `A` keep their meaning.

### Animation

- Ours, minimal in stage 5: the catapult's stone arc and a dust puff on a hit; a crack overlay on a damaged part and rubble on a destroyed one; the tower's arrow; a short green glow on a stack healed by the tent; the morale and luck icon pop; the retreat result window slides in. Painted animation work is stage 9's (`visual-study.md`).
