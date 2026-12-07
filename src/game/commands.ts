// The single entry point for changing the game: commands are plain JSON data
// (so they can be logged, replayed, sent over the network or produced by an
// AI in a worker), dispatch validates them against the current state, applies
// them and returns events. The shell never mutates GameState directly.
import { CHEAT_COMMAND_TYPES, type ArmyRef, type Command, type CommandOutcome, type Rejection } from "./core";
import {
  acceptJoin,
  castAdventureSpell,
  declineJoin,
  finishBattle,
  findHero,
  grantExperience,
  grantResources,
  letFlee,
  planRoute,
  quickBattle,
  recruitAtDwelling,
  resolveChest,
  resolveVisit,
  revealMapCheat,
  setAsleep,
  startBattle,
  stepHero,
} from "./adventure";
import { actionRefusal, applyAction } from "./battle";
import { disassembleArtifact, dismissHero, equip, hasPendingChoice, moveStack, resolveLevelUp, splitArmyStack, transferArtifact, unequip } from "./hero";
import { build, buySpellBook, buyWarMachine, getTown, hireHero, isGarrisonHero, recruit, swapTownHeroes, trade, upgradeStack } from "./town";
import type { GameState } from "./core";
import type { GameEvent } from "./events";
import { checkSession, eliminatePlayer, endTurn } from "./session";
import { refreshWorld, type World } from "./world";

// The command data types live in core/commands.ts; re-exported here for the
// root's callers. CommandResult mentions GameEvent, so it stays at the root.
export type { BattleAction, Command, CommandOutcome, CommandType, Rejection } from "./core";

export type CommandResult = { ok: true; events: GameEvent[] } | { ok: false; reason: Rejection };

const reject = (reason: Rejection): CommandResult => ({ ok: false, reason });
const done = (events: GameEvent[]): CommandResult => ({ ok: true, events });
const outcome = (o: CommandOutcome<GameEvent>): CommandResult => (o.ok ? done(o.events) : reject(o.reason));

/**
 * Runs a command. After an accepted one: the command count grows by one, the session rules run
 * (defeats, the townless countdown, the end of the game; their events follow the command's), and the
 * derived caches are rebuilt. A refused command changes nothing.
 */
export function dispatch(world: World, cmd: Command): CommandResult {
  const result = execute(world, cmd);
  if (!result.ok) return result;
  world.state.commandCount += 1;
  const events = [...result.events, ...checkSession(world.state)];
  refreshWorld(world);
  return done(events);
}

/**
 * The heroes a command acts for or names: the one place the cross-cutting hero
 * guards (pending choice, later pending visit) learn which heroes to check.
 * Commands that name no hero return [].
 */
function namedHeroes(cmd: Command): number[] {
  // A garrison reference names no hero; any other army reference names its hero (undefined when malformed).
  const ofRef = (ref: ArmyRef | undefined): number[] => (ref?.kind === "garrison" ? [] : [ref?.heroId as number]);
  switch (cmd.type) {
    case "transferArtifact":
      return [cmd.fromHeroId, cmd.toHeroId];
    case "moveStack":
      return [...ofRef(cmd.from), ...ofRef(cmd.to)];
    case "splitArmyStack":
      return ofRef(cmd.ref);
    case "upgradeStack":
      return ofRef(cmd.ref);
    default:
      return "heroId" in cmd ? [cmd.heroId] : [];
  }
}

/** The towns whose garrison row a stack command names (their owner must be the current player). */
function namedGarrisons(cmd: Command): number[] {
  const ofRef = (ref: ArmyRef | undefined): number[] => (ref?.kind === "garrison" ? [ref.townId] : []);
  switch (cmd.type) {
    case "moveStack":
      return [...ofRef(cmd.from), ...ofRef(cmd.to)];
    case "splitArmyStack":
      return ofRef(cmd.ref);
    default:
      return [];
  }
}

/** Commands that move a hero on the map or make it attack: refused for a garrison hero. */
const MOVEMENT_COMMANDS: ReadonlySet<Command["type"]> = new Set<Command["type"]>(["planRoute", "moveStep", "startBattle", "quickBattle"]);

/** Whether a hero of the current player waits for a decision (it blocks the end of the turn). */
function currentPlayerHasPendingChoice(state: GameState): boolean {
  return state.heroes.some((h) => h.owner === state.currentPlayer && hasPendingChoice(state, h.id));
}

/** Routes a command to its module function and applies the cross-cutting guards; builds no event itself. */
function execute(world: World, cmd: Command): CommandResult {
  const { state } = world;

  // A finished game accepts nothing (docs/mechanics/victory-loss.md#what-we-adopt).
  if (state.session.phase === "over") return reject("gameOver");

  // Debug commands exist only in games created with cheats enabled.
  if (CHEAT_COMMAND_TYPES[cmd.type] && !state.cheats) return reject("invalid");

  if (cmd.type === "battleAction") {
    const b = state.battle;
    if (!b) return reject("battleState");
    const refusal = actionRefusal(state, b, cmd.action);
    if (refusal) return reject(refusal);
    const events: GameEvent[] = applyAction(state, b, cmd.action);
    if (b.winner !== null) events.push(...finishBattle(state, b));
    return done(events);
  }

  if (state.battle) return reject("battleState");

  // A level-up offer waits for its choice (any player's hero may resolve it).
  if (cmd.type === "chooseLevelUpSkill") return resolveLevelUp(state, cmd.heroId, cmd.choice);
  // Pending decisions (a level-up, a visit choice) block every other command naming that hero, and the
  // owner's end of turn; the commands that resolve a pending visit stay accepted.
  const resolving = cmd.type === "resolveVisit" || cmd.type === "resolveChest";
  if (!resolving && namedHeroes(cmd).some((id) => hasPendingChoice(state, id))) return reject("pendingChoice");
  if (cmd.type === "endTurn" && currentPlayerHasPendingChoice(state)) return reject("pendingChoice");

  if (cmd.type === "endTurn") return outcome(endTurn(state));
  if (cmd.type === "cheatRevealMap") return done(revealMapCheat(state));
  if (cmd.type === "cheatEliminatePlayer") return outcome(eliminatePlayer(state, cmd.playerId));
  if (cmd.type === "cheatGrantResources") return grantResources(state, cmd.resources);

  // Town commands act in a town of the current player, and so does a stack command naming a garrison row.
  if ("townId" in cmd && cmd.townId !== undefined && getTown(state, cmd.townId)?.owner !== state.currentPlayer) return reject("invalid");
  for (const townId of namedGarrisons(cmd)) {
    if (getTown(state, townId)?.owner !== state.currentPlayer) return reject("invalid");
  }

  // Every other command acts for the current player's heroes: all the heroes it names must be theirs.
  for (const id of namedHeroes(cmd)) {
    const named = findHero(state, id);
    if (!named || named.owner !== state.currentPlayer) return reject("invalid");
  }

  // A garrison hero is off the map: it cannot walk or attack until it steps out of the garrison.
  if (MOVEMENT_COMMANDS.has(cmd.type) && "heroId" in cmd && isGarrisonHero(state, cmd.heroId)) return reject("rule");

  // Hero management: artifacts, armies, dismissal; town commands.
  switch (cmd.type) {
    case "equipArtifact":
      return outcome(equip(state, cmd.heroId, cmd.from, cmd.to));
    case "unequipArtifact":
      return outcome(unequip(state, cmd.heroId, cmd.slot));
    case "disassembleArtifact":
      return outcome(disassembleArtifact(state, cmd.heroId, cmd.slot));
    case "transferArtifact":
      return outcome(transferArtifact(state, cmd.fromHeroId, cmd.toHeroId, cmd.from, cmd.to));
    case "moveStack":
      return outcome(moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot));
    case "splitArmyStack":
      return outcome(splitArmyStack(state, cmd.ref, cmd.fromSlot, cmd.toSlot, cmd.count));
    case "dismissHero":
      return outcome(dismissHero(state, cmd.heroId));
    case "build":
      return outcome(build(state, cmd.townId, cmd.building));
    case "recruit":
      return outcome(recruit(state, cmd));
    case "upgradeStack":
      return outcome(upgradeStack(state, cmd));
    case "trade":
      return outcome(trade(state, cmd));
    case "hireHero":
      return outcome(hireHero(state, cmd));
    case "buyWarMachine":
      return outcome(buyWarMachine(state, cmd));
    case "swapTownHeroes":
      return outcome(swapTownHeroes(state, cmd));
    case "buySpellBook":
      return outcome(buySpellBook(state, cmd));
    default:
      break;
  }

  const hero = findHero(state, cmd.heroId);
  if (!hero) return reject("invalid");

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
    case "resolveChest":
      return outcome(resolveChest(state, hero.id, cmd.objectId, cmd.choice));
    case "resolveVisit":
      return outcome(resolveVisit(state, hero.id, cmd.objectId, cmd.choice));
    case "cheatGrantExperience":
      return grantExperience(state, hero.id, cmd.amount);
    case "acceptJoin":
      return outcome(acceptJoin(state, hero.id, cmd.monsterId, cmd.pay));
    case "declineJoin":
      return outcome(declineJoin(state, hero.id, cmd.monsterId));
    case "letFlee":
      return outcome(letFlee(state, hero.id, cmd.monsterId));
    case "startBattle":
      // The adventure module validates the target (a wandering stack free to engage, an enemy hero or town).
      return outcome(startBattle(state, hero.id, cmd.target));
    case "quickBattle":
      return outcome(quickBattle(state, hero.id, cmd.target));
    case "recruitAtDwelling":
      return outcome(recruitAtDwelling(state, hero.id, cmd.objectId, cmd.count));
    case "castAdventureSpell":
      return outcome(castAdventureSpell(state, hero.id, cmd.spell, cmd.target ?? null, cmd.townId));
    default:
      return assertNever(cmd);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unknown command ${JSON.stringify(x)}`);
}
