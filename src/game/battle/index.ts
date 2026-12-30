// Tactical battle on a hex field: setup, rules, AI and result. The battle in
// progress is GameState.battle; adventure/ applies its result to the map.
export type { BattleState, BattleUnit, Hex, Side } from "../core";
export * from "./abilities";
export * from "./ai";
export type { GuardWatch } from "./aiWatch";
export { burnAt } from "./breathEffects";
export { BREATH_DIRECTIONS, breathDamage, breathLine, breathOf, breathsLeft, stacksOnLine, type LineBreath } from "./lineBreath";
export { bannerBearer, bannerHexes, canPassBanner } from "./banner";
export * from "./events";
export * from "./exit";
export * from "./hex";
export * from "./machines";
export * from "./morale";
export { movePath, type MovePath } from "./movePath";
export { reliefAt } from "./relief";
export * from "./result";
export * from "./rng";
export * from "./siege";
export * from "./spells";
export { strikeStance } from "./stance";
export { battleSteps, stepsOfSpeed } from "./steps";
export {
  STRIKE_TYPES,
  strikeAction,
  strikeOptions,
  strikePlaces,
  strikePreview,
  type AimedStrike,
  type PlaceRefusal,
  type StrikeChoice,
  type StrikeHit,
  type StrikeOption,
  type StrikePlace,
  type StrikePreview,
  type StrikeRefusal,
  type StrikeType,
} from "./strikes";
export * from "./surround";
export {
  actionRefusal,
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
  strikeTerms,
  type StrikeMods,
  type StrikeTerm,
  tacticsSide,
  turnOrder,
  unitAt,
  unitsAdjacent,
} from "./rules";
export { createBattle, openingEvents, sideController, splitStack, type BattleSetup } from "./setup";
export { enemyZone, holdsZone, zoneOwners } from "./zones";
