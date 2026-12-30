// The battle AI among zones of control: the walk with their stops, cover, the shooter that steps back, no stalemate, the
// ballista and a subjugated stack, the placement before the battle. Oracle: docs/mechanics/battle-ai.md#tests; the places
// are literals found by hand on the field.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, autoResolve, buildSiege, chooseAction, hexDistance, isLegal, reachable, zoneOwners, type BattleAction } from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { MAX_BATTLE_ROUNDS } from "../config";
import type { BattleState, GameState } from "../core";
import { battleOf, flatWorld } from "../testing";
import { stepToward } from "./walk";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});
/** Attack and defense 5, damage 10, health 100, speed 5 (four steps), AI value 100, one hex, no shots. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", attack: 5, defense: 5, minDamage: 10, maxDamage: 10, hp: 100, speed: 5, shots: 0, size: 1, aiValue: 100, abilities: [], ...stats };
  added.push(id);
  return id;
}
const archer = (stats: Partial<CreatureDef> = {}) => creature("tArcher", { shots: 10, abilities: [{ id: "shooter" }], ...stats });

type Spec = Parameters<typeof battleOf>[0][number];
const own = (id: string, x: number, y: number, count = 10): Spec => ({ side: 0, creature: id, count, x, y });
const foe = (id: string, x: number, y: number, count = 10): Spec => ({ side: 1, creature: id, count, x, y });
/** The field on sand, where nobody is at home; the first unit acts. */
function field(units: Spec[], change: (b: BattleState) => void = () => {}): { state: GameState; b: BattleState } {
  const state = flatWorld(8, 8);
  const b = battleOf(units);
  b.terrain = "sand";
  state.battle = b;
  change(b);
  return { state, b };
}
function decide(units: Spec[], change?: (b: BattleState) => void): BattleAction {
  const { state, b } = field(units, change);
  const action = chooseAction(state, b);
  expect(isLegal(state, b, action)).toBe(true);
  return action;
}
const to = (action: BattleAction): [number, number] | string => (action.type === "move" ? [action.to.x, action.to.y] : action.type);
const wall = (x: number, but: number[]): number[] => Array.from({ length: 11 }, (_, y) => y).filter((y) => !but.includes(y)).map((y) => y * 15 + x);

describe("the walk to a far enemy", () => {
  it("goes round an enemy whose zone would hold it, when that takes fewer turns", () => {
    // From (3, 5) to a hex at (13, 5) with an enemy at (7, 5) on the straight way, which is itself no goal here. Above it
    // the way is closed, so it passes below. Five steps a turn lead to (6, 5) or (7, 6), in the zone, or to (7, 7), outside
    // it: all are seven hexes from the goal, and (7, 7) has the highest index. From the zone a single step would follow.
    const { state, b } = field([own(creature("tWalker", { speed: 7 }), 3, 5), foe(creature("tHolder"), 7, 5)], (x) => (x.obstacles = [4, 5, 6, 7, 8].map((column) => 4 * 15 + column)));
    const goal = [{ x: 13, y: 5 }];
    const walk = () => stepToward(state, b, b.units[0], reachable(state, b, b.units[0]), goal)!;
    expect([{ x: 6, y: 5 }, { x: 7, y: 6 }, { x: 7, y: 7 }].map((h) => [hexDistance(h, goal[0]), zoneOwners(b, b.units[0], h).length])).toEqual([[7, 1], [7, 1], [7, 0]]);
    expect(walk()).toEqual({ x: 7, y: 7 });
    // The same walk with the stack blinded holds to the straight way.
    b.units[1].effects = [{ type: "control", subtype: "blind", value: 0, mode: "add", source: { kind: "spell", id: "blind" }, duration: { kind: "rounds", rounds: 3 } }];
    expect(walk()).toEqual({ x: 8, y: 6 });
  });

  it("a stack that stands in the way is no wall: it may move before the walker comes", () => {
    // The one gap of a wall of obstacles at (5, 5) is taken by a fellow: the walk still leads to it.
    const walker = creature("tWalker", { speed: 3 });
    const at = to(decide([own(walker, 1, 5), own(creature("tFellow"), 5, 5), foe(creature("tFar"), 12, 5)], (b) => (b.obstacles = wall(5, [5]))));
    expect(at).toEqual([4, 5]);
  });

  it("from inside a zone it makes the one step that leaves the fewest turns", () => {
    const { state, b } = field([own(creature("tWalker", { speed: 7 }), 6, 5), foe(creature("tHolder"), 7, 5)]);
    // Out of the zone at once, by (6, 4) above or (6, 6) below: two full turns after it. Along the enemy, by (7, 4), a
    // second single step is due.
    expect(stepToward(state, b, b.units[0], reachable(state, b, b.units[0]), [{ x: 13, y: 5 }])).toEqual({ x: 6, y: 4 });
  });
});

describe("cover", () => {
  // A corridor of three rows, 4 to 6, walled above and below: the shooter in its end, the enemy four steps from it.
  const corridor = (b: BattleState) => (b.obstacles = Array.from({ length: 30 }, (_, i) => (i < 15 ? 3 * 15 + i : 7 * 15 + (i - 15))));
  const tank = () => creature("tTank", { minDamage: 1, maxDamage: 1, speed: 3 });
  const runner = (stats: Partial<CreatureDef> = {}) => creature("tRunner", { speed: 13, minDamage: 60, maxDamage: 60, ...stats });

  it("a stack without a strike stands where its zone closes the way to its shooter", () => {
    const { state, b } = field([own(tank(), 1, 4), own(archer(), 0, 5), foe(runner(), 7, 5)], corridor);
    const action = chooseAction(state, b);
    expect(action.type).toBe("move");
    applyAction(state, b, action);
    // The enemy, whoever acts between, cannot strike the shooter now.
    const shooter = b.units[1];
    const enemy = b.units[2];
    b.activeId = enemy.id;
    for (const from of [[0, 4], [1, 4], [1, 5], [0, 6], [1, 6]]) expect(isLegal(state, b, { type: "attack", targetId: shooter.id, from: { x: from[0], y: from[1] } })).toBe(false);
  });

  it("in its place already it waits, and having waited it stands", () => {
    // From (2, 5) the zone holds (2, 4), (3, 4), (2, 6), (3, 6) and the row: the whole corridor.
    const units = () => [own(tank(), 2, 5), own(archer(), 0, 5), foe(runner(), 8, 5)];
    expect(decide(units(), corridor).type).toBe("wait");
    expect(decide(units(), (b) => {
      corridor(b);
      b.units[0].waited = true;
    }).type).toBe("defend");
  });

  it("a shooter that no enemy can reach, or none can be kept from, gives no reason to stay", () => {
    const waited = (b: BattleState) => {
      corridor(b);
      b.units[0].waited = true;
    };
    // Out of the enemy's reach: the stack goes forward.
    expect(to(decide([own(tank(), 2, 5), own(archer(), 0, 5), foe(runner({ speed: 3 }), 13, 5)], waited))).toEqual([5, 5]);
    // A flyer lands behind any zone; every hex beside the shooter is within its steps.
    expect(to(decide([own(tank(), 2, 5), own(archer(), 0, 5), foe(runner({ abilities: [{ id: "flying" }] }), 7, 5)], waited))).toEqual([5, 5]);
  });

  it("a strike worth making goes before cover", () => {
    const strong = creature("tStrong", { minDamage: 50, maxDamage: 50 });
    expect(decide([own(strong, 3, 5), own(archer(), 0, 5), foe(runner(), 5, 5)], corridor).type).toBe("attack");
  });
});

describe("a shooter with an enemy beside it", () => {
  // The enemy is slow (one step) and strong: one step away and it cannot follow into a strike of the next turn… unless beside.
  const brute = (stats: Partial<CreatureDef> = {}) => creature("tBrute", { speed: 0, minDamage: 50, maxDamage: 50, ...stats });

  it("steps back when it can shoot from there and is safe", () => {
    const action = decide([own(archer(), 6, 5), foe(brute(), 7, 5)]);
    // Every step out of the zone is as good; the lowest index: (6, 4).
    expect(to(action)).toEqual([6, 4]);
  });

  it("strikes when the enemy follows it anyway", () => {
    expect(decide([own(archer({ minDamage: 20, maxDamage: 20 }), 6, 5), foe(brute({ speed: 9, minDamage: 5, maxDamage: 5 }), 7, 5)])).toMatchObject({ type: "attack", targetId: 2 });
  });

  it("strikes without shots, and when the blow is worth more than the shot", () => {
    expect(decide([own(archer(), 6, 5), foe(brute({ minDamage: 1, maxDamage: 1 }), 7, 5)], (b) => (b.units[0].shots = 0)).type).toBe("attack");
    // Two full blows now against one shot of the next turn, and an enemy that hardly strikes.
    const duellist = archer({ abilities: [{ id: "shooter" }, { id: "noMeleePenalty" }, { id: "doubleStrike" }] });
    expect(decide([own(duellist, 6, 5), foe(brute({ minDamage: 1, maxDamage: 1 }), 7, 5)]).type).toBe("attack");
  });
});

describe("no stalemate", () => {
  const slow = () => creature("tSlow", { speed: 3 });

  it("a side without shots goes forward and does not wait; one with a shooter waits first", () => {
    expect(to(decide([own(slow(), 1, 5), foe(creature("tFar"), 12, 5)]))).toEqual([4, 5]);
    expect(decide([own(slow(), 1, 5), own(archer(), 0, 0), foe(creature("tFar"), 13, 5)]).type).toBe("wait");
    // A shooter that has shot all its arrows is none.
    expect(to(decide([own(slow(), 1, 5), own(archer(), 0, 0), foe(creature("tFar"), 13, 5)], (b) => (b.units[1].shots = 0)))).toEqual([4, 5]);
  });

  /** A town with whole walls; the attacker of `attackers` has no way in, the defenders stand behind the gate at (9, 5). */
  const besieged = (units: Spec[], change: (b: BattleState) => void = () => {}) =>
    field(units, (b) => {
      b.siege = buildSiege(SIEGE_LAYOUTS[Object.keys(SIEGE_LAYOUTS)[0]], 1);
      b.obstacles = [[11, 0], [10, 2], [9, 4], [9, 6], [10, 8], [11, 10]].map(([x, y]) => y * 15 + x);
      change(b);
    });

  it("a siege nobody can win from where he stands: the defenders without shots go out through their gate", () => {
    const decided = (units: Spec[], change?: (b: BattleState) => void) => {
      const { state, b } = besieged(units, (x) => {
        x.activeId = x.units.find((u) => u.side === 1)!.id;
        change?.(x);
      });
      return to(chooseAction(state, b));
    };
    const guard = () => creature("tGuard", { speed: 7 });
    const shut = [own(slow(), 2, 5), foe(guard(), 11, 5)];
    // Five steps from (11, 5) through the gate (9, 5): as far as (6, 5).
    expect(decided(shut)).toEqual([6, 5]);
    // The attacker can still do something: they stay behind the walls.
    expect(decided([own(archer(), 2, 5), foe(guard(), 11, 5)])).toBe("defend");
    expect(decided(shut, (b) => (b.siege!.walls[0].hp = 0))).toBe("defend");
    expect(decided([own(creature("tFlyer", { speed: 1, abilities: [{ id: "flying" }] }), 2, 5), foe(guard(), 11, 5)])).toBe("defend");
    // A shooter of theirs has shots: it shoots, and they hold.
    expect(decided([...shut, foe(archer(), 13, 3)])).toBe("defend");
  });

  it("such a siege ends by blows, long before the round cap", () => {
    const { state, b } = besieged([own(slow(), 2, 5, 20), foe(creature("tGuard", { speed: 7 }), 11, 5, 10)]);
    autoResolve(state, b);
    expect(b.winner).not.toBeNull();
    expect(b.round).toBeLessThan(MAX_BATTLE_ROUNDS / 2);
  });
});

describe("the automatic ballista", () => {
  it("does not aim at a subjugated enemy stack that fights on its side, and the battle goes on", () => {
    const { state, b } = field([own(creature("tCrew"), 0, 0), own(creature("tEngine"), 0, 3, 1), foe(creature("tDear", { aiValue: 900 }), 13, 5), foe(creature("tCheap"), 13, 8)], (x) => {
      x.units[1].machine = "ballista";
      x.units[1].creature = "ballista";
      x.units[1].shots = 24;
      x.activeId = 2;
      // The dear one fights for side 0 now.
      Object.assign(x.units[2], { side: 0, effects: [{ type: "control", subtype: "hypnotize", value: 1, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 3 } }] });
    });
    expect(chooseAction(state, b)).toEqual({ type: "shoot", targetId: 4 });
    // With no other enemy left it has nothing to shoot at.
    b.units[3].count = 0;
    const action = chooseAction(state, b);
    expect(action.type).toBe("defend");
    expect(isLegal(state, b, action)).toBe(true);
  });

  it("spares its own subjugated stack that fights against it now, and plays its turns by itself to the end of the battle", () => {
    // No hero leads the engine, so the core plays its turn within that of another stack; the dear one is worth the most.
    const { state, b } = field([own(creature("tCrew", { speed: 9 }), 0, 0, 40), own(creature("tEngine"), 0, 3, 1), foe(creature("tDear", { aiValue: 900, hp: 400 }), 13, 5), own(creature("tLost", { aiValue: 900 }), 13, 8)], (x) => {
      Object.assign(x.units[1], { machine: "ballista", creature: "ballista", shots: 24 });
      const under = (side: 0 | 1): Partial<BattleState["units"][number]> => ({ side: side === 0 ? 1 : 0, effects: [{ type: "control", subtype: "hypnotize", value: side, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 3 } }] });
      Object.assign(x.units[2], under(1));
      Object.assign(x.units[3], under(0));
    });
    const events: ReturnType<typeof applyAction> = [];
    while (b.winner === null && b.round < MAX_BATTLE_ROUNDS) {
      const action = chooseAction(state, b);
      expect(isLegal(state, b, action), JSON.stringify(action)).toBe(true);
      const done = applyAction(state, b, action);
      expect(done.length).toBeGreaterThan(0);
      events.push(...done);
    }
    expect(b.winner).toBe(0);
    const round = events.findIndex((e) => e.type === "roundStarted");
    const shots = events.flatMap((e, i) => (e.type === "strike" && e.attackerId === 2 ? [[i < round, e.targetId]] : []));
    // Nobody to shoot at while both are subjugated; afterwards the enemy alone.
    expect(shots.filter(([early]) => early)).toEqual([]);
    expect(new Set(shots.map(([, target]) => target))).toEqual(new Set([3]));
  });
});

describe("the placement before the battle", () => {
  /** The places of side 0 after the tactics phase with a strip of `columns`. */
  function placed(units: Spec[], columns: number, change: (b: BattleState) => void = () => {}): [number, number][] {
    const { state, b } = field([...units, foe("militia", 14, 0)], (x) => {
      Object.assign(x, { phase: "tactics", activeId: -1, queue: [], round: 0 });
      x.sides[0].tacticsColumns = columns;
      change(x);
    });
    let moves = 0;
    for (let action = chooseAction(state, b); action.type !== "endTactics" && moves < 30; action = chooseAction(state, b), moves++) {
      expect(isLegal(state, b, action)).toBe(true);
      applyAction(state, b, action);
    }
    expect(moves).toBeLessThan(30);
    return units.map((_, i) => [b.units[i].x, b.units[i].y]);
  }
  const hardy = () => creature("tHardy", { hp: 200, defense: 10 });
  const frail = () => creature("tFrail", { hp: 50, defense: 1 });

  it("the sturdiest stack stands before the most valuable shooter, the next before the next", () => {
    const dear = archer({ aiValue: 500 });
    const cheap = creature("tSling", { shots: 9, abilities: [{ id: "shooter" }] });
    expect(placed([own(frail(), 0, 0), own(hardy(), 0, 2), own(cheap, 0, 6), own(dear, 0, 8)], 3)).toEqual([[1, 6], [1, 8], [0, 6], [0, 8]]);
  });

  it("without room before the shooter the stack is put aslant, and without that stays where it is", () => {
    expect(placed([own(hardy(), 0, 2), own(archer(), 0, 8)], 1)).toEqual([[0, 7], [0, 8]]);
    expect(placed([own(hardy(), 0, 2), own(archer(), 0, 8)], 1, (b) => (b.obstacles = [7 * 15, 9 * 15]))).toEqual([[0, 2], [0, 8]]);
    // (1, 8) is an obstacle: of the hexes aslant before (0, 8), an even row, the upper one (0, 7).
    expect(placed([own(hardy(), 0, 2), own(archer(), 0, 8)], 3, (b) => (b.obstacles = [8 * 15 + 1]))).toEqual([[0, 7], [0, 8]]);
  });

  it("the shooters take their relief first, the cover follows them; a two-hex stack stands with its tail before the shooter", () => {
    expect(placed([own(hardy(), 0, 2), own(archer(), 0, 8)], 4, (b) => (b.relief = [{ x: 2, y: 5, kind: "hill" }]))).toEqual([[3, 5], [2, 5]]);
    const beast = creature("tBeast", { hp: 300, size: 2 });
    expect(placed([own(beast, 1, 2), own(archer(), 0, 8)], 4)).toEqual([[2, 8], [0, 8]]);
  });
});
