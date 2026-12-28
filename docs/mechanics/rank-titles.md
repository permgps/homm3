# Rank titles: a hero of level 5 and of level 10 picks a title of its class

> T-120, T-121 · Rules studied: the reference edition · Research date: 2026-12-23

This brief fixes the titles a hero picks at two levels: when the choice waits, in what order it is answered, what each title gives, how the computer player picks, and where a player sees the titles. It gives the rule (`src/game/hero/ranks.ts`, called by the command `chooseRank`), the table (`src/game/content/rankTitles.ts`) and the choice of the computer player (`src/game/ai/ranks.ts`). What a level gives besides is in [primary-skills](primary-skills.md) and [secondary-skills](secondary-skills.md). A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: a *title* is an entry of `RANK_TITLES`; a *title level* is a level of `RANK_LEVELS`; a title *waits* while the hero has yet to pick it.

## How the reference game does it

- **No title and no change of class.** A level raises one primary skill by 1, drawn by the chances of the class, and offers a choice of one of two secondary skills; the page names nothing else that a particular level would bring ([experience](https://heroes.thelazy.net/index.php/Experience)). A town has one class of might and one of magic, and a hero keeps its class; the page on heroes says nothing of a change ([hero](https://heroes.thelazy.net/index.php/Hero)).
- **The levels.** Level 5 takes **4600** points of experience, level 10 takes **14 700** ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **Several levels at once** come one after another, each with its own choice ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **The departure.** At levels 5 and 10 the hero picks one more thing after the skill of that level: a title of its class.

### The idea from another game

The idea comes from Brigandine: a hero rises in its class. The page on Forsena says that a knight may switch between classes when certain conditions are met, and does not name them; the page on Runersia says only that knights become stronger with levels, so its link is a general one ([Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia)). Only the idea is taken. Changed: the class never changes and there is no tree of classes; two levels bring a small permanent bonus each, the pick at 10 does not depend on the pick at 5, and the titles, their names, bonuses, texts and pictures are ours.

## Edge cases

All of them are our own rule (`our value`).

- **A jump over both levels** (a freed prisoner, a chest): the choices are answered strictly by level. The skills of the levels up to 5, the title of level 5, the skills of the levels up to 10, the title of level 10, then the rest.
- **While a title waits** a skill of a later level is refused with `pendingChoice`, and so is every other command that names the hero, and the end of its player's turn. The offers of the later level are drawn when the level before it is answered, as before; the title draws nothing from the RNG.
- **During another player's turn** a title may be picked for any player's hero, as a skill may.
- **During a battle** nothing but the actions of the battle is taken, so no choice of a level is asked for: the battle is played first, and back on the map every hero of the human that waits is asked once, a new level of the winner before the others.
- **A hero that is not on the map** — away on an errand, held, saved in the pool — keeps its titles, their bonuses count wherever its characteristics are looked at, and a title that waits goes on waiting until the hero is back on the map.
- **The game is over**: no choice is asked for any more; it stays unanswered.
- **Service.** A captive that joins its holder keeps its titles and picks a waiting one under its new player.
- **A hero back in the pool without its saved state** (a novice) begins at level 1 without titles.
- **Saves.** A hero of a version 10 save has no title: a hero of level 5 or higher is offered what it missed after loading, one title after the other; in a save with a battle in progress, after that battle. Nothing about the waiting is stored.
- **A class without titles** for a level, for example one added later: no choice waits.
- **An unknown title id** on a hero gives nothing and blocks nothing.
- **An empty army** has neither a share of shooters nor one of melee creatures.
- **The strongest hero** of a player: no other hero of the player, on the map or away, has a greater army strength. Two equal ones are both the strongest.

## Reference edition vs later edition

- No known differences that matter here: neither edition has titles ([experience](https://heroes.thelazy.net/index.php/Experience)). The later edition holds the highest level at **74**; it changes nothing at levels 5 and 10.

## What we adopt

Boundary: that a hero gains something at a certain level is an idea and free; no class tree, name, text, picture or table of another game is copied. The sixteen titles, their texts in `src/i18n/ru.ts` and their icons are ours.

- **A choice of one of two** at a level, as with the secondary skill ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **The kinds of bonus** are those the secondary skills and artifacts have already; a title brings no new rule. Its source is `rank` with the title's id, so two titles, skills and artifacts add up ([bonus-system](bonus-system.md)). It takes no skill slot.

### The computer player

It picks as soon as a title waits, before anything else its heroes do. Every title has a weight: a base, and additions that hold when the title suits the hero. The higher weight is taken, a tie goes to the title that stands first in the table. The conditions read only what the hero's own player sees:

| Condition | Holds when |
|---|---|
| `skill` | the hero has one of the skills named, at any level |
| `armyShare` | always; the addition is multiplied by the part (0…1) that shooters, or all others, have of the army's AI value |
| `strongest` | the hero is, or is not, the player's strongest by `armyStrength` |
| `spells` | the hero knows at least, or fewer than, so many spells |
| `damagingSpell` | the hero knows a battle spell that deals damage |

### Where the titles are seen

- The window of a new level has a second step: the two titles side by side, each with its icon and what it gives in numbers. The window stands with the level-up in the order of the windows of a day.
- The hero screen names the titles under the class; a tap on them tells what each gives. In the breakdown of a value a title stands as its own line.
- Another player's hero shows them on its card in a battle, beside its level and skills, and on its card on the map, beside its level.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| `RANK_LEVELS` | **5** and **10** | the user's starting numbers. On the bench a title marks a hero that has fought: in half of the games the best hero is at level 4 or below on day 28, 56 and 84 alike, and the best of all games is at level 13 on day 28 and at 15 on day 84 |
| titles for a class and level | **2** | the user's choice: four combinations for a class |
| strength at level 5 | about one step of a secondary skill | the user's yardstick: `offense` 10 / 20 / 30, `armorer` 5 / 10 / 15, `resistance` 5 / 10 / 20, `intelligence` 25 / 50 / 100, `sorcery` 5 / 10 / 15, `mysticism` 1 / 2 / 3, `estates` 125 / 250 / 500 ([secondary-skills](secondary-skills.md)) |
| strength at level 10 | slightly more: two small bonuses, or one of the third step | the user's yardstick |
| the bonuses | *Content tables* | the user's starting numbers |
| the weights | *Content tables* | our numbers; the user asked for weights that grow when the title suits the hero. That of «Ловчий» was lowered by the bench |

**The bench.** `npm run sim -- battles --levels --baseline` (named `--ranks` when these figures were measured; 1200 battles, seed 1), beside the baseline measured before the new mechanics. The limit for the titles alone is a shift of at most 5 points in the share of wins of a faction. The bench measures them together with the rules built before them, so the middle column shows the same code without titles.

| Figure | Baseline | Without titles | With titles | Difference to the baseline |
|---|---|---|---|---|
| wins of the Order, all battles | 68.17 % | 70.67 % | 72.58 % | +4.42 |
| median of rounds, all battles | 9 | 9 | 9 | 0 |
| field: wins of the Order | 74.67 % | 78.50 % | 81.17 % | +6.50 |
| field: median of rounds | 7 | 7 | 7 | 0 |
| siege: wins of the Order | 61.67 % | 62.83 % | 64.00 % | +2.33 |
| siege: median of rounds | 12 | 12 | 12 | 0 |

- The limit is read on all battles together, as for the surround ([surround](surround.md)), and no number was lowered. The titles themselves move it by 1.91 points; in the field alone the shift of all rules together is +6.50, of which the titles are 2.67. It is written down here so that the next rules acting in the field are read against it.
- **What this pair does not see.** Its two heroes are the resource specialists, a chaplain and a seer without spells. They get «Заступник» and «Настоятель», «Травник» and «Хранитель круга», and of these only the morale of «Настоятель» acts in a battle without spells. The classes of might have a pair of their own, below.

**The classes of might.** `npm run sim -- battles --levels --heroes might`: the same 1200 battles led by a marshal and a hunter with a skill specialty. The committed baseline was measured with the usual pair, so the report has none; the yardstick is the same pair without titles, and the limit is again 5 points.

| Figure | Without titles | With the first weights | With the weights below | Difference to no titles |
|---|---|---|---|---|
| wins of the Order, all battles | 70.67 % | 79.25 % | 70.08 % | −0.58 |
| median of rounds, all battles | 9 | 8 | 8 | −1 |
| field: wins of the Order | 78.50 % | 89.50 % | 79.33 % | +0.83 |
| siege: wins of the Order | 62.83 % | 69.00 % | 60.83 % | −2.00 |

- With the first weights the titles moved the pair by **+8.58**. Each title was then given alone (wins of the Order in all battles, 70.67 % without any): «Командир стены» 77.75 %, «Командир прорыва» 76.50 %, «Полководец» 75.83 %, «Стрелковый старшина» 66.67 %, «Хозяин чащи» 58.00 % — and «Ловчий» **71.67 %**: a title that does its own side no good. In the field it costs the Forest wins at every share of shooters in its army, in a siege it brings some; why, was not examined.
- The computer hunter took «Ловчий» for every army of the bench, because its weight was 11 + 4 × the share of melee. «Хозяин чащи» was the better title at every share of shooters, in the field and in a siege alike. Its weight is therefore the higher one for every army now: the base of «Ловчий» went from 11 to **6**. No title gives anything else than before, and a player may still pick «Ловчий» for what a speed of 1 more is good for.

`npm run sim -- games --baseline` (160 games of two computer players, size S, up to day 112, seed 1): **278** titles picked, 1.7 a game; **20** games without a winner by day 112 (baseline 26); the best hero of a game has the median level 4 on day 28, 56 and 84 (baseline 3, 4, 3), the highest level is 13, 13 and 15 (baseline 13, 13, 14). These figures hold every rule built so far, not the titles alone.

**The first battle of two heroes.** In those 160 games its winner won **71.22 %** of the games that ended (baseline 65.67 %): +5.55, a hair over the limit of 5 points that holds for this figure from the next rule on. So few games say little about it: about 135 of them have such a battle and a winner, and one standard deviation is 4 points. With 640 games the same code shows **65.77 %** (555 games) and the code before all the new rules **69.57 %** (529 games): the titles and the rules before them do not help the winner of the first battle. The figure is read on 640 games from here on ([stack-experience](stack-experience.md)).

## Formula

```
waiting title of a hero, from Hero.level, classId, ranks and levelUps only:
    for each level L of RANK_LEVELS, the lowest first:
        L > hero.level → none waits
        a level-up of a level ≤ L still waits for its skill → none waits
        the hero holds a title of its class of level L, or its class has none → the next L
        else { level: L, titles: the class's titles of level L in the order of the table }

chooseRank { heroId, rank }: accepted when the hero has a waiting title and `rank` is one of it, else `invalid`
    hero.ranks gets the id; event rankChosen
chooseLevelUpSkill: `pendingChoice` while a title waits
a hero waits (hasPendingChoice) = a level-up, a waiting title or a visit's choice

bonuses of a hero += for each held title: its bonuses, permanent, source { kind: "rank", id }

weight(title, hero) = base + Σ addition × (condition holds ? 1 : 0)      armyShare: × the share
```

Example: a hunter whose army is 3000 of AI value in shooters and 1000 in others: «Стрелковый старшина» 8 + 12 × 0.75 = 17, «Проводник» 10, or 16 for a hero that is not the strongest.

**The bench.** `battles --levels` sets both heroes to level 10 and gives them the two titles the computer player would pick; their primary skills stay as in every battle of this mode, and the level brings nothing else. The mode gives the stacks levels too ([creature-growth-paths](creature-growth-paths.md)); the figures above were measured before that. `--heroes might` leads the armies with a marshal and a hunter instead of a chaplain and a seer. `games` counts the titles picked.

## config.ts keys

- `RANK_LEVELS = [5, 10]`

## Content tables

`RANK_TITLES` in `src/game/content/rankTitles.ts`, in this order.

| Id | Title | Class, level | Bonus | Weight |
|---|---|---|---|---|
| `wallCommander` | «Командир стены» | `marshal`, 5 | `damageReductionPercent` 5 | 10; +8 with `armorer` or `tactics` |
| `breachCommander` | «Командир прорыва» | `marshal`, 5 | `meleeDamagePercent` 10 | 10; +8 × the share of melee |
| `warlord` | «Полководец» | `marshal`, 10 | `morale` +1, `attack` +1 | 12; +4 for the strongest |
| `quartermaster` | «Квартирмейстер» | `marshal`, 10 | `movementLandPercent` 10, `goldPerDay` 250 | 10; +7 when not the strongest |
| `protector` | «Заступник» | `chaplain`, 5 | `magicResistance` 10 | 10; +6 with fewer than 3 spells |
| `bookman` | «Книжник» | `chaplain`, 5 | `manaMaxPercent` 25 | 10; +6 with 3 or more spells |
| `abbot` | «Настоятель» | `chaplain`, 10 | `morale` +1, `spellDuration` +1 | 10; +5 × the share of melee |
| `luminary` | «Светоч» | `chaplain`, 10 | `spellDamagePercent` 15 | 10; +6 with a damaging battle spell |
| `pathguide` | «Проводник» | `hunter`, 5 | `movementLandPercent` 10, `scoutingRadius` +1 | 10; +6 when not the strongest |
| `archerSergeant` | «Стрелковый старшина» | `hunter`, 5 | `rangedDamagePercent` 10 | 8; +12 × the share of shooters |
| `houndmaster` | «Ловчий» | `hunter`, 10 | `speed` +1 to the own creatures | 6; +4 × the share of melee |
| `thicketMaster` | «Хозяин чащи» | `hunter`, 10 | `luck` +1, `damageReductionPercent` 5 | 11; +4 × the share of shooters |
| `herbalist` | «Травник» | `seer`, 5 | `manaRegen` +3 | 10; +4 with 3 or more spells |
| `stormcaller` | «Заклинатель бурь» | `seer`, 5 | `spellDamagePercent` 10 | 10; +6 with a damaging battle spell |
| `diviner` | «Прорицатель» | `seer`, 10 | `luck` +1, `scoutingRadius` +2 | 9; +6 when not the strongest |
| `circleKeeper` | «Хранитель круга» | `seer`, 10 | `spellPower` +2 | 11; +4 with a damaging battle spell |

`speed` of a title acts in battle; the movement on the map reads the speed of the creatures alone ([core-numbers](core-numbers.md)).

## Tests

`src/game/hero/ranks.test.ts`: the table; when the choice waits, at each level, over both levels, for a hero past both, for a class without titles; the refusals; each of the sixteen titles by what it changes where its bonus acts (damage given and taken, morale, luck, attack, speed, movement, income, resistance, mana, the length and the damage of spells, spell power, scouting); titles beside skills and each other. `src/game/ai/ranks.test.ts`: the weight of every title with and without its condition, the share of the army, the strongest hero, the choice, the tie, the order among the computer player's decisions. `src/game/ranks.test.ts`, through commands: what waits for a title and goes on after it — the hero's commands, the end of the turn, a computer player's turn, the end of a battle; the way through an errand, captivity, another's service and the pool; the version 10 sample of a late game for the human and for a computer player; a save in the middle of the choices.

`src/app/hero/ranks.test.ts` and `src/app/errands/returns.test.ts`: the window over a jump, after a load, after a battle, after a ransom, after the window of returns; the run of a computer player that waits for the human's title, also through its worker; the end of the game; the cards of another player's hero. `src/app/hero/battleFirst.test.ts`: a loaded field battle or siege is played before any window opens, then every waiting hero is asked once; a battle that begins while a window is open; a waiting hero that falls or retreats; the battle that ends the game. `src/game/content/extensibility.test.ts`: a title added as data is offered, weighed, chosen and acts. `src/i18n/i18n.test.ts`: the names and the lines of the bonuses. `src/game/save.samples.test.ts`, `src/game/commands.test.ts`: the migration, the refusal of a stranger's title, the replay of a log. `src/game/sim.test.ts`: the bench with titles. `src/render/sprites.test.ts`: the icons.

## Sources

- https://heroes.thelazy.net/index.php/Hero — the classes of a town, the limit of heroes; nothing of a change of class.
- https://heroes.thelazy.net/index.php/Experience — the table of levels, what a level brings, several levels at once.
- https://en.wikipedia.org/wiki/Brigandine_(video_game) — the idea of a hero that rises in its class.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — a general link: it names levels, not classes.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — a general link: it names a change of class as a step before an attack and says nothing of what it brings.

Project files read: `src/game/hero/experience.ts`, `src/game/hero/levelUp.ts`, `src/game/hero/effects.ts`, `src/game/bonus/collect.ts`, `src/game/ai/hero.ts`, `src/game/sim.ts`, [secondary-skills](secondary-skills.md), [bonus-system](bonus-system.md), [captivity](captivity.md), [errands](errands.md), [adventure-ai](adventure-ai.md).
