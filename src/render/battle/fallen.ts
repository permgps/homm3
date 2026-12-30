// The bodies of the fallen stacks: who leaves one, which lies above which, and the layers that hold them. A body is the
// figure of its stack in the last frame of its death. It is a picture and nothing else: for the rules, the aim and the
// pointer its hexes are empty. docs/mechanics/visual-study.md#the-bodies-of-the-fallen
import { Container } from "pixi.js";
import type { BattleUnit, Hex, SiegeState } from "../../game";
import type { BattleFigure } from "./battleFigure";

/** More stacks than ever fall in one battle: the order of falling never outweighs a row of hexes. */
const FALLS = 10_000;
/** A body is a little darker than a living figure, so that a glance tells them apart. */
const BODY_TINT = 0xb4aca6;

/** Whether a fallen stack of this kind lies on the field: a war machine is taken away, a copy and a sacrificed stack vanish. */
export function leavesBody(unit: Pick<BattleUnit, "machine" | "noCorpse">): boolean {
  return unit.machine === null && !unit.noCorpse;
}

/** The order in which bodies are drawn: a nearer row (a greater `y`) above a farther one, and on one row a later fall (`nth`) above an earlier one. */
export function bodyDepth(y: number, nth: number): number {
  return y + nth / FALLS;
}

/** Whether one of the hexes is a gate or a piece of a wall: its stones are drawn over the markers, and a body lies on the stones. */
export function onStones(siege: SiegeState | null, hexes: readonly Hex[], width: number): boolean {
  if (!siege) return false;
  const stones = [siege.gate, ...siege.walls].flatMap((part) => part.hexes);
  return hexes.some((h) => stones.includes(h.y * width + h.x));
}

export class FallenBodies {
  /** Above the ground, the relief and the grid, under everything else. */
  readonly ground = new Container({ sortableChildren: true, tint: BODY_TINT });
  /** Above the stones of a siege, under the living. */
  readonly stones = new Container({ sortableChildren: true, tint: BODY_TINT });
  private readonly bodies = new Map<number, { spot: Container; figure: BattleFigure }>();
  private falls = 0;

  /** The figure of a stack stays lying with its foot at a point of the field. */
  lay(unitId: number, figure: BattleFigure, foot: { x: number; y: number }, stones: boolean): void {
    this.raise(unitId);
    figure.lie();
    const spot = new Container();
    spot.addChild(figure.body);
    spot.position.set(foot.x, foot.y);
    spot.zIndex = bodyDepth(foot.y, this.falls++);
    (stones ? this.stones : this.ground).addChild(spot);
    this.bodies.set(unitId, { spot, figure });
  }

  /** Where the body of a stack lies; undefined: it has none. */
  spotOf(unitId: number): { x: number; y: number } | undefined {
    return this.bodies.get(unitId)?.spot;
  }

  /** The stack stands again: its body goes. */
  raise(unitId: number): void {
    const body = this.bodies.get(unitId);
    if (!body) return;
    this.bodies.delete(unitId);
    body.figure.drop();
    body.spot.destroy({ children: true });
  }
}
