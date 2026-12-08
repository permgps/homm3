// A command the controller sends straight to the core (a map tap that plans a route, the sleep toggle) hands
// the events of the accepted command to the presenters, like every other player command: the session's
// townless warning raised on the first command after the player lost its last town is shown at once.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, dispatch, generateGame, isExplored, tileIndex, type GameEvent, type GameState } from "../game";

const presented: GameEvent[][] = [];
vi.mock("./presenters", () => ({
  presentEvents: (_host: unknown, events: GameEvent[]) => {
    presented.push(events);
    return Promise.resolve();
  },
}));
vi.mock("./feedback", () => ({ ask: () => Promise.resolve(), toast: () => {}, showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("./audio", () => ({ audio: new Proxy({}, { get: () => () => {} }) }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");

/** A two-player game whose human player (0) has just handed its towns to the computer player. */
function townlessGame(): GameState {
  const state = generateGame({
    seed: 7,
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
  for (const o of state.objects) if (o.kind === "town" && o.owner === 0) o.owner = 1;
  return state;
}

/** An explored tile next to the hero that a planned route reaches (checked on a copy of the state). */
function reachableTile(state: GameState, heroId: number): { x: number; y: number } {
  const hero = state.heroes.find((h) => h.id === heroId)!;
  for (let r = 1; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = hero.x + dx;
        const y = hero.y + dy;
        if (x < 0 || y < 0 || x >= state.map.width || y >= state.map.height || !isExplored(state.map, state.players[0], x, y)) continue;
        const copy = createWorld(JSON.parse(JSON.stringify(state)) as GameState);
        if (copy.occ.heroAt[tileIndex(copy.state.map, x, y)] !== -1 || copy.occ.cell[tileIndex(copy.state.map, x, y)] !== 0) continue;
        if (dispatch(copy, { type: "planRoute", heroId, target: { x, y } }).ok) return { x, y };
      }
  throw new Error("no reachable tile next to the hero");
}

const warnings = () => presented.flat().filter((e) => e.type === "townlessWarning");

describe("controller command events", () => {
  beforeEach(() => {
    presented.length = 0;
  });

  it("a route planned by a map tap presents the townless warning of that command", () => {
    const controller = new GameController();
    const state = townlessGame();
    controller.setWorld(createWorld(state));
    const hero = controller.selectedHero()!;
    expect(hero.owner).toBe(0);
    const tile = reachableTile(state, hero.id);
    controller.onTileClick(tile.x, tile.y);
    expect(controller.state.players[0].daysWithoutTown).toBe(0);
    expect(warnings()).toEqual([{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
  });

  it("the sleep toggle presents the townless warning of that command, once", () => {
    const controller = new GameController();
    controller.setWorld(createWorld(townlessGame()));
    controller.toggleSleep();
    controller.toggleSleep();
    expect(warnings()).toEqual([{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
  });
});
