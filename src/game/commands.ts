// The single entry point for changing the game: commands are plain JSON data
// (so they can be logged, replayed, sent over the network or produced by an
// AI in a worker), dispatch validates them against the current state, applies
// them and returns events. The shell never mutates GameState directly.
import type { Point } from "./core";
import {
  endTurn,
  finishBattle,
  findHero,
  getObject,
  planRoute,
  quickBattle,
  resolveChest,
  setAsleep,
  startBattle,
  stepHero,
} from "./adventure";
import { applyAction, isLegal, type BattleAction } from "./battle";
import type { GameEvent } from "./events";
import { refreshWorld, revealAll, type World } from "./world";

export type Command =
  | { type: "planRoute"; heroId: number; target: Point }
  | { type: "moveStep"; heroId: number }
  | { type: "setAsleep"; heroId: number; asleep: boolean }
  | { type: "resolveChest"; heroId: number; objectId: number; choice: "gold" | "exp" }
  | { type: "startBattle"; heroId: number; monsterId: number }
  | { type: "battleAction"; action: BattleAction }
  | { type: "quickBattle"; heroId: number; monsterId: number }
  | { type: "endTurn" }
  /** Debug cheat (dev builds): the current player explores the whole map. */
  | { type: "cheatRevealMap" };

export type CommandType = Command["type"];

/** Why a command was refused. A refused command changes nothing. */
export type Rejection =
  | "noPath"
  | "noMp"
  /** The hero or object does not exist or does not belong to the current player. */
  | "invalid"
  /** Not allowed while a battle is in progress (or no battle to act in). */
  | "battleState"
  /** The battle action is not legal for the active unit. */
  | "illegal";

export type CommandResult = { ok: true; events: GameEvent[] } | { ok: false; reason: Rejection };

const reject = (reason: Rejection): CommandResult => ({ ok: false, reason });
const done = (events: GameEvent[]): CommandResult => ({ ok: true, events });

export function dispatch(world: World, cmd: Command): CommandResult {
  const result = execute(world, cmd);
  if (result.ok) refreshWorld(world);
  return result;
}

function execute(world: World, cmd: Command): CommandResult {
  const { state } = world;

  if (cmd.type === "battleAction") {
    const b = state.battle;
    if (!b) return reject("battleState");
    if (!isLegal(b, cmd.action)) return reject("illegal");
    const events: GameEvent[] = applyAction(b, cmd.action);
    if (b.winner !== null) events.push(...finishBattle(state, b));
    return done(events);
  }

  if (state.battle) return reject("battleState");
  if (cmd.type === "endTurn") return done(endTurn(state));
  if (cmd.type === "cheatRevealMap")
    return done(revealAll(state.players[state.currentPlayer]) ? [{ type: "fogChanged" }] : []);

  // Every other command acts for one of the current player's heroes.
  const hero = findHero(state, cmd.heroId);
  if (!hero || hero.owner !== state.currentPlayer) return reject("invalid");

  switch (cmd.type) {
    case "planRoute":
      return planRoute(world, hero.id, cmd.target) ? done([]) : reject("noPath");
    case "moveStep": {
      const r = stepHero(world, hero.id);
      return r.ok ? done(r.events) : reject(r.reason);
    }
    case "setAsleep":
      setAsleep(state, hero.id, cmd.asleep);
      return done([]);
    case "resolveChest": {
      const obj = getObject(state, cmd.objectId);
      if (obj?.kind !== "chest") return reject("invalid");
      return done(resolveChest(state, hero.id, cmd.objectId, cmd.choice));
    }
    case "startBattle":
    case "quickBattle": {
      const monster = getObject(state, cmd.monsterId);
      if (monster?.kind !== "monster") return reject("invalid");
      return done(cmd.type === "startBattle" ? startBattle(state, hero.id, monster.id) : quickBattle(state, hero.id, monster.id));
    }
    default:
      return assertNever(cmd);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unknown command ${JSON.stringify(x)}`);
}
