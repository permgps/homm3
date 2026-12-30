# Hero meeting: two own heroes trading stacks, artifacts and war machines, splitting stacks, spell teaching between them, and the exchange screen

> Roadmap stage 7 · T-70 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes what happens when two heroes of one player meet on the map: how the meeting starts and what it costs, what the two heroes may hand to each other (stacks, artifacts, war machines; never the spell book), the rule that each hero keeps at least one stack, splitting a stack across the two armies, and the spells the two heroes teach each other through the Scholar skill. The last two sections study the reference exchange screen by function and give our own design for it. The stack moves inside one army are `hero-screen.md`'s and `hero/army.ts`'s; artifact moves and the paper doll are `artifacts.md`'s; the Scholar and Wisdom level values are `secondary-skills.md`'s; the trade between a garrison and a visiting hero in a town is `garrison.md`'s. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

- **No wiki page of its own.** The wiki has no page for the meeting or its screen (the study names `Hero_meeting` and `Trade` both answer "not found"); the rules below come from the original manual pages on the wiki and from the pages of the things traded. This was already noted for the hero screen (`hero-screen.md`).
- **Starting a meeting.** The player selects one of its heroes and clicks another of its own heroes; the first hero walks up to the second and, once it reaches it, the trade screen opens ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32); the map cursor for a hero one may trade with, [manual page 19](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_19)). Heroes never share a tile: the moving hero stops on the tile next to the other one.
- **What it costs.** The walk to the other hero costs the usual step costs (`core-numbers.md`, [movement](https://heroes.thelazy.net/index.php/Movement)). Whether the meeting itself costs movement points is not stated on any page read.
- **Movement is not traded.** A hero's daily movement is computed once at the start of the day from its slowest creature; handing over a slow creature or receiving a fast one during the day neither adds nor removes points ([movement, base movement](https://heroes.thelazy.net/index.php/Movement)).
- **Stacks.** On the trade screen the player moves, splits, merges, swaps and dismisses stacks exactly as on one hero's screen, and may do so across the two armies ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32); the single-army gestures on [manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29) and [manual page 30](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30)). A stack holds one creature kind, an army has from **1** to **7** stacks ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack)).
- **Each hero keeps a stack.** A hero must always lead at least one stack, so the trade screen refuses to give away or dismiss a hero's last stack ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32), [manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **Splitting.** A stack of at least **2** creatures is split by choosing a target slot — an empty one or a stack of the same creature, in either army — and setting the split with a slider; the source keeps the rest ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **Artifacts.** An artifact can be moved from either hero's slots or backpack to an empty backpack place or to a matching empty slot of either hero ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)); the paper-doll rules are `artifacts.md`'s.
- **The spell book stays.** The book cannot be handed to another hero ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)).
- **War machines.** Every machine except the catapult may change hands between two heroes; none can be dismissed or put in a backpack ([war machine](https://heroes.thelazy.net/index.php/War_Machine)). Each machine has its own slot, so a hero receives a machine only when that slot is empty (`artifacts.md`, `war-machines.md`).
- **Spell teaching (Scholar).** When two heroes meet, the Scholar skill lets them teach each other the spells of their books: up to level **2** at basic, **3** at advanced and **4** at expert ([scholar](https://heroes.thelazy.net/index.php/Scholar)). The teaching goes both ways, and one hero with the skill is enough for both to learn from each other's book ([scholar](https://heroes.thelazy.net/index.php/Scholar), commentary). A spell of level 3 or higher is learned only with enough Wisdom — basic for level **3**, advanced for **4**, expert for **5** ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)); level **4** is the highest a hero can learn this way ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)). A hero learns into its spell book, so a hero without a book learns nothing ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)). The exchange happens by itself when the heroes meet; no question is asked (the later edition's changelog speaks of heroes being made to exchange spells, [changelog](https://heroes.thelazy.net/index.php/Horn_of_the_Abyss_%28Changelog%29)).
- **Allies.** Between heroes of two allied players the trade is one-way: the visitor may give but not take ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)).
- **Where.** In the reference edition the meeting takes place on the map only; a town has its own two-row exchange between garrison and visiting hero (`garrison.md`).

## Edge cases

- **Last stack.** Moving, merging into the other army or dismissing a hero's only stack is refused; swapping it with a stack of the other hero is allowed, since both still lead one stack (derived from [manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32) as `garrison.md` does for the town rows).
- **Full army.** A stack moved to the other hero needs an empty slot or a stack of the same creature; with seven different stacks the move is refused, a swap still works ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack): at most **7** stacks).
- **A split onto the other army** fills an empty slot there or adds to a stack of the same creature; the source keeps at least **1** creature ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **A slow creature handed over** leaves both heroes' movement points as they are until the day ends ([movement](https://heroes.thelazy.net/index.php/Movement)); the next day's movement is computed from the new army.
- **A war machine into an occupied machine slot** is refused; a catapult never moves ([war machine](https://heroes.thelazy.net/index.php/War_Machine)).
- **An assembled combination** moves as one artifact and frees the slots it held (`artifacts.md`); a part equipped onto the receiver that completes a combination assembles it there (`artifacts.md`, the automatic assembly).
- **Scholar with two skilled heroes.** The pages read do not say whose level counts when both heroes hold the skill; since one hero's skill already serves both, the higher of the two levels is used (derived: one skilled hero suffices, [scholar](https://heroes.thelazy.net/index.php/Scholar)).
- **Scholar and a learner without Wisdom** learns only spells of level 1 and 2 ([wisdom](https://heroes.thelazy.net/index.php/Wisdom)); a learner without a book learns nothing; a spell already known is not learned twice.
- **A garrison hero** sits inside its town and is not on the map (`garrison.md`); a hero on the map cannot meet it from outside. Trading with it is the town screen's job.

## Reference edition vs later edition

- The later edition adds a hero-exchange button to the town screen, so a garrison hero and a visiting hero can open the same exchange screen in a town, and it triggers the Scholar spell exchange there too ([changelog](https://heroes.thelazy.net/index.php/Horn_of_the_Abyss_%28Changelog%29)). Not adopted: the town keeps `garrison.md`'s two rows, and Scholar acts on the map meeting only.
- The later edition lets war machines (not the catapult) be dismissed ([war machine](https://heroes.thelazy.net/index.php/War_Machine)). Not adopted.
- The later edition adds a cannon that shares a machine slot ([war machine](https://heroes.thelazy.net/index.php/War_Machine)). Not adopted (no cannon in `war-machines.md`).
- Stack rules, the last-stack rule, the split, artifact moves, the spell book and the Scholar levels: no known differences on the pages read.

## What we adopt

Boundary: the meeting of two own heroes from adjacent tiles, the free trade of stacks across both armies with move, merge, swap and split, the rule that each hero keeps at least one stack, artifact moves between both heroes' slots and backpacks, war machines that move except the catapult, the spell book that never moves, movement fixed at the start of the day, and the two-way spell teaching of Scholar up to level 2, 3, 4 limited by the learner's Wisdom and book are game rules adopted as facts; no screen picture, layout proportion, icon, frame, text or proper name of the reference game is copied, the exchange screen is our own design (*Our design*), and every label is ours in `src/i18n/ru.ts`.

- **Meeting.** A route whose last tile holds another hero of the same player ends in a meeting: the moving hero walks the route up to the tile before it and stays there; the two heroes must stand on adjacent tiles (8 neighbours, as `artifacts.md`'s transfer). The meeting emits `heroesMet { heroId, otherId }` and the shell opens the exchange screen for the pair. A hero standing next to an own hero opens the screen by tapping it.
- **Cost of the meeting.** The meeting itself costs **0** movement points (`MEETING_MOVEMENT_COST`, `our value`; no page read states a cost) and is possible with **0** points left, since the heroes are already adjacent; the walk before it costs its normal steps.
- **Stacks** (`moveStack`, `splitArmyStack` with `ArmyRef` of either hero, `hero/army.ts`): every move of one army is also allowed between the two armies — empty slot: move; same creature: merge; another creature: swap. Each army keeps at most `MAX_ARMY_SLOTS` = **7** stacks ([troop stack](https://heroes.thelazy.net/index.php/Troop_stack)) and at least **1** ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)). Dismissing a stack on the exchange screen follows the hero screen's dismiss rule for that hero.
- **Split** across the two armies: the source keeps at least **1** creature, the part goes to an empty slot or onto the same creature in either army ([manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29)).
- **Artifacts** (`transferArtifact`, `artifacts.md`): from a slot or the backpack of one hero to the other's backpack or to a matching empty slot; equipping on the receiver goes through `equip`, so a completed combination assembles. The spell book never moves ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)).
- **War machines**: a ballista, ammo cart or first aid tent moves to the other hero when that hero's slot of the same machine is empty; the catapult never moves; no machine goes to a backpack ([war machine](https://heroes.thelazy.net/index.php/War_Machine)).
- **Movement points** do not change when creatures change hands during the day ([movement](https://heroes.thelazy.net/index.php/Movement)): `Hero.mp` is untouched by the exchange; the next day start recomputes from the new army (`core-numbers.md`).
- **Scholar** (`magic/learn.ts` `scholarExchange`): when the meeting starts, before the screen opens, both heroes learn each other's spells at once. The limit is `L = max(scholarSpellLevel of A, scholarSpellLevel of B)` — the bonus `scholarSpellLevel` is **2**, **3**, **4** at basic, advanced, expert (`secondary-skills.md`; [scholar](https://heroes.thelazy.net/index.php/Scholar)); `L = 0` when neither has the skill. A spell `s` of the other hero's book is learned when `level(s) ≤ L`, `level(s) ≤ learnableSpellLevel(learner)` (the Wisdom limit of `mage-guild.md`: **2** without Wisdom, **3**, **4**, **5** with it, [wisdom](https://heroes.thelazy.net/index.php/Wisdom)), the learner has a spell book, and the learner does not know it yet. Events: one `spellLearned` per spell, the same event as the guild's (`magic/learn.ts` `learnSpell`).

## What we change and why

- **The meeting costs nothing and works with 0 points** (`our value`): no page read gives a cost; a meeting moves no one, and charging a step would forbid trading at the end of a day for no rule-based reason.
- **Authority** ([creature-growth-paths](creature-growth-paths.md), from 2026-12-29): a stack goes to the other hero only as far as its Authority allows; refused whole, the screen offers the greatest number that fits, and a swap is asked of both heroes and is whole or refused.
- **No allied one-way trade**: the game has no alliances (as `artifacts.md` already states).
- **No exchange screen inside a town**: the later edition's town button is not adopted; in a town the two heroes use `garrison.md`'s rows (swap the heroes, trade stacks with the garrison).
- **Whose Scholar level counts** — the higher of the two (above, *Edge cases*): the pages read do not say; this reading follows from one skilled hero being enough.
- **No quest log button**: the reference screen has one ([manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32)); the game has no quest log: errands ([errands](errands.md)) are shown in the tavern.

No part of this brief was stopped.

## Formula

```
canMeet(state, a, b):
    a ≠ b, owner(a) = owner(b), neither is a garrison hero,
    max(|a.x − b.x|, |a.y − b.y|) = 1                        // adjacent, 8 neighbours

meet(state, a, b):                                          // last step of a's route onto b's tile, or a tap on b
    refuse "rule" unless canMeet
    a.mp −= MEETING_MOVEMENT_COST                            // 0
    events = [heroesMet { heroId: a, otherId: b }]
    events += scholarExchange(state, a, b)
    return events                                            // the shell opens the exchange screen for (a, b)

scholarExchange(state, a, b):
    L = max(total(heroBonuses(a), "scholarSpellLevel"), total(heroBonuses(b), "scholarSpellLevel"))
    if L = 0: return []
    events = []
    for (from, to) in [(a, b), (b, a)]:
        if not hasSpellBook(to): continue
        for s in from.spells (book order):
            if s ∉ to.spells and SPELLS[s].level ≤ L and SPELLS[s].level ≤ learnableSpellLevel(state, to):
                events += learnSpell(state, to, s)           // spellLearned
    return events

moveStack / splitArmyStack between ArmyRef { hero a } and ArmyRef { hero b }:
    refuse "rule" if a or b would lead 0 stacks, or the target army would exceed MAX_ARMY_SLOTS
    split: 1 ≤ count ≤ source.count − 1
    neither hero's mp changes

transferArtifact(from hero, location, to hero, target): artifacts.md rules; the spell book and the catapult never move;
    a war machine moves only into the receiver's empty slot of that machine
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `MEETING_MOVEMENT_COST` | 0 | `our value` (*What we change and why*) |
| `MAX_ARMY_SLOTS` | 7 | exists; [troop stack](https://heroes.thelazy.net/index.php/Troop_stack) |
| `SPELL_LEVEL_WITHOUT_WISDOM` | 2 | exists (`mage-guild.md`); [wisdom](https://heroes.thelazy.net/index.php/Wisdom) |

The Scholar limits **2**, **3**, **4** and the Wisdom limits **3**, **4**, **5** live in `SKILLS` as the bonus rows `scholarSpellLevel` and `learnSpellLevel` (`secondary-skills.md`), not in `config.ts`.

## Content tables

No new table. The meeting reads existing ones:

| Thing | Table | Moves at a meeting | Source |
|---|---|---|---|
| creature stacks | `Hero.army` (`ArmySlot[]`, 7 slots) | yes: move, merge, swap, split; each hero keeps 1 | [manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32) |
| artifacts in slots and backpack | `Hero.artifacts`, `ARTIFACTS` | yes, by `artifacts.md`'s rules | [manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32) |
| spell book (`spellbook`) | `ARTIFACTS.spellbook` | no | [spell book](https://heroes.thelazy.net/index.php/Spell_Book) |
| `ballista`, `ammoCart`, `firstAidTent` | `WAR_MACHINES` | yes, into an empty slot of that machine | [war machine](https://heroes.thelazy.net/index.php/War_Machine) |
| `catapult` | `WAR_MACHINES` | no | [war machine](https://heroes.thelazy.net/index.php/War_Machine) |
| known spells | `Hero.spells` | copied by Scholar only, never removed | [scholar](https://heroes.thelazy.net/index.php/Scholar) |

## Tests

The user's acceptance: exchange tests and the screen by touch. Expected values are literals with `// brief: docs/mechanics/hero-meeting.md#…`; inputs marked `example` are ours.

- **Meeting from an adjacent tile**: hero A routed onto own hero B's tile stops on the tile before it, B does not move, the event `heroesMet` names both; A's points drop by the walk only (with **0** points left next to B, `example`, the meeting still happens). An enemy hero on that tile still gives the battle encounter, not a meeting.
- **Not adjacent / a garrison hero / another player's hero**: refused or no meeting; state unchanged.
- **Stacks across armies**: A (`example`: 10 and 5 of two creatures) gives the 5 to B's empty slot; merging into B's stack of the same creature adds the counts; giving A's last stack is refused with the state unchanged; swapping A's last stack with a B stack is allowed.
- **Full army**: B with **7** different stacks cannot receive a new creature; a swap works.
- **Split across**: A's stack of **10** (`example`) split **3** onto B's empty slot leaves **7**; a split of **10** or **0** is refused.
- **Movement unchanged**: A with points **900** (`example`) hands its slowest stack to B; both heroes' `mp` stay as they were.
- **Artifacts**: a ring from A's backpack to B's empty ring slot; to B's backpack; the spell book cannot move; the last part of a combination equipped on B assembles it (`artifactAssembled`).
- **War machines**: A's ballista moves to B without a ballista; refused when B has one; the catapult never moves.
- **Scholar** ([scholar](https://heroes.thelazy.net/index.php/Scholar), [wisdom](https://heroes.thelazy.net/index.php/Wisdom)): A with expert Scholar knows spells of levels 1, 3, 4, 5 (`example`); B with a book and advanced Wisdom learns levels 1, 3, 4 but not 5; B without Wisdom learns only level 1; B without a book learns nothing; B's spells of level ≤ **4** reach A the same way; with only basic Scholar (**2**) a level-3 spell is not taught; neither hero with the skill → no spell moves; a known spell is not added twice.

## Reference layout (by function)

Described by function only, from [manual page 32](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32) (the screen's labelled parts) and [manual page 29](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29) (the split control); no picture is stored or copied.

| Area | What it shows | How the player acts |
|---|---|---|
| Two hero headers, one per side | each hero's portrait and name | — |
| Primary skills | the four primary skills of each hero | read only |
| Secondary skills | each hero's secondary skills | read only |
| Two equipment areas | each hero's slots and backpack | drag an artifact to an empty backpack place or a matching empty slot of either hero |
| Two army rows | each hero's seven stack slots | move, merge, swap, dismiss across both rows; a hero's last stack is kept |
| Split button and split control | a slider between the two counts with confirm and cancel | select a stack, press split, pick an empty slot or the same creature in either row, set the slider |
| Buttons | quest log, spell book, exit | open, open, close the screen |

The screen opens when the moving hero reaches the other one and closes with the exit button; there is no confirmation of the trade — each move applies at once.

## Our design

The exchange screen's functions — both heroes' skills, armies, slots and backpacks, the cross-army stack moves, the split control and the artifact moves — are taken as facts; the look, the proportions, the frames and every label are our own, built from the project's painted interface pieces (stained wood panels, gilt frames, buttons), with texts in `src/i18n/ru.ts`. Every value in this section is `our value`.

- **Component**: `src/ui/hero/HeroExchangeScreen.tsx`, opened by `PresenterHost.showExchange(a, b)` on `heroesMet`; the pair lives in `useExchangeUI.pair` (`src/app/controller.ts`). It reuses the hero screen's parts: `HeroHeader` (portrait, name, level), `PrimaryStats`, `SecondarySkills`, `ArmyRow`, `PaperDoll`, `Backpack`, `SplitDialog`, `InfoCard`.
- **Per hero panel**: portrait and name, level; the four primary skills; the secondary skills as icons with level; the army row of 7 slots; the paper doll with its slots (the spell book slot shown, never movable; the machine slots); the backpack strip.
- **`desktop`**: one window over the map, two columns side by side — hero A left, hero B right — each column its panel from top to bottom: header, primary skills, secondary skills, paper doll with backpack strip, army row. A bottom bar holds «Разделить» and «Закрыть».
- **`compact-landscape`**: full screen, the same two columns, each column scrolling on its own; the paper doll and backpack sit side by side inside a column; the skills fold into one line of icons; the bottom bar as on desktop.
- **`portrait`**: full screen, two stacked panels with a switch: a segmented control at the top with both heroes' names (each ≥ 44 px) shows one hero's panel at a time, and each hero's army row stays visible at the bottom for both heroes (as many cells in a line as the panel takes), so a stack moves between the armies without switching. Artifacts move by selecting one in the shown panel, switching to the other hero and tapping a slot or the backpack there; the selection survives the switch and is shown in a strip under the switch («Выбрано: …», with «Отмена»).
- **Names are whole** in every layout: the name of a creature, of an artifact and of an empty place takes as many lines as it needs. A cell of the army is at least 100 px wide and one of an artifact 83 px, the longest word of all names and the frame of the cell; the cells wrap to the next line when no more of them fit.
- **Moving by tap**: tap a source (a stack, an artifact in a slot or in the backpack) — it is highlighted; tap a destination — an empty slot, a stack, a matching artifact slot or the backpack strip of either hero. Stacks: empty slot moves, same creature merges, another creature swaps; a refused move (a hero's last stack, a full army, a non-fitting or occupied machine slot) shakes the target and shows the reason in the strip. A second tap on the source or «Отмена» clears the selection. On desktop a drag does the same as the two taps.
- **Split**: select a stack of at least 2, tap «Разделить», tap an empty slot or the same creature in either army: the hero screen's split dialog opens — both counts, a slider, − and + buttons (one creature per tap), «Половина» and «Макс.» (all but one), confirm and cancel; a bottom sheet on `portrait`.
- **Information**: a long-press on any stack, artifact, skill or primary skill opens the same information cards as on the hero screen; nothing is shown only on hover or in a `title`.
- **Learned spells**: when Scholar taught spells at the meeting, a short line under the headers lists them per hero («Выучил: …»), and the spell book button of each panel opens that hero's book.
- **Touch and safety**: every tap target is at least **44 × 44** CSS px; the screen keeps its content inside `env(safe-area-inset-*)`; no horizontal page scroll in any layout; every key of the map, the arrows too, is blocked while the screen is open, whatever lies over it — a card, the split, the tree of a line, the choice of a part or a question; Escape closes the topmost window only, then the screen (with «Закрыть» as its touch path).

### Authority

The hero screen, the exchange screen, the rows of a town and the advancement window show «Власть X из Y» of the hero who leads the army, and what the action under way would make of it, before it is confirmed (`our value`; the rule is in [creature-growth-paths](creature-growth-paths.md)). «Власть» is never «Командование».

- **A picked stack**: the line of each hero says what a plain transfer to the other army would leave («после передачи Z»); no confirming step is added. The last stack of a hero never goes whole, so of it no such weight is promised: only «не поместится» stands at the hero who could not lead it, and the refused move says in words that one creature at least has to stay (a toast, in the rows of a town their line).
- **A swap**: every stack the picked one could change places with carries the weight that would result, as a small number — of the hero of this army, on the exchange screen of both, «180 · 95». The one past Authority has «✕» and the colour of refusal, and one line explains the numbers.
- **A transfer that does not fit** says so in words with the number that fits and opens the choice of the number set to it; the line under the slider follows it. **A swap that does not fit** is refused.
- **A pack that offers to join** names the same line with the weight after it joins.

The numbers come from `transferAuthority`, `swapAuthority` and `weightAfter` of the core (`src/game/hero/`).

## Sources

Study line of T-70: `Hero_meeting` / `Trade` screen. Both page names were opened and answer "not found"; the screen was found through the wiki search and the manual pages.

- https://heroes.thelazy.net/index.php/Hero_meeting — not found (404).
- https://heroes.thelazy.net/index.php/Trade — not found (404).
- https://heroes.thelazy.net/index.php/Hero_trading, https://heroes.thelazy.net/index.php/Hero_Trade_Screen — other spellings tried, not found (404).
- Wiki search for "hero meeting trade screen", "hero trade", "trade window", "exchange artifacts heroes", "scholar", "heroes meet movement points", "swap heroes adjacent" (https://heroes.thelazy.net/index.php?search=…) — located the manual pages below.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_32 — the trade screen: how it starts, its parts, artifact and stack moves, the last stack, allied one-way trade.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_19 — the map cursor over a hero one may trade with.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_29 — dismissing, merging and splitting stacks; the last stack.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_30 — swapping two stacks; the rest of the hero screen's buttons.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_124 — opened from the search; holds no meeting rule.
- https://heroes.thelazy.net/index.php/Scholar — the teaching levels, both directions, one skilled hero suffices.
- https://heroes.thelazy.net/index.php/Wisdom — Wisdom needed to learn levels 3–5; level 4 the highest learnable through Scholar.
- https://heroes.thelazy.net/index.php/Movement — step costs; daily movement fixed at the start of the day, not changed by trading creatures.
- https://heroes.thelazy.net/index.php/War_Machine — machines except the catapult can be traded; none dismissed or put in a backpack; the later edition's changes.
- https://heroes.thelazy.net/index.php/Troop_stack — one creature kind per stack, 1 to 7 stacks.
- https://heroes.thelazy.net/index.php/Spell_Book — the book cannot be traded.
- https://heroes.thelazy.net/index.php/Tricks — searched for a meeting rule; none.
- https://heroes.thelazy.net/index.php/Horn_of_the_Abyss_%28Changelog%29 — the later edition's exchange in town and Scholar in town.

Project files read: `docs/mechanics/hero-screen.md` (screen parts, split dialog), `docs/mechanics/garrison.md` (last stack, town rows), `docs/mechanics/artifacts.md` (transfer, spell book, machines), `docs/mechanics/secondary-skills.md` (Scholar and Wisdom bonus rows), `docs/mechanics/spell-book.md`, `src/game/adventure/move.ts`, `src/game/hero/army.ts`, `src/game/magic/learn.ts`, `src/game/config.ts`, `src/ui/hero/SplitDialog.tsx`.
