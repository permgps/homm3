// The town-captured dialog tells the captured town's real income (its hall's
// gold from townIncome), not a flat figure: a new town with only a village
// hall pays 500 a day (docs/mechanics/town-hall-fort.md).
import { describe, expect, it, vi } from "vitest";
import { createWorld, generateGame, type TownObject } from "../../game";

const asked: { text: string }[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { text: string }) => {
    asked.push(d);
    return Promise.resolve();
  },
  toast: () => {},
  showDialog: () => {},
  closeDialog: () => {},
  setStatus: () => {},
}));
vi.mock("../audio", () => ({ audio: { play: () => {}, startMusic: () => {} } }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { HANDLERS } from "./adventure";

describe("town captured toast", () => {
  it("the dialog names the captured town's gold income", async () => {
    const world = createWorld(generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 }));
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === null) ?? world.state.objects.find((o): o is TownObject => o.kind === "town")!;
    town.built = ["villageHall"];
    town.owner = 0;
    asked.length = 0;
    // brief: docs/mechanics/town-hall-fort.md — a village hall pays 500 gold a day.
    await HANDLERS.townCaptured({ type: "townCaptured", heroId: 1, objectId: town.id, name: town.name }, { world } as never);
    expect(asked).toHaveLength(1);
    expect(asked[0].text).toContain("+500");
    expect(asked[0].text).not.toContain("1000");
  });

  it("a town with a town hall reads +1000", async () => {
    const world = createWorld(generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 }));
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town")!;
    town.built = ["villageHall", "townHall"];
    town.owner = 0;
    asked.length = 0;
    await HANDLERS.townCaptured({ type: "townCaptured", heroId: 1, objectId: town.id, name: town.name }, { world } as never);
    expect(asked[0].text).toContain("+1000");
  });
});
