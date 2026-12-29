// Errands: the board, sending a hero and its return. What the return brings is in errandOutcomes.test.ts, the table in
// content/errands.test.ts. Expected values come from the brief. brief: docs/mechanics/errands.md
import { describe, expect, it } from "vitest";
import type { ArmySlot, ErrandOffer, GameState, Hero, TownObject } from "../core";
import { heroMovementPoints } from "../hero";
import { startNewDay } from "../adventure";
import { generateGame } from "../mapgen";
import { checkSession, endTurn } from "../session";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, comeBack, gameOptions, heroPlaces, misplacedHeroes, placeHero, returnOf, sendAway } from "../testing";
import { errandRefusal, errandsDayStart, heroesOnMap, refreshErrands, sendOnErrand, swapTownHeroes, townDefenders } from ".";

const [O1, O2, O3] = ORDER_HEROES;
const [F1] = FOREST_HEROES;
/** The twelve errands of the table; the last two are chains of three steps. */
const SINGLES = ["escortCaravan", "drillRecruits", "clearRoad", "tendVillage", "trackBeast", "oldArchive", "borderTalks", "sunkenShrine", "veteransOath", "wanderingSword"];
const CHAINS = ["darkLighthouse", "crownDebtor"];
/** Eight different creatures: one more than an army holds. */
const KINDS = ["slinger", "shieldbearer", "wolfhound", "crossbowman", "standardBearer", "hornetSwarm", "falconer", "boar"];

const stacks = (kinds: string[], count = 1): ArmySlot[] => kinds.map((creature) => ({ creature, count }));
const offered = (state: GameState, playerId = 0): (string | undefined)[] => state.players[playerId].errands.map((o) => o?.errand);
const send = (state: GameState, hero: Hero, town: TownObject, slot = 0) => sendOnErrand(state, state.currentPlayer, { type: "sendOnErrand", heroId: hero.id, townId: town.id, slot });

/** Three players with a tavern town each (captivityWorld) and a hero of player 0 at the gates of the first town, 7 militia in its army. */
function atGates(level = 1): { state: GameState; towns: [TownObject, TownObject, TownObject]; hero: Hero } {
  const { state, towns } = captivityWorld();
  const hero = placeHero(state, { defId: O1, owner: 0, x: towns[0].x, y: towns[0].y, level, army: [{ creature: "militia", count: 7 }] });
  towns[0].visitingHeroId = hero.id;
  return { state, towns, hero };
}

/** The hero of player 0 leads the garrison of the first town. */
function inGarrison(state: GameState, town: TownObject, defId: string, army = stacks(["archer"], 4)): Hero {
  const hero = placeHero(state, { defId, owner: 0, x: town.x, y: town.y, army });
  town.garrisonHeroId = hero.id;
  return hero;
}

describe("errand board", () => {
  it("a new game starts with three distinct offers for every player, at most one a step of a chain", () => {
    let chains = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const state = generateGame(gameOptions(seed));
      for (const player of state.players) {
        expect(player.errands).toHaveLength(3);
        const ids = offered(state, player.id) as string[];
        expect(new Set(ids).size).toBe(3);
        for (const id of ids) expect([...SINGLES, ...CHAINS]).toContain(id);
        const steps = player.errands.filter((o) => o!.step !== null);
        expect(steps.length).toBeLessThanOrEqual(1);
        for (const o of steps) expect(o!.step).toBe(0);
        chains += steps.length;
        expect([player.errandChain, player.errandChainsDone]).toEqual([null, []]);
      }
    }
    expect(chains).toBeGreaterThan(0);
  });

  it("the same seed gives the same boards", () => {
    expect(generateGame(gameOptions(3))).toEqual(generateGame(gameOptions(3)));
    expect(new Set([1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify(generateGame(gameOptions(seed)).players[0].errands))).size).toBeGreaterThan(1);
  });

  it("every errand is drawn with equal weight", () => {
    const { state } = captivityWorld();
    const first = new Map<string, number>();
    const draws = 6000;
    for (let i = 0; i < draws; i++) {
      refreshErrands(state, 0);
      const id = offered(state)[0]!;
      first.set(id, (first.get(id) ?? 0) + 1);
    }
    for (const id of [...SINGLES, ...CHAINS]) expect(Math.abs((first.get(id) ?? 0) / draws - 1 / 12), id).toBeLessThan(0.015);
  });

  it("every week start draws the boards anew, players in order, and none for a player out of the game", () => {
    const { state } = captivityWorld();
    state.players[1].eliminated = true;
    state.day = 5;
    expect(startNewDay(state).some((e) => e.type === "errandsRefreshed")).toBe(false);
    expect(state.players.map((p) => p.errands)).toEqual([[], [], []]);
    const events = startNewDay(state);
    expect(state.day).toBe(7);
    expect(events.filter((e) => e.type === "errandsRefreshed")).toEqual([
      { type: "errandsRefreshed", playerId: 0 },
      { type: "errandsRefreshed", playerId: 2 },
    ]);
    expect(state.players.map((p) => p.errands.length)).toEqual([3, 0, 3]);
  });

  it("a taken offer leaves its place empty until the week start, and a refresh does not touch the hero under way", () => {
    const { state, towns, hero } = atGates();
    state.day = 5;
    state.players[0].errands = [
      { errand: "oldArchive", step: null },
      { errand: "clearRoad", step: null },
      { errand: "tendVillage", step: null },
    ];
    expect(send(state, hero, towns[0], 1)).toMatchObject({ ok: true });
    expect(offered(state)).toEqual(["oldArchive", undefined, "tendVillage"]);
    expect(state.players[0].errands[1]).toBeNull();
    startNewDay(state);
    expect(offered(state)).toEqual(["oldArchive", undefined, "tendVillage"]);
    const away = JSON.stringify(state.absences);
    refreshErrands(state, 0);
    expect(JSON.stringify(state.absences)).toBe(away);
    expect(state.players[0].errands.every((o) => o !== null)).toBe(true);
  });

  it("an errand under way is not offered again, to its own player only", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "borderTalks");
    const seen = [new Set<string>(), new Set<string>()];
    for (let i = 0; i < 300; i++) {
      for (const player of [0, 1]) {
        refreshErrands(state, player);
        for (const id of offered(state, player)) seen[player].add(id!);
      }
    }
    expect(seen[0].has("borderTalks")).toBe(false);
    expect(seen[0].size).toBe(11);
    expect(seen[1].size).toBe(12);
  });

  it("a chain becomes active when a hero is sent on its first step; while the step is under way no chain is offered", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "darkLighthouse", 0);
    expect(state.players[0].errandChain).toEqual({ errand: "darkLighthouse", step: 0 });
    for (let i = 0; i < 200; i++) {
      refreshErrands(state, 0);
      for (const o of state.players[0].errands) expect(SINGLES).toContain(o!.errand);
    }
  });

  it("the next step of the active chain takes the first place at every refresh, alone of all chains", () => {
    const { state } = captivityWorld();
    state.players[0].errandChain = { errand: "crownDebtor", step: 1 };
    for (let i = 0; i < 200; i++) {
      refreshErrands(state, 0);
      const [first, ...rest] = state.players[0].errands as ErrandOffer[];
      expect(first).toEqual({ errand: "crownDebtor", step: 1 });
      for (const o of rest) expect(SINGLES).toContain(o.errand);
      expect(rest[0].errand).not.toBe(rest[1].errand);
    }
  });

  it("a step that succeeds during the week puts the next one in the first empty place at once", () => {
    const { state, towns, hero } = atGates();
    const player = state.players[0];
    player.errands = [null, { errand: "clearRoad", step: null }, null];
    sendAway(state, hero, towns[0], "darkLighthouse", 0);
    const events = comeBack(state, hero.id, "success");
    expect(state.day).toBe(2);
    expect(player.errandChain).toEqual({ errand: "darkLighthouse", step: 1 });
    expect(player.errands).toEqual([{ errand: "darkLighthouse", step: 1 }, { errand: "clearRoad", step: null }, null]);
    expect(events.filter((e) => e.type === "errandsRefreshed")).toEqual([{ type: "errandsRefreshed", playerId: 0 }]);
  });

  it("with no empty place the next step waits for the week start", () => {
    const { state, towns, hero } = atGates();
    const player = state.players[0];
    sendAway(state, hero, towns[0], "darkLighthouse", 0);
    player.errands = ["clearRoad", "tendVillage", "oldArchive"].map((errand) => ({ errand, step: null }));
    comeBack(state, hero.id, "success");
    expect(offered(state)).toEqual(["clearRoad", "tendVillage", "oldArchive"]);
    refreshErrands(state, 0);
    expect(player.errands[0]).toEqual({ errand: "darkLighthouse", step: 1 });
  });

  it("a failed step stays the next one and comes back at the week start", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "crownDebtor", 1);
    comeBack(state, hero.id, "nothing");
    expect(state.players[0].errandChain).toEqual({ errand: "crownDebtor", step: 1 });
    expect(offered(state)).toEqual([undefined]);
    refreshErrands(state, 0);
    expect(state.players[0].errands[0]).toEqual({ errand: "crownDebtor", step: 1 });
  });

  it("the last step ends the chain for the whole game: only the other chain is offered then", () => {
    const { state, towns, hero } = atGates();
    const player = state.players[0];
    sendAway(state, hero, towns[0], "darkLighthouse", 2);
    comeBack(state, hero.id, "success");
    expect([player.errandChain, player.errandChainsDone]).toEqual([null, ["darkLighthouse"]]);
    const chains = new Set<string>();
    for (let i = 0; i < 200; i++) {
      refreshErrands(state, 0);
      for (const o of player.errands) if (o!.step !== null) chains.add(`${o!.errand}:${o!.step}`);
    }
    expect([...chains]).toEqual(["crownDebtor:0"]);
    player.errandChainsDone.push("crownDebtor");
    for (let i = 0; i < 200; i++) {
      refreshErrands(state, 0);
      for (const o of player.errands) expect(o!.step).toBeNull();
    }
  });
});

describe("sending on an errand", () => {
  it("the visiting hero leaves the map with its army and artifacts until the day of return", () => {
    const { state, towns, hero } = atGates();
    hero.artifacts.backpack.push("oakCudgel");
    hero.path = [{ x: 5, y: 5 }];
    hero.asleep = true;
    state.day = 3;
    state.players[0].errands = [null, { errand: "borderTalks", step: null }, null];
    const r = send(state, hero, towns[0], 1);
    expect(r).toEqual({ ok: true, events: [{ type: "heroSentOnErrand", heroId: hero.id, owner: 0, townId: towns[0].id, errand: "borderTalks", step: null, returnDay: 7 }] });
    expect(state.heroes).toEqual([]);
    expect(towns[0].visitingHeroId).toBeNull();
    expect(state.absences).toHaveLength(1);
    const [away] = state.absences;
    expect(away).toMatchObject({ owner: 0, errand: "borderTalks", step: null, townId: towns[0].id, returnDay: 7 });
    expect(away.hero).toMatchObject({ id: hero.id, army: [{ creature: "militia", count: 7 }], path: [] });
    expect(away.hero.artifacts.backpack).toEqual(["oakCudgel"]);
    expect("asleep" in away.hero).toBe(false);
    expect(heroPlaces(state, O1)).toEqual(["absences:0"]);
  });

  it("a garrison hero may go although another hero stands at the gates, and does not defend the town", () => {
    const { state, towns, hero } = atGates();
    const inside = inGarrison(state, towns[0], O2);
    sendAway(state, inside, towns[0], "clearRoad");
    expect([towns[0].garrisonHeroId, towns[0].visitingHeroId, towns[0].garrison]).toEqual([null, hero.id, []]);
    sendAway(state, hero, towns[0], "tendVillage");
    expect(townDefenders(state, towns[0].id)).toEqual({ heroId: null, army: [] });
    expect(state.absences.map((a) => a.hero.id)).toEqual([inside.id, hero.id]);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  /** Each refusal of the rule: what is changed in the state of atGates, and the command's fields that differ. */
  const REFUSED: [string, string, (w: ReturnType<typeof atGates>) => Partial<{ heroId: number; townId: number; slot: number }> | void][] = [
    ["a hero that does not exist", "invalid", () => ({ heroId: 9999 })],
    ["another player's hero", "invalid", ({ state, towns }) => {
      const theirs = placeHero(state, { defId: F1, owner: 1, x: towns[1].x, y: towns[1].y });
      towns[1].visitingHeroId = theirs.id;
      return { heroId: theirs.id, townId: towns[1].id };
    }],
    ["another player's town", "invalid", ({ towns }) => ({ townId: towns[1].id })],
    ["a town that does not exist", "invalid", () => ({ townId: 9999 })],
    ["a place below the board", "invalid", () => ({ slot: -1 })],
    ["a place beyond the board", "invalid", () => ({ slot: 3 })],
    ["a place that is no whole number", "invalid", () => ({ slot: 0.5 })],
    ["an empty place", "rule", () => ({ slot: 2 })],
    ["a town without a tavern", "rule", ({ towns }) => {
      towns[0].built = ["villageHall"];
    }],
    ["a hero on the map beside the town", "rule", ({ towns, hero }) => {
      towns[0].visitingHeroId = null;
      hero.x += 1;
    }],
    ["a hero in another own town", "rule", ({ state, towns, hero }) => {
      towns[1].owner = 0;
      Object.assign(hero, { x: towns[1].x, y: towns[1].y });
      towns[0].visitingHeroId = null;
      towns[1].visitingHeroId = hero.id;
      expect(state.heroes).toHaveLength(1);
    }],
    ["a pending level-up", "pendingChoice", ({ hero }) => {
      hero.levelUps = [{ level: 2, primary: "attack", skills: [] }];
    }],
    ["a pending visit", "pendingChoice", ({ hero }) => {
      hero.pendingVisit = { objectId: 1, options: 2, declinable: true };
    }],
    ["a wounded hero", "wounded", ({ hero }) => {
      hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 1 }, source: { kind: "errand", id: "wound" } }];
    }],
    ["a garrison hero when the player already has 8 heroes, absent ones counted", "heroLimit", ({ state, towns }) => {
      for (let i = 0; i < 6; i++) placeHero(state, { defId: FOREST_HEROES[i], owner: 0, x: 8 + i, y: 10 });
      const inside = inGarrison(state, towns[0], O2);
      const gone = placeHero(state, { defId: O3, owner: 0, x: 9, y: 12 });
      state.heroes = state.heroes.filter((h) => h !== gone);
      state.absences = [{ hero: gone, owner: 0, errand: "trackBeast", step: null, townId: towns[0].id, returnDay: 3 }];
      expect(heroesOnMap(state, 0)).toBe(8);
      return { heroId: inside.id };
    }],
  ];
  for (const [what, reason, change] of REFUSED) {
    it(`is refused for ${what} (${reason}) and changes nothing`, () => {
      const world = atGates();
      const { state, towns, hero } = world;
      state.players[0].errands = [{ errand: "clearRoad", step: null }, { errand: "tendVillage", step: null }, null];
      const cmd = { type: "sendOnErrand" as const, heroId: hero.id, townId: towns[0].id, slot: 0, ...change(world) };
      const before = JSON.stringify(state);
      expect(errandRefusal(state, 0, cmd)).toBe(reason);
      expect(sendOnErrand(state, 0, cmd)).toEqual({ ok: false, reason });
      expect(JSON.stringify(state)).toBe(before);
    });
  }

  it("the eighth hero at the gates may go, and errandRefusal says so without changing anything", () => {
    const { state, towns, hero } = atGates();
    for (let i = 0; i < 7; i++) placeHero(state, { defId: FOREST_HEROES[i], owner: 0, x: 8 + i, y: 10 });
    state.players[0].errands = [{ errand: "clearRoad", step: null }];
    const before = JSON.stringify(state);
    expect(errandRefusal(state, 0, { type: "sendOnErrand", heroId: hero.id, townId: towns[0].id, slot: 0 })).toBeNull();
    expect(JSON.stringify(state)).toBe(before);
    expect(send(state, hero, towns[0])).toMatchObject({ ok: true });
    expect(heroesOnMap(state, 0)).toBe(8);
  });

  it("a player without a town whose only hero is away: the countdown runs meanwhile, and the hero's return to no town ends the game for it at once", () => {
    const { state, towns, hero } = atGates();
    placeHero(state, { defId: F1, owner: 1, x: 20, y: 20 });
    sendAway(state, hero, towns[0], "wanderingSword");
    const { returnDay } = state.absences[0];
    expect(returnDay).toBe(5);
    towns[0].owner = 1;
    checkSession(state);
    expect(state.players[0]).toMatchObject({ eliminated: false, daysWithoutTown: 0 });
    /** Every player ends its turn; what the day start and the rules of the session after it told. */
    const day = () => state.session.turnOrder.filter((id) => !state.players[id].eliminated).flatMap(() => {
      const r = endTurn(state);
      return r.ok ? [...r.events, ...checkSession(state)] : [];
    });
    for (let d = 1; d < returnDay; d++) {
      expect(day()).toContainEqual({ type: "townlessWarning", playerId: 0, daysLeft: 7 - d });
      expect([state.day, state.players[0].daysWithoutTown, state.players[0].eliminated, state.absences.length]).toEqual([d, d, false, 1]);
    }
    const events = day();
    expect(state.day).toBe(returnDay);
    expect(returnOf(events, hero.id)).toMatchObject({ townId: null, outcome: "noTown" });
    // Two days before the countdown would have ended.
    expect(events).toContainEqual({ type: "playerDefeated", playerId: 0 });
    expect(state.players[0]).toMatchObject({ eliminated: true, daysWithoutTown: null });
    expect([state.heroes.map((h) => h.owner), state.absences]).toEqual([[1], []]);
    expect(misplacedHeroes(state)).toEqual([]);
  });
});

describe("the return from an errand", () => {
  it("comes at the start of the day of return, not before: at the gates, with a new day's points", () => {
    const { state, towns, hero } = atGates();
    hero.mp = 0;
    hero.mana = 0;
    state.day = 1;
    sendAway(state, hero, towns[0], "trackBeast");
    for (const day of [2, 3]) {
      expect(returnOf(startNewDay(state), hero.id)).toBeUndefined();
      expect(state.day).toBe(day);
      expect(state.heroes).toEqual([]);
    }
    const events = comeBack(state, hero.id, "nothing");
    expect(state.day).toBe(4);
    expect(returnOf(events, hero.id)).toEqual({ type: "heroReturned", heroId: hero.id, defId: O1, owner: 0, townId: towns[0].id, errand: "trackBeast", step: null, outcome: "nothing", reward: [] });
    const [back] = state.heroes;
    expect(back).toMatchObject({ id: hero.id, owner: 0, x: 4, y: 4, path: [], army: [{ creature: "militia", count: 7 }] });
    expect([towns[0].visitingHeroId, towns[0].garrisonHeroId, state.absences]).toEqual([hero.id, null, []]);
    // Militia of speed 4 walk 1560 points a day; a spell point comes back with the day.
    expect([back.mp, back.maxMp]).toEqual([1560, 1560]);
    expect(heroMovementPoints(state, back)).toBe(1560);
    expect(back.mana).toBe(1);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("the gates taken: into the garrison, whose stacks join the hero's army", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    const guest = placeHero(state, { defId: O2, owner: 0, x: 4, y: 4 });
    towns[0].visitingHeroId = guest.id;
    towns[0].garrison = [{ creature: "archer", count: 3 }, { creature: "militia", count: 5 }];
    comeBack(state, hero.id, "nothing");
    expect([towns[0].visitingHeroId, towns[0].garrisonHeroId, towns[0].garrison]).toEqual([guest.id, hero.id, []]);
    expect(state.heroes.find((h) => h.id === hero.id)!.army).toEqual([{ creature: "militia", count: 12 }, { creature: "archer", count: 3 }]);
    // The hero inside may change places with the one at the gates, as any garrison hero.
    expect(swapTownHeroes(state, { townId: towns[0].id })).toMatchObject({ ok: true });
  });

  it("a hero on the map standing at the gates takes them as well", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    placeHero(state, { defId: O2, owner: 0, x: 4, y: 4 });
    comeBack(state, hero.id, "nothing");
    expect([towns[0].visitingHeroId, towns[0].garrisonHeroId]).toEqual([null, hero.id]);
  });

  it("both places taken: the hero waits, nothing is rolled, and it tries again the next day", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    const guest = placeHero(state, { defId: O2, owner: 0, x: 4, y: 4 });
    towns[0].visitingHeroId = guest.id;
    inGarrison(state, towns[0], O3);
    startNewDay(state);
    const rng = state.rngState;
    for (let day = 2; day <= 4; day++) {
      expect(returnOf(startNewDay(state), hero.id)).toBeUndefined();
      expect(state.rngState).toBe(rng);
      expect(state.absences).toMatchObject([{ returnDay: 2, townId: towns[0].id }]);
      expect(heroPlaces(state, O1)).toEqual(["absences:0"]);
    }
    // The gates are free again: the hero is back the next morning.
    guest.x = 6;
    towns[0].visitingHeroId = null;
    const back = returnOf(startNewDay(state), hero.id);
    expect(state.day).toBe(5);
    expect(back).toMatchObject({ townId: towns[0].id });
    expect(towns[0].visitingHeroId).toBe(hero.id);
  });

  it("the garrison's stacks do not fit the army: the hero is back at once, the rest stays and the event names the number", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    towns[0].visitingHeroId = placeHero(state, { defId: O2, owner: 0, x: 4, y: 4 }).id;
    const garrison = stacks(KINDS.slice(0, 7));
    towns[0].garrison = structuredClone(garrison);
    const own = hero.army.length;
    const total = (army: ArmySlot[]) => army.reduce((sum, s) => sum + s.count, 0);
    const before = total(hero.army) + total(garrison);
    const back = comeBack(state, hero.id, "nothing").find((e) => e.type === "heroReturned");
    expect(towns[0].garrisonHeroId).toBe(hero.id);
    const now = state.heroes.find((h) => h.id === hero.id)!;
    expect([now.army.length, towns[0].garrison.length > 0, own > 0]).toEqual([7, true, true]);
    expect(back).toMatchObject({ stayed: total(towns[0].garrison) });
    expect(total(now.army) + total(towns[0].garrison)).toBe(before);
  });

  it("the town of departure lost: the nearest own town in a straight line, the smaller id on a tie", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    towns[0].owner = 2;
    towns[1].owner = 0;
    towns[2].owner = 0;
    expect(towns[1].id).toBeLessThan(towns[2].id);
    // (24, 4) and (4, 24) are equally far from (4, 4).
    const tie = JSON.parse(JSON.stringify(state)) as GameState;
    expect(returnOf(comeBack(tie, hero.id, "nothing"), hero.id)).toMatchObject({ townId: towns[1].id });
    towns[2].y = 23;
    expect(returnOf(comeBack(state, hero.id, "nothing"), hero.id)).toMatchObject({ townId: towns[2].id });
    expect(state.heroes.find((h) => h.id === hero.id)).toMatchObject({ x: 4, y: 23 });
  });

  it("no own town: the hero goes to the pool with its skills and army, nothing is rolled and no tavern place is touched", () => {
    const { state, towns, hero } = atGates(6);
    hero.skills = [{ id: "airMagic", level: 2 }];
    hero.ranks = ["wallCommander"];
    state.players[0].tavern = [O2, O3];
    sendAway(state, hero, towns[0], "darkLighthouse", 1);
    towns[0].owner = 2;
    startNewDay(state);
    startNewDay(state);
    const { rngState, players } = JSON.parse(JSON.stringify(state)) as GameState;
    const events = startNewDay(state);
    expect(returnOf(events, hero.id)).toEqual({ type: "heroReturned", heroId: hero.id, defId: O1, owner: 0, townId: null, errand: "darkLighthouse", step: 1, outcome: "noTown", reward: [] });
    expect(state.rngState).toBe(rngState);
    expect([state.absences, state.heroes]).toEqual([[], []]);
    expect(state.heroPool.find((e) => e.defId === O1)?.saved).toMatchObject({ id: hero.id, level: 6, exp: hero.exp, ranks: ["wallCommander"], skills: [{ id: "airMagic", level: 2 }], army: [{ creature: "militia", count: 7 }] });
    expect(state.players[0]).toMatchObject({ tavern: [O2, O3], tavernMarks: [null, null], errandChain: { errand: "darkLighthouse", step: 1 }, resources: { gold: players[0].resources.gold } });
    expect(heroPlaces(state, O1)).toEqual(["pool"]);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("heroes due on one day come in the order of their ids: the first to the gates, the second into the garrison", () => {
    const { state, towns, hero } = atGates();
    const inside = inGarrison(state, towns[0], O2);
    sendAway(state, inside, towns[0], "clearRoad");
    sendAway(state, hero, towns[0], "tendVillage");
    expect(state.absences.map((a) => a.hero.id)).toEqual([inside.id, hero.id]);
    startNewDay(state);
    const back = startNewDay(state).filter((e) => e.type === "heroReturned");
    expect(back.map((e) => e.heroId)).toEqual([hero.id, inside.id]);
    expect([towns[0].visitingHeroId, towns[0].garrisonHeroId]).toEqual([hero.id, inside.id]);
  });

  it("the returns come after the taverns' redraw and the escapes, before the new boards and the day's points", () => {
    const { state, towns, hero } = atGates();
    state.day = 5;
    sendAway(state, hero, towns[0], "darkLighthouse", 0);
    const types = comeBack(state, hero.id, "success").map((e) => e.type);
    expect(state.day).toBe(7);
    expect(types.lastIndexOf("tavernRefreshed")).toBeLessThan(types.indexOf("heroReturned"));
    expect(types.indexOf("heroReturned")).toBeLessThan(types.lastIndexOf("errandsRefreshed"));
    // One announcement for the player that day, though the board changed twice.
    expect(types.filter((type) => type === "errandsRefreshed")).toHaveLength(3);
    // The board of the week already has the step that the return opened.
    expect(state.players[0].errands[0]).toEqual({ errand: "darkLighthouse", step: 1 });
    expect(state.players[0].errands).toHaveLength(3);
  });

  it("the day-start step alone brings back nobody before the day", () => {
    const { state, towns, hero } = atGates();
    sendAway(state, hero, towns[0], "clearRoad");
    const before = JSON.stringify(state);
    expect(errandsDayStart(state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
  });
});
