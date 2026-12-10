// Building from the construction grid: once the building is built the player sees the town panorama
// (where the new building appears), not the grid again — a town builds once a day, so the grid would
// only show "already built today" everywhere.
import { describe, expect, it, vi } from "vitest";
import { canBuild, createWorld, dispatch, generateGame, TOWN_BUILDINGS, type TownObject } from "../../game";

vi.mock("../audio", () => ({ playTownMusic: () => {} }));

const { TownController, useTown } = await import("./townController");

function setup() {
  const state = generateGame({
    seed: 7,
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
  const world = createWorld(state);
  const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0)!;
  state.players[0].resources = { gold: 99999, wood: 999, ore: 999, mercury: 999, sulfur: 999, crystal: 999, gems: 999 };
  const controller = new TownController({ state, runResult: (cmd) => Promise.resolve(dispatch(world, cmd)) });
  return { state, town, controller };
}

describe("town construction", () => {
  it("building from the grid closes every dialog, so the town shows the new building", async () => {
    const { state, town, controller } = setup();
    expect(controller.open(town.id)).toBe(true);
    const building = Object.keys(TOWN_BUILDINGS[town.faction]).find((id) => canBuild(state, town.id, id) === "ok")!;
    expect(building).toBeDefined();
    controller.openDialog("grid");
    controller.openDialog("building", { building, fromGrid: true });

    expect(await controller.build(building)).toBe(true);

    expect(town.built).toContain(building);
    expect(useTown.getState().dialog).toBeNull();
    expect(useTown.getState().arg).toBeNull();
  });

  it("a refused build keeps the card open with its reason", async () => {
    const { town, controller } = setup();
    controller.open(town.id);
    const built = town.built[0];
    controller.openDialog("building", { building: built, fromGrid: true });

    expect(await controller.build(built)).toBe(false);

    expect(useTown.getState().dialog).toBe("building");
    expect(useTown.getState().error).not.toBeNull();
  });
});
