// Tactical battle on a hex field: setup, rules, AI and result. The battle in
// progress is GameState.battle; adventure/ applies its result to the map.
export type { BattleState, BattleUnit, Hex, Side } from "../core";
export * from "./ai";
export * from "./events";
export * from "./hex";
export * from "./result";
export {
  activeUnit,
  alive,
  applyAction,
  attackHexes,
  canShoot,
  damageRange,
  getUnit,
  hasAdjacentEnemy,
  isLegal,
  killsFor,
  nextTurn,
  reachable,
  startRound,
  turnOrder,
  unitAt,
} from "./rules";
export { createBattle, splitStack } from "./setup";
