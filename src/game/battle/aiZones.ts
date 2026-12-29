// The battle AI and the zones of control: a stack that closes the way to its shooters, a shooter that steps away from
// the enemy beside it, and the placement of the tactics phase. docs/mechanics/battle-ai.md#zones
import type { BattleState, BattleUnit, GameState, Hex, Side } from "../core";
import { total, unitBonuses } from "../bonus";
import { AI_COVER_VALUE_PERCENT } from "../config";
import { blowsPerAttack, isShooter } from "./abilities";
import { afterDamage, aiValueOf, damageValue, healthLeft, mean, shootScore, type Scored } from "./aiScore";
import { linedUp } from "./aiBreath";
import { withoutBanners } from "./banner";
import type { BattleAction } from "./events";
import { hexIndex, hexNeighbors, hexesAt, occupiedHexes } from "./hex";
import { PLAIN, compareStanding, standing } from "./relief";
import { alive, attackHexes, canShoot, damageRange, hasAdjacentEnemy, isLegal, reachable, unitsAdjacent } from "./rules";
import { skipsTurn } from "./spells";
import { standingAt } from "./stance";

export const hexAt = (b: BattleState, index: number): Hex => ({ x: index % b.width, y: Math.floor(index / b.width) });

/** The battle with the unit replaced by `unit`, or taken away when it is null. */
export const withUnit = (b: BattleState, id: number, unit: BattleUnit | null): BattleState => ({ ...b, units: b.units.flatMap((u) => (u.id !== id ? [u] : unit ? [unit] : [])) });

/** The enemy stacks that can act, for the side. */
const activeEnemies = (b: BattleState, side: Side): BattleUnit[] => alive(b).filter((u) => u.side !== side && u.machine === null && !skipsTurn(u));

/** Every hex the unit would cover from the heads of `reach` and from where it stands. */
function footprints(b: BattleState, unit: BattleUnit, reach: Map<number, number>): Set<number> {
  const out = new Set<number>();
  for (const i of [hexIndex(b, unit.x, unit.y), ...reach.keys()]) for (const h of hexesAt(unit.size, unit.facing, hexAt(b, i))) out.add(hexIndex(b, h.x, h.y));
  return out;
}

/**
 * The hex from which the unit covers its shooters best: its own one or one of `open`, or null when no hex covers any.
 * A hex is worth AI_COVER_VALUE_PERCENT of the AI value of the shooters with shots that an enemy can strike next turn
 * while the unit is away and that none can with the unit there. Of equal hexes its own, then the better one to stand
 * on, then one off the `shared` lines of enemy breathers, then the lower index.
 */
export function coverHex(state: GameState, b: BattleState, unit: BattleUnit, open: number[], shared: ReadonlySet<number> = new Set()): Hex | null {
  const shooters = alive(b).filter((u) => u.side === unit.side && u.id !== unit.id && u.machine === null && isShooter(u) && u.shots > 0);
  if (shooters.length === 0) return null;
  const away = withUnit(b, unit.id, null);
  const enemies = activeEnemies(b, unit.side).map((e) => {
    const reach = reachable(state, away, e);
    return { unit: e, strikes: shooters.filter((s) => attackHexes(state, away, e, s, reach).length > 0), hexes: footprints(b, e, reach) };
  });
  const threatened = shooters.filter((s) => enemies.some((e) => e.strikes.includes(s)));
  // An enemy beside a shooter strikes it from where it stands: no zone closes that way.
  const coverable = threatened.filter((s) => !enemies.some((e) => unitsAdjacent(e.unit, s)));
  if (coverable.length === 0) return null;
  const worth = (s: BattleUnit) => (s.count * aiValueOf(s) * AI_COVER_VALUE_PERCENT) / 100;
  const most = coverable.reduce((sum, s) => sum + worth(s), 0);
  const here = hexIndex(b, unit.x, unit.y);
  const places = open
    .filter((i) => i !== here)
    .map((index) => ({ index, hex: hexAt(b, index), standing: standing(b, hexAt(b, index), isShooter(unit)), lined: linedUp(b, unit, hexAt(b, index), shared) }))
    .sort((p, q) => compareStanding(q.standing, p.standing) || p.lined - q.lined || p.index - q.index);
  let best: { hex: Hex; score: number } | null = null;
  const own = { hex: { x: unit.x, y: unit.y } };
  // Its own hex comes first, unless it lies on a shared line of an enemy breather and another does not.
  const order = linedUp(b, unit, unit, shared) ? [...places.filter((p) => !p.lined), own, ...places.filter((p) => p.lined)] : [own, ...places];
  for (const { hex } of order) {
    const there = standingAt(unit, hex);
    const held = new Set(occupiedHexes(there).flatMap((h) => [h, ...hexNeighbors(b, h)]).map((h) => hexIndex(b, h.x, h.y)));
    // An enemy whose ways the unit does not touch strikes the same shooters as without it.
    const same = enemies.filter((e) => ![...held].some((i) => e.hexes.has(i)));
    let left = coverable.filter((s) => !same.some((e) => e.strikes.includes(s)));
    if (left.length === 0) continue;
    const field = withUnit(b, unit.id, there);
    for (const e of enemies) {
      if (left.length === 0) break;
      if (same.includes(e) || !left.some((s) => e.strikes.includes(s))) continue;
      const reach = reachable(state, field, e.unit);
      left = left.filter((s) => attackHexes(state, field, e.unit, s, reach).length === 0);
    }
    const score = left.reduce((sum, s) => sum + worth(s), 0);
    if (score > 0 && (!best || score > best.score)) best = { hex, score };
    if (score >= most) break;
  }
  return best?.hex ?? null;
}

/** What the enemies' blows of the next turn would take from the unit where it stands on the field, in AI value; null when none can strike it. */
function blowsTaken(state: GameState, b: BattleState, unit: BattleUnit): number | null {
  let left = unit;
  let struck = false;
  for (const e of activeEnemies(b, unit.side)) {
    if (!unitsAdjacent(e, unit) && attackHexes(state, b, e, unit).length === 0) continue;
    struck = true;
    for (let blow = 0; blow < blowsPerAttack(e) && left.count > 0; blow++) left = afterDamage(state, b, left, mean(damageRange(state, b, e, left, false)));
  }
  return struck ? damageValue(state, b, unit, healthLeft(state, b, unit) - (left.count > 0 ? healthLeft(state, b, left) : 0)) : null;
}

/**
 * The step of a shooter with an enemy beside it when it is worth more than its best strike, or null. Both are rated by
 * what they bring less what the blows of the enemies' next turn take there: the strike its melee score, a step the best
 * shot of the turn after it, if by then no enemy can stand beside the shooter. Of equal steps the better hex to stand
 * on, then one off the `shared` lines of enemy breathers, then the lower index.
 */
export function stepBack(state: GameState, b: BattleState, unit: BattleUnit, open: number[], blow: Scored | null, shared: ReadonlySet<number> = new Set()): BattleAction | null {
  if (unit.machine !== null || !isShooter(unit) || unit.shots <= 0 || !hasAdjacentEnemy(b, unit)) return null;
  let best: { hex: Hex; score: number } | null = null;
  const places = open
    .map((index) => ({ index, hex: hexAt(b, index) }))
    .map((p) => ({ ...p, standing: standing(b, p.hex, true), lined: linedUp(b, unit, p.hex, shared) }))
    .sort((p, q) => compareStanding(q.standing, p.standing) || p.lined - q.lined || p.index - q.index);
  for (const { hex } of places) {
    const there = standingAt(unit, hex);
    const field = withUnit(b, unit.id, there);
    const taken = blowsTaken(state, field, there);
    const targets = taken === null && canShoot(field, there) ? alive(field).filter((e) => e.side !== unit.side) : [];
    const score = targets.reduce((m, e) => Math.max(m, shootScore(state, field, there, e)), 0) - (taken ?? 0);
    if (!best || score > best.score) best = { hex, score };
  }
  if (!best) return null;
  if (blow && blow.action.type === "attack") {
    const { from } = blow.action;
    const there = standingAt(unit, from);
    const strike = blow.score - (blowsTaken(state, withUnit(b, unit.id, there), there) ?? 0);
    if (strike >= best.score) return null;
  }
  return { type: "move", to: best.hex };
}

/**
 * A placement of the tactics phase that puts a stack in front of a shooter, or null when all that can stand there do:
 * the sturdiest stack that does not shoot (health × defence, the banners left out, so that a move changes no order)
 * before the most valuable shooter, the next before the next. In front is the hex toward the enemy in the shooter's
 * row, else one of the two beside it in the rows above and below; hard ground is left out.
 */
export function screenMove(state: GameState, b: BattleState, side: Side, shooters: BattleUnit[]): BattleAction | null {
  const plain = withoutBanners(b);
  const sturdy = alive(b)
    .filter((u) => u.side === side && u.machine === null && !isShooter(u))
    .map((unit) => ({ unit, value: healthLeft(state, b, unit) * Math.max(0, total(unitBonuses(state, plain, unit.id), "defense")) }))
    .sort((p, q) => q.value - p.value || p.unit.id - q.unit.id);
  const toward = side === 0 ? 1 : -1;
  for (const [k, shooter] of shooters.entries()) {
    const unit = sturdy[k]?.unit;
    if (!unit) break;
    const front = hexNeighbors(b, shooter).filter((n) => (n.y === shooter.y ? n.x === shooter.x + toward : (n.x - shooter.x) * toward === ((shooter.y % 2 === 1) === (toward === 1) ? 1 : 0)));
    front.sort((p, q) => Number(q.y === shooter.y) - Number(p.y === shooter.y) || p.y - q.y);
    // The head of a two-hex stack stands one hex further, its tail on the hex itself.
    const heads = front
      .map((h) => ({ x: h.x + (unit.size - 1) * toward, y: h.y }))
      .filter((h) => compareStanding(standing(b, h, false), PLAIN) >= 0);
    if (heads.some((h) => h.x === unit.x && h.y === unit.y)) continue;
    for (const to of heads) {
      const move: BattleAction = { type: "tacticsMove", unitId: unit.id, to };
      if (isLegal(state, b, move)) return move;
    }
  }
  return null;
}
