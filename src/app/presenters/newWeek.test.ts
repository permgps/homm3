// The window of a new week and the card of a wandering stack: what they say of the new stacks and of the experience.
// Oracle: docs/mechanics/neutral-creatures.md#new-packs.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, newGame, type GameEvent, type GameState, type MonsterObject } from "../../game";

const asked: string[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { text: string }) => (asked.push(d.text), Promise.resolve()),
  toast: () => {},
  showDialog: () => {},
  closeDialog: () => {},
  setStatus: () => {},
}));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));
vi.mock("../session/sessionController", () => ({ sessionController: { onPlayerTurnStarted: () => {} } }));

const { presentEvents } = await import(".");
const { describeTile } = await import("../describe");

beforeEach(() => {
  asked.length = 0;
});

const game = (): GameState =>
  newGame({ size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, seed: 1, cheats: false });

describe("the window of a new week", () => {
  const week = { type: "newWeek", week: 2 } as GameEvent;
  const host = () => ({ world: createWorld(game()) }) as never;

  it("says that new monsters came, in one window", async () => {
    await presentEvents(host(), [week, { type: "packsAppeared", count: 4 }]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("На карте появились новые монстры");
  });

  it("says nothing of them in a week that brought none", async () => {
    await presentEvents(host(), [week]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).not.toContain("монстры");
  });
});

describe("the card of the map", () => {
  /** The human's hero with 12 militia, and a stack of `count` militia in place of the first one of the map. */
  function scene(count: number) {
    const state = game();
    state.players[0].explored.fill(1);
    const hero = state.heroes.find((h) => h.owner === 0)!;
    hero.army = [{ creature: "militia", count: 12 }];
    hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
    hero.skills = [];
    const mine = state.objects.find((o) => o.kind === "mine")!;
    const pack = state.objects.find((o): o is MonsterObject => o.kind === "monster" && Math.max(Math.abs(o.x - mine.x), Math.abs(o.y - mine.y)) === 1)!;
    Object.assign(pack, { creature: "militia", count });
    return { state, hero, pack, mine };
  }

  it("a stack: the threat, and whether a victory brings experience", () => {
    for (const [count, line] of [[3, "Победа принесёт опыт отрядам."], [2, "Победа не принесёт опыта отрядам: враг слишком слаб."]] as const) {
      const { state, hero, pack } = scene(count);
      const card = describeTile(createWorld(state), pack.x, pack.y, undefined, hero.id).split("\n");
      expect(card).toHaveLength(3);
      expect(card[1]).toContain("Угроза");
      expect(card[2]).toBe(line);
      // The status line of the mouse stays one line.
      expect(describeTile(createWorld(state), pack.x, pack.y, hero.id)).not.toContain("\n");
    }
  });

  it("a mine: that it takes a battle, while its guard stands and is no longer in the fog", () => {
    const { state, hero, pack, mine } = scene(3);
    const card = () => describeTile(createWorld(state), mine.x, mine.y, undefined, hero.id);
    expect(card()).toContain("Под охраной");
    state.players[0].explored[pack.y * state.map.width + pack.x] = 0;
    expect(card()).not.toContain("Под охраной");
  });
});
