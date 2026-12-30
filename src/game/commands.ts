// The single entry point for changing the game: commands are plain JSON data
// (so they can be logged, replayed, sent over the network or produced by an
// AI in a worker), dispatch validates them against the current state, applies
// them and returns events. The shell never mutates GameState directly.
import { CHEAT_COMMAND_TYPES, type ArmyRef, type Command, type CommandOutcome, type Refusal, type Rejection } from "./core";
import {
  acceptJoin,
  castAdventureSpell,
  declineJoin,
  dropGoalParts,
  finishBattle,
  findHero,
  grantExperience,
  grantResources, grantStackExperience,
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
import { actionRefusal, applyAction, chooseAction, sideController } from "./battle";
import { chooseRank, disassembleArtifact, dismissHero, equip, hasPendingChoice, moveStack, pendingRank, resolveLevelUp, splitArmyStack, transferArtifact, unequip } from "./hero";
import { advanceStack, build, buySpellBook, buyWarMachine, captiveCommand, getTown, hireHero, isGarrisonHero, recruit, replenishStack, sendOnErrand, swapTownHeroes, trade } from "./town";
import { attackRegion, beginCampaign, landsRefusal, moveHeroToRegion, settleRegion } from "./lands";
import type { GameState } from "./core";
import type { GameEvent } from "./events";
import { checkSession, eliminatePlayer, endTurn } from "./session";
import { refreshWorld, type World } from "./world";
import { nextAiCommand } from "./ai";
import { AI_MAX_COMMANDS_PER_TURN } from "./config";

// The command data types live in core/commands.ts; re-exported here for the
// root's callers. CommandResult mentions GameEvent, so it stays at the root.
export type { BattleAction, Command, CommandOutcome, CommandType, Rejection } from "./core";

export type CommandResult = { ok: true; events: GameEvent[] } | Refusal;

const reject = (reason: Rejection): CommandResult => ({ ok: false, reason });
const done = (events: GameEvent[]): CommandResult => ({ ok: true, events });
const outcome = (o: CommandOutcome<GameEvent>): CommandResult => (o.ok ? done(o.events) : o);

/**
 * Runs a command. After an accepted one: the command count grows by one, the session rules run
 * (defeats, the townless countdown, the end of the game; their events follow the command's), and the
 * derived caches are rebuilt. A refused command changes nothing.
 */
export function dispatch(world: World, cmd: Command): CommandResult {
  const result = execute(world, cmd);
  if (!result.ok) return result;
  world.state.commandCount += 1;
  const beaten = result.events.flatMap((e) => (e.type === "battleFinished" && e.beaten ? [e.beaten] : []));
  const events = [...result.events, ...checkSession(world.state, beaten)];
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
    case "advanceStack":
      return ofRef(cmd.ref);
    case "replenishStack":
      return [...ofRef(cmd.ref), ...(cmd.source === "stock" ? [] : ofRef(cmd.source?.ref))];
    // A captive is no hero on the map: its commands validate it themselves (town/captivity.ts), and so does the
    // command that sends a hero away, whose reasons the screens show (town/errands.ts).
    case "ransomHero":
    case "recruitCaptive":
    case "releaseCaptive":
    case "setRansomAllowed":
    case "sendOnErrand":
      return [];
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
    const unknown = landsRefusal(state, cmd.type);
    if (unknown) return reject(unknown);
    const refusal = actionRefusal(state, b, cmd.action);
    if (refusal) return reject(refusal);
    const events: GameEvent[] = applyAction(state, b, cmd.action);
    if (b.winner !== null) {
      const finished = finishBattle(state, b);
      // In the mode of regions the victor also comes into the region it took.
      events.push(...finished, ...settleRegion(state, finished));
    }
    return done(events);
  }

  if (state.battle) return reject("battleState");

  // The mode of regions has other commands than a walked map, and each phase its own (docs/mechanics/war-of-lands.md#what-we-adopt).
  const refused = landsRefusal(state, cmd.type);
  if (refused) return reject(refused);

  // A level-up offer waits for its choice (any player's hero may resolve it).
  if (cmd.type === "chooseLevelUpSkill") return resolveLevelUp(state, cmd.heroId, cmd.choice);
  // So does a title (docs/mechanics/rank-titles.md#edge-cases).
  if (cmd.type === "chooseRank") return outcome(chooseRank(state, cmd.heroId, cmd.rank));
  // Pending decisions (a level-up, a title, a visit choice) block every other command naming that hero, and the
  // owner's end of turn; the commands that resolve a pending visit stay accepted.
  const resolving = cmd.type === "resolveVisit" || cmd.type === "resolveChest";
  if (!resolving && namedHeroes(cmd).some((id) => hasPendingChoice(state, id))) return reject("pendingChoice");
  if (cmd.type === "endTurn" && currentPlayerHasPendingChoice(state)) return reject("pendingChoice");

  if (cmd.type === "endTurn") return outcome(endTurn(state));
  if (cmd.type === "cheatRevealMap") return done(revealMapCheat(state));
  if (cmd.type === "cheatEliminatePlayer") return outcome(eliminatePlayer(state, cmd.playerId));
  if (cmd.type === "cheatGrantResources") return grantResources(state, cmd.resources);
  if (cmd.type === "cheatGrantStackExperience") return grantStackExperience(state, cmd.ref, cmd.slot, cmd.amount);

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
      return outcome(moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot, cmd.count));
    case "splitArmyStack":
      return outcome(splitArmyStack(state, cmd.ref, cmd.fromSlot, cmd.toSlot, cmd.count));
    case "dismissHero": {
      const leaving = findHero(state, cmd.heroId);
      const dismissed = dismissHero(state, cmd.heroId);
      return dismissed.ok && leaving ? done([...dismissed.events, ...dropGoalParts(state, [leaving])]) : outcome(dismissed);
    }
    case "build":
      return outcome(build(state, cmd.townId, cmd.building));
    case "recruit":
      return outcome(recruit(state, cmd));
    case "advanceStack":
      return outcome(advanceStack(state, cmd));
    case "replenishStack":
      return outcome(replenishStack(state, cmd));
    case "trade":
      return outcome(trade(state, cmd));
    case "hireHero":
      return outcome(hireHero(state, cmd));
    case "ransomHero":
    case "recruitCaptive":
    case "releaseCaptive":
    case "setRansomAllowed":
      return outcome(captiveCommand(state, state.currentPlayer, cmd));
    case "sendOnErrand":
      return outcome(sendOnErrand(state, state.currentPlayer, cmd));
    case "buyWarMachine":
      return outcome(buyWarMachine(state, cmd));
    case "swapTownHeroes":
      return outcome(swapTownHeroes(state, cmd));
    case "buySpellBook":
      return outcome(buySpellBook(state, cmd));
    case "moveHeroToRegion":
      return outcome(moveHeroToRegion(state, cmd));
    case "beginCampaign":
      return outcome(beginCampaign(state));
    case "attackRegion":
      return outcome(attackRegion(state, cmd));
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
      return outcome(quickBattle(state, hero.id, cmd.target, cmd.tactic));
    case "recruitAtDwelling":
      return outcome(recruitAtDwelling(state, hero.id, cmd.objectId, cmd.count, cmd.toSlot));
    case "castAdventureSpell":
      return outcome(castAdventureSpell(state, hero.id, cmd.spell, cmd.target ?? null, cmd.townId));
    default:
      return assertNever(cmd);
  }
}

// ---------------------------------------------------------------------------
// The computer's turn: the only place where the adventure AI and dispatch meet.

/**
 * One dispatched AI command and its result. `stop`: "refused" when dispatch refused it (a defect), "gameOver"
 * when the game is now over, "humanBattle" when it started a battle with a human side (it stays in progress
 * for the person to play), "endTurn" when it ended the turn; null when the turn goes on.
 */
export type AiStep = { command: Command; result: CommandResult; stop: "endTurn" | "humanBattle" | "gameOver" | "refused" | null };

/**
 * One step of computer player `playerId`: on its turn, with no battle in progress and the game playing, it
 * dispatches nextAiCommand (or endTurn when that is null) and returns it with its result; otherwise null and
 * nothing changes. A battle without a human side is resolved inside the command that starts it, so it never
 * stops the turn. Deterministic: the same world gives the same command and the same resulting state.
 */
export function aiStep(world: World, playerId: number): AiStep | null {
  const { state } = world;
  if (state.currentPlayer !== playerId || state.battle !== null || state.session.phase !== "playing") return null;
  const command: Command = nextAiCommand(world, playerId) ?? { type: "endTurn" };
  const result = dispatch(world, command);
  return { command, result, stop: stopAfter(world, command, result) };
}

/** Why the AI's turn stops after the command, in the order refused, game over, human battle, end of turn. */
function stopAfter(world: World, command: Command, result: CommandResult): AiStep["stop"] {
  const { state } = world;
  if (!result.ok) return "refused";
  if (state.session.phase === "over") return "gameOver";
  const b = state.battle;
  if (b && (sideController(state, b, 0) === "human" || sideController(state, b, 1) === "human")) return "humanBattle";
  return command.type === "endTurn" ? "endTurn" : null;
}

/**
 * Plays computer player `playerId`'s whole turn with aiStep and returns every command it dispatched, in
 * order, and why it stopped. A battle with a human side stops it when `stopAtHumanBattle`; otherwise the
 * battle is played headlessly (each side's action from chooseAction, recorded as battleAction commands),
 * then every pending level-up and title of the human player's heroes is resolved with its first offer (recorded), and
 * the turn goes on. Throws on a refused command, when it is not that player's turn, when a later step finds
 * nothing to do before the turn ended, and past AI_MAX_COMMANDS_PER_TURN AI commands (defects). Tests only:
 * the shell loops aiStep.
 */
export function runAiTurn(
  world: World,
  playerId: number,
  opts: { stopAtHumanBattle: boolean },
): { commands: Command[]; stoppedAt: "endTurn" | "humanBattle" | "gameOver" } {
  const commands: Command[] = [];
  const run = (command: Command) => {
    const result = dispatch(world, command);
    commands.push(command);
    if (!result.ok) throw new Error(`runAiTurn: ${JSON.stringify(command)} refused (${result.reason})`);
  };
  for (let steps = 0; ; steps++) {
    if (steps >= AI_MAX_COMMANDS_PER_TURN) throw new Error(`runAiTurn: player ${playerId}'s turn did not end within ${AI_MAX_COMMANDS_PER_TURN} commands`);
    const step = aiStep(world, playerId);
    if (!step) throw new Error(steps === 0 ? `runAiTurn: it is not player ${playerId}'s turn` : `runAiTurn: player ${playerId}'s turn stopped without an end`);
    commands.push(step.command);
    if (step.stop === "refused") throw new Error(`runAiTurn: ${JSON.stringify(step.command)} refused (${step.result.ok ? "" : step.result.reason})`);
    if (step.stop === "endTurn" || step.stop === "gameOver") return { commands, stoppedAt: step.stop };
    if (step.stop !== "humanBattle") continue;
    if (opts.stopAtHumanBattle) return { commands, stoppedAt: "humanBattle" };
    for (let guard = 0; world.state.battle; guard++) {
      if (guard >= 100_000) throw new Error("runAiTurn: the battle did not end");
      run({ type: "battleAction", action: chooseAction(world.state, world.state.battle) });
    }
    if (world.state.session.phase === "over") return { commands, stoppedAt: "gameOver" };
    const humans = new Set(world.state.players.filter((p) => p.isHuman).map((p) => p.id));
    for (const hero of world.state.heroes.filter((h) => humans.has(h.owner))) {
      for (let rank = pendingRank(hero); rank || hero.levelUps.length > 0; rank = pendingRank(hero)) {
        if (rank) run({ type: "chooseRank", heroId: hero.id, rank: rank.titles[0] });
        else run({ type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
      }
    }
  }
}

function assertNever(x: never): never {
  throw new Error(`Unknown command ${JSON.stringify(x)}`);
}
