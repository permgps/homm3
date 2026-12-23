// What the human is told about errands: its own board and departures in plain messages, and nothing about a computer
// player's (docs/mechanics/errands.md). The returns are in errands/returns.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, type GameState, type Hero, type TownEvent, type World } from "../../game";
import { ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";

const toasts: string[] = [];
vi.mock("../feedback", () => ({ ask: () => Promise.resolve(), toast: (text: string) => toasts.push(text), showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { TOWN_HANDLERS } = await import("./town");

const HUMAN = 0;
const COMPUTER = 1;

async function tell(world: World, e: TownEvent): Promise<string[]> {
  toasts.length = 0;
  await (TOWN_HANDLERS[e.type] as (e: TownEvent, host: unknown) => unknown)(e, { world });
  return [...toasts];
}

describe("errand messages", () => {
  let state: GameState;
  let world: World;
  let hero: Hero;
  let town: { id: number; name: string };
  beforeEach(() => {
    const made = captivityWorld();
    state = made.state;
    town = made.towns[HUMAN];
    hero = placeHero(state, { defId: ORDER_HEROES[0], owner: HUMAN, x: made.towns[HUMAN].x, y: made.towns[HUMAN].y });
    world = createWorld(state);
  });

  it("the human reads of a new board at a week start, and of its chain's next step during the week", async () => {
    state.day = 7;
    expect(await tell(world, { type: "errandsRefreshed", playerId: HUMAN })).toEqual(["В тавернах новые поручения"]);
    expect(await tell(world, { type: "errandsRefreshed", playerId: COMPUTER })).toEqual([]);
    state.day = 9;
    expect(await tell(world, { type: "errandsRefreshed", playerId: HUMAN })).toEqual(["На доске поручений следующий шаг цепочки"]);
    // Nobody to read it without a tavern.
    for (const o of state.objects) if (o.kind === "town" && o.owner === HUMAN) o.built = ["villageHall"];
    expect(await tell(world, { type: "errandsRefreshed", playerId: HUMAN })).toEqual([]);
  });

  it("a hero that leaves is named with its errand and the days", async () => {
    state.heroes = [];
    state.absences = [{ hero, owner: HUMAN, errand: "borderTalks", step: null, townId: town.id, returnDay: 4 }];
    const sent = { type: "heroSentOnErrand", heroId: hero.id, townId: town.id, errand: "borderTalks", step: null, returnDay: 4 } as const;
    expect(await tell(world, { ...sent, owner: HUMAN })).toEqual([`${hero.name} уходит: «Договориться на границе». Возвращение через 4 дня`]);
    expect(await tell(world, { ...sent, owner: COMPUTER })).toEqual([]);
  });

  it("the return itself is told by the window of returns, not by a message", async () => {
    const back = { type: "heroReturned", heroId: hero.id, defId: hero.defId, townId: town.id, errand: "darkLighthouse", step: 0, outcome: "wound" } as const;
    expect(await tell(world, { ...back, owner: HUMAN, reward: [] })).toEqual([]);
    expect(await tell(world, { ...back, owner: COMPUTER, reward: [] })).toEqual([]);
  });
});
