import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import {
  battleResult,
  applyAction,
  attackHexes,
  autoResolve,
  canShoot,
  chooseAction,
  createBattle,
  damageRange,
  getUnit,
  hexDistance,
  hexNeighbors,
  isLegal,
  killsFor,
  reachable,
  splitStack,
  turnOrder,
  type BattleState,
  type BattleUnit,
} from ".";
import type { GameState } from "../core";
import { CREATURES } from "../content";
import { generateGame } from "../mapgen";
import { battleOf, flatWorld, gameOptions, versusMonster } from "../testing";

function setup(creature: string, count: number, army = [{ creature: "militia", count: 30 }]): GameState {
  const s = generateGame(gameOptions(5));
  const hero = s.heroes[0];
  hero.army = army;
  s.objects.push({ id: 99000, kind: "monster", x: hero.x + 1, y: hero.y, creature, count, disposition: "aggressive", pendingReaction: null });
  return s;
}

/** Places units by hand on an empty field for precise checks. */
function arrange(b: BattleState, positions: [number, number, number][]): void {
  b.obstacles = [];
  for (const [id, x, y] of positions) Object.assign(getUnit(b, id), { x, y });
}

describe("hex geometry", () => {
  const field = { width: 15, height: 11 };
  it("every inner hex has 6 neighbours at distance 1", () => {
    for (const h of [{ x: 5, y: 4 }, { x: 5, y: 5 }]) {
      const ns = hexNeighbors(field, h);
      expect(ns).toHaveLength(6);
      for (const n of ns) expect(hexDistance(h, n)).toBe(1);
    }
  });
  it("distance along a row and across rows", () => {
    expect(hexDistance({ x: 0, y: 0 }, { x: 14, y: 0 })).toBe(14);
    expect(hexDistance({ x: 0, y: 0 }, { x: 0, y: 2 })).toBe(2);
    expect(hexDistance({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe(1);
    expect(hexDistance({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(2);
    expect(hexDistance({ x: 1, y: 0 }, { x: 0, y: 1 })).toBe(1);
  });
});

describe("battle", () => {
  it("splits neutral stacks", () => {
    expect(splitStack(3)).toEqual([3]);
    expect(splitStack(25)).toEqual([9, 8, 8]);
    expect(splitStack(200)).toHaveLength(5);
    expect(splitStack(200).reduce((a, b) => a + b)).toBe(200);
  });

  it("is deterministic and JSON-serializable", () => {
    const s = setup("bandit", 20);
    const a = createBattle(s, versusMonster(1, 99000));
    const b: BattleState = JSON.parse(JSON.stringify(createBattle(s, versusMonster(1, 99000))));
    autoResolve(s, a);
    autoResolve(s, b);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("deploys sides on opposite edges and orders turns by speed", () => {
    const s = setup("bandit", 20, [{ creature: "militia", count: 10 }, { creature: "archer", count: 5 }]);
    const b = createBattle(s, versusMonster(1, 99000));
    expect(b.units.filter((u) => u.side === 0).every((u) => u.x === 0)).toBe(true);
    expect(b.units.filter((u) => u.side === 1).every((u) => u.x === 14)).toBe(true);
    // Bandits (speed 6) act before militia and archers (speed 4).
    expect(getUnit(b, b.activeId).creature).toBe("bandit");
    expect(turnOrder(s, b, 5).map((u) => u.creature).slice(0, 2)).toEqual(["bandit", "bandit"]);
  });

  it("movement is limited by the steps and blocked by obstacles and units", () => {
    const s = setup("sentinel", 1);
    const b = createBattle(s, versusMonster(1, 99000));
    arrange(b, [[1, 0, 5], [2, 14, 5]]);
    b.activeId = 1;
    const reach = reachable(s, b, getUnit(b, 1)); // speed 4: three steps
    for (const i of reach.keys()) expect(hexDistance(getUnit(b, 1), { x: i % 15, y: Math.floor(i / 15) })).toBeLessThanOrEqual(3);
    expect(reach.has(5 * 15 + 3)).toBe(true);
    expect(reach.has(5 * 15 + 4)).toBe(false);
    b.obstacles = [5 * 15 + 1];
    expect(reachable(s, b, getUnit(b, 1)).has(5 * 15 + 1)).toBe(false);
  });

  it("melee strike kills creatures and the target retaliates once per round", () => {
    const s = setup("bandit", 40, [{ creature: "militia", count: 30 }, { creature: "swordsman", count: 5 }]);
    const b = createBattle(s, versusMonster(1, 99000));
    const banditId = b.units.find((u) => u.side === 1)!.id;
    arrange(b, [[1, 5, 5], [2, 5, 7], [banditId, 6, 6]]);
    for (const u of b.units) if (u.side === 1 && u.id !== banditId) u.count = 0;
    b.activeId = 1;
    const target = getUnit(b, banditId);
    const before = target.count;
    const events = applyAction(s, b, { type: "attack", targetId: banditId, from: { x: 5, y: 5 } });
    const strikes = events.filter((e) => e.type === "strike");
    expect(strikes).toHaveLength(2);
    expect(strikes[1]).toMatchObject({ retaliation: true, attackerId: banditId });
    expect(target.count).toBeLessThan(before);
    expect(target.retaliationsLeft).toBe(0);
    // A second attack in the same round gets no answer.
    b.activeId = 2;
    const again = applyAction(s, b, { type: "attack", targetId: banditId, from: { x: 5, y: 7 } });
    expect(again.filter((e) => e.type === "strike")).toHaveLength(1);
  });

  it("a shooter cannot shoot with an enemy next to it", () => {
    const s = setup("bandit", 10, [{ creature: "archer", count: 10 }]);
    const b = createBattle(s, versusMonster(1, 99000));
    const archer = b.units.find((u) => u.side === 0)!;
    const enemy = b.units.find((u) => u.side === 1)!;
    b.activeId = archer.id;
    expect(canShoot(b, archer)).toBe(true);
    arrange(b, [[archer.id, 5, 5], [enemy.id, 6, 5]]);
    expect(canShoot(b, archer)).toBe(false);
    expect(isLegal(s, b, { type: "shoot", targetId: enemy.id })).toBe(false);
  });

  it("damage grows with attack over defense; defending reduces it", () => {
    const s = flatWorld(4, 4);
    const b = battleOf([
      { side: 0, creature: "swordsman", count: 10, x: 0, y: 0 },
      { side: 1, creature: "bandit", count: 10, x: 1, y: 0 },
      { side: 1, creature: "sentinel", count: 10, x: 0, y: 1 },
    ]);
    const [att, weak, strong]: BattleUnit[] = b.units;
    // brief: docs/mechanics/core-numbers.md#tests
    expect(damageRange(s, b, att, weak, false)).toEqual([36, 60]);
    expect(damageRange(s, b, att, strong, false)).toEqual([27, 46]);
    strong.defending = true;
    expect(damageRange(s, b, att, strong, false)).toEqual([26, 43]);
    expect(killsFor(s, b, weak, 9)).toBe(0);
    expect(killsFor(s, b, weak, 10)).toBe(1);
    expect(killsFor(s, b, weak, 1000)).toBe(10);
  });

  it("AI only chooses legal actions", () => {
    const s = setup("cultist", 30, [{ creature: "militia", count: 20 }, { creature: "archer", count: 10 }]);
    const b = createBattle(s, versusMonster(1, 99000));
    for (let i = 0; i < 300 && b.winner === null; i++) {
      const a = chooseAction(s, b);
      expect(isLegal(s, b, a)).toBe(true);
      applyAction(s, b, a);
    }
    expect(b.winner).not.toBeNull();
  });

  it("attack hexes include the current hex when already adjacent", () => {
    const s = setup("bandit", 5);
    const b = createBattle(s, versusMonster(1, 99000));
    const me = b.units.find((u) => u.side === 0)!;
    const foe = b.units.find((u) => u.side === 1)!;
    arrange(b, [[me.id, 5, 5], [foe.id, 6, 5]]);
    expect(attackHexes(s, b, me, foe)).toContainEqual({ x: 5, y: 5 });
  });

});

describe("damage", () => {
  // Two creatures of the test only, to reach the attack bonus cap and the
  // defense reduction cap, which no prototype creature can.
  beforeAll(() => {
    CREATURES.testStriker = { ...CREATURES.militia, attack: 70, minDamage: 2, maxDamage: 4 };
    CREATURES.testWall = { ...CREATURES.militia, defense: 40 };
    CREATURES.testWeakling = { ...CREATURES.militia, attack: 1, minDamage: 2, maxDamage: 4 };
  });
  afterAll(() => {
    delete CREATURES.testStriker;
    delete CREATURES.testWall;
    delete CREATURES.testWeakling;
  });

  /** Damage bounds of unit 1 striking unit 2. */
  const range = (attacker: string, target: string, opts: { ranged?: boolean; defending?: boolean; distance?: number } = {}) => {
    const b = battleOf([
      { side: 0, creature: attacker, count: 10, x: 0, y: 5 },
      { side: 1, creature: target, count: 10, x: opts.distance ?? 1, y: 5 },
    ]);
    b.units[1].defending = opts.defending ?? false;
    return damageRange(flatWorld(4, 4), b, b.units[0], b.units[1], opts.ranged ?? false);
  };

  it("damage: attack above defense adds 5 % per point", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 7 vs defense 3: +4 → ×1.20 of 30…50
    expect(range("swordsman", "archer")).toEqual([36, 60]);
  });

  it("damage: defense above attack removes 2.5 % per point", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 4 vs defense 10: −6 → ×0.85 of 10…30
    expect(range("militia", "sentinel")).toEqual([8, 25]);
  });

  it("damage: the attack bonus stops at +300 %", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 70 vs defense 3: +67 → ×4 of 20…40
    expect(range("testStriker", "archer")).toEqual([80, 160]);
  });

  it("damage: the defense reduction stops at −70 %", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 1 vs defense 40: −39 → ×0.30 of 20…40
    expect(range("testWeakling", "testWall")).toEqual([6, 12]);
  });

  it("damage: Defend adds 20 % defense, rounded down", () => {
    // brief: docs/mechanics/core-numbers.md#tests — defense 10 → 12: attack 7 − 12 = −5 → ×0.875 of 30…50
    expect(range("swordsman", "sentinel", { defending: true })).toEqual([26, 43]);
    // brief: docs/mechanics/core-numbers.md#tests — defense 8 → 9 (1.6 rounds down): −2 → ×0.95; without Defend −1 → ×0.975
    expect(range("swordsman", "swordsman", { defending: true })).toEqual([28, 47]);
    expect(range("swordsman", "swordsman")).toEqual([29, 48]);
  });

  it("damage: a shooter deals half in melee and beyond LONG_SHOT_DISTANCE hexes", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 6 vs defense 3: +3 → ×1.15 of 20…30
    expect(range("archer", "bandit", { ranged: true, distance: LONG_SHOT_DISTANCE })).toEqual([23, 34]);
    expect(range("archer", "bandit", { ranged: true, distance: LONG_SHOT_DISTANCE + 1 })).toEqual([11, 17]);
    expect(range("archer", "bandit")).toEqual([11, 17]);
  });

  it("damage: a won battle gives 1 experience per hit point killed", () => {
    // brief: docs/mechanics/core-numbers.md#tests — 7 bandits of 10 hp
    const b = battleOf([
      { side: 0, creature: "swordsman", count: 10, x: 0, y: 5 },
      { side: 1, creature: "bandit", count: 7, x: 14, y: 5 },
    ]);
    b.units[1].count = 0;
    b.winner = 0;
    // The experience goes to the winning side's hero (docs/mechanics/battle-heroes.md#battle-experience): side 0 has one.
    b.sides[0].heroId = 1;
    expect(battleResult(b).exp).toBe(70);
    // brief: docs/mechanics/battle-heroes.md#battle-experience — a winner without a hero gains nothing
    b.sides[0].heroId = null;
    expect(battleResult(b).exp).toBe(0);
  });
});
