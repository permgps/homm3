// The shell outside the screen of the regions: the order of an attack, the income of a turn, the goal, the record and
// the summary, the saves row and the windows of a day.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, dispatch, gameScore, medalOf, newLandsGame, type GameEvent, type GameState, type World } from "../../game";
import { t } from "../../i18n";

const toasts: string[] = [];
const asked: string[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { title: string }) => (asked.push(d.title), Promise.resolve()),
  toast: (text: string) => toasts.push(text),
  showDialog: () => {},
  closeDialog: () => {},
  setStatus: () => {},
}));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));
vi.mock("../session/sessionController", () => ({ sessionController: { onPlayerTurnStarted: () => {} } }));

const { presentEvents } = await import("../presenters");
const { battleOrder, turnIncome } = await import("./shell");
const { goalModel, settleResult, summaryModel } = await import("../challenge/models");
const { readRecord } = await import("../records");
const { indexedDbSaves, MemoryBackend } = await import("../saves");

const stored = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) });

let world: World;
let state: GameState;
beforeEach(() => {
  toasts.length = 0;
  asked.length = 0;
  stored.clear();
  world = createWorld(newLandsGame({ players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, goal: "crownLands", seed: 7, cheats: true }));
  state = world.state;
});

const endTurn = () => {
  const r = dispatch(world, { type: "endTurn" });
  expect(r).toMatchObject({ ok: true });
  return r.ok ? r.events : [];
};
/** The human's turn again, after the computer's empty one. */
const week = (): GameEvent[] => [...endTurn(), ...endTurn()];

describe("an attack", () => {
  it("goes out as attackRegion, by hand or quick; an ordinary game keeps its commands", () => {
    expect(battleOrder(state, 1, { kind: "town", id: 5 }, false)).toEqual({ type: "attackRegion", heroId: 1, regionId: 5, quick: false });
    expect(battleOrder(state, 1, { kind: "town", id: 5 }, true)).toEqual({ type: "attackRegion", heroId: 1, regionId: 5, quick: true });
    expect(battleOrder({ ...state, lands: null }, 1, { kind: "town", id: 5 }, true)).toEqual({ type: "quickBattle", heroId: 1, target: { kind: "town", id: 5 } });
  });

  it("only a battle fought at once carries the player's tactic", () => {
    const [walked, town] = [{ ...state, lands: null }, { kind: "town" as const, id: 5 }];
    expect(battleOrder(state, 1, town, true, "hunt")).toEqual({ type: "attackRegion", heroId: 1, regionId: 5, quick: true, tactic: "hunt" });
    expect(battleOrder(walked, 1, town, true, "guard")).toEqual({ type: "quickBattle", heroId: 1, target: town, tactic: "guard" });
    expect(battleOrder(state, 1, town, false, "hunt")).toEqual({ type: "attackRegion", heroId: 1, regionId: 5, quick: false });
    expect(battleOrder(walked, 1, town, false, "guard")).toEqual({ type: "startBattle", heroId: 1, target: town });
  });
});

describe("a turn", () => {
  it("the income shown is what the next turn pays", () => {
    const shown = turnIncome(state, 0);
    const paid = week().find((e) => e.type === "income");
    expect(paid?.type === "income" && paid.resources).toEqual(shown);
  });

  it("opens no window of a week and names the turn, not the date", async () => {
    await presentEvents({ world } as never, week().filter((e) => e.type === "newDay" || e.type === "newWeek"));
    expect(asked).toEqual([]);
    expect(toasts).toEqual([t.lands.turn(2)]);
  });
});

describe("the goal, the record and the summary", () => {
  it("counts regions and turns", () => {
    expect(goalModel(state)).toMatchObject({ name: "Земли короны", lines: ["Ходов подряд: 0 из 2", "Ваших областей: 2, нужно 7"], days: "" });
  });

  it("keeps the best result of the mode apart, with the days of its turns", () => {
    state.session.phase = "over";
    state.session.winner = 0;
    state.session.outcome = { reason: "challenge", winner: 0 };
    state.lands!.turn = 3;
    // (200 − (21 + 10) ÷ (2 + 5)) × 1, floored.
    expect(gameScore(state)).toBe(195);
    settleResult(state);
    expect(readRecord("lands", "crownLands", "-")).toMatchObject({ score: 195, days: 21 });
    expect(readRecord("ordinary", "crownLands", "S")).toBeNull();
    expect(summaryModel(state)).toMatchObject({ goal: "Земли короны", score: "195", text: t.summary.goalText("Земли короны") });
    settleResult(state);
    expect(summaryModel(state).best).toBe("195 · " + t.summary.medals[medalOf(195)!] + ` · ход 3 · ${t.difficulty[1]} сложность`);
  });
});

describe("the saves row", () => {
  it("names the mode and the turn of a game of regions", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, null);
    week();
    await store.save("slot1", state);
    const rows = await store.list();
    expect(rows[0]).toMatchObject({ status: "ok", mode: "lands", turn: 2 });
    expect(await backend.get("slot1")).toMatchObject({ meta: { mode: "lands" } });
  });
});
