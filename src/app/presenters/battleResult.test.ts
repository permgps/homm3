// The end-of-battle dialog speaks for the human player's side. When that side
// is a town garrison with no hero (a computer player's hero besieges the
// human's town), the dialog names the garrison and its town, never an empty
// hero name. A side led by a hero reads as before, including the human's hero
// beating a heroless enemy garrison.
import { describe, expect, it, vi } from "vitest";
import { createWorld, generateGame, type BattleResult, type PlayerColor, type TownObject, type World } from "../../game";

const asked: { title: string; text: string }[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { title: string; text: string }) => {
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

const HUMAN = 0;
const AI = 1;

/** A generated game: player 0 is the human, player 1 a computer player; the presenter's world shows the human's side. */
function game(): World {
  const colors: PlayerColor[] = ["blue", "red"];
  const world = createWorld(
    generateGame({
      seed: 7,
      size: "S",
      players: [
        { color: colors[0], faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
        { color: colors[1], faction: "forest", isHuman: false },
      ],
      difficulty: 1,
    }),
  );
  world.state.currentPlayer = HUMAN;
  return world;
}

const townOf = (world: World, owner: number) => world.state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === owner)!;

async function finished(world: World, e: { heroName: string; defenderName: string | null; townId: number; result: BattleResult }) {
  asked.length = 0;
  await HANDLERS.battleFinished(
    { type: "battleFinished", heroId: 1, heroName: e.heroName, defenderName: e.defenderName, target: { kind: "town", id: e.townId }, result: e.result },
    { world } as never,
  );
  expect(asked).toHaveLength(1);
  return asked[0];
}

const LOSSES_US = { pikeman: 3 };
const LOSSES_THEM = { archer: 2 };

describe("battle result: a heroless town garrison", () => {
  it("garrison-defeat: the human's garrison loses — the dialog names the garrison and its town, not a fallen hero", async () => {
    const world = game();
    const town = townOf(world, HUMAN);
    const d = await finished(world, {
      heroName: "Захватчик",
      defenderName: null,
      townId: town.id,
      result: { winner: 0, losses: [LOSSES_THEM, LOSSES_US], exp: 0, owners: [AI, HUMAN] },
    });
    expect(d.title).toBe("Поражение");
    expect(d.text).not.toMatch(/^\s/);
    expect(d.text).toMatch(/^Гарнизон/);
    expect(d.text).toContain(town.name);
    expect(d.text).not.toContain("пал в бою");
    expect(d.text).not.toContain("армия героя");
    expect(d.text).not.toContain("Захватчик");
  });

  it("garrison-victory: the human's garrison holds — the dialog names the garrison and its town, no hero and no experience", async () => {
    const world = game();
    const town = townOf(world, HUMAN);
    const d = await finished(world, {
      heroName: "Захватчик",
      defenderName: null,
      townId: town.id,
      result: { winner: 1, losses: [LOSSES_THEM, LOSSES_US], exp: 0, owners: [AI, HUMAN] },
    });
    expect(d.title).toBe("Победа!");
    expect(d.text).not.toMatch(/^\s/);
    expect(d.text).toMatch(/^Гарнизон/);
    expect(d.text).toContain(town.name);
    expect(d.text).not.toContain("одерживает победу");
    expect(d.text).not.toContain("Опыт");
    expect(d.text).not.toContain("Захватчик");
  });
});

describe("battle result: a side led by a hero reads as before", () => {
  it("hero-victory-over-garrison: the human's hero beats a heroless enemy garrison", async () => {
    const world = game();
    const town = townOf(world, AI);
    const d = await finished(world, {
      heroName: "Ирвальд",
      defenderName: null,
      townId: town.id,
      result: { winner: 0, losses: [LOSSES_US, LOSSES_THEM], exp: 120, owners: [HUMAN, AI] },
    });
    expect(d.title).toBe("Победа!");
    expect(d.text).toMatch(/^Ирвальд одерживает победу\. Опыт: \+120\.\n\nВаши потери: .+: 3\.\nПотери врага: .+: 2\.$/);
  });

  it("hero-defeat-by-garrison: the human's hero falls to a heroless enemy garrison", async () => {
    const world = game();
    const town = townOf(world, AI);
    const d = await finished(world, {
      heroName: "Ирвальд",
      defenderName: null,
      townId: town.id,
      result: { winner: 1, losses: [LOSSES_US, LOSSES_THEM], exp: 0, owners: [HUMAN, AI] },
    });
    expect(d.title).toBe("Поражение");
    expect(d.text).toMatch(/^Ирвальд пал в бою, армия героя уничтожена\.\n\nПотери врага: /);
  });

  it("hero-defends-town: the human's garrison hero holds the town — the hero's name, as before", async () => {
    const world = game();
    const town = townOf(world, HUMAN);
    const d = await finished(world, {
      heroName: "Захватчик",
      defenderName: "Ирвальд",
      townId: town.id,
      result: { winner: 1, losses: [LOSSES_THEM, LOSSES_US], exp: 90, owners: [AI, HUMAN] },
    });
    expect(d.title).toBe("Победа!");
    expect(d.text).toMatch(/^Ирвальд одерживает победу\. Опыт: \+90\./);
  });
});
