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

describe("a region taken", () => {
  /** What the human reads when the player's hero takes the empty region in that cell. */
  async function takes(playerId: number, column: number, row: number): Promise<string[]> {
    const { state } = world;
    const { regions } = state.lands!;
    const at = (c: number, r: number) => {
      const id = regions.find((x) => x.cell.column === c && x.cell.row === r)!.townId;
      const town = state.objects.find((o) => o.id === id);
      if (town?.kind !== "town") throw new Error("no town");
      return town;
    };
    const target = at(column, row);
    const hero = state.heroes.find((h) => h.owner === playerId)!;
    // It stands in a region beside the target.
    const from = state.objects.find((o) => o.kind === "town" && o.id === regions.find((r) => r.townId === target.id)!.neighbours[0]);
    if (from?.kind !== "town") throw new Error("no neighbour");
    for (const o of state.objects) if (o.kind === "town" && o.visitingHeroId === hero.id) o.visitingHeroId = null;
    Object.assign(from, { owner: playerId, visitingHeroId: hero.id });
    Object.assign(hero, { x: from.x, y: from.y });
    target.garrison = [];
    state.currentPlayer = playerId;
    state.lands!.phase = "campaign";
    const r = dispatch(world, { type: "attackRegion", heroId: hero.id, regionId: target.id, quick: true });
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return [];
    expect(r.events.some((e) => e.type === "regionTaken")).toBe(true);
    await presentEvents({ world } as never, r.events);
    return [...toasts];
  }
  const human = () => world.state.lands!.regions.find((r) => world.state.objects.some((o) => o.kind === "town" && o.id === r.townId && o.owner === 0))!;

  it("by the other player beside the human's land: who and what", async () => {
    // A region beside the human's, neutral.
    const beside = world.state.lands!.regions.find((r) => r.neighbours.includes(human().townId) && world.state.objects.some((o) => o.id === r.townId && o.kind === "town" && o.owner === null))!;
    // The raider comes from the farther side.
    beside.neighbours.sort((a, b) => Number(isHumans(a)) - Number(isHumans(b)));
    const told = await takes(1, beside.cell.column, beside.cell.row);
    const hero = world.state.heroes.find((h) => h.owner === 1)!;
    const town = world.state.objects.find((o) => o.id === beside.townId)!;
    expect(told).toEqual([`${hero.name}: область «${"name" in town ? town.name : ""}» захвачена`]);
  });

  it("by the other player where the human sees nothing: not told; its own is told by the window of the capture", async () => {
    const hidden = world.state.lands!.regions.find((r) => !isHumans(r.townId) && !r.neighbours.some(isHumans) && world.state.objects.some((o) => o.id === r.townId && o.kind === "town" && o.owner === null))!;
    expect(await takes(1, hidden.cell.column, hidden.cell.row)).toEqual([]);
    toasts.length = 0;
    const next = world.state.lands!.regions.find((r) => r.neighbours.some(isHumans) && world.state.objects.some((o) => o.id === r.townId && o.kind === "town" && o.owner === null))!;
    next.neighbours.sort((a, b) => Number(isHumans(b)) - Number(isHumans(a)));
    expect(await takes(0, next.cell.column, next.cell.row)).toEqual([]);
  });
  function isHumans(id: number): boolean {
    return world.state.objects.some((o) => o.id === id && o.kind === "town" && o.owner === 0);
  }
});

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
