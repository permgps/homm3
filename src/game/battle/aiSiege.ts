// The battle AI at the walls of a besieged town: who is inside, who can get in, who has to come out.
// docs/mechanics/battle-ai.md#siege-play
import type { BattleState, BattleUnit, Hex, Side } from "../core";
import { hasAbility, stackDef } from "../content";
import { isShooter } from "./abilities";
import { hexIndex, hexNeighbors } from "./hex";
import { siegeBlocks } from "./siege";
import { ownerSide } from "./spells";

/** The x of the town wall in row y (a segment, the gate or a fixed wall piece), or null without a wall there. */
function wallX(b: BattleState, y: number): number | null {
  const siege = b.siege;
  if (!siege) return null;
  const inRow = (i: number) => Math.floor(i / b.width) === y;
  const hexes = [...siege.walls.flatMap((w) => w.hexes), ...siege.gate.hexes, ...b.obstacles];
  const i = hexes.find(inRow);
  return i === undefined ? null : i % b.width;
}

/** A hex behind the town wall (the defenders' side of its row). */
export function insideWalls(b: BattleState, h: Hex): boolean {
  const x = wallX(b, h.y);
  return x !== null && h.x > x;
}

/** A hex of the gate. */
export function onGate(b: BattleState, h: Hex): boolean {
  return !!b.siege && b.siege.gate.hexes.includes(hexIndex(b, h.x, h.y));
}

export function flies(u: BattleUnit): boolean {
  const def = stackDef(u.creature, u.path);
  return !!def && hasAbility(def, "flying");
}

/**
 * The attacker can do nothing to the town: its gate stands and no wall segment is down, and the attacker has no flyer,
 * no shooter with shots and no catapult.
 */
function shutOut(b: BattleState): boolean {
  const siege = b.siege;
  if (!siege || siege.gate.hp <= 0 || siege.walls.some((w) => w.hp <= 0)) return false;
  const own = b.units.filter((u) => u.count > 0 && ownerSide(u) === 0);
  return !own.some((u) => u.machine === "catapult" || (u.machine === null && (flies(u) || (isShooter(u) && u.shots > 0))));
}

/** The failed siege: the attacker is shut out of the town, and every defender stands inside the walls. */
export function failedSiege(b: BattleState, side: Side): boolean {
  return side === 0 && shutOut(b) && b.units.filter((u) => u.count > 0 && ownerSide(u) === 1 && u.machine === null).every((u) => insideWalls(b, u));
}

/** The side has a living creature stack that shoots and has shots left: something to hold back for. */
export function hasShots(b: BattleState, side: Side): boolean {
  return b.units.some((u) => u.count > 0 && u.side === side && u.machine === null && isShooter(u) && u.shots > 0);
}

/** Both sides of a siege could only wait: the attacker is shut out and the defenders have no shots, so they go out through their gate. */
export function salliesOut(b: BattleState): boolean {
  return shutOut(b) && !hasShots(b, 1);
}

/** The side defends a town and keeps behind its walls. */
export const isWalled = (b: BattleState, side: Side): boolean => !!b.siege && side === 1 && !salliesOut(b);

/**
 * Can a walker of the attacking side reach a hex next to any defender at all, walls and fixed pieces in the way (units
 * ignored)? The price of a hex makes such a way longer, never impossible: a stack always makes one step into any relief.
 */
export function pathToDefender(b: BattleState, unit: BattleUnit): boolean {
  const goals = new Set<number>();
  for (const d of b.units) {
    if (d.count <= 0 || ownerSide(d) === ownerSide(unit)) continue;
    for (const n of hexNeighbors(b, d)) goals.add(hexIndex(b, n.x, n.y));
  }
  const start = hexIndex(b, unit.x, unit.y);
  const seen = new Set<number>([start]);
  const queue: Hex[] = [{ x: unit.x, y: unit.y }];
  while (queue.length > 0) {
    const h = queue.shift()!;
    if (goals.has(hexIndex(b, h.x, h.y))) return true;
    for (const n of hexNeighbors(b, h)) {
      const i = hexIndex(b, n.x, n.y);
      if (seen.has(i) || b.obstacles.includes(i) || siegeBlocks(b, i, unit)) continue;
      seen.add(i);
      queue.push(n);
    }
  }
  return false;
}
