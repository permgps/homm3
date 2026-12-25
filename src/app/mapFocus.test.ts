// Where the map looks when the player has no hero on it, or nothing at all: through the real controller, whose renderer
// here only notes the tile it was centred on.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TOWN_BUILDINGS, createWorld, isExplored, tileIndex, type GameState, type Hero, type TownObject } from "../game";
import type { MapRenderer } from "../render/MapRenderer";
import { captivityWorld, holdHero, placeHero } from "./testWorld";

vi.mock("./audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");
const { useUI } = await import("./store");

const HOLT = "orderMarshalHolt";
let state: GameState;
let towns: [TownObject, TownObject, TownObject];
let looks: { x: number; y: number }[];

function notingRenderer(): MapRenderer {
  const own: Record<string, unknown> = { centerOnTile: (x: number, y: number) => looks.push({ x, y }) };
  return new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))) }) as unknown as MapRenderer;
}

/** The hero leaves the map for an errand. */
function sendAway(hero: Hero): void {
  state.heroes = state.heroes.filter((h) => h !== hero);
  state.absences.push({ hero, owner: 0, errand: Object.keys({ any: 1 })[0], step: null, townId: towns[0].id, returnDay: state.day + 3 });
}

/** Loads the state into a controller whose map is on the screen already, as a load over a game does. */
function load(): InstanceType<typeof GameController> {
  const controller = new GameController();
  controller.setWorld(createWorld(captivityWorld().state));
  controller.attach(notingRenderer());
  looks = [];
  controller.setWorld(createWorld(state));
  return controller;
}

const at = (o: { x: number; y: number }) => ({ x: o.x, y: o.y });

beforeEach(() => {
  ({ state, towns } = captivityWorld());
  looks = [];
  useUI.setState({ screen: "game", game: null, battle: null, dialog: null, toasts: [], aiTurn: null, moving: false });
});

describe("the place the map shows without a hero on it", () => {
  it("the only hero is on an errand: a load shows the player's town", () => {
    sendAway(placeHero(state, { defId: HOLT, owner: 0, ...at(towns[0]) }));
    load();
    expect(looks.at(-1)).toEqual(at(towns[0]));
  });

  it("the only hero is captive: a load shows the player's town", () => {
    holdHero(state, { defId: HOLT, owner: 0, town: towns[1] });
    load();
    expect(looks.at(-1)).toEqual(at(towns[0]));
  });

  it("the map that comes on the screen after the load shows the town too", () => {
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    controller.attach(notingRenderer());
    expect(looks.at(-1)).toEqual(at(towns[0]));
  });

  it("of several towns the one with the capitol is shown, not the first", () => {
    const second = towns[1];
    const tree = TOWN_BUILDINGS[second.faction];
    second.owner = 0;
    second.built = Object.keys(tree).filter((id) => tree[id].kind === "hall");
    load();
    expect(looks.at(-1)).toEqual(at(second));
  });

  it("a hero without a town is shown, and before any town", () => {
    const hero = placeHero(state, { defId: HOLT, owner: 0, x: towns[0].x, y: towns[0].y + 2 });
    load();
    expect(looks.at(-1)).toEqual(at(hero));
    towns[0].owner = 1;
    load();
    expect(looks.at(-1)).toEqual(at(hero));
  });

  it("with neither the middle of the explored land is shown, on an explored tile", () => {
    sendAway(placeHero(state, { defId: HOLT, owner: 0, ...at(towns[0]) }));
    towns[0].owner = 1;
    const { map, players } = state;
    players[0].explored = players[0].explored.map(() => 0);
    // Two strips with a black gap between them: their middle itself is not explored.
    for (const x of [10, 11, 12, 18, 19, 20]) for (const y of [20, 21, 22]) players[0].explored[tileIndex(map, x, y)] = 1;
    load();
    const look = looks.at(-1)!;
    expect(isExplored(map, players[0], look.x, look.y)).toBe(true);
    expect([12, 18]).toContain(look.x);
    expect(look.y).toBe(21);
  });

  it("the start of the human's turn, the space bar and «След. герой» show the town as well", () => {
    holdHero(state, { defId: HOLT, owner: 0, town: towns[1] });
    const controller = load();
    for (const act of [() => controller.focusHumanTurn(), () => controller.centerOnSelected(), () => controller.nextHero()]) {
      looks = [];
      act();
      expect(looks).toEqual([at(towns[0])]);
    }
  });
});
