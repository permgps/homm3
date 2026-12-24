// The attack on a region through the commands: its refusals, its battle, what becomes of the region and of both heroes.
// Oracle: docs/mechanics/war-of-lands.md#what-we-adopt; every expected value is written out here.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  MAX_BATTLE_ROUNDS,
  aiStep,
  chooseAction,
  createWorld,
  deserializeGame,
  dispatch,
  serializeGame,
  type Command,
  type GameEvent,
  type GameState,
  type Hero,
  type LandsSetup,
  type Rejection,
  type TownObject,
  type World,
} from "../game";
import { ORDER_HEROES, addRegionHero, addTown, captivityWorld, holdHero, misplacedHeroes, openLands, placeHero, regionTown } from "./testing";

const ME = 0;
const FOE = 1;
const STRONG = [{ creature: "paladin", count: 40 }];
const WEAK = [{ creature: "militia", count: 1 }];

let world: World;
let state: GameState;
/** The human's regions (0, 0) with its hero at the gates and (0, 1); the neutral neighbour (1, 0) of the first. */
let home: TownObject;
let lower: TownObject;
let target: TownObject;
let hero: Hero;

function use(next: GameState): void {
  world = createWorld(next);
  state = world.state;
  home = regionTown(state, 0, 0);
  lower = regionTown(state, 0, 1);
  target = regionTown(state, 1, 0);
  hero = state.heroes.find((h) => h.owner === ME)!;
}
/** A game in the campaign of the human, whose hero has forty paladins and stands beside a region of one militia without walls. */
function open(extra: Partial<LandsSetup> = {}): void {
  use(openLands(extra));
  state.lands!.phase = "campaign";
  hero.army = structuredClone(STRONG);
  target.built = ["villageHall", "tavern"];
  target.garrison = structuredClone(WEAK);
}
beforeEach(() => open());

function play(cmd: Command): GameEvent[] {
  const r = dispatch(world, cmd);
  expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
  return r.ok ? r.events : [];
}
function refused(cmd: Command, reason: Rejection): void {
  const before = JSON.stringify(state);
  expect(dispatch(world, cmd), JSON.stringify(cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}
const attack = (h: Hero, town: TownObject, quick = false): Command => ({ type: "attackRegion", heroId: h.id, regionId: town.id, quick });
/** The battle in progress to its end, the moves of both sides chosen by the battle AI; the events of its last action. */
function fightOut(): GameEvent[] {
  let events: GameEvent[] = [];
  for (let i = 0; i < 2000 && state.battle; i++) events = play({ type: "battleAction", action: chooseAction(state, state.battle) });
  expect(state.battle).toBeNull();
  return events;
}
const byType = <K extends GameEvent["type"]>(events: GameEvent[], type: K) => events.filter((e): e is Extract<GameEvent, { type: K }> => e.type === type);
/** Where the hero stands: the towns that name it, by place. */
const standsIn = (h: Hero) => state.objects.flatMap((o) => (o.kind === "town" ? [...(o.visitingHeroId === h.id ? [[o.id, "gates"]] : []), ...(o.garrisonHeroId === h.id ? [[o.id, "inside"]] : [])] : []));

describe("attackRegion: refusals", () => {
  it("wrongPhase in the gathering, whatever else is wrong", () => {
    state.lands!.phase = "gathering";
    refused(attack(hero, target), "wrongPhase");
    refused(attack(hero, home), "wrongPhase");
  });

  it("invalid: an unknown region or hero, a hero of another player, no choice between the two ways to fight", () => {
    refused({ type: "attackRegion", heroId: hero.id, regionId: 999, quick: true }, "invalid");
    refused({ type: "attackRegion", heroId: 999, regionId: target.id, quick: true }, "invalid");
    refused(attack(state.heroes.find((h) => h.owner === FOE)!, target), "invalid");
    refused({ type: "attackRegion", heroId: hero.id, regionId: target.id } as Command, "invalid");
  });

  it("rule: one's own region, beside or not", () => {
    refused(attack(hero, lower), "rule");
    regionTown(state, 3, 0).owner = ME;
    refused(attack(hero, regionTown(state, 3, 0)), "rule");
    refused(attack(hero, home), "rule");
  });

  it("notNeighbour: two roads away, or beside it across a closed border", () => {
    refused(attack(hero, regionTown(state, 2, 0)), "notNeighbour");
    for (const [a, b] of [[home, target], [target, home]]) {
      const region = state.lands!.regions.find((r) => r.townId === a.id)!;
      region.neighbours = region.neighbours.filter((id) => id !== b.id);
    }
    refused(attack(hero, target), "notNeighbour");
  });

  it("alreadyAttacked: each hero once a turn, whatever came of it; the other hero still may, and the next turn too", () => {
    const second = addRegionHero(state, home, "garrison", { army: structuredClone(STRONG) });
    play(attack(hero, target, true));
    expect(state.lands!.attacked).toEqual([hero.id]);
    refused(attack(hero, regionTown(state, 2, 0)), "alreadyAttacked");
    refused(attack(hero, regionTown(state, 1, 1), true), "alreadyAttacked");
    regionTown(state, 1, 0).owner = null;
    target.garrison = structuredClone(WEAK);
    target.visitingHeroId = null;
    Object.assign(hero, { x: lower.x, y: lower.y });
    lower.visitingHeroId = hero.id;
    play(attack(second, target, true));
    expect(state.lands!.attacked).toEqual([hero.id, second.id]);
    play({ type: "endTurn" });
    expect(state.lands!.attacked).toEqual([]);
  });

  it("pendingChoice while the hero has a level or a title to choose; the other hero attacks", () => {
    const second = addRegionHero(state, home, "garrison", { army: structuredClone(STRONG) });
    hero.level = 5;
    refused(attack(hero, target), "pendingChoice");
    play(attack(second, target, true));
  });

  it("battleState while a battle goes on, gameOver after the end", () => {
    play(attack(hero, target));
    refused(attack(hero, target), "battleState");
    state.battle = null;
    state.session.phase = "over";
    refused(attack(hero, target), "gameOver");
  });
});

describe("a region taken by battle", () => {
  it("by hand: the owner changes and the hero comes in only when the last defender has fallen", () => {
    regionTown(state, 1, 0).garrison = [{ creature: "militia", count: 2 }, { creature: "archer", count: 1 }];
    const before = hero.exp;
    const opening = play(attack(hero, target));
    expect(byType(opening, "battleStarted")).toEqual([{ type: "battleStarted", heroId: hero.id, target: { kind: "town", id: target.id } }]);
    expect(state.battle).toMatchObject({ sides: [{ heroId: hero.id }, { heroId: null, townId: target.id }], siege: null });
    expect([target.owner, state.lands!.attacked, state.lands!.phase, standsIn(hero)]).toEqual([null, [hero.id], "campaign", [[home.id, "gates"]]]);

    const events = fightOut();
    expect([target.owner, target.garrison, standsIn(hero), hero.x, hero.y, hero.path]).toEqual([ME, [], [[target.id, "gates"]], target.x, target.y, []]);
    expect(byType(events, "townCaptured")).toEqual([{ type: "townCaptured", heroId: hero.id, objectId: target.id, name: target.name }]);
    expect(byType(events, "regionTaken")).toEqual([{ type: "regionTaken", regionId: target.id, playerId: ME, heroId: hero.id }]);
    expect(home.owner).toBe(ME);
    expect(hero.exp).toBeGreaterThan(before);
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("quick, by a garrison hero: over in one command, no battle stays, the same result", () => {
    home.visitingHeroId = null;
    home.garrisonHeroId = hero.id;
    const events = play(attack(hero, target, true));
    expect(state.battle).toBeNull();
    expect(byType(events, "battleFinished")).toMatchObject([{ heroId: hero.id, target: { kind: "town", id: target.id }, result: { winner: 0 } }]);
    expect(byType(events, "regionTaken")).toHaveLength(1);
    expect([target.owner, standsIn(hero), home.garrisonHeroId]).toEqual([ME, [[target.id, "gates"]], null]);
  });

  it("a siege with the fortification 1, 2 and 3 of the region, a field without; the land of the attacked region, not of the attacker's", () => {
    const forts = [[], ["fort"], ["fort", "citadel"], ["fort", "citadel", "castle"]];
    forts.forEach((built, level) => {
      open();
      target.built = ["villageHall", ...built];
      state.lands!.regions.find((r) => r.townId === target.id)!.terrain = "swamp";
      play(attack(hero, target));
      // Walls of two points and no tower, the same with a tower, walls of three with a tower (docs/mechanics/siege.md#config-ts-keys).
      const { siege } = state.battle!;
      expect(siege && [siege.walls[0].maxHp, siege.towers.length], `${level}`).toEqual([null, [2, 0], [2, 1], [3, 1]][level]);
      expect(state.battle!.terrain).toBe("swamp");
    });
  });

  it("entering is a visit: a building's bonus, spell points and spells of the guild, after the region is told taken", () => {
    target.built = ["villageHall", "mageGuild1"];
    target.guild = [["magicArrow"]];
    hero.artifacts.equipped.spellbook = "spellbook";
    hero.spells = [];
    hero.mana = 0;
    const events = play(attack(hero, target, true));
    expect(hero.spells).toEqual(["magicArrow"]);
    expect(hero.mana).toBeGreaterThan(0);
    const types = events.map((e) => e.type);
    expect(types.indexOf("spellsLearned")).toBeGreaterThan(types.indexOf("regionTaken"));
    expect(types.indexOf("regionTaken")).toBeGreaterThan(types.indexOf("townCaptured"));
  });

  it("captives of a taken region: one's own goes back to the tavern, the other passes to the captor", () => {
    target.owner = FOE;
    const mine = holdHero(state, { defId: ORDER_HEROES.find((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id)))!, owner: ME, town: target }).hero;
    const events = play(attack(hero, target, true));
    expect(byType(events, "captiveReleased")).toMatchObject([{ heroId: mine.id }]);
    expect(state.captives).toEqual([]);
    expect(state.players[ME].tavern).toContain(mine.defId);
  });

  it("the hold of most regions is broken in the moment one is lost", () => {
    open({ goal: "crownLands" });
    for (const [c, r] of [[1, 1], [1, 2], [0, 2], [2, 0], [2, 1]]) regionTown(state, c, r).owner = ME;
    state.session.challenge.daysHeld = 1;
    state.currentPlayer = FOE;
    const raider = state.heroes.find((h) => h.owner === FOE)!;
    raider.army = structuredClone(STRONG);
    // It stands beside (2, 1).
    const from = regionTown(state, 3, 1);
    regionTown(state, 3, 2).visitingHeroId = null;
    from.visitingHeroId = raider.id;
    Object.assign(raider, { x: from.x, y: from.y });
    regionTown(state, 2, 1).garrison = structuredClone(WEAK);
    play({ type: "attackRegion", heroId: raider.id, regionId: regionTown(state, 2, 1).id, quick: true });
    expect([regionTown(state, 2, 1).owner, state.session.challenge.daysHeld]).toEqual([FOE, 0]);
  });
});

describe("a region of nobody", () => {
  it("empty: taken without a battle, quick or not, by a hero at the gates or inside; its gifts and its captives as after a battle", () => {
    for (const quick of [false, true]) {
      open();
      target.garrison = [];
      target.guild = [["magicArrow"]];
      target.built = ["villageHall", "mageGuild1", "fort"];
      hero.artifacts.equipped.spellbook = "spellbook";
      hero.spells = [];
      hero.army = structuredClone(WEAK);
      home.visitingHeroId = null;
      home.garrisonHeroId = hero.id;
      const exp = hero.exp;
      const events = play(attack(hero, target, quick));
      expect(state.battle).toBeNull();
      expect(events.map((e) => e.type).filter((type) => type.startsWith("battle"))).toEqual([]);
      expect(events.slice(0, 1)).toEqual([{ type: "townCaptured", heroId: hero.id, objectId: target.id, name: target.name }]);
      expect(byType(events, "regionTaken")).toEqual([{ type: "regionTaken", regionId: target.id, playerId: ME, heroId: hero.id }]);
      expect([target.owner, standsIn(hero), hero.x, hero.y, hero.spells, hero.army, hero.exp]).toEqual([ME, [[target.id, "gates"]], target.x, target.y, ["magicArrow"], WEAK, exp]);
      expect(state.lands!.attacked).toEqual([hero.id]);
    }
  });
});

describe("an attack beaten off", () => {
  it("by the garrison of a player: the region and its survivors stay, the hero is held there", () => {
    target.owner = FOE;
    target.garrison = [{ creature: "paladin", count: 40 }];
    hero.army = structuredClone(WEAK);
    const events = play(attack(hero, target, true));
    expect(byType(events, "regionTaken")).toEqual([]);
    expect([target.owner, target.garrison[0].creature, target.garrison[0].count]).toEqual([FOE, "paladin", 40]);
    expect(state.heroes.some((h) => h.id === hero.id)).toBe(false);
    expect(state.captives).toMatchObject([{ holder: FOE, townId: target.id, hero: { id: hero.id } }]);
    expect(home.visitingHeroId).toBeNull();
    expect(byType(events, "heroDefeated")).toMatchObject([{ heroId: hero.id, owner: ME, winnerPlayerId: FOE }]);
  });

  it("by neutrals: the hero goes to the pool, nobody holds it", () => {
    target.garrison = [{ creature: "paladin", count: 40 }];
    hero.army = structuredClone(WEAK);
    play(attack(hero, target));
    if (state.battle) fightOut();
    expect([target.owner, state.captives, state.heroPool.some((e) => e.defId === hero.defId)]).toEqual([null, [], true]);
  });

  it("the round limit gives the region to its defenders", () => {
    target.owner = FOE;
    target.garrison = [{ creature: "militia", count: 500 }];
    play(attack(hero, target));
    state.battle!.round = MAX_BATTLE_ROUNDS;
    for (let i = 0; i < 20 && state.battle; i++) play({ type: "battleAction", action: { type: "defend" } });
    expect([state.battle, target.owner]).toEqual([null, FOE]);
    expect(state.captives).toMatchObject([{ holder: FOE, townId: target.id, hero: { id: hero.id } }]);
  });

  it("a volley of the walls that kills the attackers ends it inside the command", () => {
    // Towers shoot before the first defender's turn; the lone attacker is slower than the garrison.
    target.owner = FOE;
    target.built = ["villageHall", "fort", "citadel", "castle"];
    target.garrison = [{ creature: "royalSwarm", count: 200 }];
    hero.army = [{ creature: "slinger", count: 1 }];
    const events = play(attack(hero, target));
    const types = events.map((e) => e.type);
    expect(types).toContain("towerShot");
    expect(state.battle).toBeNull();
    // What the human must be told of it goes out as events.
    expect(types.filter((type) => ["battleStarted", "battleFinished", "heroDefeated", "heroCaptured", "regionTaken"].includes(type))).toEqual(["battleStarted", "battleFinished", "heroDefeated", "heroCaptured"]);
    expect(target.owner).toBe(FOE);
  });
});

describe("leaving the battle", () => {
  /** The human's hero has begun its battle against the computer's region, led by a hero or not. */
  function begun(led: boolean): void {
    target.owner = FOE;
    if (led) addRegionHero(state, target, "visiting", { army: [{ creature: "boneWarrior", count: 30 }] });
    else target.garrison = [{ creature: "boneWarrior", count: 30 }];
    play(attack(hero, target));
    expect(state.battle!.winner).toBeNull();
    for (let i = 0; i < 10 && state.battle && state.battle.units.find((u) => u.id === state.battle!.activeId)!.side !== 0; i++) play({ type: "battleAction", action: { type: "defend" } });
  }

  it("a retreat: the army is lost, the hero waits in the first tavern place, the region stays", () => {
    begun(false);
    const events = play({ type: "battleAction", action: { type: "retreat" } });
    expect(byType(events, "regionTaken")).toEqual([]);
    expect([state.battle, target.owner, home.visitingHeroId, state.captives]).toEqual([null, FOE, null, []]);
    expect(state.players[ME].tavern[0]).toBe(hero.defId);
    expect(state.heroPool.find((e) => e.defId === hero.defId)?.saved?.army).toEqual([{ creature: "slinger", count: 1 }]);
  });

  it("a surrender: paid to the defender, the army kept in the tavern", () => {
    begun(true);
    // Forty paladins at 1345 gold, half of it.
    const price = 26_900;
    state.players[ME].resources.gold = 30_000;
    const theirs = state.players[FOE].resources.gold;
    play({ type: "battleAction", action: { type: "surrender" } });
    expect([state.players[ME].resources.gold, state.players[FOE].resources.gold - theirs]).toEqual([30_000 - price, price]);
    expect([state.players[ME].tavern[0], target.owner]).toEqual([hero.defId, FOE]);
    expect(state.heroPool.find((e) => e.defId === hero.defId)?.saved?.army).toMatchObject(STRONG);
  });
});

describe("two defenders", () => {
  it("the hero at the gates alone first, the attacker stays; the next attacker meets the one inside and takes the region", () => {
    target.owner = FOE;
    const inside = addRegionHero(state, target, "garrison", { army: structuredClone(WEAK) });
    const outside = addRegionHero(state, target, "visiting", { army: structuredClone(WEAK) });
    const second = addRegionHero(state, home, "garrison", { army: structuredClone(STRONG) });
    play(attack(hero, target));
    expect(state.battle).toMatchObject({ sides: [{ heroId: hero.id }, { heroId: outside.id }] });
    expect(state.battle!.units.filter((u) => u.side === 1 && u.machine === null).map((u) => u.initialCount)).toEqual([1]);
    const first = fightOut();
    expect(byType(first, "battleFinished")).toHaveLength(1);
    expect(byType(first, "regionTaken")).toEqual([]);
    expect([target.owner, target.garrisonHeroId, target.visitingHeroId, standsIn(hero)]).toEqual([FOE, inside.id, null, [[home.id, "gates"]]]);
    refused(attack(hero, target), "alreadyAttacked");

    play(attack(second, target));
    expect(state.battle).toMatchObject({ sides: [{ heroId: second.id }, { heroId: inside.id }] });
    expect(byType(fightOut(), "regionTaken")).toHaveLength(1);
    expect([target.owner, target.garrisonHeroId, standsIn(second), standsIn(hero)]).toEqual([ME, null, [[target.id, "gates"]], [[home.id, "gates"]]]);
  });

  it("a hero at the gates with a garrison: its stacks fight beside it, in one battle", () => {
    target.owner = FOE;
    const outside = addRegionHero(state, target, "visiting", { army: structuredClone(WEAK) });
    play(attack(hero, target));
    expect(state.battle!.units.filter((u) => u.side === 1 && u.machine === null).map((u) => u.ownerHeroId).sort()).toEqual([null, outside.id].sort());
    fightOut();
    expect(target.owner).toBe(ME);
  });
});

describe("where a captive of the mode is held", () => {
  /** The first of two defenders beaten: the region stays the foe's, so the captive goes to another region of the captor. */
  function firstDefenderTaken(): number {
    target.owner = FOE;
    addRegionHero(state, target, "garrison", { army: structuredClone(WEAK) });
    addRegionHero(state, target, "visiting", { army: structuredClone(WEAK) });
    play(attack(hero, target, true));
    return state.captives.find((c) => c.holder === ME)!.townId;
  }

  it("in the captor's nearest region by roads, not by the tiles of the service map", () => {
    // (1, 1) lies beside (1, 0) on the map as (0, 0) does, but the border is closed: two roads. It gets the smaller id.
    const beside = regionTown(state, 1, 1);
    beside.owner = ME;
    for (const [a, b] of [[target, beside], [beside, target]]) {
      const region = state.lands!.regions.find((r) => r.townId === a.id)!;
      region.neighbours = region.neighbours.filter((id) => id !== b.id);
    }
    expect((beside.x - target.x) ** 2 + (beside.y - target.y) ** 2).toBe((home.x - target.x) ** 2 + (home.y - target.y) ** 2);
    renumber(beside, 1);
    expect(firstDefenderTaken()).toBe(home.id);
  });

  it("the smaller id of two as near", () => {
    regionTown(state, 2, 0).owner = ME;
    renumber(regionTown(state, 2, 0), 1);
    expect(firstDefenderTaken()).toBe(1);
    open();
    regionTown(state, 2, 0).owner = ME;
    expect(firstDefenderTaken()).toBe(home.id);
  });

  /** The town and its region get another id. */
  function renumber(town: TownObject, id: number): void {
    const { regions } = state.lands!;
    for (const r of regions) {
      r.neighbours = r.neighbours.map((n) => (n === town.id ? id : n));
      if (r.townId === town.id) r.townId = id;
    }
    town.id = id;
    world = createWorld(state);
  }
});

describe("the end of the game by an attack", () => {
  /** Every region is the attacker's but the last one of the other player, with `heroes` left to it. */
  function lastRegion(attacker: number): TownObject {
    const last = attacker === ME ? target : home;
    for (const o of state.objects) if (o.kind === "town") Object.assign(o, { owner: attacker, garrison: [] });
    last.owner = 1 - attacker;
    last.garrison = structuredClone(WEAK);
    return last;
  }

  it("the last region ends it at once, with the taking told before the end", () => {
    const last = lastRegion(ME);
    const events = play(attack(hero, last, true));
    const types = events.map((e) => e.type);
    expect(state.session).toMatchObject({ phase: "over", outcome: { reason: "conquest", winner: ME } });
    expect(types.indexOf("gameOver")).toBeGreaterThan(types.indexOf("regionTaken"));
    expect(types.indexOf("regionTaken")).toBeGreaterThan(-1);
  });

  it("in the middle of a computer player's turn: its run stops, no command follows", () => {
    const last = lastRegion(FOE);
    const raider = state.heroes.find((h) => h.owner === FOE)!;
    for (const o of state.objects) if (o.kind === "town" && o.visitingHeroId === raider.id) o.visitingHeroId = null;
    raider.army = structuredClone(STRONG);
    Object.assign(raider, { x: target.x, y: target.y });
    target.visitingHeroId = raider.id;
    // The human's hero has left the region, which nobody defends.
    home.visitingHeroId = null;
    last.garrison = [];
    state.heroes = state.heroes.filter((h) => h.id !== hero.id);
    state.currentPlayer = FOE;
    const step = aiStep(world, FOE);
    expect(step).toMatchObject({ command: { type: "attackRegion", regionId: last.id, quick: false }, stop: "gameOver" });
    expect(aiStep(world, FOE)).toBeNull();
    // Without a region and a hero the human is out.
    expect(state.session.outcome).toEqual({ reason: "defeat", winner: FOE });
  });
});

describe("a hero away on an errand", () => {
  it("neither attacks nor defends the region it left", () => {
    // The other player's hero leaves (1, 0), which is then open.
    target.owner = FOE;
    target.garrison = [];
    const away = addRegionHero(state, target, "visiting", { army: structuredClone(STRONG) });
    state.lands!.phase = "gathering";
    state.currentPlayer = FOE;
    state.players[FOE].errands = [{ errand: "clearRoad", step: null }, null, null];
    play({ type: "sendOnErrand", heroId: away.id, townId: target.id, slot: 0 });
    state.lands!.phase = "campaign";
    refused(attack(away, home), "invalid");
    state.currentPlayer = ME;
    const events = play(attack(hero, target));
    expect(state.battle).toBeNull();
    expect(byType(events, "regionTaken")).toEqual([{ type: "regionTaken", regionId: target.id, playerId: ME, heroId: hero.id }]);
    expect(state.absences.map((a) => a.hero.id)).toEqual([away.id]);
  });
});

describe("the scene of two bonded heroes before a battle for a region", () => {
  it("comes once a game, by hand and quick alike, and not again after a save in the battle", () => {
    for (const quick of [false, true]) {
      open();
      const holt = addRegionHero(state, home, "garrison", { defId: "orderMarshalHolt", army: structuredClone(STRONG) });
      target.owner = FOE;
      const thorn = addRegionHero(state, target, "visiting", { defId: "forestHunterThorn", army: structuredClone(WEAK) });
      const events = play(attack(holt, target, quick));
      expect(byType(events, "bondScene")).toEqual([{ type: "bondScene", bond: "holtThorn", occasion: "battle", heroIds: [holt.id, thorn.id] }]);
      expect(state.scenesShown).toEqual(["holtThorn:battle"]);
      if (!quick) {
        use(deserializeGame(serializeGame(state)));
        expect(byType(fightOut(), "bondScene")).toEqual([]);
        expect(state.scenesShown).toEqual(["holtThorn:battle"]);
      }
    }
  });
});

describe("a battle for a region in a save", () => {
  it("a save in the middle of it: the attack stays spent, the battle goes on and the hero comes in", () => {
    play(attack(hero, target));
    use(deserializeGame(serializeGame(state)));
    expect([state.lands!.phase, state.lands!.attacked]).toEqual(["campaign", [hero.id]]);
    expect(byType(fightOut(), "regionTaken")).toEqual([{ type: "regionTaken", regionId: target.id, playerId: ME, heroId: hero.id }]);
    expect([target.owner, standsIn(hero)]).toEqual([ME, [[target.id, "gates"]]]);
    refused(attack(hero, lower), "rule");
    refused(attack(hero, regionTown(state, 1, 1)), "alreadyAttacked");
  });
});

describe("an ordinary game", () => {
  /** The strong hero on snow beside a neutral town of one militia that stands on swamp. */
  function siege(): { town: TownObject; attacker: Hero } {
    const { state: map } = captivityWorld();
    map.map.tiles.forEach((tile) => (tile.terrain = "snow"));
    const town = addTown(map, "forest", ["villageHall"], { x: 12, y: 12, owner: null });
    town.garrison = structuredClone(WEAK);
    map.map.tiles[12 * map.map.width + 12].terrain = "swamp";
    const attacker = placeHero(map, { defId: "orderMarshalVane", owner: ME, x: 12, y: 13, army: structuredClone(STRONG) });
    world = createWorld(map);
    state = world.state;
    return { town, attacker };
  }

  it("an attack on a town is fought on the land of the attacker's tile, and the hero stays before the gates it has stormed", () => {
    const { town, attacker } = siege();
    play({ type: "startBattle", heroId: attacker.id, target: { kind: "town", id: town.id } });
    expect(state.battle!.terrain).toBe("snow");
    const events = fightOut();
    expect(byType(events, "townCaptured")).toHaveLength(1);
    expect(byType(events, "regionTaken")).toEqual([]);
    expect([town.owner, town.visitingHeroId, attacker.x, attacker.y]).toEqual([ME, null, 12, 13]);
  });
});
