# Stack experience: a stack that wins battles grows

> T-122, T-123 · Rules studied: the reference edition · Research date: 2026-12-23

> **Replaced in part by [creature-growth-paths](creature-growth-paths.md).** The stars, their thresholds and bonuses, the keys `VETERAN_RANKS`, `VETERAN_BONUSES` and `VETERAN_STRENGTH_PERCENT`, the event `stacksRanked`, the bench option `--ranks` and "no upper limit" are gone: a stack has levels 1 to 30, and its stage limits its experience. An upgrade gives the least experience of stage I and does not keep the old one. In force are the gain for a won battle (`VETERAN_EXP_WIN`, `VETERAN_EXP_HARD_WIN`, `VETERAN_MIN_ENEMY_PERCENT`), who gains, the weighted average of a merge and the one place that makes stacks. The figures of the benches below were measured with the stars. Where the text below speaks of ranks and stars, it tells what was built first; what a player sees today is under *What the player sees*.

This brief fixes the experience of a stack: what it is gained for, the three veteran ranks and what they give, what becomes of the experience when stacks are merged, split, upgraded or lost, and what a player sees of it. It gives the one place where stacks are created and merged (`src/game/core/army.ts`), the gain (`src/game/adventure/veterans.ts`, called by `finishBattle`) and the display. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: *stack experience* is the whole number `ArmySlot.exp` (in a battle `BattleUnit.exp`); a *veteran rank* is one of the three entries of `VETERAN_RANKS`, shown as ★, ★★ or ★★★; a stack *loses its rank by a merge* when the merged stack has a lower rank than the best of the stacks that went into it.

## How the reference game does it

- **There is no such rule.** Experience belongs to heroes: "a measurement of hero's capability". The winning hero gets one point for each hit point of the enemy creatures beaten; clones, war machines and hit points from artifacts do not count; a hero that escapes or surrenders gains nothing ([experience](https://heroes.thelazy.net/index.php/Experience)). Creatures of one kind are all alike, so stacks are merged and split without any loss. This is a departure from that rule.
- **The nearest rule** is that very award of experience for a won battle, which our heroes have as well ([experience](https://heroes.thelazy.net/index.php/Experience)).
- **Raised creatures** need a stack of their kind or a free slot in the army ([necromancy](https://heroes.thelazy.net/index.php/Necromancy)).

### The add-on Wake of Gods

The add-on Wake of Gods has stack experience: a public page of an engine that rebuilds it names the module "stack experience" as known from that add-on, switched on together with it. There any creature can have it, the window of a creature shows its rank and the experience it needs for the next one, and the add-on has one artifact for a stack that is tied to it ([game mechanics](https://vcmi.eu/players/Game_Mechanics)). The page gives no thresholds, no gain and no rule for merging, so nothing of these is taken or compared here.

### The idea from another game

The idea comes from Brigandine: creatures grow with battles. The page on Runersia says that knights and monsters become stronger by levels, with experience from the use of skills and spells; the page on Forsena names experience points among the statistics of knights and monsters and a promotion to a stronger form from a certain level on ([Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game))). The third page tells of promotion and training, but not of what brings them, so its link is a general one ([basics](https://gemelog.jp/games/brigandine-grand-edition/basics/)). Only the idea is taken. Changed: with us a stack is a mass of creatures and not one monster, so its experience is an average that recruits thin out; there are three ranks instead of levels, a creature never changes its kind by them, and the gain is the same for every stack of the army.

## Edge cases

All of them are our own rule (`our value`).

- **No field means 0.** A stack without experience is saved without the field; `exp: 0` is never written.
- **Who gains.** Every stack of the winning side that came from a slot of a hero's army or of a town's garrison and is alive at the end, whether it struck or not. The side must belong to a player: neutral armies have no experience.
- **Who does not.** Summoned stacks, copies, war machines, stacks that died to the last creature. A copy made by a spell fights with the experience of its original, as with everything else of it ([battle-spells-water](battle-spells-water.md)), and vanishes with it.
- **An enemy that retreats or surrenders** has lost: the battle counts in full.
- **A town's defenders.** The garrison and the hero that defends with it are one side: one strength, one gain for all of them. A garrison without a hero gains too.
- **The strengths** are those of the start: the starting numbers and the experience of that time, each side with its hero, before the loot, the losses and the new level. Walls, towers and war machines are not counted.
- **A subjugated stack** gains with its home side.
- **Necromancy.** The gain comes first; then the raised creatures, who have no experience, join their stack and may lower its rank again.
- **Two stacks of one creature** in an army have each their own experience. Hiring, joining and raising go to the first of them, as before.
- **Moving a stack to an empty slot or swapping two stacks** changes no experience.
- **After a surrender** the hero keeps its army and the army its experience, also in the pool and when it is hired again. After a retreat or a defeat there is no army; the one creature the hero returns with is a recruit.
- **An army away on an errand** keeps its experience. A hero that comes back while the gates are taken goes into the garrison, and creatures of a reward join the army, without a question: nobody acts at that moment.
- **A disguised army** shows the least level of the creature it seems to be, not its own.
- **Creatures without morale** (undead, fearless, war machines) get nothing from the morale of level 30 ([morale-luck](morale-luck.md)).
- **An upper limit** is set by the stage of the creature; what is won beyond it is lost ([creature-growth-paths](creature-growth-paths.md)). At first there was none.
- **Saves.** A version 10 save has no such field anywhere, which means 0; nothing is filled in.

## Reference edition vs later edition

- No known differences that matter here: neither edition has experience of stacks ([experience](https://heroes.thelazy.net/index.php/Experience)).

## What we adopt

Boundary: that troops grow with battles is an idea and free; no name of a rank, table, text or picture of another game is copied. The thresholds and bonuses are the user's own numbers, the stars and texts are ours.

- **A won battle brings experience to those who fought it**, as it does to the hero ([experience](https://heroes.thelazy.net/index.php/Experience)); clones and war machines count for nothing there and gain nothing here.
- **The kinds of bonus** are those of the bonus system: attack, defence, morale, speed, with the source `veteran` ([bonus-system](bonus-system.md)). They add up with those of the hero, its titles and artifacts.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| `VETERAN_EXP_WIN` | **20** | `our value`; the user's number was 10, raised for the pace of growth ([creature-growth-paths](creature-growth-paths.md#pace-and-balance-of-growth)) |
| `VETERAN_EXP_HARD_WIN` | **40** | `our value`, before 20; the user's rule: a win over an enemy that was not weaker counts as two |
| `VETERAN_MIN_ENEMY_PERCENT` | **25** % | the user's number: beating small fry teaches nothing |
| `VETERAN_RANKS` | **30, 80, 150** points | the user's numbers: three, eight and fifteen battles, or half of that against equals |
| ★ | attack +1, defence +1 | the user's number |
| ★★ | attack +2, defence +2, morale +1 | the user's number |
| ★★★ | attack +3, defence +3, morale +1, speed +1 | the user's number |
| `VETERAN_STRENGTH_PERCENT` | **5** % of a stack's strength per rank | the user's number |
| merging | the average weighted by numbers, rounded down | the user's rule: ten veterans of 80 and ten recruits are twenty with 40 |

**The bench of games.** `npm run sim -- games --n 640 --seed 1` (two computer players, size S, up to day 112). The limit of the user: the share of games won by the winner of the first battle of two heroes may not grow by more than 5 points, or veterans would let whoever wins once run away with the game. It is read on 640 games, because one standard deviation is 4 points with 160 games and 2 with 640.

| Figure | Code of the baseline | Before veterans | With veterans |
|---|---|---|---|
| its winner won the game | 69.57 % of 529 | 65.77 % of 555 | **66.54 %** of 544 |
| games without a winner by day 112 | 17.19 % | 12.66 % | 14.53 % |
| hero defeats per game | 2.32 | 2.51 | 2.46 |

- **−3.02** points to the baseline and +0.78 to the code before veterans: the limit (74.57 %) is kept with room, and no number of the user's was changed. On the 160 games of the committed baseline the figure is 69.12 % beside 65.67 %: +3.45.
- **How often a rank is reached.** In the 640 games stacks got a first star 3417 times, a second one 97 times and a third one never. The computer player hires into its stacks and never keeps its veterans apart; how far a player who does will get was not measured.

**The bench of battles.** `npm run sim -- battles --ranks` gives the stacks of both sides the experience of the ranks 0, 1, 2 and 3 in turn, the same on both sides, beside the titles of their heroes (1200 battles, seed 1).

| Wins of the Order | Without titles and veterans | With titles | With titles and veterans |
|---|---|---|---|
| usual pair of heroes, all battles (baseline 68.17 %) | 70.67 % | 72.58 % | **72.83 %** (+4.67) |
| — in the field (baseline 74.67 %) | 78.50 % | 81.17 % | 83.00 % (+8.33) |
| — in a siege (baseline 61.67 %) | 62.83 % | 64.00 % | 62.67 % (+1.00) |
| classes of might, all battles | 70.67 % | 70.08 % | **70.25 %** |

- The veterans move the usual pair by 0.25 points and the classes of might by 0.17; a battle becomes a little shorter (median 8 rounds, 9 before). The limit of 5 points is read on all battles together, as before ([rank-titles](rank-titles.md)).

**The ceiling of the damage.** All that was added to a melee strike at once — three helpers beside the target, ★★★, the banner and two titles of one hero — may not add more than **70** % of the weapon's damage (`fixed by the user`); it adds 65 % (`src/game/testing/damageBonus.test.ts`). The sum does not count the fire spell [frenzy](battle-spells-fire.md), which turns the defence of the stars and of the banner into attack for one round: measured, 85 % with no or basic fire magic, 95 % with advanced and 105 % with expert.

## Formula

```
rank(exp) = how many of VETERAN_RANKS are ≤ exp (0…3), a missing exp being 0

merge(a, b) = { count: a.count + b.count, exp: floor((a.exp × a.count + b.exp × b.count) / (a.count + b.count)) }
split(stack, n) = n creatures and the rest, both with stack.exp

at the end of a battle, before anything of it is applied to the map:
    own   = armyStrength(the winning side's stacks as they began, its hero)
    enemy = armyStrength(the losing side's stacks as they began, its hero)
    gain  = 0                       when the winning side has no player
          = 0                       when enemy × 100 < own × VETERAN_MIN_ENEMY_PERCENT
          = VETERAN_EXP_HARD_WIN    when enemy ≥ own
          = VETERAN_EXP_WIN         otherwise
    every stack of the winning side with a slot and count > 0: exp += gain
    every surviving stack goes back to its slot with its count and exp
    then the creatures raised by necromancy are merged in with exp 0

bonuses of a unit += the bonuses of its rank, source { kind: "veteran", id: "1" | "2" | "3" }      totals, not sums over the ranks

armyStrength(army, hero) = floor( Σ floor(aiValue × count × (100 + VETERAN_STRENGTH_PERCENT × rank) / 100) × factor of the hero )
```

Example: 10 creatures with 80 and 10 recruits are 20 creatures with 40: ★★ becomes ★. Ten with 80 and one recruit are eleven with floor(800 / 11) = 72.

**One place.** `src/game/core/army.ts` alone creates stacks and merges them: hiring in a town and at a map dwelling, moving and exchanging, a hero's entry into a garrison, joining neutrals, necromancy, the reward of an errand. A stack that is rebuilt from another one takes its experience along: the deployment of a battle and its result, a split, the creation of a hero, the view of another player's army, the battle AI's estimate for a retreat. `src/game/core/armyGuard.test.ts` reads the sources and names every place that changes a number, pushes a stack or writes one down without its experience; the changes of numbers inside a battle are its named exceptions.

**The computer player** goes on hiring into its stacks: numbers outweigh the 5 % of an increase; how it gathers experience and advances its stacks is in [creature-growth-paths](creature-growth-paths.md) and [adventure-ai](adventure-ai.md). It reads the levels of an army it sees through the same estimate as everything else, so an experienced army is attacked later and retreats later.

**What the player sees.**

- The level and the sign of the stage (I, II, III) on the picture of the stack wherever a stack is shown: hero army, garrison, exchange, battle, kingdom overview, and in the lists of another player's hero. In a battle they stand on a dark plate over the number of the badge and in the queue of turns.
- **The badge on the battlefield** never shows its number smaller than 11 screen pixels: on the field of a phone it is enlarged against the field. Its digits are all of one height, and the numbers are drawn above the figures and above the levels of the next row, so that 1 to 9 can be told apart at the scale the field opens with. Two plates of a readable size would hide a figure there: a badge enlarged by more than a fifth is one low plate with the number at the feet, and of the level it keeps the stage only, a golden tick on the upper edge of the plate for each. Level and sign are then in the queue and on the card, and on the field again when it is zoomed in.
- The card of a stack names the level, its increases and how much experience is missing for the next level.
- Before an action of the player that costs an increase or the readiness for the next stage — a hire in a town or at a map dwelling, a transfer, an exchange, a join, a hero's entry into the garrison — the loss is named and the action asks for a confirmation; it can be declined.
- The window with the result of a battle names the stacks that have a higher level than before it, after the gain and the raised creatures.

## config.ts keys

- `VETERAN_RANKS = [30, 80, 150]` (its numbers stand in `src/game/core/army.ts`, which may not read `config.ts`; `config.ts` passes them on, as it does `MAX_ARMY_SLOTS`)
- `VETERAN_BONUSES`
- `VETERAN_EXP_WIN = 20`, `VETERAN_EXP_HARD_WIN = 40`, `VETERAN_MIN_ENEMY_PERCENT = 25`
- `VETERAN_STRENGTH_PERCENT = 5`

## Content tables

None.

## Tests

`src/game/core/army.test.ts`: the thresholds, the average and its rounding, the field that is absent for 0, joining, appending, replacing, splitting, a full army, the ranks a merge costs. `src/game/core/armyGuard.test.ts`: reads the sources of the core and names every place that changes a number, pushes a stack or writes one down without its experience, with a list of named exceptions; planted bypasses are found.

`src/game/adventure/veterans.test.ts`: the gain (20, 40, nothing below a quarter, the hero's strength in it), who gains and who does not, a town's defenders, a retreat, a surrender, necromancy after the gain, the event, joining, the hire at a dwelling, the army others see, a subjugated stack, the experience without an upper limit. `src/game/battle/veterans.test.ts`: the bonuses of each rank and their source, the speed and the order of turns, the morale, a creature without morale, the experience through the deployment, neutral stacks and machines. `src/game/battle/spells.test.ts`: a copy has the experience of its original. `src/game/hero/veterans.test.ts`: moving, merging, splitting, swapping, the raised dead, the strength of an army, the speed on the map. `src/game/town/veterans.test.ts`: hiring, the upgrade, a hero's entry into the garrison, an errand and its reward, a hero hired again. `src/game/ai/veterans.test.ts`: the hiring of the computer player and its estimate of a veteran army. `src/game/adventure/rankLoss.test.ts`: the ranks foretold for a hire, a move, an exchange, a join and an entry into the garrison are those the command brings.

`src/game/save.samples.test.ts`, `src/game/commands.test.ts`: the version 10 samples, the replay of a log. `src/game/sim.test.ts`: the bench with veterans. `src/app/veterans.test.ts`: the words of the cards, the question before each merge, declined and accepted, the line of the result window. `src/render/battleBadge.test.ts`: the size of the badge on a small field.

## Sources

- https://heroes.thelazy.net/index.php/Experience — experience belongs to heroes; what a won battle gives; nothing on creatures.
- https://heroes.thelazy.net/index.php/Necromancy — raised creatures need a stack of their kind or a free slot.
- https://vcmi.eu/players/Game_Mechanics — stack experience as a module known from the add-on Wake of Gods.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — monsters become stronger by levels.
- https://en.wikipedia.org/wiki/Brigandine_(video_game) — experience points of monsters, promotion from a level on.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — a general link: it does not say what brings a promotion.

Project files read: `src/game/adventure/battles.ts`, `src/game/battle/setup.ts`, `src/game/bonus/collect.ts`, `src/game/hero/army.ts`, `src/game/hero/strength.ts`, `src/game/hero/necromancy.ts`, `src/game/town/recruit.ts`, `src/game/town/garrison.ts`, `src/game/town/errands.ts`, [garrison](garrison.md), [neutral-creatures](neutral-creatures.md), [retreat-surrender](retreat-surrender.md), [adventure-ai](adventure-ai.md).
