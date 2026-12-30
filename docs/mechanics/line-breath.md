# Breath along a line: fire, ice and acid

> T-170, T-171, T-172, T-173, T-174 · Rules studied: the reference edition · Research date: 2026-12-28

This brief fixes a second kind of breath: a strike of its own along a line of hexes, in one of three elements, with a small supply. It gives the rule (`src/game/battle/lineBreath.ts`), what the elements leave behind (`breathEffects.ts`), the table of the elements (`src/game/content/breathElements.ts`), how the computer player uses the breath and the figures of the balance bench. The breath that goes with an ordinary blow stays as it is in [creature-abilities](creature-abilities.md) (`breath`, for the player «Сквозной удар»). A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

## How the reference game does it

- **Breath is a part of the melee blow.** A creature with it hits two hexes in a row: its target and the hex behind the target. Each stack on them takes damage of its own, a two-hex stack once, and one's own stack behind the target is hurt too ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)).
- **It has no supply and no element.** Every blow breathes, for full damage; hatred acts on the second hex as well ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)).
- **Acid is an effect of a blow.** One creature lowers the defence of the stack it strikes by **3**, before the answer, and with a chance of **20 %** deals **25** more damage per creature ([acid breath](https://heroes.thelazy.net/index.php/Rust_Dragon)).
- **Fire on the ground is a spell**: a wall of fire hexes that hurts whoever goes through ([battle-spells-fire](battle-spells-fire.md)).
- **Slowing** takes **25 %** of the speed at the basic level ([slow](https://heroes.thelazy.net/index.php/Slow)).

Attacks along a straight line of several hexes are known from other strategy games on hexes; one has a line of four ([a review](https://ladiesgamers.com/brigandine-the-legend-of-runersia-review-nintendo-switch/)), and for its dragons players tell of acid along one to three hexes and of a line of four ([dragon](https://brigandine.fandom.com/wiki/Dragon_(Runersia)), [bahamut](https://brigandine.fandom.com/wiki/Bahamut_(Runersia)); these two pages did not open for us, the lengths are from a search summary). Taken from there is the function only: a straight line, a length.

## Edge cases

- **A two-hex breather.** The line starts from the head. Backward the first hex of the way is its own tail, so the line starts behind the tail and still has its full length. Upward and downward it starts beside the head.
- **A two-hex target** on two hexes of the line is hit once.
- **The line ends** at the edge of the field, at a natural obstacle, at a blocking obstacle of a spell, at a standing piece of wall and at an intact gate, which stops the breath of the town's defenders too. A breach and a broken gate let it through. Stacks, relief, fire, mines and quicksand do not stop it.
- **A direction without an enemy** is not allowed, even if a stack of one's own stands there. An enemy war machine is enough. An enemy immune to the element is enough too: it takes nothing.
- **A subjugated breather** breathes for the side it fights for now; so are friend and foe told apart.
- **A held or surrounded breather** breathes: the breath is made from a standstill and an enemy beside does not hinder it. The spell that forbids shooting does not forbid it.
- **A blinded target** that takes damage from a breath can act again, as after a blow.
- **A copy** vanishes at the first damage. A stack that rises again after its death rises after a breath too.
- **The last stack of a side** may die from the breath or from burning ground at the end of its own turn: the battle ends there. When the breath kills the last stacks of both sides, the side of the defender wins, as with a spell.
- **A lost turn is a turn** (bad morale, fear, blindness): it ends, the cold leaves, burning ground hurts, and the fire of the stack that lost it goes out at its beginning.
- **Waiting** does not end a turn: the turn ends after the later action of the round.
- **An extra action from good morale** is the same turn for the effects. The breather's own fire is not put out by it, the cold lasts through both actions, burning ground hurts once. Only the zones of control count it as a new turn ([battle-zones](battle-zones.md)).
- **Strike and return, teleport.** The way back and a teleport touch nothing on the ground, as with the present spell obstacles; the end of the turn does.
- **A cart without turns** stands in the fire unhurt: it never ends a turn.

## Reference edition vs later edition

The pages read name one difference: the later edition gives the two-hex breath to creatures of one hex too, with its own choice of the second hex ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). It touches the present ability `breath` only.

## What we adopt

- Damage apart for every stack, a two-hex stack once, one's own stacks not spared.
- The loss of **3** defence from acid and of **25 %** speed from cold.
- The kinds of immunity and vulnerability of creatures ([creature-abilities](creature-abilities.md)).

## What we change and why

- **A strike of its own** (`our value`, a departure from the reference). The stack acts with it instead of a blow, from where it stands. Nobody strikes back. Reason: the player chooses between a full blow with an answer and a weaker breath over a whole line.
- **Two uses a battle, not restored** (`our value`). Reason: the breath is a moment to be prepared, not the usual attack.
- **A share of the damage** (`percent`, `our value`) of the ordinary damage by attack and defence. What belongs to a blow or a shot alone does not act: the hero's skills and spells for melee or shooting and the shields against them, surround, relief, distance, walls, luck, the damage abilities of a blow. Everything that changes attack, defence, the roll of the damage or all damage taken does act.
- **Three elements with an effect each** (`our value`), on the stacks that live through the breath; the fire stays on the ground.
- **It is no spell.** Magic resistance and protection from a school do nothing. Only a creature whose ability names the element's school or one of its spells is immune; immunity by the level of a spell does not count.
- **The effects are removed like those of spells**: dispelling takes the acid and the cold off (they are harmful effects), and so does the cure (`our value`: in the reference the cure leaves the acid of a blow), what removes the fire of a spell removes this fire.

### The turn

A turn ends in one place, `nextTurn` (`src/game/battle/rules.ts`), after its last action or when it is lost. There, in this order: the effects `untilOwnTurnEnd` leave the stack; if it stands on burning ground and has not been hurt by it in this turn, it is hurt.

### The burning ground

- All hexes of the line burn, up to where the line ended, whether a stack stands there or not. The number is fixed at the breath: creatures of the breather then × mean damage of the creature × 25 %, without attack, defence or spells.
- The fire goes out when the next turn of the breather begins, a lost one too. If the breather is gone, it burns to the end of the round after the one it breathed in.
- It hurts a stack once in a turn: at the first burning hex it enters, or at the end of the turn. A flyer enters only the hexes where it lands. Of several fires met at that moment only the strongest hurts.
- It hurts both sides and is seen by both. The immune are not hurt; the vulnerable take their percent more.

### The computer player

- **A breath is rated as a blow**: the AI value the damage takes from enemies, less what it takes from its own stacks, and the share for the banner of the enemy ([battle-ai](battle-ai.md), *Breath along a line*). It breathes when that is more than its best blow or shot.
- **Not in one line.** Of places of equal worth it takes one that does not put two of its stacks on one line of an enemy with breath left.

### Bench

`npm run sim -- battles --baseline`, 1200 battles of equal armies for each seed, half in the field, half sieges. The limits are ours: «Орден Зари» wins 53–63 % of all battles and 55–68 % of those in the field.

| Figure | Before, seeds 1 / 2 | With the breath, seeds 1 / 2 | Limit |
|---|---|---|---|
| Order wins, all battles | 65.58 % / 65.33 % | 59.08 % / 58.92 % | 53–63 % |
| Order wins, field | 69.67 % / 69.83 % | 58.83 % / 60.17 % | 55–68 % |
| Median of rounds, field | 9 / 9 | 9 / 9 | — |
| Median of rounds, sieges | 12 / 12 | 12 / 12 | — |
| Damage done by shots, field | 25.01 % / 25.99 % | 24.80 % / 25.73 % | — |

"Before" is the same tree without the breath, with the same distance of a full shot ([battle-zones](battle-zones.md#bench)).

The six lines and the forecast of a breath over a crowded field take about 1.5 ms (median of 40, a desktop, one core), the slowest 6 ms, so they are counted anew on every change of the aim.

Both limits are met with the starting numbers, and still are on the finished version ([battle-zones](battle-zones.md#the-limits-on-the-finished-version)), so `percent` and `uses` of the serpents were not touched. The gain goes to «Лесной союз», whose seventh tier breathes; the spirits are neutral and take no part in these battles.

## Formula

```
breathLine(u, dir)  = hexes h1, h2, … from the head of u by hexStep(dir), those of its own body skipped,
                      at most `length`, up to the first one that is outside the field, an obstacle,
                      under a blocking spell obstacle, a standing wall or an intact gate
targets(u, dir)     = every living unit but u with a hex on the line, once
legal(u, dir)       = supply > 0 and an enemy (unit.side ≠ u.side) among the targets

breath damage of one creature roll r in [min, max] (bless / curse fix it):
    diff   = attack(u) − defense(t)                       // with frenzy and defending, as for a blow
    D      = floor( count(u) × r × (1 + min(cap, diff × 5 %)) or × (1 − min(cap, −diff × 2.5 %))
                    × (1 − damageReductionPercent / 100)
                    × percent / 100
                    × (1 + vulnerability / 100) ), at least 1
    immune = 0, no effect, not hit
each target: its own roll; the damage is a whole number between the bounds

fire on the ground: F = max(1, floor(count(u) × (min + max) / 2 × BREATH_FIRE_PERCENT / 100))
touch or end of turn: floor(F × (1 + vulnerability / 100)), the greatest over the fires under the unit
```

The factor per point of attack and the caps are those of [core-numbers](core-numbers.md).

## config.ts keys

- `BREATH_ACID_DEFENSE = 3`, `BREATH_ACID_ROUNDS = 2`
- `BREATH_ICE_SPEED_PERCENT = 25`
- `BREATH_FIRE_PERCENT = 25`, `BREATH_FIRE_ROUNDS = 2` (starts of rounds until a fire without its breather goes out; `our value`)

## Content tables

`BREATH_ELEMENTS` (`src/game/content/breathElements.ts`): what makes a creature immune or vulnerable, and what the breath leaves behind (its numbers are the keys above).

| Element | School | Spells | Leaves |
|---|---|---|---|
| `fire` | `fire` | `fireball`, `fireBlast` | `fire`: burning ground |
| `ice` | — | `iceBolt`, `frostRing` | `speed`: slower |
| `acid` | — | — | `defense`: less defense |

Ability `lineBreath` with `element`, `length`, `percent`, `uses` (`ABILITIES`). Who has it (`our value`):

| Creature | Element | Length | Damage | Uses |
|---|---|---|---|---|
| `emeraldSerpent`, `ancientSerpent`, `fangedSerpent`, `scalySerpent`, `eternitySerpent` | acid | 3 | 75 % | 2 |
| `stormSerpent` | acid | 4 | 75 % | 2 |
| `progenitorSerpent` | acid | 3 | 75 % | 3 |
| `fireManeLion` | fire | 3 | 75 % | 2 |
| `fireSpirit` | fire | 2 | 75 % | 2 |
| `waterSpirit` | ice | 3 | 60 % | 2 |

The breath is a trait of `stormSerpent`, `progenitorSerpent` and `fireManeLion`: a stack that goes on keeps it. The AI value of the base creatures is not changed ([creature-balance](creature-balance.md)); how breathing stacks fare against others of equal value is measured by duels ([creature-growth-paths](creature-growth-paths.md#breathing-stacks)).

## Tests

### Coverage

The aim of a breath in `src/app/battle/aim.test.ts` is tried on one position. The breather stands in the corner (0, 0): the lines 0, 1 and 3 have enemies on them, the line 2 has none, the lines 4 and 5 leave the field at once and are no lines at all. The first enemy is on the lines 0 and 1, the second on 1, the third on 3. The mouse turns the line whatever it is over; a line without an enemy can be looked at, and a click on it does nothing; a marker chooses the direction and never confirms.

### By file

`src/game/battle/lineBreath.test.ts`:

1. The line: six directions from an even and an odd row; a two-hex breather forward, backward through its tail and sideways; the edge, an obstacle, a blocking spell obstacle, the wall, the gate, a breach.
2. Who is hit: a two-hex target once, one's own, a machine; no answer; a direction without an enemy is refused, one with a machine is not.
3. The damage by hand for equal attack and defence; what acts on it and what does not; immune and vulnerable; a roll for each target.
4. The supply; a breath of length 4 and of 3 uses by a test creature; the breath beside an enemy; morale after it and the banner before it.
5. The last stack of a side; one log of commands gives one state.
6. Acid: three points for two rounds, renewed, not added. Cold: the percent, the steps by the table, its end with the target's turn, also a lost one and after waiting.
7. Fire: how long it burns, with the breather and without it; entering, ending a turn, both; the strongest of several; a flyer; the immune and the vulnerable; good morale.
8. Dispelling and removing obstacles; deaths by breath and by fire with banner, rebirth, copies and bonds.

`src/game/save.samples.test.ts`: the recorded battle of version 11 with a serpent has the full supply and is played to its end. `src/game/battle/ai.breath.test.ts`: the computer player. `src/app/battle/aim.test.ts`: aiming by pointer and by touch. `src/app/battle/breath.test.ts`: the same on the battle screen, the forecast, the log, the cards and the hint of burning ground.

## Sources

- https://heroes.thelazy.net/index.php/Breath_attack — two hexes, damage apart, one's own stacks, a two-hex target once.
- https://heroes.thelazy.net/index.php/Rust_Dragon — acid: defence, the chance of more damage.
- https://heroes.thelazy.net/index.php/Slow — the percent of the basic level.
- https://ladiesgamers.com/brigandine-the-legend-of-runersia-review-nintendo-switch/ — an attack along a straight line of four, by function only.
- https://brigandine.fandom.com/wiki/Dragon_(Runersia), https://brigandine.fandom.com/wiki/Bahamut_(Runersia) — lengths of a line; not opened, by a search summary.
