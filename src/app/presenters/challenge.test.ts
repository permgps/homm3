// What the human is told about its challenge: whom it hunts now, and which part of the combination lies on the map
// again (docs/mechanics/challenges.md). The real commands and presenters, a computer player's command included.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_DEF_NAMES, createWorld, type GameState, type Hero, type TownObject, type World } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";

const toasts: string[] = [];
/** The heroes whose portraits the messages carry (null: none). */
const portraits: (string | null)[] = [];
vi.mock("../feedback", () => ({ ask: () => Promise.resolve(), toast: (text: string, _icon?: string, hero?: string) => (toasts.push(text), portraits.push(hero ?? null)), showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { HANDLERS: SESSION } = await import("./session");
const { HANDLERS: ADVENTURE } = await import("./adventure");
const { GameController } = await import("../controller");

let state: GameState;
let world: World;
let towns: TownObject[];
const host = () => ({ world }) as Parameters<(typeof SESSION)["huntTargetChanged"]>[1];
const explore = (x: number, y: number) => (state.players[0].explored[y * state.map.width + x] = 1);

beforeEach(() => {
  toasts.length = 0;
  portraits.length = 0;
  const made = captivityWorld();
  ({ state } = made);
  towns = [...made.towns];
  towns[0].name = "Речной Порог";
  world = createWorld(state);
});

describe("messages of a challenge", () => {
  it("a new hunted hero is named with its player, never its place", () => {
    void SESSION.huntTargetChanged({ type: "huntTargetChanged", playerId: 1, heroDefId: FOREST_HEROES[0] }, host());
    expect(toasts).toEqual([`Новая цель охоты: ${HERO_DEF_NAMES[FOREST_HEROES[0]]} (красные)`]);
    expect(portraits).toEqual([FOREST_HEROES[0]]);
  });

  it("no hero left to hunt: the next will be named when there is one", () => {
    void SESSION.huntTargetChanged({ type: "huntTargetChanged", playerId: 2, heroDefId: null }, host());
    expect(toasts).toEqual(["Зелёные: охотиться не на кого. Новую цель назовут, когда у них появится герой"]);
    expect(portraits).toEqual([null]);
  });

  it("a part that fell is named; its place only on an explored tile", () => {
    const fall = (x: number, y: number) => void ADVENTURE.regaliaPartFell({ type: "regaliaPartFell", artifact: "mossCloak", x, y }, host());
    const { x, y } = towns[0];
    state.players[0].explored.fill(0);
    fall(x + 3, y);
    explore(x + 3, y);
    fall(x + 3, y);
    explore(x, y);
    for (const [dx, dy] of [[0, -4], [5, 0], [1, 5], [-3, -3]]) {
      explore(x + dx, y + dy);
      fall(x + dx, y + dy);
    }
    expect(toasts).toEqual([
      "Артефакт снова на карте: Моховой плащ. Где он, неизвестно",
      "Артефакт снова на карте: Моховой плащ, на разведанных землях",
      ...["к северу", "к востоку", "к югу", "к северо-западу"].map((d) => `Артефакт снова на карте: Моховой плащ, ${d} от города Речной Порог`),
    ]);
  });

  it("both are told when they happen in a computer player's command", async () => {
    const army = (count: number): Hero["army"] => [{ creature: "militia", count }];
    const ruler = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 12, y: 12, army: army(5) });
    placeHero(state, { defId: FOREST_HEROES[1], owner: 1, x: 20, y: 20, army: army(5) });
    placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 4, y: 12, army: army(5) });
    ruler.artifacts.backpack = ["sageHood"];
    const id = state.nextId++;
    state.objects.push({ id, kind: "monster", x: 13, y: 12, creature: "militia", count: 900, disposition: "hostile", pendingReaction: null });
    state.session.challenge = { id: "huntRuler", dayLimit: null, daysHeld: 0, hunts: [{ playerId: 1, heroDefId: ruler.defId, daysOff: 0 }] };
    const lose = async () => {
      state.currentPlayer = 1;
      const controller = new GameController();
      controller.setWorld(createWorld(state));
      toasts.length = 0;
      await (controller as unknown as { dispatchAi(cmd: object): Promise<unknown> }).dispatchAi({ type: "quickBattle", heroId: ruler.id, target: { kind: "monster", id } });
      return [...toasts];
    };
    const before = structuredClone(state);
    expect(await lose()).toContain(`Новая цель охоты: ${HERO_DEF_NAMES[FOREST_HEROES[1]]} (красные)`);
    state = before;
    state.session.challenge = { id: "collector", dayLimit: null, daysHeld: 0, hunts: [] };
    expect(await lose()).toContain("Артефакт снова на карте: Капюшон мудреца. Где он, неизвестно");
  });
});
