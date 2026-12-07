// The single entry point for changing the game: commands are plain JSON data
// (so they can be logged, replayed, sent over the network or produced by an
// AI in a worker), dispatch validates them against the current state, applies
// them and returns events. The shell never mutates GameState directly.
import { CHEAT_COMMAND_TYPES, type Command, type Rejection } from "./core";
import {
  endTurn,
  finishBattle,
  findHero,
  getObject,
  grantResources,
  planRoute,
  quickBattle,
  resolveChest,
  revealMapCheat,
  setAsleep,
  startBattle,
  stepHero,
} from "./adventure";
import { applyAction, isLegal } from "./battle";
import type { GameEvent } from "./events";
import { refreshWorld, type World } from "./world";

// The command data types live in core/commands.ts; re-exported here for the
// root's callers. CommandResult mentions GameEvent, so it stays at the root.
export type { BattleAction, Command, CommandOutcome, CommandType, Rejection } from "./core";

export type CommandResult = { ok: true; events: GameEvent[] } | { ok: false; reason: Rejection };

const reject = (reason: Rejection): CommandResult => ({ ok: false, reason });
const done = (events: GameEvent[]): CommandResult => ({ ok: true, events });

export function dispatch(world: World, cmd: Command): CommandResult {
  const result = execute(world, cmd);
  if (result.ok) refreshWorld(world);
  return result;
}

/** Routes a command to its module function and applies the cross-cutting guards; builds no event itself. */
function execute(world: World, cmd: Command): CommandResult {
  const { state } = world;

  // Debug commands exist only in games created with cheats enabled.
  if (CHEAT_COMMAND_TYPES[cmd.type] && !state.cheats) return reject("invalid");

  if (cmd.type === "battleAction") {
    const b = state.battle;
    if (!b) return reject("battleState");
    if (!isLegal(state, b, cmd.action)) return reject("illegal");
    const events: GameEvent[] = applyAction(state, b, cmd.action);
    if (b.winner !== null) events.push(...finishBattle(state, b));
    return done(events);
  }

  if (state.battle) return reject("battleState");
  if (cmd.type === "endTurn") return done(endTurn(state));
  if (cmd.type === "cheatRevealMap") return done(revealMapCheat(state));
  if (cmd.type === "cheatGrantResources") return grantResources(state, cmd.resources);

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
