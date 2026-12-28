// A siege and the war machines as the battle screen shows them: the parts of the walls by name and by hex, what a
// machine may be aimed at, and a siege that is over before the first turn.
import {
  SIEGE_LAYOUTS,
  battleSetup,
  canHeal,
  catapultHitChance,
  createBattle,
  ownerSide,
  sideController,
  type BattleEvent,
  type BattleState,
  type BattleTarget,
  type BattleUnit,
  type GameEvent,
  type GameState,
  type Hex,
} from "../../game";
import { t } from "../../i18n";

/** A siege target's Russian name. */
export const partName = (id: string): string => t.battle.siegeParts[id] ?? id;

/** The fortification's points by part (wall segments, the gate, the towers); empty outside a siege. */
export function siegePoints(b: BattleState): Map<string, number> {
  const points = new Map<string, number>();
  const siege = b.siege;
  if (!siege) return points;
  for (const w of siege.walls) points.set(w.id, w.hp);
  points.set("gate", siege.gate.hp);
  for (const tower of siege.towers) points.set(tower.id, tower.hp);
  return points;
}

/** The catapult target standing on hex `h` (a wall segment, the gate, or a tower by its layout hex), or null. */
export function siegePartAt(b: BattleState, h: Hex): string | null {
  const siege = b.siege;
  if (!siege) return null;
  const i = h.y * b.width + h.x;
  const wall = siege.walls.find((w) => w.hexes.includes(i));
  if (wall) return wall.id;
  if (siege.gate.hexes.includes(i)) return "gate";
  const tower = SIEGE_LAYOUTS.standard.towers.find((tw) => tw.hex === i && siege.towers.some((x) => x.id === tw.id));
  return tower ? tower.id : null;
}

/** Every standing catapult target of the siege with the hex it is aimed at. */
function siegeTargets(b: BattleState): { id: string; hex: Hex }[] {
  const siege = b.siege;
  if (!siege) return [];
  const at = (i: number): Hex => ({ x: i % b.width, y: Math.floor(i / b.width) });
  const out: { id: string; hex: Hex }[] = [];
  for (const w of siege.walls) if (w.hp > 0) out.push({ id: w.id, hex: at(w.hexes[0]) });
  if (siege.gate.hp > 0) out.push({ id: "gate", hex: at(siege.gate.hexes[0]) });
  for (const tw of SIEGE_LAYOUTS.standard.towers) if (siege.towers.some((x) => x.id === tw.id && x.alive && x.hp > 0)) out.push({ id: tw.id, hex: at(tw.hex) });
  return out;
}

/** The outlined targets of a controlled machine: the tent's hurt stacks, the catapult's parts with their hit chance, the ballista's enemies. */
export function machineTargets(state: GameState, b: BattleState, unit: BattleUnit): { hex: Hex; label?: string }[] {
  if (unit.machine === "firstAidTent") return b.units.filter((u) => canHeal(state, b, unit, u)).map((u) => ({ hex: { x: u.x, y: u.y } }));
  if (unit.machine === "catapult") return siegeTargets(b).map((p) => ({ hex: p.hex, label: `${Math.round(catapultHitChance(state, b, ownerSide(unit), p.id) * 100)}%` }));
  if (unit.machine === "ballista") return b.units.filter((u) => u.count > 0 && u.side !== unit.side).map((u) => ({ hex: { x: u.x, y: u.y } }));
  return [];
}

/**
 * A siege that its round-1 tower volley ended inside the startBattle command (no battle is left in the state after
 * it): the battle as that command built it, made again by the core's own `createBattle` on `prior`, a copy of the
 * state taken before the command, so that the battle screen can show the volley before the result. Null when the
 * events hold no volley, no human side led the battle, or the copy's volley is not the command's own.
 */
export function endedSiege(prior: GameState, heroId: number, target: BattleTarget, events: GameEvent[]): BattleState | null {
  if (target.kind !== "town" || !events.some((e) => e.type === "towerShot")) return null;
  const copy = structuredClone(prior);
  const opening: BattleEvent[] = [];
  const b = createBattle(copy, battleSetup(copy, heroId, target), opening);
  if (b.winner === null || (sideController(copy, b, 0) !== "human" && sideController(copy, b, 1) !== "human")) return null;
  const shots = (list: GameEvent[]) => JSON.stringify(list.filter((e) => e.type === "towerShot"));
  return shots(opening) === shots(events) ? b : null;
}
