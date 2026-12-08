// The AI driver's main-thread fallback and its ordering rule, through the driver's injected interface and the
// public core API: a run plays on the real state exactly what a copy plays, other commands wait for its end,
// and every run starts from the current real state.
import { describe, expect, it } from "vitest";
import {
  FACTIONS,
  aiStep,
  createWorld,
  deserializeGame,
  dispatch,
  newGame,
  serializeGame,
  type Command,
  type CommandResult,
  type World,
} from "../../game";
import { useUI } from "../store";
import { AiDriver, type CommandOrigin, type RunEnd } from "./aiDriver";

const [FIRST, SECOND] = Object.keys(FACTIONS);

/** A new game: the human first, one computer player; the human's turn already ended. */
function afterHumanTurn(seed: number): { world: World; ai: number } {
  const world = createWorld(
    newGame({
      size: "S",
      players: [
        { color: "blue", faction: FIRST, isHuman: true },
        { color: "red", faction: SECOND ?? FIRST, isHuman: false },
      ],
      difficulty: 1,
      seed,
      cheats: true,
    }),
  );
  const ai = world.state.players.find((p) => !p.isHuman)!.id;
  expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
  expect(world.state.currentPlayer).toBe(ai);
  return { world, ai };
}

interface Logged {
  command: Command;
  origin: CommandOrigin;
  result: CommandResult;
  aiTurn: { playerId: number } | null;
}

/** A driver on the real world with the fallback loop; it logs every dispatch and every run start and end. */
function harness(world: World, onDispatch?: (entry: Logged) => void) {
  const log: Logged[] = [];
  const starts: { text: string; realCount: number }[] = [];
  const ends: RunEnd[] = [];
  const driver: AiDriver = new AiDriver({
    getState: () => world.state,
    dispatch: async (command, origin = "player") => {
      const entry = { command, origin, result: dispatch(world, command), aiTurn: useUI.getState().aiTurn };
      log.push(entry);
      onDispatch?.(entry);
      return entry.result;
    },
    useWorker: false,
    onRunStart: ({ text }) => starts.push({ text, realCount: world.state.commandCount }),
    onRunEnd: (end) => ends.push(end),
  });
  return { driver, log, starts, ends };
}

/** The copy's commands and final state: aiStep looped by hand from the serialized prior state. */
function manualRun(prior: string, playerId: number): { commands: Command[]; json: string } {
  const copy = createWorld(deserializeGame(prior));
  const commands: Command[] = [];
  for (let n = 0; n < 1000; n++) {
    const step = aiStep(copy, playerId);
    if (!step) break;
    commands.push(step.command);
    if (step.stop !== null) break;
  }
  return { commands, json: JSON.stringify(copy.state) };
}

describe("AI driver (main-thread fallback)", () => {
  it("a run dispatches the copy's commands on the real state: all accepted, ends with a stop, same state as a manual aiStep loop", async () => {
    const { world, ai } = afterHumanTurn(11);
    const prior = serializeGame(world.state);
    const { driver, log, ends } = harness(world);

    await driver.startRun(ai);

    const aiEntries = log.filter((e) => e.origin === "ai");
    expect(aiEntries.length).toBeGreaterThan(0);
    expect(aiEntries.every((e) => e.result.ok)).toBe(true);
    expect(ends).toHaveLength(1);
    expect(["endTurn", "humanBattle", "gameOver"]).toContain(ends[0].stop);
    const manual = manualRun(prior, ai);
    expect(aiEntries.map((e) => e.command)).toEqual(manual.commands);
    expect(JSON.stringify(world.state)).toBe(manual.json);
  });

  it("aiTurn is set during the run and cleared after it", async () => {
    const { world, ai } = afterHumanTurn(12);
    const { driver, log } = harness(world);

    await driver.startRun(ai);

    const aiEntries = log.filter((e) => e.origin === "ai");
    expect(aiEntries.length).toBeGreaterThan(0);
    expect(aiEntries.every((e) => e.aiTurn?.playerId === ai)).toBe(true);
    expect(useUI.getState().aiTurn).toBeNull();
  });

  it("commands submitted during a run are held until its last command, then dispatched in order", async () => {
    const { world, ai } = afterHumanTurn(13);
    const gold: Command = { type: "cheatGrantResources", resources: { gold: 1 } };
    const wood: Command = { type: "cheatGrantResources", resources: { wood: 1 } };
    const submitted: Promise<CommandResult>[] = [];
    let sent = false;
    const h = harness(world, (entry) => {
      // Two commands from outside the run, sent while its first command is being dispatched.
      if (entry.origin !== "ai" || sent) return;
      sent = true;
      submitted.push(h.driver.submit(gold), h.driver.submit(wood));
    });

    await h.driver.startRun(ai);

    expect(submitted).toHaveLength(2);
    const lastAi = h.log.map((e) => e.origin).lastIndexOf("ai");
    const held = h.log.filter((e) => e.origin === "player");
    expect(held.map((e) => e.command)).toEqual([gold, wood]);
    expect(h.log.indexOf(held[0])).toBe(lastAi + 1);
    expect(held.every((e) => e.aiTurn === null)).toBe(true);
    const results = await Promise.all(submitted);
    expect(results).toEqual(held.map((e) => e.result));
  });

  it("a second run starts from a fresh serialization of the current real state", async () => {
    const { world, ai } = afterHumanTurn(14);
    const { driver, starts, ends } = harness(world);

    await driver.startRun(ai);
    expect(ends.map((e) => e.stop)).toEqual(["endTurn"]);
    // The human's next turn ends; the AI plays again.
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
    const before = world.state.commandCount;
    await driver.startRun(ai);

    expect(starts).toHaveLength(2);
    expect(JSON.parse(starts[1].text).commandCount).toBe(before);
    expect(starts[1].realCount).toBe(before);
    expect(before).toBeGreaterThan(JSON.parse(starts[0].text).commandCount);
  });
});
