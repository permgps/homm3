// The town-captured dialog tells the captured town's real income (its hall's
// gold from townIncome), not a flat figure: a new town with only a village
// hall pays 500 a day (docs/mechanics/town-hall-fort.md). It is the human
// player's own win only: a computer player's capture of the human's town (its
// loss is the controller's townLost toast) or of another town shows no dialog.
import { describe, expect, it, vi } from "vitest";
import { createWorld, generateGame, type PlayerColor, type TownObject, type World } from "../../game";

const asked: { title: string; text: string; buttons: { label: string }[] }[] = [];
const toasts: string[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { title: string; text: string; buttons: { label: string }[] }) => {
    asked.push(d);
    return Promise.resolve();
  },
  toast: (text: string) => {
    toasts.push(text);
  },
  showDialog: () => {},
  closeDialog: () => {},
  setStatus: () => {},
}));
vi.mock("../audio", () => ({ audio: { play: () => {}, startMusic: () => {} } }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { HANDLERS } from "./adventure";

const HUMAN = 0;

/** A generated game: player 0 is the human, players 1 and 2 (when asked) are computer players. */
function game(aiPlayers = 1): World {
  const colors: PlayerColor[] = ["red", "green"];
  const ai = colors.slice(0, aiPlayers).map((color) => ({ color, faction: "forest" as const, isHuman: false }));
  return createWorld(generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, ...ai], difficulty: 1 }));
}

const heroOf = (world: World, owner: number) => {
  const hero = world.state.heroes.find((h) => h.owner === owner);
  if (!hero) throw new Error(`no hero of player ${owner}`);
  return hero;
};

/** The capture as the core leaves it: the town now belongs to the capturing hero's owner. */
async function capture(world: World, heroOwner: number, town: TownObject) {
  const hero = heroOf(world, heroOwner);
  town.owner = hero.owner;
  asked.length = 0;
  toasts.length = 0;
  await HANDLERS.townCaptured({ type: "townCaptured", heroId: hero.id, objectId: town.id, name: town.name }, { world } as never);
}

describe("town captured toast", () => {
  it("the dialog names the captured town's gold income", async () => {
    const world = game();
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === null) ?? world.state.objects.find((o): o is TownObject => o.kind === "town")!;
    town.built = ["villageHall"];
    // brief: docs/mechanics/town-hall-fort.md — a village hall pays 500 gold a day.
    await capture(world, HUMAN, town);
    expect(asked).toHaveLength(1);
    expect(asked[0].text).toContain("+500");
    expect(asked[0].text).not.toContain("1000");
  });

  it("a town with a town hall reads +1000", async () => {
    const world = game();
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town")!;
    town.built = ["villageHall", "townHall"];
    await capture(world, HUMAN, town);
    expect(asked[0].text).toContain("+1000");
  });
});

describe("town captured: whose win it is", () => {
  it("the human player's hero takes a town: the capture dialog with «Отлично»", async () => {
    const world = game();
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner !== HUMAN)!;
    town.built = ["villageHall"];
    await capture(world, HUMAN, town);
    expect(asked).toHaveLength(1);
    expect(asked[0].title).toBe(town.name);
    expect(asked[0].text).toBe("Город переходит под ваш контроль. Доход: +500 золота в день.");
    expect(asked[0].buttons.map((b) => b.label)).toEqual(["Отлично"]);
  });

  it("a computer player's hero takes the human's town: no capture dialog is shown to the human", async () => {
    const world = game();
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === HUMAN)!;
    town.built = ["villageHall"];
    await capture(world, 1, town);
    expect(asked).toEqual([]);
    expect(toasts.filter((s) => s.includes("переходит под ваш контроль"))).toEqual([]);
  });

  it("a computer player's hero takes another computer player's town: no capture dialog", async () => {
    const world = game(2);
    const town = world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 1)!;
    town.built = ["villageHall"];
    await capture(world, 2, town);
    expect(asked).toEqual([]);
    expect(toasts.filter((s) => s.includes("переходит под ваш контроль"))).toEqual([]);
  });
});
