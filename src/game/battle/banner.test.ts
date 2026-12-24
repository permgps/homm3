// The hero's banner: who carries it, whom it reaches, how it is handed over and what its fall does. Oracle:
// docs/mechanics/battle-banner.md. A strike of ten test creatures deals 200 without a banner, 210 with one behind the
// attacker (+1 attack), 195 with one behind the target (+1 defense); every expected number is a literal. The field has
// 15 × 11 hexes; in one row the distance is the difference of the columns.
import { afterEach, describe, expect, it } from "vitest";
import { actionRefusal, applyAction, autoResolve, bannerHexes, chooseAction, createBattle, damageRange, isLegal, moraleOf, strikeTerms, type BattleAction, type BattleEvent, type BattleSetup } from ".";
import { towerVolley } from "./siege";
import { CREATURES, type AbilitySpec, type CreatureDef } from "../content";
import { total, unitBonuses } from "../bonus";
import type { ArmySlot, BattleState, BattleUnit, Bonus, GameState, Hero, Side } from "../core";
import { addHero, addMonster, addTown, battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});

/** A test creature: attack and defense 10, damage 20, health 100000 (a blow kills nobody), speed 5, AI value 100; overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}, abilities: AbilitySpec[] = []): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100_000, speed: 5, shots: 0, size: 1, aiValue: 100, abilities, ...stats };
  added.push(id);
  return id;
}

/** A hero that adds nothing of its own to its army. */
function plainHero(state: GameState, x: number, army: ArmySlot[] = [], owner?: number): Hero {
  const hero = addHero(state, { x, y: 1, army, ...(owner !== undefined && { owner }) });
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.skills = [];
  hero.effects = [];
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  return hero;
}

type Spec = [Side, string, number, number];
/** Ten creatures a stack, ids in order, the first active; `bearers`: the unit that carries the banner of each side, null for none. */
function field(units: Spec[], bearers: [number | null, number | null] = [1, null]) {
  const state = flatWorld(8, 8);
  const b = battleOf(units.map(([side, id, x, y]) => ({ side, creature: id, count: 10, x, y })));
  bearers.forEach((unitId, side) => {
    b.sides[side].heroId = plainHero(state, 1 + side).id;
    if (unitId !== null) b.sides[side].banner = { unitId, fallen: false, passable: true };
  });
  state.battle = b;
  return { state, b, units: b.units };
}

/** What the banner gives the unit: attack and defense above the creature's own. */
const gain = (state: GameState, b: BattleState, u: BattleUnit): [number, number] => {
  const bonuses = unitBonuses(state, b, u.id).filter((x) => x.source.kind === "banner");
  return [total(bonuses, "attack"), total(bonuses, "defense")];
};
const gains = (state: GameState, b: BattleState): [number, number][] => b.units.map((u) => gain(state, b, u));
const BOTH: [number, number] = [1, 1];
const NONE: [number, number] = [0, 0];

/** Subjugation as the spell leaves it. */
function subjugate(u: BattleUnit): void {
  const effect: Bonus = { type: "control", subtype: "hypnotize", value: u.side, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 1 } };
  u.effects.push(effect);
  u.side = u.side === 0 ? 1 : 0;
}

type Of<K extends BattleEvent["type"]> = Extract<BattleEvent, { type: K }>;
const only = <K extends BattleEvent["type"]>(events: BattleEvent[], type: K): Of<K>[] => events.filter((e): e is Of<K> => e.type === type);
const blows = (events: BattleEvent[]) => only(events, "strike").map((e) => [e.attackerId, e.targetId, e.damage]);

describe("the first bearer", () => {
  const start = (state: GameState, setup: BattleSetup) => createBattle(state, setup);

  it("is the strongest stack of a side with a hero, whatever its place in the army", () => {
    const state = flatWorld(8, 8);
    const [weak, strong] = [creature("tWeak", { aiValue: 100 }), creature("tStrong", { aiValue: 350 })];
    const a = plainHero(state, 1, [{ creature: weak, count: 30 }, { creature: strong, count: 10 }, { creature: weak, count: 5 }]);
    const d = plainHero(state, 2, [{ creature: strong, count: 1 }, { creature: weak, count: 4 }], 1);
    const b = start(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
    expect(b.sides.map((s) => s.banner)).toEqual([
      { unitId: 2, fallen: false, passable: true },
      { unitId: 5, fallen: false, passable: true },
    ]);
  });

  it("is the stack of the lower id among equal ones; experience counts as armyStrength counts it", () => {
    const state = flatWorld(8, 8);
    const c = creature("tEqual");
    const a = plainHero(state, 1, [{ creature: c, count: 10 }, { creature: c, count: 10 }]);
    const d = plainHero(state, 2, [{ creature: c, count: 10 }, { creature: c, count: 10, exp: 100_000 }], 1);
    const b = start(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
    expect(b.sides.map((s) => s.banner?.unitId)).toEqual([1, 4]);
  });

  it("may be a garrison stack that fights beside the hero", () => {
    const state = flatWorld(8, 8);
    const [weak, strong] = [creature("tWeak"), creature("tStrong", { aiValue: 1000 })];
    const a = plainHero(state, 1, [{ creature: weak, count: 10 }]);
    const d = plainHero(state, 2, [{ creature: weak, count: 10 }], 1);
    const town = addTown(state, "order", ["fort"], { x: 2, y: 1, owner: 1 });
    const b = start(state, { attacker: { heroId: a.id }, defender: { kind: "town", townId: town.id, heroId: d.id, army: [{ creature: strong, count: 10 }], fortLevel: 1, defenderBonuses: [] } });
    const bearer = b.units.find((u) => u.id === b.sides[1].banner?.unitId);
    expect([bearer?.creature, bearer?.ownerHeroId]).toEqual([strong, null]);
  });

  it("neutral stacks, a guard and a garrison without a hero have no banner", () => {
    const state = flatWorld(8, 8);
    const c = creature("tPlain");
    const a = plainHero(state, 1, [{ creature: c, count: 10 }]);
    const monster = addMonster(state, { x: 2, y: 1, creature: c, count: 10 });
    const town = addTown(state, "order", [], { x: 3, y: 1, owner: 1 });
    const setups: BattleSetup["defender"][] = [
      { kind: "monster", monsterId: monster.id },
      { kind: "guard", objectId: 77, army: [{ creature: c, count: 5 }] },
      { kind: "town", townId: town.id, heroId: null, army: [{ creature: c, count: 5 }], fortLevel: 0, defenderBonuses: [] },
    ];
    for (const defender of setups) {
      const b = start(state, { attacker: { heroId: a.id }, defender });
      expect([b.sides[0].banner?.unitId, b.sides[1].banner]).toEqual([1, null]);
    }
  });
});

describe("the radius", () => {
  it("reaches own stacks up to 3 hexes away and the bearer itself; farther there is neither a bonus nor a penalty", () => {
    const c = creature("tPlain");
    const { state, b } = field([[0, c, 5, 5], [0, c, 8, 5], [0, c, 9, 5], [0, c, 2, 5], [0, c, 1, 5], [1, c, 6, 5]]);
    expect(gains(state, b)).toEqual([BOTH, BOTH, NONE, BOTH, NONE, NONE]);
    // Nothing else changes: the far stack has the creature's own numbers.
    expect(["attack", "defense", "speed", "hp"].map((type) => total(unitBonuses(state, b, 3), type as "attack"))).toEqual([10, 10, 5, 100_000]);
  });

  it("the same edge across the rows: 3 rows away is inside, 4 rows away outside", () => {
    const c = creature("tPlain");
    const { state, b } = field([[0, c, 5, 5], [0, c, 5, 2], [0, c, 5, 1], [0, c, 7, 8], [0, c, 8, 8]]);
    // (7, 8) lies 3 rows below and at most a column and a half aside; (8, 8) is one hex farther.
    expect(gains(state, b)).toEqual([BOTH, BOTH, NONE, BOTH, NONE]);
  });

  it("a large stack is reached by either hex, and a large bearer spreads it from both", () => {
    const [c, large] = [creature("tPlain"), creature("tLarge", { size: 2 })];
    // Side 0 looks right: the tail lies left of the head. The bearer stands on (5, 5).
    for (const [head, want] of [[9, BOTH], [10, NONE], [2, BOTH], [1, NONE]] as const) {
      const { state, b } = field([[0, c, 5, 5], [0, large, head, 5]]);
      expect([head, gains(state, b)[1]]).toEqual([head, want]);
    }
    // A large bearer on (6, 5) and (5, 5).
    const wide = field([[0, large, 6, 5], [0, c, 9, 5], [0, c, 10, 5], [0, c, 2, 5], [0, c, 1, 5]]);
    expect(gains(wide.state, wide.b)).toEqual([BOTH, BOTH, NONE, BOTH, NONE]);
  });

  it("summoned stacks and copies have the bonus, war machines have not", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 5, 5], [0, c, 6, 5], [0, c, 5, 6], [0, c, 4, 5]]);
    units[1].summoned = true;
    units[2].cloneOf = 1;
    units[3].machine = "ballista";
    units[3].creature = "ballista";
    expect(gains(state, b)).toEqual([BOTH, BOTH, BOTH, NONE]);
  });

  it("the hexes shown are the hexes that count", () => {
    const [c, large] = [creature("tPlain"), creature("tLarge", { size: 2 })];
    for (const bearer of [c, large]) {
      const { state, b } = field([[0, bearer, 6, 4], [0, c, 0, 0]]);
      const shown = new Set(bannerHexes(b, 0).map((h) => `${h.x},${h.y}`));
      for (let y = 0; y < b.height; y++) {
        for (let x = 0; x < b.width; x++) {
          Object.assign(b.units[1], { x, y });
          expect([x, y, gain(state, b, b.units[1])[0]]).toEqual([x, y, shown.has(`${x},${y}`) ? 1 : 0]);
        }
      }
    }
  });

  it("both sides of a siege have it, through the walls", () => {
    const state = flatWorld(8, 8);
    const c = creature("tPlain");
    const a = plainHero(state, 1, [{ creature: c, count: 10 }]);
    const d = plainHero(state, 2, [{ creature: c, count: 10 }, { creature: c, count: 9 }], 1);
    const town = addTown(state, "order", ["fort"], { x: 2, y: 1, owner: 1 });
    const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "town", townId: town.id, heroId: d.id, army: [], fortLevel: 1, defenderBonuses: [] } });
    const wall = b.siege!.walls[0].hexes[0];
    const [bearer, other] = b.units.filter((u) => u.side === 1 && u.machine === null);
    expect(b.sides[1].banner?.unitId).toBe(bearer.id);
    const [x, y] = [wall % b.width, Math.floor(wall / b.width)];
    Object.assign(bearer, { x: x + 1, y });
    Object.assign(other, { x: x - 2, y });
    expect([gain(state, b, bearer), gain(state, b, other), gain(state, b, b.units[0])]).toEqual([BOTH, BOTH, BOTH]);
  });
});

describe("subjugation", () => {
  it("a subjugated bearer gives the bonus to nobody and has that of the enemy near the enemy's bearer", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 5, 5], [0, c, 6, 5], [1, c, 8, 5], [1, c, 9, 5]], [1, null]);
    subjugate(units[0]);
    expect(gains(state, b)).toEqual([NONE, NONE, NONE, NONE]);
    b.sides[1].banner = { unitId: 3, fallen: false, passable: true };
    expect(gains(state, b)).toEqual([BOTH, NONE, BOTH, BOTH]);
  });

  it("another subjugated stack loses the bonus of its old side", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 5, 5], [0, c, 6, 5], [1, c, 14, 5]]);
    subjugate(units[1]);
    expect(gains(state, b)).toEqual([BOTH, NONE, NONE]);
  });

  it("the bearer that comes back gives the bonus again", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 5, 5], [0, c, 6, 5], [1, c, 14, 5]]);
    subjugate(units[0]);
    b.activeId = 2;
    b.queue = [];
    applyAction(state, b, { type: "defend" });
    expect(b.round).toBe(2);
    expect(units[0].side).toBe(0);
    expect(gains(state, b).slice(0, 2)).toEqual([BOTH, BOTH]);
  });

  it("the banner of a subjugated bearer falls for its own side", () => {
    const [c, frail] = [creature("tPlain"), creature("tFrail", { hp: 1 })];
    const { state, b, units } = field([[0, c, 5, 5], [0, frail, 6, 5], [1, c, 14, 5]], [2, null]);
    subjugate(units[1]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 5, y: 5 } });
    expect(only(events, "bannerFallen")).toEqual([{ type: "bannerFallen", side: 0, unitId: 2 }]);
  });
});

describe("the fall", () => {
  const frail = () => creature("tFrail", { hp: 1 });
  /** The active enemy stack 1 strikes the frail bearer 2; stack 3 is a friend of the bearer, undead 4 and machine 5 too. */
  function fall(extra: Partial<BattleUnit> = {}) {
    const [c, f, dead] = [creature("tPlain"), frail(), creature("tUndead", {}, [{ id: "undead" }])];
    const world = field([[1, c, 6, 5], [0, f, 5, 5], [0, c, 4, 5], [0, dead, 3, 5], [0, c, 2, 5], [1, dead, 12, 5]], [2, null]);
    Object.assign(world.units[4], { machine: "ammoCart", creature: "ammoCart" });
    Object.assign(world.units[1], extra);
    return world;
  }
  const strikeBearer: BattleAction = { type: "attack", targetId: 2, from: { x: 6, y: 5 } };
  const spirits = (state: GameState, b: BattleState) => b.units.map((u) => moraleOf(state, b, u));

  it("ends the bonus, moves the morale of both sides and is told once, after the death; the battle goes on", () => {
    const { state, b } = fall();
    // The army of side 0 has undead in it, which costs its living stacks a point and gives one kind of faction back.
    const before = spirits(state, b);
    const events = applyAction(state, b, strikeBearer);
    expect(events.filter((e) => e.type === "unitDied" || e.type === "bannerFallen")).toEqual([
      { type: "unitDied", unitId: 2 },
      { type: "bannerFallen", side: 0, unitId: 2 },
    ]);
    expect(b.winner).toBeNull();
    expect(b.sides[0].banner).toMatchObject({ unitId: 2, fallen: true });
    expect(gains(state, b)).toEqual([NONE, NONE, NONE, NONE, NONE, NONE]);
    const after = spirits(state, b);
    // Side 1's living stack +1, side 0's living stack −1; undead and the machine stay at 0.
    expect([after[0] - before[0], after[2] - before[2]]).toEqual([1, -1]);
    expect([after[3], after[4], after[5]]).toEqual([0, 0, 0]);
  });

  it("the enemy gains also without a hero", () => {
    const { state, b, units } = fall();
    b.sides[1].heroId = null;
    applyAction(state, b, strikeBearer);
    expect(moraleOf(state, b, units[0])).toBe(1);
  });

  it("a wounded bearer keeps the banner", () => {
    const { state, b } = fall({ count: 1000 });
    expect(only(applyAction(state, b, strikeBearer), "bannerFallen")).toEqual([]);
    expect(b.sides[0].banner?.fallen).toBe(false);
  });

  it("two fallen banners leave morale as it was", () => {
    const { state, b, units } = fall();
    b.sides[1].banner = { unitId: 1, fallen: true, passable: false };
    b.sides[0].banner!.fallen = true;
    expect([moraleOf(state, b, units[0]), total(unitBonuses(state, b, 3), "morale")]).toEqual([0, 0]);
  });

  it("stays between the least and the greatest morale", () => {
    const { state, b, units } = fall();
    units[0].effects.push({ type: "morale", value: 3, mode: "add", source: { kind: "spell", id: "mirth" }, duration: { kind: "untilEndOfBattle" } });
    applyAction(state, b, strikeBearer);
    expect(moraleOf(state, b, units[0])).toBe(3);
  });

  it("is for good: a raised stack has no banner", () => {
    const { state, b, units } = fall();
    applyAction(state, b, strikeBearer);
    Object.assign(units[1], { count: 10, hp: 1 });
    expect(gains(state, b)).toEqual([NONE, NONE, NONE, NONE, NONE, NONE]);
    b.activeId = 3;
    b.sides[0].banner!.passable = true;
    expect(isLegal(state, b, { type: "passBanner", unitId: 3 })).toBe(false);
    // Its second death tells nothing new.
    b.activeId = 1;
    expect(only(applyAction(state, b, strikeBearer), "bannerFallen")).toEqual([]);
  });

  it("falls also when the bearer rises by itself at once", () => {
    const [c, phoenix] = [creature("tPlain"), creature("tRiser", { hp: 1 }, [{ id: "rebirth", params: { percent: 100 } }])];
    const { state, b, units } = field([[1, c, 6, 5], [0, phoenix, 5, 5], [0, c, 4, 5]], [2, null]);
    const events = applyAction(state, b, strikeBearer);
    expect(units[1].count).toBe(10);
    expect(only(events, "bannerFallen")).toEqual([{ type: "bannerFallen", side: 0, unitId: 2 }]);
    expect(gain(state, b, units[1])).toEqual(NONE);
  });

  it("falls by a spell and by a sacrifice", () => {
    const [c, f] = [creature("tPlain"), frail()];
    const cast = (spell: string, side: Side, action: (b: BattleState) => BattleAction) => {
      const { state, b } = field([[side, c, 6, 5], [0, f, 5, 5], [0, c, 4, 5], [1, c, 12, 5]], [2, null]);
      const hero = state.heroes.find((h) => h.id === b.sides[side].heroId)!;
      Object.assign(hero, { spells: [spell], mana: 500 });
      hero.primary.power = 5;
      hero.artifacts.equipped.spellbook = "spellbook";
      Object.assign(b.units[2], { count: 0, hp: 0 });
      return only(applyAction(state, b, action(b)), "bannerFallen");
    };
    const fallen = [{ type: "bannerFallen", side: 0, unitId: 2 }];
    expect(cast("lightningBolt", 1, () => ({ type: "cast", spell: "lightningBolt", target: { x: 5, y: 5 } }))).toEqual(fallen);
    expect(cast("sacrifice", 0, () => ({ type: "cast", spell: "sacrifice", target: { x: 5, y: 5 }, to: { x: 4, y: 5 } }))).toEqual(fallen);
  });

  it("falls by a tower of a siege", () => {
    const state = flatWorld(8, 8);
    const f = frail();
    const a = plainHero(state, 1, [{ creature: f, count: 1 }]);
    const c = creature("tPlain");
    const town = addTown(state, "order", ["fort"], { x: 2, y: 1, owner: 1 });
    const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: c, count: 10 }], fortLevel: 2, defenderBonuses: [] } });
    // The first volley may have come already: the bearer stands again, its banner too.
    Object.assign(b.units[0], { count: 1, hp: 1 });
    b.sides[0].banner = { unitId: 1, fallen: false, passable: true };
    expect(only(towerVolley(state, b), "bannerFallen")).toEqual([{ type: "bannerFallen", side: 0, unitId: 1 }]);
  });
});

describe("every death", () => {
  it("is told through unitFell, so that no way to die leaves a banner standing", () => {
    const files = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const tellers = Object.entries(files).filter(([path, text]) => !path.endsWith(".test.ts") && /type: "unitDied", /.test(text));
    expect(tellers.map(([path]) => path)).toEqual(["./banner.ts"]);
  });
});

describe("handing the banner over", () => {
  const pass = (unitId: number): BattleAction => ({ type: "passBanner", unitId });
  function three() {
    const c = creature("tPlain");
    return field([[0, c, 5, 5], [0, c, 1, 1], [0, c, 1, 9], [1, c, 13, 5], [1, c, 13, 9]], [1, 4]);
  }

  it("before the first action: it takes no turn, may be repeated, and the bonus moves along", () => {
    const { state, b } = three();
    expect(applyAction(state, b, pass(2))).toEqual([{ type: "bannerPassed", side: 0, unitId: 2 }]);
    expect(applyAction(state, b, pass(3))).toEqual([{ type: "bannerPassed", side: 0, unitId: 3 }]);
    expect([b.activeId, b.round, b.queue]).toEqual([1, 1, [2, 3, 4, 5]]);
    expect(b.sides[0].banner).toEqual({ unitId: 3, fallen: false, passable: true });
    expect(gains(state, b).slice(0, 3)).toEqual([NONE, NONE, BOTH]);
  });

  it("after the first action it is refused, for that side alone", () => {
    const { state, b } = three();
    applyAction(state, b, { type: "defend" });
    expect(b.sides.map((s) => s.banner?.passable)).toEqual([false, true]);
    expect(actionRefusal(state, b, pass(3))).toBe("illegal");
    const before = JSON.stringify(b);
    expect(applyAction(state, b, pass(3))).toEqual([]);
    expect(JSON.stringify(b)).toBe(before);
    b.activeId = 4;
    expect(isLegal(state, b, pass(5))).toBe(true);
  });

  it("every action the side chooses closes it", () => {
    const c = creature("tPlain");
    const shooter = creature("tShooter", { shots: 10 }, [{ id: "shooter" }]);
    const actions: [string, BattleAction, string][] = [
      ["a move", { type: "move", to: { x: 6, y: 5 } }, c],
      ["a strike", { type: "attack", targetId: 3, from: { x: 7, y: 5 } }, c],
      ["a shot", { type: "shoot", targetId: 3 }, shooter],
      ["waiting", { type: "wait" }, c],
      ["defence", { type: "defend" }, c],
      ["a spell", { type: "cast", spell: "bless", target: { x: 5, y: 5 } }, c],
    ];
    for (const [name, action, active] of actions) {
      const { state, b } = field([[0, active, 5, 5], [0, c, 1, 1], [1, c, 8, 5]], [1, null]);
      const hero = state.heroes.find((h) => h.id === b.sides[0].heroId)!;
      Object.assign(hero, { spells: ["bless"], mana: 100 });
      hero.artifacts.equipped.spellbook = "spellbook";
      expect([name, applyAction(state, b, action).length > 0]).toEqual([name, true]);
      expect([name, b.sides[0].banner?.passable]).toEqual([name, false]);
    }
  });

  it("an order to a machine the hero commands closes it, a machine that acts by itself does not", () => {
    for (const commanded of [true, false]) {
      const c = creature("tPlain");
      const { state, b, units } = field([[0, c, 5, 5], [0, c, 1, 1], [0, c, 0, 9], [1, c, 13, 5]], [1, null]);
      Object.assign(units[2], { machine: "ballista", creature: "ballista", shots: 100, count: 1, hp: 250 });
      const hero = state.heroes.find((h) => h.id === b.sides[0].heroId)!;
      hero.skills = commanded ? [{ id: "artillery", level: 1 }] : [];
      b.activeId = 3;
      b.queue = [1, 2, 4];
      if (commanded) {
        expect(applyAction(state, b, { type: "shoot", targetId: 4 }).length).toBeGreaterThan(0);
        expect(b.sides[0].banner?.passable).toBe(false);
        continue;
      }
      // The enemy acts, then the order runs over the machine, which shoots by itself, to the first stack.
      b.activeId = 4;
      b.queue = [3, 1, 2];
      const events = applyAction(state, b, { type: "defend" });
      expect(only(events, "strike").map((e) => e.attackerId)).toContain(3);
      expect([b.activeId, b.sides[0].banner?.passable]).toEqual([1, true]);
    }
  });

  it("a turn lost to a spell and the tactics phase close nothing", () => {
    const { state, b, units } = three();
    units[1].effects.push({ type: "control", subtype: "blind", value: 0, mode: "add", source: { kind: "spell", id: "blind" }, duration: { kind: "rounds", rounds: 2 } });
    b.activeId = 4;
    b.queue = [2, 3];
    applyAction(state, b, { type: "defend" });
    expect([b.activeId, b.sides[0].banner?.passable]).toEqual([3, true]);
  });

  it("goes to a living creature stack of one's own only, never to the bearer itself", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 5, 5], [0, c, 1, 1], [0, c, 1, 3], [0, c, 1, 5], [0, c, 1, 7], [0, c, 1, 9], [1, c, 13, 5]], [1, 7]);
    units[2].count = 0;
    units[3].summoned = true;
    units[4].cloneOf = 1;
    Object.assign(units[5], { machine: "ammoCart", creature: "ammoCart" });
    expect([1, 2, 3, 4, 5, 6, 7, 99].filter((id) => isLegal(state, b, pass(id)))).toEqual([2]);
    subjugate(units[1]);
    expect(isLegal(state, b, pass(2))).toBe(false);
    // An enemy stack under one's own command is not one's own.
    subjugate(units[6]);
    expect(isLegal(state, b, pass(7))).toBe(false);
  });

  it("in the tactics phase the side that places its stacks hands it over, and still may before its first action", () => {
    const { state, b } = three();
    b.phase = "tactics";
    b.sides[1].tacticsColumns = 3;
    expect([2, 5].map((id) => isLegal(state, b, pass(id)))).toEqual([false, true]);
    applyAction(state, b, { type: "tacticsMove", unitId: 5, to: { x: 13, y: 8 } });
    expect(applyAction(state, b, pass(5))).toEqual([{ type: "bannerPassed", side: 1, unitId: 5 }]);
    expect(b.phase).toBe("tactics");
    applyAction(state, b, { type: "endTactics" });
    expect(b.sides.map((s) => s.banner?.passable)).toEqual([true, true]);
    b.activeId = 5;
    expect(isLegal(state, b, pass(4))).toBe(true);
  });

  it("a side without a banner has nothing to hand over", () => {
    const { state, b } = three();
    b.sides[0].banner = null;
    expect(isLegal(state, b, pass(2))).toBe(false);
  });
});

describe("a strike and its forecast", () => {
  const terms = (state: GameState, b: BattleState, a: BattleUnit, t: BattleUnit, from = { x: a.x, y: a.y }) => strikeTerms(state, b, a, t, false, from).filter((x) => x.kind === "banner");

  it("names the change the banners of both sides make together, and nothing when it is 0", () => {
    const c = creature("tPlain");
    for (const [bearers, damage, percent] of [
      [[1, null], 210, 5],
      [[null, 2], 195, -3],
      [[1, 2], 200, null],
      [[null, null], 200, null],
    ] as [[number | null, number | null], number, number | null][]) {
      const { state, b, units } = field([[0, c, 6, 5], [1, c, 7, 5]], bearers);
      expect(damageRange(state, b, units[0], units[1], false)).toEqual([damage, damage]);
      expect(terms(state, b, units[0], units[1])).toEqual(percent === null ? [] : [{ kind: "banner", percent }]);
    }
  });

  it("counts the hex the strike is made from: a stack that walks into the radius or out of it", () => {
    const c = creature("tPlain");
    // The bearer on (4, 5); the target on (8, 5): from (7, 5) the attacker is 3 hexes from it, from (9, 5) 5 hexes.
    const { state, b, units } = field([[0, c, 9, 8], [0, c, 4, 5], [1, c, 8, 5]], [2, null]);
    const [attacker, , target] = units;
    for (const [from, damage, term] of [
      [{ x: 7, y: 5 }, 210, [{ kind: "banner", percent: 5 }]],
      [{ x: 9, y: 5 }, 200, []],
    ] as const) {
      expect(damageRange(state, b, attacker, target, false, false, { from })).toEqual([damage, damage]);
      expect(terms(state, b, attacker, target, from)).toEqual(term);
    }
    const events = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 7, y: 5 } });
    expect(blows(events)[0]).toEqual([1, 3, 210]);
  });

  it("a bearer that walks to strike has its banner with it, and the stacks it left are without", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 2, 5], [0, c, 1, 5], [1, c, 8, 5]], [1, null]);
    expect(damageRange(state, b, units[0], units[2], false, false, { from: { x: 7, y: 5 } })).toEqual([210, 210]);
    expect(blows(applyAction(state, b, { type: "attack", targetId: 3, from: { x: 7, y: 5 } }))).toEqual([
      [1, 3, 210],
      [3, 1, 195],
    ]);
    expect(gain(state, b, units[1])).toEqual(NONE);
  });

  it("a bearer that dies by the first blow: what follows is struck without it", () => {
    // A breath reaches the frail bearer behind the target; the target strikes back without the bonus, the second blow meets none.
    const [dragon, c, f] = [creature("tDragon", {}, [{ id: "breath" }, { id: "doubleStrike" }]), creature("tPlain"), creature("tFrail", { hp: 1 })];
    const { state, b } = field([[0, dragon, 6, 5], [1, c, 7, 5], [1, f, 8, 5]], [null, 3]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(blows(events)).toEqual([
      [1, 2, 195],
      [1, 3, 195],
      [2, 1, 200],
      [1, 2, 200],
    ]);
  });

  it("in whole battles between computer players every first blow lies inside the range foretold just before it", () => {
    let checked = 0;
    let named = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const state = flatWorld(8, 8);
      state.seed = seed;
      const army = (ids: string[]) => ids.map((id, i) => ({ creature: id, count: 12 + ((seed * 7 + i * 5) % 20) }));
      const a = plainHero(state, 1, army(["slinger", "shieldbearer", "standardBearer", "templar", "giantLion"]));
      const d = plainHero(state, 2, army(["falconer", "boar", "druid", "werewolf", "ancientSerpent"]), 1);
      state.map.tiles.forEach((t) => (t.terrain = seed % 2 ? "swamp" : "grass"));
      const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
      while (b.winner === null) {
        const action = chooseAction(state, b);
        if (action.type === "attack" || action.type === "shoot") {
          const [attacker, target] = [b.units.find((u) => u.id === b.activeId)!, b.units.find((u) => u.id === action.targetId)!];
          const from = action.type === "attack" ? action.from : { x: attacker.x, y: attacker.y };
          const ranged = action.type === "shoot";
          const [lo, hi] = damageRange(state, b, attacker, target, ranged, false, { from });
          const [, lucky] = damageRange(state, b, attacker, target, ranged, true, { from });
          named += strikeTerms(state, b, attacker, target, ranged, from).filter((x) => x.kind === "banner").length;
          const events = applyAction(state, b, action);
          const first = only(events, "strike")[0];
          const luck = events.slice(0, events.indexOf(first)).some((e) => e.type === "luckTriggered");
          expect(first.damage).toBeGreaterThanOrEqual(lo);
          expect(first.damage).toBeLessThanOrEqual(luck ? lucky : hi);
          checked++;
        } else applyAction(state, b, action);
      }
    }
    expect(checked).toBeGreaterThan(150);
    expect(named).toBeGreaterThan(50);
  });
});

describe("a battle without a banner", () => {
  it("plays as if there were no such rule", () => {
    const state = flatWorld(8, 8);
    const a = plainHero(state, 1, [{ creature: "militia", count: 40 }]);
    const monster = addMonster(state, { x: 2, y: 1, creature: "militia", count: 30 });
    const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "monster", monsterId: monster.id } });
    b.sides[0].banner = null;
    const events = autoResolve(state, b);
    expect(events.some((e) => e.type === "bannerFallen" || e.type === "bannerPassed")).toBe(false);
    expect(b.units.flatMap((u) => unitBonuses(state, b, u.id)).some((x) => x.source.kind === "banner")).toBe(false);
  });
});
