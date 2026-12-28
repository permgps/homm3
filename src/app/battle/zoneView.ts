// What the battle screen shows of zones and of the way of a move: the core's own answers (reachable, enemyZone,
// zoneOwners, movePath) as hexes for the scene and words for the status line. docs/mechanics/battle-zones.md#showing-zones
import { enemyZone, inField, movePath, occupiedHexes, reachable, unitAt, zoneOwners, type BattleState, type BattleUnit, type GameState, type Hex, type MovePath, type Side } from "../../game";
import { t } from "../../i18n";
import type { ZoneMarks } from "../../render/battle/battleZones";
import type { BattleScene } from "../../render/BattleScene";
import { useBattleUI } from "./battleUI";
import { sayBattle } from "./statusLine";
import { unitLabel } from "./unitInfo";

const hexOf = (b: BattleState, i: number): Hex => ({ x: i % b.width, y: Math.floor(i / b.width) });

export interface TurnZones extends ZoneMarks {
  /** The enemies in whose zone the stack begins: it can go one hex at the most. */
  startsIn: BattleUnit[];
}

/** The zones around the acting stack, and the hexes of `reach` where its move ends in one of them. */
export function turnZones(b: BattleState, unit: BattleUnit, reach: readonly Hex[]): TurnZones {
  if (unit.machine !== null) return { zone: [], held: [], cut: [], startsIn: [] };
  const all = [...enemyZone(b, unit)].map((i) => hexOf(b, i));
  const holders = new Map(all.flatMap((h) => zoneOwners(b, { ...unit, size: 1 }, h)).map((u) => [u.id, u]));
  const held = [...holders.values()].flatMap(occupiedHexes);
  const isHeld = (h: Hex) => held.some((o) => o.x === h.x && o.y === h.y);
  return { zone: all.filter((h) => !isHeld(h)), held, cut: reach.filter((h) => zoneOwners(b, unit, h).length > 0), startsIn: reach.length > 0 ? zoneOwners(b, unit, unit) : [] };
}

/** Where an enemy could get if it were its turn now; none for a stack of `side`, a dead one and a machine. */
export function threatOf(state: GameState, b: BattleState, side: Side, unitId: number): Hex[] {
  const unit = b.units.find((u) => u.id === unitId);
  return unit && unit.count > 0 && unit.side !== side && b.phase === "fight" ? [...reachable(state, b, unit).keys()].map((i) => hexOf(b, i)) : [];
}

/** The way to a hex aimed at and what the status line says of it; null when the stack cannot go there. */
export function moveAim(state: GameState, b: BattleState, unit: BattleUnit, to: Hex): { way: MovePath; status: string } | null {
  if (!inField(b, to.x, to.y) || unitAt(b, to.x, to.y)) return null;
  const way = movePath(state, b, unit, to);
  if (!way) return null;
  const names = [...new Set(way.stoppedBy.map((id) => unitLabel(b.units.find((u) => u.id === id)!)))];
  return { way, status: names.length > 0 ? t.battle.zone.stops(names.join(", ")) : t.battle.moveHere };
}

/**
 * The marks of one battle on its scene: the zones of the player's turn, the way of the move aimed with the stacks that
 * will stop it, the line of a turn that begins in a zone, and where the enemy whose card was opened can get.
 */
export class TurnMarks {
  private unitId = -1;
  private startsIn: number[] = [];
  /** The turn has not been told yet that it begins in a zone. */
  private untold = true;
  /** The hex the pointer rested on when the line was said: it stays there until the pointer goes to another. */
  private saidAt: Hex | null = null;
  private threatShown = false;
  private readonly unsubscribe: () => void;

  constructor(
    private readonly b: BattleState,
    private readonly scene: BattleScene,
    private readonly game: () => GameState,
    /** The side the player commands. */
    private readonly side: Side,
  ) {
    // The card opens from the field, the queue and the panel: whichever way, an enemy's shows where it can get.
    this.unsubscribe = useBattleUI.subscribe((now, before) => {
      if (now.card !== before.card && now.card?.kind === "unit") this.threat(now.card.unitId);
    });
  }

  /** The player's stack is to act (null: somebody else is). */
  turn(unit: BattleUnit | null, reach: readonly Hex[]): void {
    this.saidAt = null;
    const zones = unit ? turnZones(this.b, unit, reach) : null;
    this.unitId = unit?.id ?? -1;
    this.startsIn = zones?.startsIn.map((u) => u.id) ?? [];
    this.scene.showZones(zones);
    this.way(null);
  }

  /** A new turn has begun, not the next action of the same one. */
  newTurn(): void {
    this.untold = true;
  }

  /** Says once a turn that the stack stands in a zone. */
  warn(): void {
    if (this.startsIn.length === 0 || !this.untold) return;
    this.untold = false;
    this.saidAt = useBattleUI.getState().pointer;
    sayBattle(t.battle.zone.startsInside, null);
  }

  /** The line of the zone while the pointer has not left the hex it was said at, or null. */
  warning(hex: Hex): string | null {
    if (this.saidAt?.x === hex.x && this.saidAt.y === hex.y) return t.battle.zone.startsInside;
    this.saidAt = null;
    return null;
  }

  /** The way of the move aimed (null: none); the holders of the zone the stack stands in stay outlined. */
  way(way: MovePath | null): void {
    this.scene.showWay(this.unitId, way?.hexes ?? null, way?.flies ?? false, [...this.startsIn, ...(way?.stoppedBy ?? [])]);
  }

  /** The player has chosen: the marks of the turn go. */
  end(): void {
    this.turn(null, []);
    this.dropThreat();
  }

  dropThreat(): void {
    if (this.threatShown) this.scene.showThreat([]);
    this.threatShown = false;
  }

  private threat(unitId: number): void {
    const hexes = threatOf(this.game(), this.b, this.side, unitId);
    this.scene.showThreat(hexes);
    this.threatShown = hexes.length > 0;
  }

  /** The battle has left the screen. */
  close(): void {
    this.unsubscribe();
  }
}
