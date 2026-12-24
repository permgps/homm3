# The hero's banner: the stack that carries it, its radius, its fall

> T-130, T-131 · Rules studied: the reference edition · Research date: 2026-12-24

This brief fixes the banner of a side led by a hero: one stack carries it, the stacks near the bearer fight a little better, and the fall of the bearer costs its side morale. It gives the state (`BattleSideState.banner`), the rule (`src/game/battle/banner.ts`), the radius bonus of the collector (`BonusLimiter.radius`, `src/game/bonus/collect.ts`), what the player sees, and how the battle AI uses it. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

## How the reference game does it

- **There is no such rule.** The hero's attack and defense are added to every stack of its army ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)); where on the field a stack stands does not matter. A hero cannot be hurt, and the loss of a stack changes nobody's morale ([morale](https://heroes.thelazy.net/index.php/Morale)). This is a departure from the rule that the whole army is led alike.
- **The nearest rule** is an aura of a creature: own units on the hexes beside a unicorn have a **20 %** chance to shrug off a hostile spell, the unicorn itself does not, and a second carrier adds nothing ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)). It is a bonus within a radius of a unit: radius 1, without the source.
- **Morale** lies between **−3** and **+3** ([morale](https://heroes.thelazy.net/index.php/Morale)); undead, golems and elementals have none.
- **Before the first round** a hero with the tactics skill rearranges its stacks ([tactics](https://heroes.thelazy.net/index.php/Tactics)).

### The idea from another game

The idea comes from Brigandine: creatures fight worse outside the command range of their commander, and withdraw when the commander falls. Its commander is a figure on the field. With us the hero stays off the field, so a stack of the army carries a banner instead; far from it there is no penalty, and its fall ends nothing: the battle goes on. Only the idea is taken; the numbers, the rules of handing over and the texts are ours. The range of command is described on the page of [the basics of Grand Edition](https://gemelog.jp/games/brigandine-grand-edition/basics/); [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)) and [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia) are general links.

## Edge cases

All of them are our own rule (`our value`).

- **Who has a banner.** A side led by a hero. Neutral stacks, the guard of an object and a garrison without a hero have none.
- **Who may carry it.** A creature stack of the side that began the battle, a garrison stack beside its hero included. Never a war machine, a summoned stack or a copy.
- **Whom it reaches.** Every creature stack that fights for the side now, summoned stacks and copies included, war machines not. The distance is that between the nearest hexes, so a large stack is in the radius with either of its hexes, and a large bearer spreads it from both of its own.
- **Subjugation.** A bearer that fights for the enemy gives the bonus to nobody; when it comes back, it gives it again. A subjugated stack counts for the side it fights for: it loses the bonus of its old banner and has that of its new side when it stands near its bearer. Only a stack that is one's own and under one's own command can be given the banner.
- **When the bonus is read.** At every single blow, with both stacks standing where the blow finds them (`strikeStance`). A bearer that walks to strike carries its radius along: the stacks it left behind are without it from then on. A bearer that dies at the first blow is gone at once: the retaliation and the second blow are struck without its bonus.
- **The fall is for good.** It falls when the count of the bearer reaches 0, whatever killed it: a blow, a spell, a tower, a mine, a sacrifice. A stack that is raised again, or rises by itself at once, comes back without the banner.
- **Both banners fall**: each side has −1 for its own and +1 for the other's, together 0.
- **Morale that is not felt.** Undead, fearless creatures and war machines keep morale 0; a floor of morale holds, and the total stays between −3 and +3.
- **Handing over** is possible until the side's first other action, any number of times, and takes no turn. An action is what somebody chooses for the side: a move, a strike, a shot, waiting, defence, a spell, an order to a machine the hero commands. A machine that acts by itself, a tower, a turn lost to morale, fear or a spell close nothing. Placing stacks in the tactics phase is no action of the fight; the other side waits for its first turn. The banner of a bearer subjugated before that moment can still be handed over.
- **A siege** has the same rule on both sides of the wall; walls do not stop the banner.
- **A battle saved before the rule** goes on without banners.

## Reference edition vs later edition

- No known differences: neither edition has a banner on the field ([morale](https://heroes.thelazy.net/index.php/Morale)).

## What we adopt

Boundary: the way attack and defense act on damage, the range of morale, who feels none, and an aura that does not add up with a second one are rules, adopted as facts ([damage](https://heroes.thelazy.net/index.php/Damage), [morale](https://heroes.thelazy.net/index.php/Morale), [unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)); no text, name, picture or table of another game is copied.

- The bonus is a bonus like any other ([bonus-system](bonus-system.md)): it joins the totals of attack and defense, and the damage formula stays as it is.
- The aura of a creature and the banner are one mechanism, a radius around a source unit. The aura has radius 1 without its source, and the greatest one counts once.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| radius | **3** hexes, the bearer included | the user's starting number: a group of stacks, not the field of 15 × 11 |
| bonus near the bearer | **+1** attack, **+1** defense | the user's starting numbers: as much as home ground gives, without its speed |
| fall | **−1** morale for the side, **+1** for the enemy, to the end of the battle | the user's starting numbers: felt, but far from deciding a battle |
| first bearer | the strongest stack by `armyStrength`, the lower unit id of equal ones | the user's rule: a sensible choice for a player who never opens the matter |
| enemy bearer as a target | `AI_BANNER_VALUE` = **250** AI value × the share of its remaining health taken | the user's starting number was 300, about a stack of weak creatures, so that it tips a choice and gives no order; with 300 the bench passed its limit (+3.25 points against 3), 250 is the nearest value that keeps it (*Bench*) |

### Bench

Computer players against each other, 1200 battles of seed 1, half in the field and half at a town (`npm run sim -- battles --baseline`). The limits: the share of battles won by the first faction moves by at most **3** points, and at most **40 %** of the bearers die before any other stack their side began with (`our value`).

The first column is the baseline of the bench (`scripts/sim/baseline.json`), recorded before several rules that came before the banner; the limits are measured against it. The second is the commit just before the banner.

| Figure | Baseline of the bench | Just before the banner | With it | Difference to the baseline |
|---|---|---|---|---|
| battles won by the first faction, all | 68.17 % | 70.75 % | **70.50 %** | +2.33 |
| — in the field | 74.67 % | 78.67 % | 79.50 % | +4.83 |
| — at a town | 61.67 % | 62.83 % | 61.50 % | −0.17 |
| median of rounds, all | 9 | not recorded | 9 | 0 |
| longer than 12 rounds, all | 23.83 % | not recorded | 26.08 % | +2.25 |
| the bearer dies first | — | — | **17.38 %** | — |
| the banner falls | — | — | 63.67 % | — |

One number was moved, `AI_BANNER_VALUE`; radius, bonus and morale stay as the user gave them:

| `AI_BANNER_VALUE` | 0 | 100 | 150 | 200 | **250** | 300 (start) | 350 | 400 |
|---|---|---|---|---|---|---|---|---|
| won by the first faction, difference | +3.75 | +3.50 | +3.00 | +2.50 | **+2.33** | +3.25 | +3.08 | +3.08 |

250 is the value nearest to the start that keeps the limit. The differences between these runs are mostly chance: with 6000 battles of seed 2 the share is 68.83 % without banners, 69.67 % with 300 and 69.78 % with 250, so the banner itself moves it by about one point.

## Formula

```
banner(side)    = null without a hero; else { unitId, fallen: false, passable: true }
in radius(u)    = min distance(hexes of the bearer, hexes of u) ≤ BANNER_RADIUS
bonus(u)        = +BANNER_ATTACK attack, +BANNER_DEFENSE defense
                  when not fallen, the bearer lives and fights for its own side, u fights for that side,
                  u is no war machine, and u is in the radius
morale(u)      += BANNER_FALL_MORALE.own when the banner of the side u fights for has fallen,
                  BANNER_FALL_MORALE.enemy when that of the other side has
passBanner(id)  : not fallen and passable; the acting side is that of the active unit, in the tactics phase the placing side;
                  id is a living stack of its own, fighting for it, no machine, not summoned, no copy, and not the bearer
passable        = false after any other action the side chooses
```

**Named term.** `strikeTerms` gives `{ kind: "banner", percent }`: the mean damage of the strike against the mean damage of the same strike without any banner bonus, of the attacker's side and of the target's together, as a whole percent; 0 is left out. It is for information only: the damage has it through the totals of attack and defense. The strike, the forecast window and the score of the computer player take the damage from the one function `damageRange`, which reads the radius where the blow finds both stacks.

**What the player sees.** A flag in the player's colour stands behind the shoulder of the bearer. While an own stack is to act, is aimed at or is picked to be placed, and while a stack is chosen for the banner, the hexes of the radius have an outline of light dashes on a dark line, seen without telling colours apart. The forecast has the line «Знамя +5%». The button «Передать знамя» stands among the commands while the banner may be handed over; the next touch of a stack hands it over. The fall gives a line of the log and lets the flag drop. The bearer is called «отряд со знаменем», never «знаменосец»: that is the name of a creature.

**The computer player** ([battle-ai](battle-ai.md)) hands the banner over before its first action to the sturdiest stack that does not shoot, and adds the value of the enemy banner to its blows at the bearer.

## config.ts keys

- `BANNER_RADIUS = 3` (hexes)
- `BANNER_ATTACK = 1`, `BANNER_DEFENSE = 1`
- `BANNER_FALL_MORALE = { own: -1, enemy: 1 }`
- `AI_BANNER_VALUE = 250` (AI value)

## Content tables

None.

## Tests

`src/game/battle/banner.test.ts`:

1. The first bearer: the strongest stack; the lower id of equal ones; a garrison stack beside the hero; none for neutrals, a guard, a garrison without a hero.
2. The edge of the radius: 3 hexes away +1 and +1, 4 hexes away nothing and no penalty; the bearer itself; a large stack and a large bearer by either hex.
3. Machines have nothing, summoned stacks and copies have the bonus.
4. Subjugation of the bearer and of another stack, and the way back.
5. The fall by a blow, a spell, a tower and a sacrifice; no return after a raise and a rebirth; the morale of both sides, of undead and of machines; both banners fallen; the battle goes on.
6. Handing over: before the first action, after it, during the tactics phase, by the side without the right to it; every kind of refused target; what closes it and what does not.
7. A strike after a walk of the bearer, and a bearer killed by the first blow: the blows after it.
8. The term of the forecast against the damage, and whole battles between computer players in which every blow lies inside the range foretold just before it.

`src/game/bonus/radius.test.ts`: the radius of the collector and the aura that uses it. `src/game/battle/bannerAi.test.ts`: a decision for each line about the computer player. `src/game/save.samples.test.ts`: a battle of a version 10 save has no banner. `src/app/battle/banner.test.ts`: the button, the touch, the outline, the line of the forecast, the log.

## Sources

- https://heroes.thelazy.net/index.php/Primary_skill — the hero's attack and defense reach the whole army.
- https://heroes.thelazy.net/index.php/Morale — its sources, its range, who has none; the loss of a stack is no source.
- https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn — the aura of a creature on the hexes beside it.
- https://heroes.thelazy.net/index.php/Tactics — the placement before the first round.
- https://heroes.thelazy.net/index.php/Damage — how a point of attack or defense changes the damage.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — the range of command of the game the idea comes from; https://en.wikipedia.org/wiki/Brigandine_(video_game), https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — general pages on it.

Project files read: `src/game/battle/setup.ts`, `src/game/battle/rules.ts`, `src/game/battle/spells.ts`, `src/game/battle/ai.ts`, `src/game/bonus/collect.ts`, `src/game/magic/targets.ts`, [battle-heroes](battle-heroes.md), [morale-luck](morale-luck.md), [battle-relief](battle-relief.md), [battle-spells](battle-spells.md), [battle-ai](battle-ai.md).
