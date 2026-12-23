// What the human is told about errands: its own board and heroes in plain messages, and nothing about a computer
// player's (docs/mechanics/errands.md).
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

  it("a hero that is back brings the outcome and what was really received", async () => {
    const back = { type: "heroReturned", heroId: hero.id, defId: hero.defId, owner: HUMAN, townId: town.id, errand: "darkLighthouse", step: 0 } as const;
    expect(
      await tell(world, {
        ...back,
        outcome: "success",
        reward: [
          { kind: "experience", amount: 300 },
          { kind: "gold", amount: 1000 },
          { kind: "resource", resource: "gems", amount: 4 },
          { kind: "creatures", creature: "wolfhound", count: 7, to: "garrison" },
          { kind: "artifact", artifact: "scholarCap" },
          { kind: "primary", skill: "knowledge", amount: 1 },
          { kind: "hero", heroDefId: ORDER_HEROES[1] },
        ],
      }),
    ).toEqual([
      `${hero.name} снова в городе ${town.name}. Следы привели к лодке в камышах. На дне лежал ключ от башни.`,
      expect.stringMatching(/^Получено: опыт \+300, золото \+1000, .+ \+4, .+ ×7 в гарнизон, «.+», знания \+1, Торвальд Крейн ждёт в таверне, найм бесплатный$/),
    ]);
    expect(await tell(world, { ...back, outcome: "nothing", reward: [] })).toEqual([`${hero.name} снова в городе ${town.name}. Прилив пришёл раньше и не оставил на песке ни одного следа.`]);
    expect((await tell(world, { ...back, outcome: "wound", reward: [] }))[1]).toBe("Рана: −20% к запасу хода на 3 дня");
    expect(await tell(world, { ...back, owner: COMPUTER, outcome: "wound", reward: [] })).toEqual([]);
  });

  it("without a town the hero has nowhere to return", async () => {
    expect(await tell(world, { type: "heroReturned", heroId: hero.id, defId: hero.defId, owner: HUMAN, townId: null, errand: "trackBeast", step: null, outcome: "noTown", reward: [] })).toEqual([
      `${hero.name}: возвращаться некуда, своих городов нет. Герой может объявиться в таверне`,
    ]);
  });
});
