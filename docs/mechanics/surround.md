# Surround: more melee damage for allies standing beside the target

> T-110, T-111 · Rules studied: the reference edition · Research date: 2026-12-23

This brief fixes the surround bonus: a melee strike deals more damage for every other stack of the attacker's side that stands beside the target. It gives the rule (`src/game/battle/surround.ts`, `damageRange` and `strikeTerms` in `src/game/battle/rules.ts`), what the player sees before and after the strike, and how the battle AI uses it. It adds one increaser to the damage formula of [core-numbers](core-numbers.md) and changes nothing else in it. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

## How the reference game does it

- **There is no such rule.** Neither the page on combat ([combat](https://heroes.thelazy.net/index.php/Combat)) nor the page on damage ([damage](https://heroes.thelazy.net/index.php/Damage)) gives a stack anything for allies standing beside its target. This is a departure from the reference rule of damage, which knows the attacker, the target and their heroes only.
- **The nearest rule** is the sum of increasers of that formula: `base × (1 + I1 + I2 + I3 + I4 + I5) × (1 − R1) × …`. The attack bonus (**5 %** per point, at most **+300 %**), the skill for melee (**10 / 20 / 30 %**), luck (**+100 %**) and creature abilities such as the charge (**5 %** per hex) are added to each other, not multiplied ([damage](https://heroes.thelazy.net/index.php/Damage)).
- **Neighbours matter to it in one other place**: an enemy beside a shooter keeps it from shooting ([damage](https://heroes.thelazy.net/index.php/Damage)).

### The idea from another game

The idea comes from Brigandine: surrounding a target helps the attackers. There it changes the chance to hit and critical hits. Our battle has no misses and no critical hits, and masses of creatures instead of single monsters, so with us it changes damage. Only the idea is taken; the rule, the numbers and the texts are ours. The public pages on the game do not describe surrounding, so these links are general ones: [Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [the basics of Grand Edition](https://gemelog.jp/games/brigandine-grand-edition/basics/).

## Edge cases

All of them are our own rule (`our value`).

- **Side.** A stack helps the side it fights for now (`unit.side`). A subjugated stack therefore helps its new side and not its home side (`ownerSide`).
- **Who does not count**: war machines, dead stacks, the attacker itself.
- **Who counts**: every other living creature stack, summoned stacks and copies included, whatever it did this round and whatever holds it (blinded, defending).
- **Two-hex creatures.** A large target is flanked at either of its hexes. A large neighbour that touches the target with both hexes counts once.
- **No bonus** for a shot, for a retaliation, for a strike of a war machine, and when attacker and target fight for the same side (a frenzied stack, a breath that also hits its own).
- **Double strike.** Both blows get the bonus, each counted on the field as it is at that blow: a helper that fell in between no longer counts.
- **Several targets** (breath, all around, front arc): the neighbours are counted for each target separately.
- **Everywhere the same**: in the field, in a siege, against neutrals and for them.
- **Nothing is stored.** The bonus is read off the field at the moment of the strike.

## Reference edition vs later edition

- No known differences: neither edition has the rule ([combat](https://heroes.thelazy.net/index.php/Combat), [damage](https://heroes.thelazy.net/index.php/Damage)).

## What we adopt

Boundary: the way increasers add up is a rule and is adopted as a fact ([damage](https://heroes.thelazy.net/index.php/Damage)); no text, name, picture or table of another game is copied.

- The surround bonus is one more increaser: it is added to the attack bonus, luck, the melee skill and the ability terms, and the reducers multiply the sum as before.
- Rounding stays the formula's: the damage is rounded down once, at the end.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| `SURROUND_DAMAGE_STEP` | **10 %** per stack | the user's starting number: as much as the basic melee skill, two points of attack |
| `SURROUND_MAX_ALLIES` | **3** stacks, so **+30 %** at most | the user's starting number: as much as the expert melee skill; a fourth stack around one target is no longer worth a turn of walking |
| damage instead of hits and criticals | — | our strikes never miss and have no criticals |
| the exceptions of *Edge cases* | — | the bonus rewards coming close with several stacks: a shot does not come close, a retaliation is not chosen, a machine does not walk |

### Bench

Measured with `npm run sim -- battles --baseline` (1200 battles, seed 1) against `scripts/sim/baseline.json`, which was taken before this rule. The limit: the factions' share of wins within **3** points of the baseline, the median of rounds within **1**. Both hold, so the starting numbers stay.

| Figure | Before | With surround | Difference |
|---|---|---|---|
| all battles: wins of the Order | 68.17 % | 70.67 % | **+2.50** |
| all battles: wins of the Forest | 31.83 % | 29.33 % | **−2.50** |
| all battles: median of rounds | 9 | 9 | **0** |
| field: wins of the Order | 74.67 % | 78.50 % | +3.83 |
| field: median of rounds | 7 | 7 | 0 |
| siege: wins of the Order | 61.67 % | 62.83 % | +1.17 |
| siege: median of rounds | 12 | 12 | 0 |

- The limit is read on all battles together. In the field alone the shift is larger (+3.83); it is written down here so that the next rules acting in the field are read against it.
- With `SURROUND_DAMAGE_STEP = 0` the figures equal the baseline, so the whole shift is this rule. With 0.08 the shift is of the same size (+2.67 on all battles): a smaller step would gain nothing.

## Formula

```
helpers(b, attacker, target) = the living units u of b with u.machine = none, u.side = attacker.side, u ≠ attacker,
                               some hex of u next to some hex of target
n        = 0 for a shot, a retaliation, a war machine's strike, or attacker.side = target.side
         = min(SURROUND_MAX_ALLIES, |helpers|) otherwise
increase = attack bonus + luck + ability increasers + skill percent + SURROUND_DAMAGE_STEP × n
damage   = floor(count × (min…max) × (1 + increase) × (1 − reduce) × Π reducers)          // core-numbers.md
```

**Named terms.** `strikeTerms(state, b, attacker, target, ranged, from, mods)` returns the named causes of a changed damage with their whole percents, here `{ kind: "surround", percent: 100 × SURROUND_DAMAGE_STEP × n }`; a term of 0 % is left out. `damageRange` takes the percent from the same call, so the forecast cannot differ from the damage.

**The hex of the strike.** A strike planned after a walk is computed from the hex it is made from (`StrikeMods.from`): the attacker's bonuses and distances are read there, and the run-up is the distance between its present hex and that hex. The forecast and the battle AI both pass it.

**What the player sees.** While a strike is aimed (the pointer over the target, or the first touch), the forecast has a line of its own, «Окружение +N%», and every stack that helps is outlined, also a fourth and a fifth one. The second touch strikes. The `strike` event carries `surround`, the number of stacks counted (0 to `SURROUND_MAX_ALLIES`), and the battle log names the percent of such a strike. The forecast covers the first strike without luck.

**The computer player** gets the bonus through `damageRange`: of two like targets it strikes the one its own stacks stand beside ([battle-ai](battle-ai.md)).

## config.ts keys

- `SURROUND_DAMAGE_STEP = 0.1` (a whole number of percents)
- `SURROUND_MAX_ALLIES = 3`

## Content tables

None.

## Tests

`src/game/battle/surround.test.ts`; the numbers are `example`: a stack whose strike deals **200** without the bonus.

1. 0, 1, 2, 3, 4 other stacks beside the target: 200, 220, 240, 260, 260.
2. Inside the sum: attack 10 above the defense (+50 %), the expert melee skill (+30 %), two helpers (+20 %): 200 × 2.0 = 400; with luck 200 × 3.0 = 600; attack 10 below the defense (× 0.75) and two helpers: 200 × 1.2 × 0.75 = 180.
3. Rounding down: 7 damage with one helper 7.7 → 7, with two 8.4 → 8, with three 9.1 → 9.
4. A dead stack and a war machine beside the target do not count; a summoned stack and a copy do.
5. A subjugated stack counts for the side it fights for, on either side.
6. A large target flanked at its back hex; a large neighbour touching with both hexes counts once.
7. No bonus on a shot, a retaliation, a machine's strike and a target on the attacker's own side.
8. A double strike counts the helpers at each blow; breath, all around and front arc count them for each target.
9. A siege, neutral stacks; nothing is stored in the battle.

`src/game/battle/ai.test.ts`: the computer strikes, of two like targets, the one with its own stacks beside it, and rates a strike after a walk at the hex it is made from. `src/app/battle/forecast.test.ts`: the forecast equals the damage bounds, also after a walk; the line, the outlines, the second touch and the log. `src/game/commands.test.ts`: the replay of one command log holds strikes with the bonus.

## Sources

- https://heroes.thelazy.net/index.php/Combat — the course of a battle; no rule on surrounding a target.
- https://heroes.thelazy.net/index.php/Damage — the damage formula, its increasers and reducers; the blocked shooter.
- https://en.wikipedia.org/wiki/Brigandine_(video_game), https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia, https://gemelog.jp/games/brigandine-grand-edition/basics/ — general pages on the game the idea comes from; none describes surrounding.

Project files read: `src/game/battle/rules.ts`, `src/game/battle/ai.ts`, `src/game/battle/abilities.ts`, `src/app/battle/session.ts`, [core-numbers](core-numbers.md), [creature-abilities](creature-abilities.md), [two-hex-creatures](two-hex-creatures.md), [battle-ai](battle-ai.md).
