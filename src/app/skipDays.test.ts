// window.__game.skipDays(n): turns end the ordinary way, the windows of a day are closed by it, and it stops at
// whatever waits for the human.
import { describe, expect, it, vi } from "vitest";
import { createWorld, generateGame, type GameState } from "../game";

vi.mock("./audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");
const { useUI } = await import("./store");

function game(): GameState {
  return generateGame({
    seed: 7,
    size: "M",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
}

describe("skipDays", () => {
  it("passes a week, closing its window, and answers the day reached", async () => {
    const controller = new GameController();
    controller.setWorld(createWorld(game()));
    await expect(controller.skipDays(8)).resolves.toBe(8);
    expect(useUI.getState().dialog).toBeNull();
    expect(controller.state.currentPlayer).toBe(0);
  }, 30_000); // a week of a computer player's turns: seconds, more beside the other test files

  it("stops at a choice of the human without answering it", async () => {
    const controller = new GameController();
    const state = game();
    state.heroes.find((h) => h.owner === 0)!.pendingVisit = { kind: "chest", objectId: 0 } as never;
    controller.setWorld(createWorld(state));
    await expect(controller.skipDays(3)).resolves.toBe(0);
  });
});
