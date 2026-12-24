// What the human is told in the regions mode: its own hero's move and its own campaign, nothing of the computer player's.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, dispatch, newLandsGame, type GameEvent, type World } from "../../game";

const toasts: string[] = [];
vi.mock("../feedback", () => ({ ask: () => Promise.resolve(), toast: (text: string) => toasts.push(text), showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { presentEvents } = await import("./index");

let world: World;
beforeEach(() => {
  toasts.length = 0;
  world = createWorld(
    newLandsGame({ players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, goal: "lastRuler", seed: 4, cheats: false }),
  );
});

/** The present player's hero goes to its other region and the campaign begins; the messages of it. */
async function turnOf(playerId: number): Promise<string[]> {
  const { state } = world;
  state.currentPlayer = playerId;
  const hero = state.heroes.find((h) => h.owner === playerId)!;
  const town = state.objects.find((o) => o.kind === "town" && o.owner === playerId && o.visitingHeroId !== hero.id)!;
  const events: GameEvent[] = [];
  for (const cmd of [{ type: "moveHeroToRegion", heroId: hero.id, regionId: town.id }, { type: "beginCampaign" }] as const) {
    const r = dispatch(world, cmd);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) events.push(...r.events);
  }
  await presentEvents({ world } as never, events);
  return [...toasts];
}

describe("messages of the regions mode", () => {
  it("the human reads where its hero went and that the gathering is over", async () => {
    const told = await turnOf(0);
    const hero = world.state.heroes.find((h) => h.owner === 0)!;
    const town = world.state.objects.find((o) => o.kind === "town" && o.visitingHeroId === hero.id)!;
    expect(told).toEqual([`${hero.name}: теперь в области «${"name" in town ? town.name : ""}»`, "Сбор окончен. Ход 1: войска готовы к походу"]);
  });

  it("another player's hero and campaign are not told", async () => {
    expect(await turnOf(1)).toEqual([]);
  });
});
