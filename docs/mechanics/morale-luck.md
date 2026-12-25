# Morale and luck: extra actions, frozen turns and lucky strikes

> Roadmap stage 2 · T-22 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes where a battle unit's morale and luck come from, how they are capped, how often they trigger and what they do. The implementation builds it: the `config.ts` keys below, `armyMorale`, `moraleOf` and `luckOf` in `src/game/battle/morale.ts`, the rolls in `src/game/battle/rules.ts`, and the morale card of the hero screen. Every number from the reference game sits next to a link to its wiki page. A number of our own is marked `our value`, and a test input is marked `example`.

## How the reference game does it

- **What they are.** Morale is a stack's will to fight: good morale gives the stack a second action at once, right after it acted; bad morale freezes it at the very start of its turn, and it loses that turn ([morale](https://heroes.thelazy.net/index.php/Morale)). Luck lets a stack deal double base damage on a strike ([luck](https://heroes.thelazy.net/index.php/Luck)).
- **Range.** A stack's morale runs from −3 to +3 ([morale](https://heroes.thelazy.net/index.php/Morale)); luck has the same seven ratings ([luck](https://heroes.thelazy.net/index.php/Luck)).
- **Chances.** Morale +1, +2, +3 give an extra action with chance 1/24, 1/12, 1/8; morale −1, −2, −3 freeze the stack with chance 1/12, 1/6, 1/4; 0 never triggers ([morale](https://heroes.thelazy.net/index.php/Morale)). Luck +1, +2, +3 trigger with 1/24, 1/12, 1/8 ([luck](https://heroes.thelazy.net/index.php/Luck)).
- **Sources of morale** ([morale](https://heroes.thelazy.net/index.php/Morale)):
  - the army's make-up: all creatures from one town type +1; two town types 0; three −1, four −2, five −3, six −4, seven −5. Neutral creatures count together as one separate town type;
  - an undead unit in a hero's army gives every living unit of that army −1;
  - the leadership secondary skill: +1, +2, +3 at its three levels;
  - artifacts, adventure-map locations (until the next battle), town buildings in a siege, spells;
  - creatures: one +1 to its own army, one −1 to the enemy army, and one whose morale is always at least +1.
- **Sources of luck** ([luck](https://heroes.thelazy.net/index.php/Luck)): the luck secondary skill (+1, +2, +3), artifacts, adventure-map locations, spells, and one creature that lowers the enemy's luck by 1.
- **Who is not affected.** Golems, undead and elementals are unaffected by morale: their morale is always 0 ([morale](https://heroes.thelazy.net/index.php/Morale)). Creatures fighting without a hero never get luck in this edition ([luck](https://heroes.thelazy.net/index.php/Luck), later-edition list).
- **Timing.** Bad morale is checked when the stack is about to act. Good morale comes after the stack moved, attacked or shot (after the counterattack it received), not after Defend, and at most once per round ([combat](https://heroes.thelazy.net/index.php/Combat)). Luck is checked per strike and adds +100 % to the base damage ([luck](https://heroes.thelazy.net/index.php/Luck), later-edition list: "instead of adding +100% to base damage alone").

## Edge cases

- **The army's make-up is a hero's army rule.** The page states it for "creatures fighting in hero's army" ([morale](https://heroes.thelazy.net/index.php/Morale)); a neutral stack without a hero has no make-up morale.
- **The undead penalty hits living units only.** Units unaffected by morale (undead, golems, elementals) keep 0 anyway; a non-living unit that does feel morale (a gargoyle-like creature, `nonLiving` without `fearless`) is not living and skips the penalty (`our value`, from "living creatures" on the [morale](https://heroes.thelazy.net/index.php/Morale) page).
- **The morale floor** of the creature that has one is applied after the −3…+3 cap ([morale](https://heroes.thelazy.net/index.php/Morale), `creature-abilities.md`).
- **One good-morale action per round.** A unit that already got its extra action this round rolls no more until the next round ([combat](https://heroes.thelazy.net/index.php/Combat)).
- **Waiting.** A unit that waits takes its turn later; bad morale is rolled when it first comes up from the round's queue, not again when it returns from waiting (`our value`).
- **No roll at 0.** A chance of 0 draws nothing from the battle's random state (`our value`, it keeps replays short).
- **War machines** have no morale (`our value`, see **What we change and why**; stage 5 builds them, the field `machine` is already on the battle unit).
- **Luck below 0** does nothing in this edition: negative luck exists only in the later edition ([luck](https://heroes.thelazy.net/index.php/Luck)).

## Reference edition vs later edition

- Negative luck: in the later edition luck −1, −2, −3 halve the damage with chance 1/12, 1/6, 1/4 ([luck](https://heroes.thelazy.net/index.php/Luck)). The reference edition has no bad luck.
- A lucky strike in the later edition doubles the whole damage and applies to every target hit; in the reference edition it adds +100 % of the base damage on one target ([luck](https://heroes.thelazy.net/index.php/Luck)).
- In the later edition creatures without a hero can be lucky and unlucky ([luck](https://heroes.thelazy.net/index.php/Luck)); in the reference edition they cannot.
- The later edition adds enemy-morale and enemy-luck artifacts and new map locations ([morale](https://heroes.thelazy.net/index.php/Morale), [luck](https://heroes.thelazy.net/index.php/Luck)). We follow the reference edition.

## What we adopt

Boundary: the chance tables, the −3…+3 range, the make-up rule with its values, the undead penalty, the skill values, the timing of the rolls and the luck damage rule are game rules and numbers adopted as facts. No text, picture or proper name of the reference game is copied: the descriptions here are ours and the pages are cited by link.

- Morale and luck chances by rating as in the reference tables; ratings beyond the range are capped first.
- Morale of a unit = its `morale` bonuses (hero skills, artifacts, specialties, the unit's own effects, creature auras) + its hero army's make-up, capped to −3…+3, then raised to its `moraleMinimum` if it has one.
- Units with `undead` or `fearless` have morale 0 and never roll ([morale](https://heroes.thelazy.net/index.php/Morale)); war machines have morale 0 too and never roll (`our value`).
- Luck of a unit = its `luck` bonuses capped to −3…+3; 0 for a side without a hero. Only positive luck triggers.
- Bad morale is rolled when a unit comes up from the round's queue; a frozen unit loses its turn. Good morale is rolled after a move, an attack or a shot of a unit still alive, if it has not had an extra action this round and the battle goes on; on success the same unit acts again at once.
- A lucky strike adds +100 % of the base damage, as a damage increaser beside the attack bonus.
- The hero screen shows the morale breakdown with the army's make-up rows and the capped total.

## What we change and why

- **No new event types.** A frozen turn and an extra action are told by the existing `turnStarted` events (the same unit twice in a row, or the next unit at once); a lucky strike shows in the strike's damage. The battle presenter can mark them later from these facts without a save change.
- **Faction mix beyond seven factions** uses the value for seven (`our value`); our game will have fewer factions than that.
- **Neutral creatures** are the creatures with `faction: "neutral"`; they count together as one faction, as the reference does.
- **War machines have no morale** (`our value`). The [morale](https://heroes.thelazy.net/index.php/Morale) page lists only golems, undead and elementals as unaffected and says nothing about war machines. We still give a war machine morale 0 and no roll (`our value`): it is a device served by a crew rather than a stack of fighters, and a bonus or a lost turn for it would add chance to the battle queue without a choice for the player. Stage 5, which builds the machines, keeps or revisits this value.

## Formula

```
roll(chance)        = chance > 0 and random(b) < chance                   // one draw from the battle's RNG state; none when chance = 0

armyMorale(army, hero):                                                   // [] when the army has no hero
    factions = number of distinct faction ids among the army's non-empty stacks      // "neutral" is one faction
    factionMix   = MORALE_FACTION_MIX[min(factions, 7)]                   // 1 → +1, 2 → 0, 3 → −1, … 7 → −5
    undeadInArmy = MORALE_UNDEAD_IN_ARMY (−1) if some stack is undead
    → the non-zero ones

moraleOf(u) = 0                                                           if u is undead, fearless or a war machine   // the war machine's 0 is our value
            = max( clamp( Σ morale bonuses of u + Σ armyMorale(u's side)  // undeadInArmy skipped for a nonLiving u
                          , MORALE_MIN, MORALE_MAX ),
                   moraleMinimum of u )                                   // the floor only if u has one
luckOf(u)   = 0                                                           if u's side has no hero
            = clamp( Σ luck bonuses of u, LUCK_MIN, LUCK_MAX )

on a unit taken from the round's queue:
    if moraleOf(u) < 0 and roll(MORALE_CHANCE[moraleOf(u)]): u loses this turn
after u's move, attack or shot (battle not over, u alive, not u.goodMoraleUsed):
    if moraleOf(u) > 0 and roll(MORALE_CHANCE[moraleOf(u)]): u.goodMoraleUsed = true; u acts again
on each strike of u, before the damage roll:
    lucky = luckOf(u) > 0 and roll(LUCK_CHANCE[luckOf(u)])
    damage = base × (1 + attack bonus + (lucky ? LUCK_DAMAGE_INCREASER : 0)) × reductions   // rounded down as in core-numbers.md
```

The numbers in the block are reference values: the faction-mix values (1 → +1, 2 → 0, 3 → −1, … 7 → −5), the undead penalty −1, the −3…+3 range and the morale chances ([morale](https://heroes.thelazy.net/index.php/Morale)); the luck chances and the +100 % of a lucky strike ([luck](https://heroes.thelazy.net/index.php/Luck)); the order of the checks follows [combat](https://heroes.thelazy.net/index.php/Combat). The morale 0 of undead and fearless units is the unaffected-kinds rule of [morale](https://heroes.thelazy.net/index.php/Morale); the morale 0 of a war machine is `our value` (see **What we change and why**). Drawing nothing at a chance of 0 is `our value` (see **Edge cases**).

Worked example (`example`): 10 creatures of damage 3–3 with attack equal to the target's defense deal 30; with a lucky strike 30 × (1 + 1) = 60.

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `MORALE_MIN`, `MORALE_MAX` | −3, +3 | [morale](https://heroes.thelazy.net/index.php/Morale) |
| `LUCK_MIN`, `LUCK_MAX` | −3, +3 | [luck](https://heroes.thelazy.net/index.php/Luck) |
| `MORALE_CHANCE` | +3: 1/8, +2: 1/12, +1: 1/24, 0: 0, −1: 1/12, −2: 1/6, −3: 1/4 | [morale](https://heroes.thelazy.net/index.php/Morale) |
| `LUCK_CHANCE` | +3: 1/8, +2: 1/12, +1: 1/24, 0 and below: 0 | [luck](https://heroes.thelazy.net/index.php/Luck) (negative luck is later-edition only) |
| `LUCK_DAMAGE_INCREASER` | 1 (+100 % of the base damage) | [luck](https://heroes.thelazy.net/index.php/Luck) |
| `MORALE_FACTION_MIX` | 1: +1, 2: 0, 3: −1, 4: −2, 5: −3, 6: −4, 7: −5 | [morale](https://heroes.thelazy.net/index.php/Morale) |
| `MORALE_UNDEAD_IN_ARMY` | −1 | [morale](https://heroes.thelazy.net/index.php/Morale) |

## Content tables

- No new table. Creature abilities that touch morale and luck (`moraleAura`, `luckAura`, `minimumMorale`, `fearless`, `undead`, `nonLiving`) are in `src/game/content/abilities.ts` per `creature-abilities.md`; the skills `leadership` and `luck` already give `morale` and `luck` bonuses (`secondary-skills.md`).
- `BattleUnit.goodMoraleUsed: boolean` (reset each round) is persisted with the battle: it is one of the stage-2 battle-unit fields of save version 5 (`src/game/save.ts`). With `BattleUnit.machine` it carries the battle state of the rules.
- Player-facing text: `ru.hero.moraleSources` (the make-up rows of the morale card).

## Tests

`src/game/battle/morale.test.ts`; rolls are forced with `rngStateFor`, which finds a battle RNG state whose first draw meets a condition:

- **chances** — the ratings and their chances are the reference tables ([morale](https://heroes.thelazy.net/index.php/Morale), [luck](https://heroes.thelazy.net/index.php/Luck)): for morale +1, +2, +3 a first draw just under the chance gives the unit a second action (and a second success in the same round gives nothing), just over does not; for morale −1, −2, −3 just under freezes the unit, just over does not; for luck +1, +2, +3 just under makes the strike of 10 creatures of damage 3–3 (`example`) deal 60 instead of 30; with luck −1…−3 the damage stays 30 (no bad luck).
- **sources** — faction mix: one faction +1, two 0, three −1 ([morale](https://heroes.thelazy.net/index.php/Morale); test creatures of three factions, `example`); no make-up without a hero. Leadership and luck skills at levels 1–3 give +1…+3 each ([morale](https://heroes.thelazy.net/index.php/Morale), [luck](https://heroes.thelazy.net/index.php/Luck)) to their own value only. An own-side morale aura gives +1 ([morale](https://heroes.thelazy.net/index.php/Morale)) to every own unit once however many carrier stacks, nothing to the enemy and nothing once the carriers are dead. Clamped (the inputs +5, −7, +6, −5 are `example`): +5 → +3, −7 → −3 for morale, +6 → +3 and −5 → −3 for luck, the −3…+3 range of [morale](https://heroes.thelazy.net/index.php/Morale) and [luck](https://heroes.thelazy.net/index.php/Luck).
- **exceptions** — undead and fearless units have morale 0 ([morale](https://heroes.thelazy.net/index.php/Morale)), and so do war-machine units (`our value`, see **What we change and why**); none of them gets an extra action at +3 or is frozen at −3 (`example`); a side without a hero has luck 0 ([luck](https://heroes.thelazy.net/index.php/Luck)), an undead unit led by a hero keeps its luck.

## Sources

Study line of T-22: `Morale`, `Luck`.

- https://heroes.thelazy.net/index.php/Morale — chance table, range, sources, make-up rule, undead penalty, unaffected kinds.
- https://heroes.thelazy.net/index.php/Luck — chance table, damage rule, sources, later-edition changes (negative luck, no luck without a hero in the reference edition).
- https://heroes.thelazy.net/index.php/Combat — when good and bad morale are checked, once per round.

Project files read: `docs/mechanics/creature-abilities.md` (the morale and luck abilities), `docs/mechanics/secondary-skills.md` (leadership and luck), `docs/mechanics/core-numbers.md` (the damage formula), `src/game/battle/rules.ts`, `src/game/bonus/collect.ts`.
