// Surround: a melee strike deals more for every other living stack that fights for the attacker's side beside the
// target. Oracle: docs/mechanics/surround.md (Tests). The test creature's stack deals 200 without the bonus; every
// expected number is the brief's literal. Rows of the field (odd rows sit half a hex to the right): the neighbours
// of (7, 5) are (8, 5), (8, 4), (7, 4), (6, 5), (7, 6) and (8, 6).
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { applyAction, createBattle, damageRange, ownerSide, strikeTerms, surroundingUnits, type BattleEvent, type StrikeMods } from ".";
import { CREATURES, FACTIONS, HEROES, HERO_DEF_NAMES, type AbilitySpec, type CreatureDef } from "../content";
import type { BattleState, BattleUnit, Bonus, GameState, Hero, Side } from "../core";
import { addHero, addTown, battleOf, flatWorld } from "../testing";

const TEST_HERO = "testSurroundHero";
const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack 10, defense 10, damage 20, health 100000 (a blow kills nobody), speed 5, one hex, no shots; overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}, abilities: AbilitySpec[] = []): string {
  creatureTable[id] = {
    ...CREATURES.militia,
    faction: "neutral",
    attack: 10,
    defense: 10,
    minDamage: 20,
    maxDamage: 20,
    hp: 100_000,
    speed: 5,
    shots: 0,
    size: 1,
    abilities,
    ...stats,
  };
  added.push(id);
  return id;
}

type Spec = { side: Side; creature: string; count: number; x: number; y: number };
const unit = (side: Side, c: string, count: number, x: number, y: number): Spec => ({ side, creature: c, count, x, y });
const world = (): GameState => flatWorld(8, 8);

/** The attacker (10 creatures, side 0) at (6, 5), the target (side 1) at (7, 5), then the helpers of side 0. */
function field(attacker: string, target: string, helpers: [number, number][], helper = attacker) {
  const b = battleOf([unit(0, attacker, 10, 6, 5), unit(1, target, 10, 7, 5), ...helpers.map(([x, y]) => unit(0, helper, 1, x, y))]);
  return { b, attacker: b.units[0], target: b.units[1], helpers: b.units.slice(2) };
}

/** The damage of one strike of the test creature (its two bounds are the same). */
function damage(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged = false, lucky = false, mods: StrikeMods = {}): number {
  const [lo, hi] = damageRange(state, b, attacker, target, ranged, lucky, mods);
  expect(hi).toBe(lo);
  return lo;
}

/** A war machine's unit in the place of a hand-made one. */
function asMachine(u: BattleUnit, machine: "ballista" | "ammoCart"): void {
  u.creature = machine;
  u.machine = machine;
}

/** Subjugation as the spell leaves it: the stack fights for the other side, the effect keeps its home side. */
function subjugate(u: BattleUnit): void {
  const home = u.side;
  const effect: Bonus = { type: "control", subtype: "hypnotize", value: home, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 3 } };
  u.effects.push(effect);
  u.side = home === 0 ? 1 : 0;
}

type Strike = Extract<BattleEvent, { type: "strike" }>;
const strikes = (events: BattleEvent[]): Strike[] => events.filter((e): e is Strike => e.type === "strike");
/** Each strike as [target id, damage, stacks counted]. */
const told = (events: BattleEvent[]) => strikes(events).map((e) => [e.targetId, e.damage, e.surround]);
const strikesOf = (events: BattleEvent[], attacker: BattleUnit) => told(strikes(events).filter((e) => e.attackerId === attacker.id));

const AROUND: [number, number][] = [
  [7, 4],
  [8, 4],
  [8, 5],
  [8, 6],
];

describe("surround: how many stacks help", () => {
  // brief: docs/mechanics/surround.md#tests — 0, 1, 2, 3, 4 others: 200, 220, 240, 260, 260
  for (const [n, want, percent] of [
    [0, 200, null],
    [1, 220, 10],
    [2, 240, 20],
    [3, 260, 30],
    [4, 260, 30],
  ] as const) {
    it(`${n} other stacks beside the target: ${want} instead of 200`, () => {
      const state = world();
      const own = creature("tOwn");
      const f = field(own, creature("tFoe"), AROUND.slice(0, n));
      // An own stack two hexes away and an enemy stack beside the target help nobody.
      const far = battleOf([unit(0, own, 1, 9, 5), unit(1, own, 1, 7, 6)]).units;
      f.b.units.push({ ...far[0], id: 90 }, { ...far[1], id: 91 });
      expect(damage(state, f.b, f.attacker, f.target)).toBe(want);
      expect(strikeTerms(state, f.b, f.attacker, f.target, false, f.attacker)).toEqual(percent === null ? [] : [{ kind: "surround", percent }]);
      // Every one that helps is named, also the fourth, whom the bonus no longer counts.
      expect(surroundingUnits(f.b, f.attacker, f.target, false).map((u) => u.id)).toEqual(f.helpers.map((u) => u.id));
      const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
      expect(strikesOf(events, f.attacker)).toEqual([[f.target.id, want, Math.min(3, n)]]);
    });
  }
});

describe("surround: inside the sum of increases", () => {
  /** Side 0 led by a hero with the expert melee skill and nothing else. */
  function led(state: GameState, b: BattleState): void {
    HEROES[TEST_HERO] = { faction: Object.keys(FACTIONS)[0], classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
    HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
    const hero: Hero = addHero(state, { x: 1, y: 1, defId: TEST_HERO });
    hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    hero.skills = [{ id: "offense", level: 3 }];
    hero.artifacts = { equipped: {}, locked: [], backpack: [] };
    hero.effects = [];
    b.sides[0].heroId = hero.id;
  }

  it("is added to the attack bonus, the melee skill and luck, not multiplied with them", () => {
    const state = world();
    const f = field(creature("tOwn", { attack: 20 }), creature("tFoe"), AROUND.slice(0, 2));
    led(state, f.b);
    // 200 × (1 + 0.5 + 0.3 + 0.2) = 400; a product would give 200 × 1.8 × 1.2 = 432
    expect(damage(state, f.b, f.attacker, f.target)).toBe(400);
    // with luck 200 × (1 + 0.5 + 0.3 + 0.2 + 1) = 600
    expect(damage(state, f.b, f.attacker, f.target, false, true)).toBe(600);
  });

  it("the reducers multiply the sum as before", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe", { defense: 20 }), AROUND.slice(0, 2));
    // 200 × 1.2 × (1 − 0.25) = 180
    expect(damage(state, f.b, f.attacker, f.target)).toBe(180);
  });

  it("the damage is rounded down once, at the end", () => {
    const state = world();
    const f = field(creature("tOwn", { minDamage: 7, maxDamage: 7 }), creature("tFoe"), AROUND.slice(0, 3));
    f.attacker.count = 1;
    const with_ = (n: number) => {
      f.helpers.forEach((u, i) => (u.count = i < n ? 1 : 0));
      return damage(state, f.b, f.attacker, f.target);
    };
    // 7.7 → 7, 8.4 → 8, 9.1 → 9
    expect([with_(1), with_(2), with_(3)]).toEqual([7, 8, 9]);
  });
});

describe("surround: who counts", () => {
  it("a dead stack and a war machine do not, a summoned stack and a copy do", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe"), AROUND.slice(0, 1));
    const [helper] = f.helpers;
    expect(damage(state, f.b, f.attacker, f.target), "living stack").toBe(220);
    helper.summoned = true;
    expect(damage(state, f.b, f.attacker, f.target), "summoned stack").toBe(220);
    helper.cloneOf = f.attacker.id;
    expect(damage(state, f.b, f.attacker, f.target), "copy").toBe(220);
    helper.count = 0;
    expect(damage(state, f.b, f.attacker, f.target), "dead stack").toBe(200);
    helper.count = 1;
    asMachine(helper, "ammoCart");
    expect(damage(state, f.b, f.attacker, f.target), "war machine").toBe(200);
  });

  it("a subjugated stack helps the side it fights for now, not its home side", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe"), [[7, 4]]);
    // An own stack the enemy subjugated no longer helps …
    subjugate(f.helpers[0]);
    expect(ownerSide(f.helpers[0])).toBe(0);
    expect(damage(state, f.b, f.attacker, f.target), "own stack lost to the enemy").toBe(200);
    // … but it helps the enemy: the target strikes a stack of side 0 it stands beside.
    const g = field(creature("tOwn2"), creature("tFoe2"), []);
    g.b.units.push({ ...battleOf([unit(0, "tOwn2", 1, 5, 5)]).units[0], id: 3 });
    subjugate(g.b.units[2]);
    expect(damage(state, g.b, g.target, g.attacker), "it helps its new side").toBe(220);
    // An enemy stack that side 0 subjugated helps side 0.
    const h = field(creature("tOwn3"), creature("tFoe3"), []);
    h.b.units.push({ ...battleOf([unit(1, "tFoe3", 1, 8, 5)]).units[0], id: 3 });
    expect(damage(state, h.b, h.attacker, h.target), "enemy stack").toBe(200);
    subjugate(h.b.units[2]);
    expect(ownerSide(h.b.units[2])).toBe(1);
    expect(damage(state, h.b, h.attacker, h.target), "enemy stack subjugated by side 0").toBe(220);
  });

  it("a large target is flanked at either of its hexes", () => {
    const state = world();
    // Side 1 looks left: the head at (7, 5), the back hex at (8, 5); (9, 5) and (9, 4) touch only the back hex.
    const f = field(creature("tOwn"), creature("tGiant", { size: 2 }), [
      [9, 5],
      [9, 4],
    ]);
    expect(damage(state, f.b, f.attacker, f.target)).toBe(240);
  });

  it("a large neighbour touching the target with both hexes counts once", () => {
    const state = world();
    // Side 0 looks right: the head at (8, 4), the back hex at (7, 4), both next to (7, 5).
    const f = field(creature("tOwn"), creature("tFoe"), [[8, 4]], creature("tGiant", { size: 2 }));
    expect(damage(state, f.b, f.attacker, f.target)).toBe(220);
    // Touching with the back hex alone it still counts: the head at (9, 4), the back hex at (8, 4).
    f.helpers[0].x = 9;
    expect(damage(state, f.b, f.attacker, f.target)).toBe(220);
  });
});

describe("surround: strikes without it", () => {
  it("a retaliation gets nothing from the stacks beside the attacker", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe"), [[7, 4]]);
    // Two stacks of the target's side stand beside the attacker at (6, 5).
    const foes = battleOf([unit(1, "tFoe", 1, 5, 5), unit(1, "tFoe", 1, 6, 4)]).units;
    f.b.units.push({ ...foes[0], id: 90 }, { ...foes[1], id: 91 });
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(told(events)).toEqual([
      [f.target.id, 220, 1],
      [f.attacker.id, 200, 0],
    ]);
    expect(damage(state, f.b, f.target, f.attacker, false, false, { retaliation: true })).toBe(200);
    // The same stack striking on its own turn does get it.
    expect(damage(state, f.b, f.target, f.attacker)).toBe(240);
  });

  it("a shot gets nothing", () => {
    const state = world();
    const b = battleOf([unit(0, creature("tArcher", { shots: 5 }, [{ id: "shooter" }]), 10, 7 - LONG_SHOT_DISTANCE, 5), unit(1, creature("tFoe"), 10, 7, 5), unit(0, "tArcher", 1, 7, 4)]);
    expect(damage(state, b, b.units[0], b.units[1], true)).toBe(200);
    expect(strikeTerms(state, b, b.units[0], b.units[1], true, b.units[0])).toEqual([]);
    const events = applyAction(state, b, { type: "shoot", targetId: 2 });
    expect(told(events)).toEqual([[2, 200, 0]]);
  });

  it("a strike of a war machine gets nothing", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe"), AROUND);
    expect(strikeTerms(state, f.b, f.attacker, f.target, false, f.attacker)).toEqual([{ kind: "surround", percent: 30 }]);
    asMachine(f.attacker, "ballista");
    expect(strikeTerms(state, f.b, f.attacker, f.target, false, f.attacker)).toEqual([]);
  });

  it("a target on the attacker's own side gives nothing", () => {
    const state = world();
    const own = creature("tOwn");
    const f = field(own, creature("tFoe"), AROUND.slice(0, 2));
    expect(damage(state, f.b, f.attacker, f.target)).toBe(240);
    f.target.side = 0;
    expect(damage(state, f.b, f.attacker, f.target)).toBe(200);
  });
});

describe("surround: several blows and several targets", () => {
  it("each blow of a double strike counts the field as it is at that blow", () => {
    const state = world();
    // The breath of the first blow kills the frail helper behind the target; the one at (7, 4) stays.
    const dragon = creature("tDragon", {}, [{ id: "doubleStrike" }, { id: "breath" }]);
    const f = field(dragon, creature("tFoe"), [[8, 5]], creature("tFrail", { hp: 1 }));
    f.b.units.push({ ...battleOf([unit(0, dragon, 1, 7, 4)]).units[0], id: 4 });
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    // The breath on its own side gets no bonus; the second blow has one helper less.
    expect(strikesOf(events, f.attacker)).toEqual([
      [f.target.id, 240, 2],
      [f.helpers[0].id, 200, 0],
      [f.target.id, 220, 1],
    ]);
  });

  it("both blows of a double strike get the bonus", () => {
    const state = world();
    const f = field(creature("tTwice", {}, [{ id: "doubleStrike" }]), creature("tFoe"), AROUND.slice(0, 3));
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(strikesOf(events, f.attacker)).toEqual([
      [f.target.id, 260, 3],
      [f.target.id, 260, 3],
    ]);
  });

  it("breath counts the neighbours of each target", () => {
    const state = world();
    const f = field(creature("tDragon", {}, [{ id: "breath" }]), creature("tFoe"), [
      [8, 4], // beside both targets
      [9, 5], // beside the second only
    ]);
    f.b.units.push({ ...battleOf([unit(1, "tFoe", 10, 8, 5)]).units[0], id: 9 });
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(strikesOf(events, f.attacker)).toEqual([
      [f.target.id, 220, 1],
      [9, 240, 2],
    ]);
  });

  it("an attack on all around counts the neighbours of each target", () => {
    const state = world();
    const f = field(creature("tLion", {}, [{ id: "attackAllAdjacent" }]), creature("tFoe"), [
      [8, 5],
      [8, 4], // two beside the first target
      [4, 5], // one beside the second, which stands at (5, 5)
    ]);
    f.b.units.push({ ...battleOf([unit(1, "tFoe", 10, 5, 5)]).units[0], id: 9 });
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(strikesOf(events, f.attacker)).toEqual([
      [f.target.id, 240, 2],
      [9, 220, 1],
    ]);
  });

  it("a front arc counts the neighbours of each target", () => {
    const state = world();
    const f = field(creature("tHydra", {}, [{ id: "frontArcAttack" }]), creature("tFoe"), [
      [8, 5],
      [8, 6], // two beside the first target
      [6, 4], // one beside the second, which stands at (7, 4)
    ]);
    f.b.units.push({ ...battleOf([unit(1, "tFoe", 10, 7, 4)]).units[0], id: 9 });
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(strikesOf(events, f.attacker)).toEqual([
      [f.target.id, 240, 2],
      [9, 220, 1],
    ]);
  });
});

describe("surround: everywhere the same, nothing stored", () => {
  it("holds in a siege and for neutral stacks", () => {
    const state = world();
    const own = creature("tOwn");
    const foe = creature("tFoe");
    const hero = addHero(state, { x: 1, y: 1, army: [{ creature: own, count: 10 }, { creature: own, count: 1 }] });
    hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    hero.skills = [];
    hero.artifacts = { equipped: {}, locked: [], backpack: [] };
    const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall", "fort"], { x: 3, y: 2, owner: null });
    const army = [{ creature: foe, count: 10 }, { creature: foe, count: 1 }];
    const b = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army, fortLevel: 1, defenderBonuses: [] } });
    expect(b.siege).not.toBeNull();
    const [attacker, helper] = b.units.filter((u) => u.side === 0 && u.machine === null);
    const [target, second] = b.units.filter((u) => u.side === 1 && u.machine === null);
    // Out in front of the walls: the attacker and its helper at two sides of the target.
    const put = (u: BattleUnit, x: number, y: number) => Object.assign(u, { x, y, effects: [] });
    put(attacker, 3, 5);
    put(target, 4, 5);
    put(helper, 5, 5);
    put(second, 2, 5);
    b.sides[0].heroId = b.sides[1].heroId = null;
    b.sides[0].banner = null;
    const lone = (u: BattleUnit) => ({ ...b, units: b.units.filter((x) => x.id !== u.id) });
    const attack = damageRange(state, b, attacker, target, false)[0];
    const alone = damageRange(state, lone(helper), attacker, target, false)[0];
    expect([alone, attack]).toEqual([200, 220]);
    // The garrison without a hero gets it too: its second stack stands beside the attacker.
    expect(damageRange(state, lone(second), target, attacker, false)[0]).toBe(200);
    expect(damageRange(state, b, target, attacker, false)[0]).toBe(220);
  });

  it("reading the forecast changes nothing, and a strike leaves no trace of the bonus in the battle", () => {
    const state = world();
    const f = field(creature("tOwn"), creature("tFoe"), AROUND);
    const before = JSON.stringify(f.b);
    expect(damage(state, f.b, f.attacker, f.target)).toBe(260);
    expect(JSON.stringify(f.b)).toBe(before);
    const events = applyAction(state, f.b, { type: "attack", targetId: f.target.id, from: { x: 6, y: 5 } });
    expect(strikesOf(events, f.attacker)).toEqual([[f.target.id, 260, 3]]);
    expect(JSON.stringify(f.b)).not.toContain("surround");
  });
});

describe("a strike planned from another hex", () => {
  // brief: docs/mechanics/surround.md#formula — the hex of the strike; the charge is 6 % per hex of the run-up
  it("is computed there, with the run-up that leads there, and equals the strike that is made", () => {
    const state = world();
    const rider = creature("tRider", {}, [{ id: "chargeBonus" }]);
    const b = battleOf([unit(0, rider, 10, 2, 5), unit(1, creature("tFoe"), 10, 7, 5), unit(0, rider, 1, 8, 5), unit(0, rider, 1, 8, 4)]);
    const [attacker, target] = b.units;
    const from = { x: 6, y: 5 };
    // 200 × (1 + 4 × 0.06 + 2 × 0.1) = 288
    expect(damage(state, b, attacker, target, false, false, { from })).toBe(288);
    expect(strikeTerms(state, b, attacker, target, false, from)).toEqual([{ kind: "surround", percent: 20 }]);
    // Without the hex: a strike from where the stack stands, no run-up.
    expect(damage(state, b, attacker, target)).toBe(240);
    const events = applyAction(state, b, { type: "attack", targetId: target.id, from });
    expect(strikesOf(events, attacker)).toEqual([[target.id, 288, 2]]);
  });

  it("a shot from another hex loses half from more than LONG_SHOT_DISTANCE hexes away, counted from that hex", () => {
    const state = world();
    const b = battleOf([unit(0, creature("tArcher", { shots: 5 }, [{ id: "shooter" }]), 10, 0, 5), unit(1, creature("tFoe"), 10, LONG_SHOT_DISTANCE + 1, 5)]);
    expect(damage(state, b, b.units[0], b.units[1], true)).toBe(100);
    expect(damage(state, b, b.units[0], b.units[1], true, false, { from: { x: 1, y: 5 } })).toBe(200);
  });
});
