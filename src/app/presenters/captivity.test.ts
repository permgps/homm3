// What the human is told about heroes that are held: one plain message for each event that concerns the human's
// own heroes or the heroes it holds, whoever's turn it is, and none about the others (docs/mechanics/captivity.md).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_DEF_NAMES, createWorld, generateGame, type Captive, type Command, type GameState, type Hero, type PlayerColor, type TownObject, type World } from "../../game";

const toasts: string[] = [];
const asked: { title: string; text: string; buttons?: { label: string }[] }[] = [];
vi.mock("../feedback", () => ({ ask: (d: (typeof asked)[number]) => Promise.resolve(void asked.push(d)), toast: (text: string) => toasts.push(text), showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { HANDLERS } from "./adventure";
import { TOWN_HANDLERS } from "./town";
const { GameController } = await import("../controller");
const { useCaptivityNews } = await import("../captivity/news");

const HUMAN = 0;
const NAME = HERO_DEF_NAMES.orderMarshalVane;

/** A generated game: player 0 is the human, players 1 and 2 are computer players; every one with 50 000 gold. */
function game(): GameState {
  const ai = (["red", "green"] as PlayerColor[]).map((color) => ({ color, faction: "forest" as const, isHuman: false }));
  const state = generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, ...ai], difficulty: 1 });
  for (const p of state.players) p.resources.gold = 50_000;
  return state;
}

const townOf = (state: GameState, owner: number): TownObject => state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === owner)!;

/** The human's hero, held by `holder` since the first day. */
function hold(state: GameState, holder: number, owner = HUMAN): Captive {
  const hero = state.heroes.find((h) => h.owner === HUMAN) as Hero;
  state.heroes = state.heroes.filter((h) => h.id !== hero.id);
  const captive: Captive = { hero: { ...hero, owner, army: [] }, holder, townId: townOf(state, holder).id, capturedDay: 0, serviceDay: 14, escapeDay: 28, ransomAllowed: true, capturedBy: null };
  state.captives.push(captive);
  return captive;
}

type Event = Parameters<(typeof TOWN_HANDLERS)[keyof typeof TOWN_HANDLERS]>[0];
const levelUps: number[] = [];
async function tell(world: World, e: Event): Promise<string[]> {
  toasts.length = 0;
  await (TOWN_HANDLERS[e.type] as (e: Event, host: unknown) => unknown)(e, { world, showLevelUp: (id: number) => Promise.resolve(void levelUps.push(id)) });
  return [...toasts];
}

describe("captivity messages", () => {
  beforeEach(() => {
    toasts.length = 0;
    levelUps.length = 0;
  });

  it("losing the last hero to captivity says so and names the towns that remain", async () => {
    const world = createWorld(game());
    hold(world.state, 1);
    asked.length = 0;
    await (HANDLERS.heroDefeated as (e: unknown, host: unknown) => Promise<void>)({ type: "heroDefeated", heroId: 1, owner: HUMAN, name: NAME }, { world, newGame: () => {} });
    expect(asked).toHaveLength(1);
    expect(asked[0].title).toBe("Героев не осталось");
    expect(asked[0].text).toContain("плен");
    expect(asked[0].text).toContain("Города ещё ваши");
    expect(asked[0].buttons?.map((b) => b.label)).toEqual(["Продолжить", "Новая карта"]);
  });

  it("a capture is told to the human who lost the hero and to the human who took it", async () => {
    const world = createWorld(game());
    const town = townOf(world.state, 1);
    const e = { type: "heroCaptured", heroId: 1, defId: "orderMarshalVane", townId: town.id } as const;
    expect(await tell(world, { ...e, owner: HUMAN, holder: 1, cause: "battle" })).toEqual([`Герой ${NAME} в плену: город ${town.name}`]);
    expect(await tell(world, { ...e, owner: 1, holder: HUMAN, cause: "battle" })).toEqual([`Взят в плен герой ${NAME}: город ${town.name}`]);
    expect(await tell(world, { ...e, owner: HUMAN, holder: 2, cause: "townTaken" })).toEqual([`Город ${town.name} сменил хозяина: у него в плену герой ${NAME}`]);
    expect(await tell(world, { ...e, owner: 1, holder: HUMAN, cause: "townTaken" })).toEqual([`Вместе с городом ${town.name} вам достался пленник: ${NAME}`]);
  });

  it("a ransom and a service are told to both sides, and the human's hero then makes its waiting level-ups", async () => {
    const state = game();
    const hero = state.heroes.find((h) => h.owner === HUMAN)!;
    hero.levelUps = [{} as Hero["levelUps"][number]];
    const world = createWorld(state);
    const ransom = { type: "heroRansomed", heroId: hero.id, townId: 1, price: 3000 } as const;
    expect(await tell(world, { ...ransom, owner: HUMAN, holder: 1 })).toEqual([`Герой ${NAME} выкуплен за 3000 золота`]);
    expect(await tell(world, { type: "captiveJoined", heroId: hero.id, owner: HUMAN, formerOwner: 1, townId: 1 })).toEqual([`Герой ${NAME} теперь служит вам`]);
    expect(levelUps).toEqual([hero.id, hero.id]);
    hero.owner = 1;
    expect(await tell(world, { ...ransom, owner: 1, holder: HUMAN })).toEqual([`Соперник выкупил пленника: ${NAME}. В казну +3000 золота`]);
    expect(await tell(world, { type: "captiveJoined", heroId: hero.id, owner: 1, formerOwner: HUMAN, townId: 1 })).toEqual([`Герой ${NAME} перешёл на службу к сопернику`]);
    expect(levelUps).toHaveLength(2);
  });

  it("a release and an escape are told to both sides, and where the freed hero waits", async () => {
    const world = createWorld(game());
    const player = world.state.players[HUMAN];
    const freed = { type: "captiveReleased", heroId: 1, defId: "orderMarshalVane", cause: "released" } as const;
    const fled = { type: "captiveEscaped", heroId: 1, defId: "orderMarshalVane" } as const;
    player.tavern = ["orderMarshalVane", null];
    expect(await tell(world, { ...freed, owner: HUMAN, holder: 1 })).toEqual([`Герой ${NAME} на свободе и ждёт вас в таверне`]);
    expect(await tell(world, { ...fled, owner: HUMAN, holder: 1 })).toEqual([`Герой ${NAME} бежал из плена и ждёт вас в таверне`]);
    player.tavern = [null, null];
    expect(await tell(world, { ...fled, owner: HUMAN, holder: 1 })).toEqual([`Герой ${NAME} на свободе, но места в таверне заняты: он придёт туда позже`]);
    expect(await tell(world, { ...freed, owner: 1, holder: HUMAN })).toEqual([`Пленник отпущен: ${NAME}`]);
    expect(await tell(world, { ...freed, owner: 1, holder: HUMAN, cause: "townRetaken" })).toEqual([`Пленник на свободе: ${NAME}`]);
    expect(await tell(world, { ...fled, owner: 1, holder: HUMAN })).toEqual([`Пленник бежал: ${NAME}`]);
  });

  it("the end of the term of service is told to the holder and to the former owner", async () => {
    const state = game();
    const captive = hold(state, HUMAN, 1);
    const world = createWorld(state);
    expect(await tell(world, { type: "captiveReady", heroId: captive.hero.id })).toEqual([`Пленник ${NAME} готов служить вам за 2500 золота`]);
    captive.holder = 1;
    captive.hero.owner = HUMAN;
    expect(await tell(world, { type: "captiveReady", heroId: captive.hero.id })).toEqual([`Герой ${NAME} уже может перейти на службу к сопернику`]);
  });

  it("nothing is told about a hero of one computer player held by another", async () => {
    const world = createWorld(game());
    const hero = world.state.heroes.find((h) => h.owner === 1)!;
    const two = { heroId: hero.id, defId: hero.defId!, owner: 1, holder: 2, townId: townOf(world.state, 2).id };
    expect(await tell(world, { type: "heroCaptured", ...two, cause: "battle" })).toEqual([]);
    expect(await tell(world, { type: "heroRansomed", ...two, price: 1400 })).toEqual([]);
    expect(await tell(world, { type: "captiveJoined", ...two, formerOwner: 2 })).toEqual([]);
    expect(await tell(world, { type: "captiveReleased", ...two, cause: "released" })).toEqual([]);
    expect(await tell(world, { type: "captiveEscaped", ...two })).toEqual([]);
    expect(await tell(world, { type: "captiveReady", heroId: hero.id })).toEqual([]);
  });

  it("during a computer player's turn the human hears that the holder took its hero into service", async () => {
    const state = game();
    const captive = hold(state, 1);
    const town = townOf(state, 1);
    // The gates of the town are free, and the term is over.
    state.heroes = state.heroes.filter((h) => h.x !== town.x || h.y !== town.y);
    captive.serviceDay = state.day;
    state.currentPlayer = 1;
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    toasts.length = 0;
    const cmd: Command = { type: "recruitCaptive", heroId: captive.hero.id };
    const result = await controller["dispatchAi"](cmd);
    expect(result.ok).toBe(true);
    // A computer player's turn tells nothing at once: the message waits for the window of the human's turn.
    expect(toasts).toEqual([]);
    expect(useCaptivityNews.getState().lines).toEqual([`Герой ${NAME} перешёл на службу к сопернику`]);
  });
});
