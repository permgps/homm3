// Heroes held after a lost battle: where a hero is, its capture, what may become of it, towns that change hands
// and players that leave the game. Expected values come from the brief. brief: docs/mechanics/captivity.md
import { describe, expect, it } from "vitest";
import type { GameState, Hero, TownObject } from "../core";
import { HEROES } from "../content";
import { heroBonuses, total } from "../bonus";
import { maxMana } from "../hero";
import { dailyIncome, startNewDay, visitObject } from "../adventure";
import { checkSession, eliminatePlayer, endTurn } from "../session";
import { FOREST_HEROES, ORDER_HEROES, addMonster, addTown, captivityWorld, decideBattle, heroPlaces, holdHero, misplacedHeroes, placeHero } from "../testing";
import { captiveCommand, captiveRefusal, heroesOnMap, hireHero, placeProtected, ransomPrice, refreshTavern, returnToTavern, tavernCandidates, type CaptiveCommand } from ".";

const [O1, O2, O3, O4] = ORDER_HEROES;
const [F1, F2, F3, F4] = FOREST_HEROES;
/** The first-tier creatures of the two factions. */
const ORDER_FIRST = "slinger";
const FOREST_FIRST = "hornetSwarm";

/** The command as the dispatcher runs it: for the current player (the way through the dispatcher: commands.test.ts). */
const send = (state: GameState, cmd: CaptiveCommand) => captiveCommand(state, state.currentPlayer, cmd);

/** Sends a command that must be accepted and returns its events. */
function accepted(state: GameState, cmd: CaptiveCommand) {
  const r = send(state, cmd);
  expect(r).toMatchObject({ ok: true });
  return r.ok ? r.events : [];
}

/** Sends a command that must be refused for this reason without changing the state. */
function refused(state: GameState, cmd: CaptiveCommand, reason: string): void {
  const before = JSON.stringify(state);
  expect(send(state, cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

/** The player leaves the game with everything it has; returns the events. */
function eliminated(state: GameState, playerId: number) {
  const r = eliminatePlayer(state, playerId);
  if (!r.ok) throw new Error(`eliminatePlayer refused (${r.reason})`);
  return [...r.events, ...checkSession(state)];
}

/** The hero leaves its captivity for a tavern without any command. */
function freed(state: GameState, defId: string, owner: number, town: TownObject): Hero {
  const { hero } = holdHero(state, { defId, owner, town });
  state.captives = state.captives.filter((c) => c.hero.id !== hero.id);
  returnToTavern(state, owner, hero, "freed");
  return hero;
}

const errandOf = (hero: Hero, townId: number) => ({ hero, owner: hero.owner, errand: "test", step: null, townId, returnDay: 9 });
const saved = (state: GameState, defId: string) => state.heroPool.find((e) => e.defId === defId)?.saved;

/** Takes a hero off the map into GameState.absences. */
function sendAway(state: GameState, hero: Hero, townId: number): void {
  state.heroes = state.heroes.filter((h) => h.id !== hero.id);
  state.absences.push(errandOf(hero, townId));
}

describe("captivity: where a captive of a town battle is held", () => {
  it("a captive of an ordinary town battle is held in the captor's nearest town, not in the one with the smallest id", () => {
    const { state, towns } = captivityWorld();
    // The town keeps a second defender, so it is not the captor's: (24, 4) of player 1, two tiles from the later town.
    const near = addTown(state, "order", ["villageHall"], { x: 22, y: 4, owner: 0 });
    expect(towns[0].id).toBeLessThan(near.id);
    const battle = towns[1];
    const outside = placeHero(state, { defId: F1, owner: 1, x: 24, y: 4 });
    const inside = placeHero(state, { defId: F2, owner: 1, x: 24, y: 4 });
    battle.visitingHeroId = outside.id;
    battle.garrisonHeroId = inside.id;
    const attacker = placeHero(state, { defId: O1, owner: 0, x: 24, y: 5 });
    decideBattle(state, attacker, { kind: "town", id: battle.id }, 0);
    expect(battle.owner).toBe(1);
    expect(state.captives).toMatchObject([{ holder: 0, townId: near.id, hero: { id: outside.id } }]);
  });
});

describe("captivity: one place", () => {
  it("no tavern offers a captive, an absent hero or a hero of a map prison", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: O1, owner: 0, town: towns[1] });
    sendAway(state, placeHero(state, { defId: O2, owner: 0, x: 8, y: 8 }), towns[0].id);
    state.objects.push({ id: state.nextId++, kind: "visitable", x: 12, y: 12, type: "prison", visitedBy: [], ownerPlayer: null, prisonHero: O3, prisonExp: 0 });
    state.heroPool = state.heroPool.filter((e) => e.defId !== O3);
    for (const player of [0, 1, 2]) {
      const offered = tavernCandidates(state, player).map((c) => c.defId);
      expect(offered).toHaveLength(13);
      for (const defId of [O1, O2, O3]) expect(offered).not.toContain(defId);
    }
    expect([O1, O2, O3, O4].map((id) => heroPlaces(state, id).length)).toEqual([1, 1, 1, 1]);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("an absent hero counts for the limit of 8 heroes, a captive does not", () => {
    const { state, towns } = captivityWorld();
    for (let i = 0; i < 6; i++) placeHero(state, { defId: ORDER_HEROES[i], owner: 0, x: 8 + i, y: 10 });
    holdHero(state, { defId: ORDER_HEROES[6], owner: 0, town: towns[1] });
    const away = placeHero(state, { defId: ORDER_HEROES[7], owner: 0, x: 8, y: 12 });
    sendAway(state, away, towns[0].id);
    expect(heroesOnMap(state, 0)).toBe(7);
    state.players[0].tavern = [F1, F2];
    expect(hireHero(state, { townId: towns[0].id, slot: 0 }).ok).toBe(true);
    expect(heroesOnMap(state, 0)).toBe(8);
    state.heroes.find((h) => h.defId === F1)!.x = 20;
    towns[0].visitingHeroId = null;
    expect(hireHero(state, { townId: towns[0].id, slot: 1 })).toEqual({ ok: false, reason: "rule" });
  });

  it("an absent hero keeps its player in the game for the seven days without a town, a captive does not", () => {
    const { state, towns } = captivityWorld();
    towns[1].owner = 0;
    holdHero(state, { defId: F1, owner: 1, town: towns[0] });
    sendAway(state, placeHero(state, { defId: F2, owner: 1, x: 8, y: 8 }), towns[1].id);
    expect(checkSession(state)).toEqual([{ type: "townlessWarning", playerId: 1, daysLeft: 7 }]);
    expect(state.players[1].eliminated).toBe(false);
    for (let day = 0; day < 7; day++) {
      expect(state.players[1].eliminated).toBe(false);
      for (let turn = 0; turn < 3; turn++) {
        endTurn(state);
        checkSession(state);
      }
    }
    expect(state.players[1].eliminated).toBe(true);

    const second = captivityWorld();
    second.towns[1].owner = 0;
    holdHero(second.state, { defId: F1, owner: 1, town: second.towns[0] });
    expect(checkSession(second.state).map((e) => e.type)).toContain("playerDefeated");
    expect(second.state.players[1].eliminated).toBe(true);
  });

  it("an empty pool gives empty tavern places", () => {
    const { state } = captivityWorld();
    Object.keys(HEROES).forEach((defId, i) => placeHero(state, { defId, owner: i % 3, x: 8 + (i % 8), y: 10 + Math.floor(i / 8) }));
    expect(state.heroPool).toEqual([]);
    for (const player of state.players) refreshTavern(state, player.id);
    expect(state.players.map((p) => p.tavern)).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ]);
  });

  it("a hero off the map keeps its characteristics and spell points for display", () => {
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: O2, owner: 0, x: 8, y: 8, level: 5, army: [] });
    hero.primary = { attack: 2, defense: 3, power: 4, knowledge: 6 };
    hero.artifacts.equipped.head = "scholarCap";
    const shown = JSON.stringify(heroBonuses(state, hero.id));
    // Knowledge 6 and 1 of the cap: 70 spell points before skills.
    expect(total(heroBonuses(state, hero.id), "knowledge")).toBe(7);
    const mana = maxMana(state, hero);
    expect(mana).toBeGreaterThanOrEqual(70);
    state.heroes = [];
    const places: (() => void)[] = [
      () => state.captives.push({ hero, holder: 1, townId: towns[1].id, capturedDay: 0, serviceDay: 14, escapeDay: 28, ransomAllowed: true, capturedBy: null }),
      () => state.absences.push(errandOf(hero, towns[0].id)),
      () => state.heroPool.push({ defId: O2, saved: hero }),
    ];
    for (const put of places) {
      state.captives = [];
      state.absences = [];
      put();
      expect(JSON.stringify(heroBonuses(state, hero.id))).toBe(shown);
      expect(maxMana(state, hero)).toBe(mana);
    }
  });

  it("captives and absent heroes give no income and get no spell points; timed effects of an absent hero still end", () => {
    const { state, towns } = captivityWorld();
    const before = dailyIncome(state, 0);
    const away = placeHero(state, { defId: O2, owner: 0, x: 8, y: 8 });
    const { hero } = holdHero(state, { defId: O3, owner: 0, town: towns[1] });
    for (const h of [away, hero]) {
      h.skills = [{ id: "estates", level: 3 }];
      h.mana = 0;
    }
    expect(dailyIncome(state, 0).gold).toBeGreaterThan(before.gold);
    sendAway(state, away, towns[0].id);
    expect(dailyIncome(state, 0)).toEqual(before);
    away.effects = [
      { type: "luck", value: 1, mode: "add", duration: { kind: "untilEndOfDay" }, source: { kind: "object", id: "a" } },
      { type: "morale", value: 1, mode: "add", duration: { kind: "untilEndOfWeek" }, source: { kind: "object", id: "b" } },
    ];
    startNewDay(state);
    expect(away.effects.map((e) => e.source.id)).toEqual(["b"]);
    expect([away.mana, hero.mana]).toEqual([0, 0]);
    while (state.day < 7) startNewDay(state);
    expect(away.effects).toEqual([]);
  });
});

describe("captivity: capture", () => {
  it("a hero beaten by a player's hero is held in the winner's nearest town, a tie going to the smaller id", () => {
    const { state, towns } = captivityWorld();
    towns[2].owner = 1;
    const winner = placeHero(state, { defId: F1, owner: 1, x: 7, y: 20 });
    const loser = placeHero(state, { defId: O1, owner: 0, x: 8, y: 20 });
    const events = decideBattle(state, winner, { kind: "hero", id: loser.id }, 0);
    // (8, 20): 32 to the town at (4, 24), 512 to the one at (24, 4).
    expect(state.captives.map((c) => [c.hero.id, c.holder, c.townId])).toEqual([[loser.id, 1, towns[2].id]]);
    expect(events).toContainEqual({ type: "heroCaptured", heroId: loser.id, defId: O1, owner: 0, holder: 1, townId: towns[2].id, cause: "battle" });
    expect(events).toContainEqual(expect.objectContaining({ type: "heroDefeated", heroId: loser.id, owner: 0, winnerPlayerId: 1 }));
    expect(state.heroes.map((h) => h.id)).toEqual([winner.id]);
    expect(heroPlaces(state, O1)).toEqual(["captives:1"]);

    const tie = captivityWorld();
    tie.towns[2].owner = 1;
    const a = placeHero(tie.state, { defId: F1, owner: 1, x: 13, y: 14 });
    const d = placeHero(tie.state, { defId: O1, owner: 0, x: 14, y: 14 });
    decideBattle(tie.state, a, { kind: "hero", id: d.id }, 0);
    // (14, 14) is 200 from both.
    expect(tie.state.captives[0].townId).toBe(Math.min(tie.towns[1].id, tie.towns[2].id));
  });

  it("a hero beaten in a town's defence is held in that town, once it has changed its owner", () => {
    const { state, towns } = captivityWorld();
    const winner = placeHero(state, { defId: F1, owner: 1, x: 5, y: 4 });
    const loser = placeHero(state, { defId: O1, owner: 0, x: 4, y: 4 });
    towns[0].visitingHeroId = loser.id;
    const events = decideBattle(state, winner, { kind: "town", id: towns[0].id }, 0);
    expect(towns[0].owner).toBe(1);
    expect(towns[0].visitingHeroId).toBeNull();
    expect(state.captives.map((c) => [c.hero.id, c.holder, c.townId])).toEqual([[loser.id, 1, towns[0].id]]);
    const types = events.map((e) => e.type);
    expect(types.indexOf("heroCaptured")).toBeGreaterThan(types.indexOf("townCaptured"));
  });

  it("a garrison without a hero holds the attacker it beat, and its artifacts stay with it", () => {
    const { state, towns } = captivityWorld();
    towns[1].garrison = [{ creature: "militia", count: 50 }];
    towns[0].owner = 1;
    const loser = placeHero(state, { defId: O1, owner: 0, x: 25, y: 4 });
    loser.artifacts.equipped.head = "scholarCap";
    loser.artifacts.backpack = ["oakCudgel"];
    decideBattle(state, loser, { kind: "town", id: towns[1].id }, 1);
    expect(state.captives).toHaveLength(1);
    expect(state.captives[0]).toMatchObject({ holder: 1, townId: towns[1].id, capturedBy: null });
    expect(state.captives[0].hero.artifacts.equipped.head).toBe("scholarCap");
    expect(state.captives[0].hero.artifacts.backpack).toEqual(["oakCudgel"]);
  });

  it("level, skills, spells and the book stay, the army and the war machines are lost, the winning hero takes the artifacts", () => {
    const { state } = captivityWorld();
    state.day = 3;
    const winner = placeHero(state, { defId: F1, owner: 1, x: 20, y: 5 });
    const loser = placeHero(state, { defId: O1, owner: 0, x: 21, y: 5, level: 6 });
    loser.exp = 9000;
    loser.skills = [{ id: "wisdom", level: 2 }];
    loser.spells = ["magicArrow"];
    loser.mana = 7;
    loser.artifacts.equipped = { spellbook: "spellbook", head: "scholarCap", ballista: "ballista", ammoCart: "ammoCart", firstAidTent: "firstAidTent", catapult: "catapult" };
    loser.artifacts.backpack = ["oakCudgel"];
    loser.effects = [{ type: "morale", value: 1, mode: "add", duration: { kind: "untilEndOfWeek" }, source: { kind: "object", id: "idol" } }];
    loser.path = [{ x: 22, y: 5 }];
    loser.asleep = true;
    loser.levelUps = [{ level: 6, primary: "attack", skills: [] }];
    decideBattle(state, winner, { kind: "hero", id: loser.id }, 0);
    const [captive] = state.captives;
    expect(captive).toMatchObject({ capturedDay: 3, serviceDay: 17, escapeDay: 31, ransomAllowed: true, capturedBy: F1 });
    const { hero } = captive;
    expect([hero.owner, hero.level, hero.exp, hero.skills, hero.spells, hero.mana]).toEqual([0, 6, 9000, [{ id: "wisdom", level: 2 }], ["magicArrow"], 7]);
    expect(hero.artifacts.equipped).toEqual({ spellbook: "spellbook", catapult: "catapult" });
    expect(hero.artifacts.backpack).toEqual([]);
    expect([hero.army, hero.effects, hero.path, hero.asleep]).toEqual([[], [], [], undefined]);
    expect(hero.levelUps).toEqual([{ level: 6, primary: "attack", skills: [] }]);
    expect([...Object.values(winner.artifacts.equipped), ...winner.artifacts.backpack]).toEqual(expect.arrayContaining(["scholarCap", "oakCudgel"]));
  });

  it("after a defeat by neutrals the hero goes to the pool", () => {
    const { state, towns } = captivityWorld();
    const loser = placeHero(state, { defId: O1, owner: 0, x: 8, y: 8, level: 3 });
    const monster = addMonster(state, { x: 9, y: 8, creature: "militia", count: 99 });
    const events = decideBattle(state, loser, { kind: "monster", id: monster.id }, 1);
    expect(events).toContainEqual(expect.objectContaining({ type: "heroDefeated", heroId: loser.id, winnerPlayerId: null }));
    expect(state.captives).toEqual([]);
    expect(saved(state, O1)).toMatchObject({ level: 3, army: [{ creature: ORDER_FIRST, count: 1 }] });

    // The garrison of a town nobody owns is neutral too.
    towns[2].owner = null;
    towns[2].garrison = [{ creature: "militia", count: 99 }];
    const second = placeHero(state, { defId: O2, owner: 0, x: 5, y: 24 });
    decideBattle(state, second, { kind: "town", id: towns[2].id }, 1);
    expect(state.captives).toEqual([]);
    expect(heroPlaces(state, O2)).toEqual(["pool"]);
  });

  it("a winner without towns sends the hero to the pool", () => {
    const { state, towns } = captivityWorld();
    towns[1].owner = 2;
    const winner = placeHero(state, { defId: F1, owner: 1, x: 20, y: 5 });
    const loser = placeHero(state, { defId: O1, owner: 0, x: 21, y: 5, level: 4 });
    const events = decideBattle(state, winner, { kind: "hero", id: loser.id }, 0);
    expect(state.captives).toEqual([]);
    expect(events.map((e) => e.type)).not.toContain("heroCaptured");
    expect(saved(state, O1)).toMatchObject({ level: 4, army: [{ creature: ORDER_FIRST, count: 1 }] });
  });

  it("a battle lost by the limit of rounds or with nobody left alive counts as any defeat", () => {
    const { state } = captivityWorld();
    const attacker = placeHero(state, { defId: O1, owner: 0, x: 20, y: 5 });
    const defender = placeHero(state, { defId: F1, owner: 1, x: 21, y: 5 });
    decideBattle(state, attacker, { kind: "hero", id: defender.id }, 1, { alive: true });
    expect(heroPlaces(state, O1)).toEqual(["captives:1"]);
    expect(state.captives[0].hero.army).toEqual([]);

    const empty = captivityWorld();
    const a = placeHero(empty.state, { defId: O1, owner: 0, x: 20, y: 5, army: [] });
    const d = placeHero(empty.state, { defId: F1, owner: 1, x: 21, y: 5, army: [] });
    decideBattle(empty.state, a, { kind: "hero", id: d.id }, 1);
    expect(heroPlaces(empty.state, O1)).toEqual(["captives:1"]);
    expect(empty.state.heroes.map((h) => h.id)).toEqual([d.id]);
  });

  it("a hero that retreats or surrenders is not captured and takes place 1 of its tavern", () => {
    for (const exit of [{ kind: "retreat" } as const, { kind: "surrender", cost: 700 } as const]) {
      const { state } = captivityWorld();
      state.players[0].tavern = [O3, O4];
      const winner = placeHero(state, { defId: F1, owner: 1, x: 20, y: 5 });
      const loser = placeHero(state, { defId: O1, owner: 0, x: 21, y: 5 });
      decideBattle(state, winner, { kind: "hero", id: loser.id }, 0, { exit });
      expect(state.captives).toEqual([]);
      expect(state.players[0].tavern).toEqual([O1, O4]);
      expect(state.players[0].resources.gold).toBe(exit.kind === "retreat" ? 50_000 : 49_300);
      expect(saved(state, O1)?.army).toEqual(exit.kind === "retreat" ? [{ creature: ORDER_FIRST, count: 1 }] : [{ creature: "militia", count: 10 }]);
    }
  });
});

describe("captivity: outcomes", () => {
  it("ransom costs 1000 and 400 a level", () => {
    const { state, towns } = captivityWorld();
    const price = (level: number, defId: string) => ransomPrice(state, holdHero(state, { defId, owner: 0, town: towns[1], level }));
    expect([price(1, O1), price(5, O2), price(10, O3)]).toEqual([1400, 3000, 5000]);
  });

  it("ransomHero: the gold goes to the holder and the hero stands at the own town's gates", () => {
    const { state, towns } = captivityWorld();
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], level: 5 });
    hero.mana = 0;
    hero.mp = 0;
    state.players[0].resources.gold = 3000;
    const events = accepted(state, { type: "ransomHero", heroId: hero.id, townId: towns[0].id });
    expect(events).toContainEqual({ type: "heroRansomed", heroId: hero.id, owner: 0, holder: 1, townId: towns[0].id, price: 3000 });
    expect([state.players[0].resources.gold, state.players[1].resources.gold]).toEqual([0, 53_000]);
    expect(state.captives).toEqual([]);
    const back = state.heroes.find((h) => h.id === hero.id)!;
    expect(back).toMatchObject({ owner: 0, x: 4, y: 4, level: 5, army: [{ creature: ORDER_FIRST, count: 1 }] });
    expect(back.mana).toBe(maxMana(state, back));
    expect(back.mp).toBe(back.maxMp);
    expect(back.mp).toBeGreaterThan(0);
    expect(towns[0].visitingHeroId).toBe(hero.id);
    expect(heroPlaces(state, O2)).toEqual([`heroes:${hero.id}`]);
  });

  it("ransomHero is refused with its reason and changes nothing", () => {
    const { state, towns } = captivityWorld();
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], level: 5 });
    const cmd: CaptiveCommand = { type: "ransomHero", heroId: hero.id, townId: towns[0].id };
    // Not a captive, another player's captive, a foreign town, a town without a tavern.
    refused(state, { ...cmd, heroId: 9999 }, "invalid");
    refused(state, { ...cmd, heroId: holdHero(state, { defId: F1, owner: 1, town: towns[2] }).hero.id }, "invalid");
    refused(state, { ...cmd, townId: towns[1].id }, "invalid");
    towns[0].built = ["villageHall"];
    refused(state, cmd, "rule");
    towns[0].built = ["villageHall", "tavern"];

    state.captives[0].ransomAllowed = false;
    refused(state, cmd, "ransomForbidden");
    state.captives[0].ransomAllowed = true;

    const guest = placeHero(state, { defId: O3, owner: 0, x: 4, y: 4 });
    towns[0].visitingHeroId = guest.id;
    refused(state, cmd, "placeTaken");
    towns[0].visitingHeroId = null;
    guest.x = 10;

    const others = [O1, O4, ORDER_HEROES[4], ORDER_HEROES[5], ORDER_HEROES[6]].map((defId, i) => placeHero(state, { defId, owner: 0, x: 11 + i, y: 4 }));
    sendAway(state, placeHero(state, { defId: ORDER_HEROES[7], owner: 0, x: 11, y: 6 }), towns[0].id);
    const last = placeHero(state, { defId: F2, owner: 0, x: 12, y: 6 });
    expect(others).toHaveLength(5);
    refused(state, cmd, "heroLimit");
    state.heroes = state.heroes.filter((h) => h.id !== last.id);

    state.players[0].resources.gold = 2999;
    refused(state, cmd, "resources");
    state.players[0].resources.gold = 3000;
    // The holder's turn: the hero is not its own.
    state.currentPlayer = 1;
    refused(state, { ...cmd, townId: towns[1].id }, "invalid");
    state.currentPlayer = 0;
    expect(captiveRefusal(state, 0, { type: "ransomHero", heroId: hero.id, townId: towns[0].id })).toBeNull();
    accepted(state, cmd);
  });

  it("recruitCaptive: after 14 days the hero serves its holder for 2500 gold", () => {
    const { state, towns } = captivityWorld();
    state.currentPlayer = 1;
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], level: 3, day: 2 });
    state.players[1].resources.gold = 2500;
    const cmd: CaptiveCommand = { type: "recruitCaptive", heroId: hero.id };
    state.day = 15;
    refused(state, cmd, "tooEarly");
    state.day = 16;
    const events = accepted(state, cmd);
    expect(events).toContainEqual({ type: "captiveJoined", heroId: hero.id, owner: 1, formerOwner: 0, townId: towns[1].id });
    expect(state.players[1].resources.gold).toBe(0);
    expect(state.captives).toEqual([]);
    expect(state.heroes.find((h) => h.id === hero.id)).toMatchObject({ owner: 1, x: 24, y: 4, level: 3, army: [{ creature: ORDER_FIRST, count: 1 }] });
    expect(towns[1].visitingHeroId).toBe(hero.id);
  });

  it("a hero of another faction comes with that faction's creature", () => {
    const { state, towns } = captivityWorld();
    state.day = 14;
    const { hero } = holdHero(state, { defId: F1, owner: 1, town: towns[0], day: 0 });
    accepted(state, { type: "recruitCaptive", heroId: hero.id });
    expect(state.heroes.find((h) => h.id === hero.id)?.army).toEqual([{ creature: FOREST_FIRST, count: 1 }]);
  });

  it("recruitCaptive is refused with its reason and changes nothing; the town needs no tavern", () => {
    const { state, towns } = captivityWorld();
    state.currentPlayer = 1;
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], day: 0 });
    const cmd: CaptiveCommand = { type: "recruitCaptive", heroId: hero.id };
    refused(state, { ...cmd, heroId: 9999 }, "invalid");
    state.day = 14;
    const guest = placeHero(state, { defId: F1, owner: 1, x: 24, y: 4 });
    towns[1].visitingHeroId = guest.id;
    refused(state, cmd, "placeTaken");
    towns[1].visitingHeroId = null;
    guest.x = 10;
    const more = [1, 2, 3, 4, 5, 6, 7].map((i) => placeHero(state, { defId: FOREST_HEROES[i], owner: 1, x: 10 + i, y: 8 }));
    refused(state, cmd, "heroLimit");
    state.heroes = state.heroes.filter((h) => h.id !== more[0].id);
    state.players[1].resources.gold = 2499;
    refused(state, cmd, "resources");
    state.players[1].resources.gold = 2500;
    // The former owner may not take it.
    state.currentPlayer = 0;
    refused(state, cmd, "invalid");
    state.currentPlayer = 1;
    towns[1].built = ["villageHall"];
    accepted(state, cmd);
  });

  it("releaseCaptive: the hero is in its owner's tavern and the holder's heroes gain 1 morale until the end of the week, once a week", () => {
    const { state, towns } = captivityWorld();
    state.currentPlayer = 1;
    state.day = 8;
    state.players[0].tavern = [O3, O4];
    const onMap = placeHero(state, { defId: F1, owner: 1, x: 20, y: 8 });
    const garrison = placeHero(state, { defId: F2, owner: 1, x: 24, y: 4 });
    towns[1].garrisonHeroId = garrison.id;
    const foreign = placeHero(state, { defId: O4, owner: 0, x: 8, y: 8 });
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], level: 4 });
    const events = accepted(state, { type: "releaseCaptive", heroId: hero.id });
    expect(events).toContainEqual({ type: "captiveReleased", heroId: hero.id, defId: O2, owner: 0, holder: 1, cause: "released" });
    expect(state.players[0].tavern).toEqual([O2, O4]);
    expect(state.players[0].tavernMarks).toEqual([{ day: 8, free: false, turnOver: true }, null]);
    expect(saved(state, O2)).toMatchObject({ level: 4, owner: 0, army: [{ creature: ORDER_FIRST, count: 1 }] });
    const mercy = { type: "morale", value: 1, mode: "add", duration: { kind: "untilEndOfWeek" }, source: { kind: "captivity", id: "mercy" } };
    for (const h of [onMap, garrison]) expect(h.effects).toEqual([mercy]);
    expect(foreign.effects).toEqual([]);
    expect(state.players[1].mercyWeek).toBe(1);

    // A second one in the same week brings nothing more; the next week it does again.
    onMap.effects = [];
    accepted(state, { type: "releaseCaptive", heroId: holdHero(state, { defId: O1, owner: 0, town: towns[1] }).hero.id });
    expect(onMap.effects).toEqual([]);
    expect(garrison.effects).toEqual([mercy]);
    state.day = 13;
    startNewDay(state);
    expect(garrison.effects).toEqual([]);
    accepted(state, { type: "releaseCaptive", heroId: holdHero(state, { defId: O3, owner: 0, town: towns[1] }).hero.id });
    expect(onMap.effects).toEqual([mercy]);
    expect(state.players[1].mercyWeek).toBe(2);
    // Only the holder releases.
    refused(state, { type: "releaseCaptive", heroId: holdHero(state, { defId: F3, owner: 1, town: towns[2] }).hero.id }, "invalid");
    refused(state, { type: "releaseCaptive", heroId: 9999 }, "invalid");
  });

  it("setRansomAllowed: the holder forbids and allows the ransom of one captive", () => {
    const { state, towns } = captivityWorld();
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1] });
    const other = holdHero(state, { defId: O3, owner: 0, town: towns[1] });
    refused(state, { type: "setRansomAllowed", heroId: hero.id, allowed: false }, "invalid");
    state.currentPlayer = 1;
    expect(state.captives.map((c) => c.ransomAllowed)).toEqual([true, true]);
    accepted(state, { type: "setRansomAllowed", heroId: hero.id, allowed: false });
    expect(state.captives.map((c) => c.ransomAllowed)).toEqual([false, true]);
    state.currentPlayer = 0;
    refused(state, { type: "ransomHero", heroId: hero.id, townId: towns[0].id }, "ransomForbidden");
    accepted(state, { type: "ransomHero", heroId: other.hero.id, townId: towns[0].id });
    state.currentPlayer = 1;
    accepted(state, { type: "setRansomAllowed", heroId: hero.id, allowed: true });
    expect(state.captives.map((c) => c.ransomAllowed)).toEqual([true]);
    refused(state, { type: "setRansomAllowed", heroId: hero.id, allowed: "no" as unknown as boolean }, "invalid");
  });

  it("escape: on the 28th day, after the taverns' redraw, the hero is in its owner's tavern without a bonus for the holder", () => {
    const { state, towns } = captivityWorld();
    const guard = placeHero(state, { defId: F1, owner: 1, x: 20, y: 8 });
    const { hero } = holdHero(state, { defId: O2, owner: 0, town: towns[1], day: 0 });
    state.captives[0].serviceDay = 40;
    state.day = 26;
    startNewDay(state);
    expect(state.captives).toHaveLength(1);
    const events = startNewDay(state);
    expect(state.day).toBe(28);
    expect(events).toContainEqual({ type: "captiveEscaped", heroId: hero.id, defId: O2, owner: 0, holder: 1 });
    const types = events.map((e) => e.type);
    expect(types.indexOf("captiveEscaped")).toBeGreaterThan(types.lastIndexOf("tavernRefreshed"));
    expect(types.indexOf("captiveEscaped")).toBeLessThan(types.indexOf("income"));
    expect(state.captives).toEqual([]);
    expect(state.players[0].tavern[0]).toBe(O2);
    expect(state.players[0].tavernMarks[0]).toEqual({ day: 28, free: false, turnOver: false });
    expect(guard.effects).toEqual([]);
    expect(state.players[1].mercyWeek).toBeNull();
  });

  it("captiveReady comes at the day start that reaches the first day of service, right after the escapes", () => {
    const { state, towns } = captivityWorld();
    const ready = holdHero(state, { defId: O2, owner: 0, town: towns[1], day: 14 });
    holdHero(state, { defId: O1, owner: 0, town: towns[1], day: 0 });
    state.day = 26;
    expect(startNewDay(state).map((e) => e.type)).not.toContain("captiveReady");
    const events = startNewDay(state).filter((e) => e.type === "captiveReady" || e.type === "captiveEscaped");
    expect(events.map((e) => e.type)).toEqual(["captiveEscaped", "captiveReady"]);
    expect(events[1]).toEqual({ type: "captiveReady", heroId: ready.hero.id });
    expect(startNewDay(state).map((e) => e.type)).not.toContain("captiveReady");
  });
});

describe("captivity: edge cases", () => {
  it("two heroes freed on one day take places 1 and 2, a third waits in the pool with its skills", () => {
    const { state, towns } = captivityWorld();
    state.currentPlayer = 1;
    state.players[0].tavern = [ORDER_HEROES[4], ORDER_HEROES[5]];
    const held = [O1, O2, O3].map((defId, i) => holdHero(state, { defId, owner: 0, town: towns[1], level: 3 + i }).hero);
    held[2].skills = [{ id: "wisdom", level: 3 }];
    for (const hero of held) accepted(state, { type: "releaseCaptive", heroId: hero.id });
    expect(state.players[0].tavern).toEqual([O1, O2]);
    expect(saved(state, O3)).toMatchObject({ level: 5, skills: [{ id: "wisdom", level: 3 }] });
    // It is offered to its own player only.
    expect(tavernCandidates(state, 0).map((c) => c.defId)).toContain(O3);
    expect(tavernCandidates(state, 1).map((c) => c.defId)).not.toContain(O3);
    // The next day the places are open again.
    state.day += 1;
    freed(state, O4, 0, towns[1]);
    expect(state.players[0].tavern).toEqual([O4, O2]);
    expect(saved(state, O1)).toMatchObject({ level: 3 });
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("a hero that left a battle takes place 1; a protected hero moves to place 2, or waits in the pool when that is protected too", () => {
    const { state, towns } = captivityWorld();
    state.players[0].tavern = [O4, ORDER_HEROES[4]];
    freed(state, O1, 0, towns[1]);
    const mark = state.players[0].tavernMarks[0];
    expect(mark).not.toBeNull();
    expect([placeProtected(state, state.players[0], 0), placeProtected(state, state.players[0], 1)]).toEqual([true, false]);
    const left = (defId: string) => {
      const hero = placeHero(state, { defId, owner: 0, x: 8, y: 8 });
      state.heroes = state.heroes.filter((h) => h.id !== hero.id);
      returnToTavern(state, 0, hero, "left");
    };
    left(O2);
    expect(state.players[0].tavern).toEqual([O2, O1]);
    expect(state.players[0].tavernMarks[1]).toEqual(mark);
    left(O3);
    expect(state.players[0].tavern).toEqual([O3, O1]);
    expect(saved(state, O2)).toBeDefined();
    // An ordinary candidate just makes room.
    state.day += 1;
    left(ORDER_HEROES[5]);
    expect(state.players[0].tavern).toEqual([ORDER_HEROES[5], O1]);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("a free hire is protected, costs nothing, and pays 2500 gold when a hero that left a battle pushes it out", () => {
    const { state, towns } = captivityWorld();
    const me = state.players[0];
    me.tavern = [O1, O2];
    me.tavernMarks = [
      { day: 0, free: true, turnOver: false },
      { day: 0, free: true, turnOver: false },
    ];
    state.day = 3;
    freed(state, O3, 0, towns[1]);
    expect(me.tavern).toEqual([O1, O2]);
    expect(heroPlaces(state, O3)).toEqual(["pool"]);
    const hero = placeHero(state, { defId: O4, owner: 0, x: 8, y: 8 });
    state.heroes = [];
    returnToTavern(state, 0, hero, "left");
    expect(me.tavern).toEqual([O4, O2]);
    expect(me.resources.gold).toBe(52_500);
    expect(heroPlaces(state, O1)).toEqual(["pool"]);
    expect(hireHero(state, { townId: towns[0].id, slot: 1 }).ok).toBe(true);
    expect(me.resources.gold).toBe(52_500);
    expect(me.tavernMarks[1]).toBeNull();
  });

  it("a returned hero is hired at the ordinary price and leaves no mark", () => {
    const { state, towns } = captivityWorld();
    const hero = freed(state, O1, 0, towns[1]);
    expect(hireHero(state, { townId: towns[0].id, slot: 0 }).ok).toBe(true);
    expect(state.players[0].resources.gold).toBe(47_500);
    expect(state.heroes.map((h) => h.id)).toEqual([hero.id]);
    expect(state.players[0].tavernMarks).toEqual([null, null]);
  });

  it("a hero that returned on the last day of a week after its player's turn keeps its place through the week start and is protected that day", () => {
    const { state, towns } = captivityWorld();
    const me = state.players[0];
    state.day = 6;
    state.currentPlayer = 1;
    freed(state, O1, 0, towns[1]);
    expect(me.tavernMarks[0]).toEqual({ day: 6, free: false, turnOver: true });
    state.currentPlayer = 2;
    endTurn(state);
    expect(state.day).toBe(7);
    expect(me.tavern[0]).toBe(O1);
    expect(me.tavern[1]).not.toBeNull();
    expect(placeProtected(state, me, 0)).toBe(true);
    startNewDay(state);
    expect(placeProtected(state, me, 0)).toBe(false);
    while (state.day < 14) startNewDay(state);
    expect(me.tavernMarks).toEqual([null, null]);
  });

  it("a hero that returned before or in its player's turn of the last day gives its place to the week's redraw", () => {
    for (const [day, current] of [[6, 0], [5, 1]] as const) {
      const { state, towns } = captivityWorld();
      state.day = day;
      state.currentPlayer = current;
      freed(state, O1, 0, towns[1]);
      while (state.day < 7) startNewDay(state);
      expect(state.players[0].tavernMarks).toEqual([null, null]);
      expect(placeProtected(state, state.players[0], 0)).toBe(false);
    }
  });

  it("a town taken by the former owner frees its captives to the owner's tavern, by battle and by walking in", () => {
    for (const how of ["battle", "walk"] as const) {
      const { state, towns } = captivityWorld();
      state.currentPlayer = 0;
      const second = holdHero(state, { defId: O2, owner: 0, town: towns[1] }).hero;
      const first = holdHero(state, { defId: O3, owner: 0, town: towns[1] }).hero;
      // The order is by hero id, not by the order of the list.
      state.captives.reverse();
      const hero = placeHero(state, { defId: O1, owner: 0, x: 23, y: 4 });
      if (how === "battle") {
        towns[1].garrison = [{ creature: "militia", count: 1 }];
        const events = decideBattle(state, hero, { kind: "town", id: towns[1].id }, 0);
        expect(events).toContainEqual({ type: "captiveReleased", heroId: second.id, defId: O2, owner: 0, holder: 1, cause: "townRetaken" });
      } else {
        hero.x = 24;
        const events = visitObject(state, hero, towns[1]);
        expect(events.filter((e) => e.type === "captiveReleased")).toHaveLength(2);
      }
      expect(towns[1].owner).toBe(0);
      expect(state.captives).toEqual([]);
      expect(second.id).toBeLessThan(first.id);
      expect(state.players[0].tavern).toEqual([O2, O3]);
    }
  });

  it("a town taken by a third player passes its captives on: service anew, escape as before, ransom allowed again", () => {
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: O2, owner: 0, town: towns[1], day: 2 });
    captive.ransomAllowed = false;
    captive.capturedBy = F1;
    state.day = 10;
    const taker = placeHero(state, { defId: F2, owner: 2, x: 24, y: 4 });
    const events = visitObject(state, taker, towns[1]);
    expect(events).toContainEqual({ type: "heroCaptured", heroId: captive.hero.id, defId: O2, owner: 0, holder: 2, townId: towns[1].id, cause: "townTaken" });
    expect(state.captives).toHaveLength(1);
    expect(state.captives[0]).toMatchObject({ holder: 2, townId: towns[1].id, capturedDay: 2, serviceDay: 24, escapeDay: 30, ransomAllowed: true, capturedBy: F1 });
    expect(state.captives[0].hero.owner).toBe(0);
  });

  it("an eliminated former owner: its captives may serve at once, also a later holder, and go to the pool as novices", () => {
    const { state, towns } = captivityWorld();
    state.day = 5;
    const { hero } = holdHero(state, { defId: F1, owner: 1, town: towns[0], level: 6, day: 5 });
    const other = holdHero(state, { defId: F2, owner: 1, town: towns[0], day: 5 }).hero;
    const third = holdHero(state, { defId: F3, owner: 1, town: towns[0], day: 5 }).hero;
    const events = eliminated(state, 1);
    expect(state.players[1].eliminated).toBe(true);
    expect(state.captives.map((c) => c.serviceDay)).toEqual([5, 5, 5]);
    expect(events.filter((e) => e.type === "captiveReady").map((e) => e.type === "captiveReady" && e.heroId)).toEqual([hero.id, other.id, third.id]);
    // Released: a novice, in no tavern of the eliminated player.
    accepted(state, { type: "releaseCaptive", heroId: hero.id });
    expect(state.heroPool.filter((e) => e.defId === F1)).toEqual([{ defId: F1 }]);
    expect(state.players[1].tavern).toEqual([null, null]);
    // Taken with its town by the third player: at once as well.
    state.day = 9;
    const taker = placeHero(state, { defId: F4, owner: 2, x: 4, y: 4 });
    visitObject(state, taker, towns[0]);
    expect(state.captives.map((c) => [c.holder, c.serviceDay])).toEqual([
      [2, 9],
      [2, 9],
    ]);
    // Escaped: a novice as well.
    state.captives[0].escapeDay = 10;
    startNewDay(state);
    expect(state.heroPool.filter((e) => e.defId === F2)).toEqual([{ defId: F2 }]);
  });

  it("a holder that leaves the game with towns: the captives go to living owners' taverns, the others to the pool as novices", () => {
    const { state, towns } = captivityWorld();
    const mine = holdHero(state, { defId: O2, owner: 0, town: towns[1], level: 4 }).hero;
    holdHero(state, { defId: F2, owner: 2, town: towns[1], level: 4 });
    state.players[2].eliminated = true;
    state.players.push({ ...structuredClone(state.players[0]), id: 3, color: "orange", isHuman: false });
    state.session.turnOrder = [0, 1, 2, 3];
    placeHero(state, { defId: F4, owner: 3, x: 12, y: 12 });
    const events = eliminated(state, 1);
    expect(state.session.phase).toBe("playing");
    expect(events).toContainEqual({ type: "captiveReleased", heroId: mine.id, defId: O2, owner: 0, holder: 1, cause: "holderEliminated" });
    expect(state.captives).toEqual([]);
    expect(state.players[0].tavern[0]).toBe(O2);
    expect(saved(state, O2)).toMatchObject({ level: 4 });
    expect(state.heroPool.filter((e) => e.defId === F2)).toEqual([{ defId: F2 }]);
  });

  it("an eliminated player's saved and absent heroes become novices and its tavern stays empty", () => {
    const { state, towns } = captivityWorld();
    freed(state, F1, 1, towns[0]);
    state.players[1].tavern[1] = F3;
    state.players[1].tavernMarks[1] = { day: 0, free: true, turnOver: false };
    sendAway(state, placeHero(state, { defId: F2, owner: 1, x: 8, y: 8, level: 5 }), towns[1].id);
    expect(tavernCandidates(state, 0).map((c) => c.defId)).not.toContain(F1);
    eliminated(state, 1);
    expect(state.absences).toEqual([]);
    expect(state.heroPool.filter((e) => e.defId === F1 || e.defId === F2)).toEqual([{ defId: F1 }, { defId: F2 }]);
    expect([state.players[1].tavern, state.players[1].tavernMarks]).toEqual([
      [null, null],
      [null, null],
    ]);
    const offered = tavernCandidates(state, 0).map((c) => c.defId);
    for (const defId of [F1, F2, F3]) expect(offered).toContain(defId);
    state.day = 6;
    expect(startNewDay(state)).not.toContainEqual({ type: "tavernRefreshed", playerId: 1 });
    expect(state.players[1].tavern).toEqual([null, null]);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("a holder that loses its last town by conquest has no captives left", () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: O2, owner: 0, town: towns[1] });
    const taker = placeHero(state, { defId: F2, owner: 2, x: 24, y: 4 });
    visitObject(state, taker, towns[1]);
    const events = checkSession(state);
    expect(state.players[1].eliminated).toBe(true);
    expect(events.map((e) => e.type)).toEqual(["playerDefeated"]);
    expect(state.captives.map((c) => c.holder)).toEqual([2]);
  });
});
