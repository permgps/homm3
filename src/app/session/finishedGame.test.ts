// A finished game that is loaded opens its summary: the way it ended in its own words, the best result only read,
// never the map. Through the real save store.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { serializeGame, type GameState, type SessionOutcome } from "../../game";
import { readRecord } from "../records";
import { captivityWorld } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { summaryModel } = await import("../challenge/models");
const { sessionController } = await import("./sessionController");
const { useUI } = await import("../store");

let state: GameState;
let held: Map<string, string>;
let writes: number;
/** Every screen shown on the way. */
let screens: string[];

beforeEach(() => {
  ({ state } = captivityWorld());
  held = new Map();
  writes = 0;
  vi.stubGlobal("localStorage", { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => (writes++, void held.set(k, v)) });
  useUI.setState({ screen: "menu", game: null, battle: null, dialog: null });
  screens = [];
  new GameController();
});

function end(outcome: SessionOutcome | null, winner: number | null): void {
  state.session.challenge = { id: "treasury", dayLimit: 56, daysHeld: 0, hunts: [] };
  Object.assign(state.session, { phase: "over", winner, outcome });
}

async function load(): Promise<void> {
  const backend = new MemoryBackend();
  await backend.set("slot1", { text: serializeGame(state), meta: { version: state.version, day: state.day, size: "S", faction: "order", savedAt: 0 } });
  sessionController["store"] = indexedDbSaves(backend, null);
  const stop = useUI.subscribe((now, before) => now.screen !== before.screen && screens.push(now.screen));
  await sessionController.loadSlot("slot1");
  stop();
}

describe("a finished game that is loaded", () => {
  it.each([
    ["challenge", 0, "Цель достигнута: «Казна»."],
    ["timeLimit", null, "Срок вышел, а цель «Казна» так и не достигнута."],
  ] as const)("opens the summary with the words of its outcome: %s", async (reason, winner, text) => {
    end({ reason, winner }, winner);
    await load();
    expect(screens, "the summary at once, never the map").toEqual(["summary"]);
    expect(summaryModel(useUI.getState().game!).text).toBe(text);
  });

  it("the messages of its last day do not stand over the summary, loaded or just ended", async () => {
    const line = { id: 1, text: "Весть дня" };
    end({ reason: "conquest", winner: 0 }, 0);
    useUI.setState({ toasts: [line] });
    await load();
    expect(useUI.getState().toasts).toEqual([]);
    useUI.setState({ screen: "game", toasts: [line] });
    sessionController.showSummary();
    expect(useUI.getState()).toMatchObject({ screen: "summary", toasts: [] });
  });

  it("of an earlier version without an outcome keeps the old words", async () => {
    end(null, 1);
    await load();
    expect(screens).toEqual(["summary"]);
    expect(summaryModel(useUI.getState().game!).text).toContain("Ваше королевство пало");
  });

  it("does not settle its result a second time", async () => {
    end({ reason: "challenge", winner: 0 }, 0);
    await load();
    expect(writes).toBe(0);
    expect(readRecord("ordinary", "treasury", "S")).toBeNull();
    expect(summaryModel(useUI.getState().game!)).toMatchObject({ won: true, best: "ещё не было", newRecord: false });
    const kept = { score: 100, medal: null, days: 90, difficulty: 1 };
    held.set("realmforge.records.v1", JSON.stringify({ "ordinary/treasury/S": kept }));
    useUI.setState({ screen: "menu" });
    await load();
    expect(writes, "a lower record stays as it was").toBe(0);
    expect(summaryModel(useUI.getState().game!).best).toMatch(/^100 /);
  });
});
