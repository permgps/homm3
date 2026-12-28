# Two-hex creatures: large units on the battlefield

> Roadmap stage 2 · T-21 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how a large creature, one that is two hexes wide, stands, moves, attacks, retaliates and turns on the battlefield. In the code these are the creature field `size: 1 | 2` (`src/game/content/creatures.ts`), the battle-unit fields `size` and `facing`, and `occupiedHexes` and `tailHex` in `src/game/battle/hex.ts`, which every battle rule uses through `unitAt`, `reachable`, `attackHexes` and adjacency. Every number from the reference game sits next to a link to its wiki page. A rule the pages read do not state is marked `our value`, and a test input is marked `example`.

## How the reference game does it

- **The field.** A battle is fought on 11 rows of 15 hexes ([combat](https://heroes.thelazy.net/index.php/Combat)). The hex is the unit of distance in combat and also measures how wide a creature is ([tile](https://heroes.thelazy.net/index.php/Tile)). Most creatures are one hex wide ([combat](https://heroes.thelazy.net/index.php/Combat)); the others are two hexes wide ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)).
- **Front and back.** A two-hex unit has a front hex and a back hex in one row ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack), the exploit section speaks of "the back of" one unit and "the front of" another). Each army faces one way: the attacker's army faces right and the defender's faces left ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack), vertical approach).
- **Deployment.** Each army starts in its own edge area, its stacks spread as evenly as possible from the top row to the bottom row ([combat](https://heroes.thelazy.net/index.php/Combat), formation). The engine notes of an open re-implementation mark the first and the last usable column as the starting column of each side, with one unusable column beyond each edge that only war machines use as their back hex ([VCMI battlefield](https://github.com/vcmi/vcmi/blob/develop/docs/developers/Battlefield.md); an idea source, no data copied).
- **Movement.** Speed is the number of hexes a creature can move in one turn ([speed](https://heroes.thelazy.net/index.php/Speed)). The pages read do not describe how a two-hex unit counts its path. A two-hex unit needs room for both of its hexes wherever it stands.
- **Attack and retaliation.** A two-hex unit can stand centrally above or below its target and strike it from there ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack), "vertical attacks"). A unit is therefore engaged through either of its two hexes: it may be attacked next to its back hex as well as its front hex, and it strikes back the same way.
- **Area attacks.** A unit that is two hexes wide is not damaged twice when both of its hexes are hit ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). For a two-hex attacker striking vertically, the second hex of its breath depends on the side it approached from, and for a straight vertical approach on its army's facing ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)); `creature-abilities.md` carries that rule.
- **Obstacles and flying.** Obstacles block movement; flying creatures pass over them ([flying](https://heroes.thelazy.net/index.php/Flying)). A flier of two hexes lands where both of its hexes are free.
- **Turning.** Units look toward the enemy army. A unit that strikes an enemy behind it, or is struck from behind, turns to face it. The pages read describe the facing of armies but not how long a turned unit stays turned.
- **Siege walls** (a fact only, its rule belongs to stage 5): in a siege, wall sections, the moat, the drawbridge and the gatehouse occupy fixed hexes of the defender's side ([VCMI battlefield](https://github.com/vcmi/vcmi/blob/develop/docs/developers/Battlefield.md), [combat](https://heroes.thelazy.net/index.php/Combat)). A two-hex unit needs both of its hexes free of them like of any obstacle.

## Edge cases

- **The edge column.** A two-hex unit of either side cannot stand with its head on the edge column, because its back hex would lie outside the field. It deploys with its back hex on the edge column and its head one column inward (`our value`, in line with the war machines' back hex beyond the edge in the [VCMI battlefield](https://github.com/vcmi/vcmi/blob/develop/docs/developers/Battlefield.md) notes).
- **Moving backward.** A two-hex unit may move to a hex behind it: the head steps onto its own back hex, which is free for it. It keeps its facing while it walks (`our value`).
- **Path through narrow gaps.** A two-hex unit walks only through positions where both of its hexes are free, so it cannot squeeze through a one-hex gap in a line of obstacles or units (`our value`, from the "needs room for both hexes" rule above).
- **Attacked from both sides.** An enemy standing next to the back hex only is still adjacent: it can attack, and the two-hex unit retaliates.
- **Turning keeps the hexes.** When a two-hex unit turns, its front and back hexes swap; it occupies the same two hexes as before (`our value`).
- **Breath and area shots.** A two-hex unit on two hit hexes takes the damage once ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)); the ability rules apply it.
- **Siege.** Walls, moat and gate hexes count as obstacles for both hexes of the unit (stage 5).

## Reference edition vs later edition

- No known differences for two-hex units. The later edition's breath note concerns two one-hex creatures that cannot attack vertically ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)); it does not change how two-hex units stand, move or fight.

## What we adopt

Boundary: the rules of where a two-hex unit stands, how it moves, attacks, retaliates and turns are game rules and are adopted as facts; the field size is a number taken as it is. No text, picture or proper name of the reference game is copied: the descriptions here are ours and the pages are cited by link.

- A creature is one or two hexes wide (`CreatureDef.size`). A two-hex unit occupies its head hex `(x, y)` and the tail hex behind it in the same row: `(x − 1, y)` while it looks toward the right edge (`facing = 1`), `(x + 1, y)` while it looks toward the left edge (`facing = 0`).
- A new unit looks toward the enemy: side 0 has `facing = 1`, side 1 has `facing = 0`.
- Deployment: each side in its edge column, a two-hex unit with its tail on the edge column and its head one column inward.
- Movement: the unit moves its head; every position on the way and at the end must hold both hexes inside the field, free of obstacles and of other units. The path length counts the head's steps, as for a one-hex unit.
- Attack: a melee attacker may stand anywhere it can reach from where some hex it occupies is next to some hex the target occupies. Retaliation and the "enemy next to me" test of shooters use the same adjacency.
- Turning: when a unit attacks a target whose centre lies behind it, or is attacked by a unit whose centre lies behind it, it turns: `facing` flips and a two-hex unit's head and tail swap. It keeps the new facing afterwards.
- A unit is found on the field by any hex it occupies (`unitAt`).

## What we change and why

- **The study page does not exist.** The Study line names the page `Two-hex_creatures`; the wiki answers it with "page missing" and probes of similar titles and the site search found no page under another name. The facts above come from the combat, tile, speed, flying and breath-attack pages and the engine notes; where they are silent the rule is marked `our value`.
- **The turned facing stays** (`our value`). The pages describe the facing of armies, not when a turned unit turns back. We keep the new facing so that the unit's head, which decides its moves, stays where the unit now looks.
- **"Behind" is measured by centres** (`our value`): the other unit is behind when the horizontal centre of its hexes lies on the side the unit looks away from. A unit directly above or below the centre is not behind.
- **One hex beyond the edge is not used.** Our field has no columns outside the playing area (the engine notes' unusable columns are for war machines, which come in stage 5), so a two-hex unit deploys one column inward instead.

## Formula

```
tailHex(u)       = null                      if u.size = 1
                 = (u.x − 1, u.y)            if u.facing = 1     // looks toward the right edge
                 = (u.x + 1, u.y)            if u.facing = 0
occupiedHexes(u) = [ (u.x, u.y) ] + [ tailHex(u) if any ]

deploy(side, size, row):
    edge = side = 0 ? 0 : width − 1
    head = size = 2 ? edge + (side = 0 ? 1 : −1) : edge
    facing = 1 − side

fits(u, head) = every hex of occupiedHexes(u moved to head) is inside the field, not an obstacle
                and not occupied by a living unit other than u
reachable(u)  = breadth-first search over head positions: one step moves the head to a
                neighbouring hex; a position is entered only if fits(u, position);
                at most battleSteps(u) steps, ended by an enemy zone     // battle-zones.md
attackHexes(u, t) = head positions h (u's own or reachable) with
                    some hex of occupiedHexes(u at h) adjacent to some hex of occupiedHexes(t)
adjacent(a, b)    = some hex of occupiedHexes(a) adjacent to some hex of occupiedHexes(b)
unitAt(x, y)      = the living unit with (x, y) in occupiedHexes(unit)

turn(u, other):                                   // on a melee attack, for the attacker and the target
    cx(h)  = 2 × h.x + (h.y odd ? 1 : 0)          // horizontal centre, in half-hexes
    d      = mean cx of other's hexes − mean cx of u's hexes
    behind = (u.facing = 1 and d < 0) or (u.facing = 0 and d > 0)
    if behind: if u.size = 2: (u.x, u.y) = tailHex(u); u.facing = 1 − u.facing
```

The field of 15 × 11 hexes is the reference size ([combat](https://heroes.thelazy.net/index.php/Combat)); every other rule in the block is `our value` as stated above.

## config.ts keys

No new key. The rules use the existing `BATTLE_WIDTH` (15) and `BATTLE_HEIGHT` (11), the reference field ([combat](https://heroes.thelazy.net/index.php/Combat)).

## Content tables

- `CreatureDef.size: 1 | 2` in `src/game/content/creatures.ts`. Every creature of stage 2 has `size: 1`; large creatures come with the factions (stage 3) and the final content (stage 6). Which creature is large is a design choice of our own roster, not copied from the reference list.
- `BattleUnit.size` (copied from the creature) and `BattleUnit.facing` (`1 − side` at the start) in `src/game/core/types.ts`.

## Tests

`src/game/battle/twohex.test.ts`, on hand-made battles (`battleOf`) with a test creature of `size: 2` (`example`, the stats of a tier-1 creature) added to `CREATURES` for the case and removed after it:

- **deploys on both sides** — a hero army and a neutral stack of the test creature: every side-0 large unit stands with head `(1, y)`, tail `(0, y)`, `facing = 1`; every side-1 large unit with head `(13, y)`, tail `(14, y)`, `facing = 0`; no two units share a hex and no obstacle lies under a unit.
- **tail blocked by obstacle** — a large unit at `(5, 5)` looking right, an obstacle on `(7, 5)` (`example`): head `(8, 5)` is not reachable and the move is illegal; head `(8, 4)` is reachable; without the obstacle `(8, 5)` is reachable.
- **tail blocked by field edge** — a large unit at `(3, 5)` looking right (`example`): head `(0, 5)` is not reachable (tail outside), head `(1, 5)` is.
- **attacked via the tail** — a large unit of side 1 at head `(8, 5)`, tail `(9, 5)`; an enemy at `(10, 5)`, next to the tail only (`example`): `unitAt(9, 5)` is the large unit, `(10, 5)` is an attack hex, the attack is legal and deals damage.
- **retaliates** — the same attack: the large unit strikes back, and has no retaliation left that round.
- **turns to face** — the same attack comes from behind: the large unit's `facing` becomes 1, its head `(9, 5)` and tail `(8, 5)`, the same two hexes; the attacker, which had the target on its left, turns too.
- With the ability rules, the same file gains: `attackAllAdjacent` hits the neighbours of both hexes, and breath from a two-hex unit.

## Sources

Study line of T-21: VCMI `Battlefield.md`, `Two-hex_creatures`.

- https://github.com/vcmi/vcmi/blob/develop/docs/developers/Battlefield.md (raw: https://raw.githubusercontent.com/vcmi/vcmi/develop/docs/developers/Battlefield.md) — battlefield layout: unusable edge columns, starting columns, siege hexes. Read for ideas only.
- https://heroes.thelazy.net/index.php/Two-hex_creatures — the page is missing (HTTP 404). Title probes through the wiki API (two-hex creature or creatures, 2-hex, large, wide, double-wide, creature size) and the site search found no page; `Hex` redirects to `Tile`, `Battlefield` to `Combat`.
- https://heroes.thelazy.net/index.php/Combat — field size, formation, turn order.
- https://heroes.thelazy.net/index.php/Tile — the hex as the measure of distance and width.
- https://heroes.thelazy.net/index.php/Breath_attack — two-hex units: front and back hexes, vertical attacks, army facing, damage taken once.
- https://heroes.thelazy.net/index.php/Flying — fliers pass over obstacles.
- https://heroes.thelazy.net/index.php/Speed — speed in hexes.
- Opened without a two-hex fact: https://heroes.thelazy.net/index.php/Creature, https://heroes.thelazy.net/index.php/Black_Dragon (a redirect), https://heroes.thelazy.net/index.php/Red_Dragon_and_Black_Dragon.

Project files read: `src/game/battle/hex.ts`, `src/game/battle/rules.ts`, `src/game/battle/setup.ts`, `src/game/config.ts` (field size), `docs/mechanics/creature-abilities.md` (the two-hex edge cases of breath and area attacks).
