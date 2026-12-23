// The view models of the captivity screens and the collecting of the messages of a turn: prices and refusals are the
// core's, the numbers below are those of the rule (docs/mechanics/captivity.md).
import { beforeEach, describe, expect, it } from "vitest";
import { HERO_DEF_NAMES, type GameEvent } from "../../game";
import { captivityWorld, holdHero, ORDER_HEROES, FOREST_HEROES, placeHero } from "../testWorld";
import { battleNote, heldCaptives, lostHeroes } from "./models";
import { beforeCommand, closeNews, collectNews, isSilent, resetNews, revealNews, useCaptivityNews } from "./news";

const [MINE, MINE_2] = ORDER_HEROES;
const [THEIRS] = FOREST_HEROES;
const name = (id: string) => HERO_DEF_NAMES[id as keyof typeof HERO_DEF_NAMES];

describe("captives the player holds", () => {
  it("shows none, one and many", () => {
    const { state, towns } = captivityWorld();
    expect(heldCaptives(state, 0)).toEqual([]);
    holdHero(state, { defId: THEIRS, owner: 1, town: towns[0] });
    expect(heldCaptives(state, 0)).toHaveLength(1);
    for (const defId of FOREST_HEROES.slice(1, 4)) holdHero(state, { defId, owner: 2, town: towns[0] });
    expect(heldCaptives(state, 0)).toHaveLength(4);
  });

  it("counts the day of the capture as the first, and says how long service still waits", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: THEIRS, owner: 1, town: towns[0], level: 5 });
    expect(heldCaptives(state, 0)[0]).toMatchObject({ day: 1, level: 5, townName: towns[0].name, ransomAllowed: true });
    expect(heldCaptives(state, 0)[0].recruit).toEqual({ cost: 2500, refusal: "tooEarly", reason: "Взять на службу можно через 14 дн." });
    state.day = 13;
    expect(heldCaptives(state, 0)[0].recruit.reason).toBe("Взять на службу можно через 1 дн.");
    state.day = 14;
    expect(heldCaptives(state, 0)[0]).toMatchObject({ day: 15, recruit: { refusal: null, reason: null } });
  });

  it("names a taken place and a lack of gold", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: THEIRS, owner: 1, town: towns[0] });
    state.day = 14;
    state.players[0].resources.gold = 2499;
    expect(heldCaptives(state, 0)[0].recruit.reason).toBe("Не хватает золота");
    const guest = placeHero(state, { defId: MINE, owner: 0, x: towns[0].x, y: towns[0].y });
    towns[0].visitingHeroId = guest.id;
    expect(heldCaptives(state, 0)[0].recruit.reason).toBe(`У ворот города ${towns[0].name} уже стоит герой`);
  });
});

describe("own heroes held by others", () => {
  it("shows the holder, the town and the price, and asks the tavern's town", () => {
    const { state, towns } = captivityWorld();
    expect(lostHeroes(state, 0, towns[0].id)).toEqual([]);
    holdHero(state, { defId: MINE, owner: 0, town: towns[1], level: 5 });
    expect(lostHeroes(state, 0, towns[0].id)[0]).toMatchObject({ holder: "Красные", townName: towns[1].name, price: 3000, ransom: { refusal: null, townId: towns[0].id } });
  });

  it("without a tavern of its own the overview picks the first town by id that the core accepts", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: MINE, owner: 0, town: towns[1] });
    towns[2].owner = 0;
    const guest = placeHero(state, { defId: MINE_2, owner: 0, x: towns[0].x, y: towns[0].y });
    towns[0].visitingHeroId = guest.id;
    expect(lostHeroes(state, 0)[0].ransom).toMatchObject({ refusal: null, townId: towns[2].id, townName: towns[2].name });
    // None accepts: the reason is that of the first town with a tavern.
    state.players[0].resources.gold = 0;
    expect(lostHeroes(state, 0)[0].ransom).toMatchObject({ refusal: "placeTaken", reason: `У ворот города ${towns[0].name} уже стоит герой` });
    for (const town of [towns[0], towns[2]]) town.built = ["villageHall"];
    expect(lostHeroes(state, 0)[0].ransom).toMatchObject({ reason: "Нет города с таверной", townId: null });
  });

  it("says that the holder forbids the ransom", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: MINE, owner: 0, town: towns[1] }).ransomAllowed = false;
    expect(lostHeroes(state, 0, towns[0].id)[0].ransom.reason).toBe("Держатель запретил выкуп");
  });
});

const defeated = (owner: number, winnerPlayerId: number | null, heroId: number): GameEvent => ({ type: "heroDefeated", heroId, name: name(MINE), owner, target: { kind: "hero", id: 2 }, winnerPlayerId });
const captured = (owner: number, holder: number, townId: number, heroId: number): GameEvent => ({ type: "heroCaptured", heroId, defId: MINE, owner, holder, townId, cause: "battle" });

describe("the note of a battle's result", () => {
  it("says who is held and where, for either side", () => {
    const { state, towns } = captivityWorld();
    expect(battleNote(state, [defeated(0, 1, 7), captured(0, 1, towns[1].id, 7)], 0)).toEqual({ line: `Герой ${name(MINE)} в плену: держат в городе ${towns[1].name} (Красные).`, ourHeroLives: true });
    expect(battleNote(state, [defeated(1, 0, 7), captured(1, 0, towns[0].id, 7)], 0)).toEqual({ line: `Взят в плен герой ${name(MINE)}: держат в городе ${towns[0].name}.`, ourHeroLives: false });
  });

  it("says that the hero got away from a winner without towns, and nothing after neutrals", () => {
    const { state } = captivityWorld();
    expect(battleNote(state, [defeated(1, 0, 7)], 0)?.line).toBe(`Герой ${name(MINE)} ушёл: у победителя нет города. Он может объявиться в таверне.`);
    expect(battleNote(state, [defeated(0, null, 7)], 0)).toBeNull();
    expect(battleNote(state, [defeated(1, 2, 7)], 0)).toBeNull();
  });
});

describe("the messages of a turn", () => {
  beforeEach(resetNews);

  it("gathers a computer's turn into one list, of any kinds, and opens it at the human's turn", () => {
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: THEIRS, owner: 1, town: towns[0] });
    state.currentPlayer = 1;
    const events: GameEvent[] = [
      { type: "captiveEscaped", heroId: 9, defId: MINE, owner: 0, holder: 1 },
      { type: "heroRansomed", heroId: 9, owner: 1, holder: 0, townId: towns[1].id, price: 2600 },
      { type: "captiveReady", heroId: captive.hero.id },
    ];
    collectNews(state, events, beforeCommand(state, 0, { type: "endTurn" }, true));
    expect(useCaptivityNews.getState().lines).toHaveLength(3);
    expect(events.every(isSilent)).toBe(true);
    expect(useCaptivityNews.getState().open).toBe(false);
    revealNews();
    expect(useCaptivityNews.getState().open).toBe(true);
    closeNews();
    expect(useCaptivityNews.getState()).toMatchObject({ lines: [], open: false });
  });

  it("leaves to its toast what the human's own command did", () => {
    const { state } = captivityWorld();
    const events: GameEvent[] = [{ type: "captiveReleased", heroId: 9, defId: THEIRS, owner: 1, holder: 0, cause: "released" }];
    collectNews(state, events, beforeCommand(state, 0, { type: "releaseCaptive" }, false));
    expect(useCaptivityNews.getState().lines).toEqual([]);
    expect(isSilent(events[0])).toBe(false);
  });

  it("does not repeat what the result window of the human's battle says", () => {
    const { state, towns } = captivityWorld();
    // The human defends during the computer's turn and loses; a captive of the human's goes with the town.
    state.currentPlayer = 1;
    const capture = captured(0, 1, towns[1].id, 7);
    const events: GameEvent[] = [
      { type: "battleFinished", heroId: 2, heroName: "", defenderName: null, target: { kind: "hero", id: 7 }, result: { winner: 0, losses: [{}, {}], exp: 0, owners: [1, 0] } },
      defeated(0, 1, 7),
      { type: "heroCaptured", heroId: 8, defId: THEIRS, owner: 2, holder: 1, townId: towns[1].id, cause: "townTaken" },
      capture,
    ];
    const before = { ...beforeCommand(state, 0, { type: "battleAction" }, false), held: new Set([8]) };
    collectNews(state, events, before);
    expect(isSilent(capture)).toBe(true);
    expect(useCaptivityNews.getState().lines).toEqual([`Город ${towns[1].name} сменил хозяина: пленник ${name(THEIRS)} больше не у вас`]);
  });
});
