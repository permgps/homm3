// The steps of a stack in one battle turn. Oracle: docs/mechanics/battle-zones.md#tests; the expected numbers are
// literals of the brief, those of the order of turns and of the hero's day were read off the game before the rule.
import { afterEach, describe, expect, it } from "vitest";
import { battleSteps, reachable, towerVolley, turnOrder, createBattle } from ".";
import { CREATURES, type CreatureDef } from "../content";
import type { BattleState, Bonus, GameState } from "../core";
import { heroMovementPoints } from "../hero";
import { addHero, addTown, battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", speed: 5, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

/** One stack at (1, 5) on sand, where nobody is at home; the enemy stands in the far corner. */
function alone(id: string): { state: GameState; b: BattleState } {
  const state = flatWorld(8, 8);
  const b = battleOf([
    { side: 0, creature: id, count: 5, x: 1, y: 5 },
    { side: 1, creature: "militia", count: 5, x: 14, y: 0 },
  ]);
  b.terrain = "sand";
  return { state, b };
}
const speedEffect = (value: number): Bonus => ({ type: "speed", value, mode: "add", source: { kind: "spell", id: "haste" }, duration: { kind: "rounds", rounds: 3 } });
/** The greatest x the first unit reaches in its row 5. */
const farthest = ({ state, b }: { state: GameState; b: BattleState }): number => Math.max(...[...reachable(state, b, b.units[0]).keys()].filter((i) => Math.floor(i / b.width) === 5).map((i) => i % b.width));

describe("battle steps", () => {
  // speed: steps, every boundary of the table and beyond it
  it.each([[0, 0], [1, 1], [2, 2], [3, 3], [4, 3], [5, 4], [6, 4], [7, 5], [9, 5], [10, 6], [12, 6], [13, 7], [14, 7], [25, 7]])("table: speed %i gives %i steps, on foot and in the air", (speed, steps) => {
    const walker = alone(creature("tWalk", { speed }));
    expect(battleSteps(walker.state, walker.b, walker.b.units[0])).toBe(steps);
    const flyer = alone(creature("tFly", { speed, abilities: [{ id: "flying" }] }));
    for (const s of [walker, flyer]) {
      if (steps === 0) expect(reachable(s.state, s.b, s.b.units[0]).size).toBe(0);
      else expect(farthest(s)).toBe(1 + steps);
    }
  });

  it("haste and slowing change the speed, and the steps follow through the table", () => {
    const s = alone(creature("tWalk", { speed: 6 }));
    const steps = (value: number) => {
      s.b.units[0].effects = [speedEffect(value)];
      return battleSteps(s.state, s.b, s.b.units[0]);
    };
    // 6 + 3 = 9, 6 + 5 = 11, 6 − 1 = 5, 6 − 3 = 3, below nothing
    expect([steps(3), steps(5), steps(-1), steps(-3), steps(-9)]).toEqual([5, 6, 4, 3, 0]);
  });

  it("swamp costs two points of the steps, and too few points still make one step into it", () => {
    const over = (speed: number) => {
      const s = alone(creature("tWalk", { speed }));
      s.b.relief = Array.from({ length: 88 }, (_, i) => ({ x: 2 + (i % 8), y: Math.floor(i / 8), kind: "swamp" }));
      return farthest(s);
    };
    // speed 1: one point, 2: two, 5: four, 7: five, 10: six
    expect([over(1), over(2), over(5), over(7), over(10)]).toEqual([2, 2, 3, 3, 4]);
    const still = alone(creature("tStill", { speed: 0 }));
    still.b.relief = [{ x: 2, y: 5, kind: "swamp" }];
    expect(reachable(still.state, still.b, still.b.units[0]).size).toBe(0);
  });

  it("steps of the present creatures", () => {
    const want: Record<number, string> = {
      3: "slinger shieldbearer militia archer sentinel boneWarrior earthSpirit",
      4: "hurler ironclad crossbowman heavyCrossbowman siegeCrossbowman standardBearer templar falconer masterFalconer boar brownBear rogueBear stoneBear druid archdruid thornDruid swordsman bandit cultist warden fireSpirit waterSpirit",
      5: "wolfhound guardCaptain paladin oathkeeper sunLion hornetSwarm royalSwarm tusker werewolf marauder airSpirit",
      6: "warhound giantLion packLeader emeraldSerpent",
      7: "ancientSerpent",
    };
    const all = Object.entries(want).flatMap(([steps, ids]) => ids.split(" ").map((id) => [id, Number(steps)]));
    expect(all).toHaveLength(45);
    for (const [id, steps] of all) {
      const s = alone(id as string);
      expect(battleSteps(s.state, s.b, s.b.units[0]), id as string).toBe(steps);
    }
  });

  it("the order of turns goes on reading the speed", () => {
    const state = flatWorld(8, 8);
    const ids = ["militia", "slinger", "ironclad", "templar", "wolfhound", "sunLion", "ancientSerpent", "archer"];
    const b = battleOf(ids.map((creature, i) => ({ side: (i % 2) as 0 | 1, creature, count: 5, x: i % 2 ? 14 : 0, y: i })));
    b.terrain = "sand";
    b.phase = "tactics";
    expect(turnOrder(state, b, 8).map((u) => u.creature)).toEqual(["ancientSerpent", "sunLion", "wolfhound", "templar", "ironclad", "militia", "slinger", "archer"]);
  });

  it("the hero's day goes on reading the speed of the slowest creature", () => {
    const state = flatWorld(8, 8);
    const points = ["militia", "ironclad", "wolfhound", "warhound", "ancientSerpent"].map((creature) => heroMovementPoints(state, addHero(state, { x: 1, y: 1, army: [{ creature, count: 5 }] })));
    expect(points).toEqual([1560, 1630, 1830, 2000, 2000]);
  });

  it("a tower rates a stack by the turns its steps need to a defender", () => {
    // Speed 9 is five steps, speed 4 three. Of equal scores the later slot is shot at: the slow one.
    const state = flatWorld(8, 8);
    state.players.push({ ...structuredClone(state.players[0]), id: 1 });
    const hero = addHero(state, { x: 2, y: 2, army: [{ creature: creature("tQuick", { speed: 9, hp: 1000 }), count: 5 }, { creature: creature("tSlow", { speed: 4, hp: 1000 }), count: 5 }] });
    const town = addTown(state, "order", ["villageHall", "fort", "citadel"], { x: 3, y: 2, owner: 1 });
    const army = [{ creature: creature("tGuard"), count: 5 }];
    const b = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army, fortLevel: 2, defenderBonuses: [] } });
    const [slow, quick] = ["tSlow", "tQuick"].map((id) => b.units.find((u) => u.creature === id)!);
    const guard = b.units.find((u) => u.creature === "tGuard")!;
    const shotAt = (gap: number) => {
      Object.assign(guard, { x: 12, y: 5 });
      Object.assign(slow, { x: 12 - gap, y: 5 });
      Object.assign(quick, { x: 12 - gap, y: 4 });
      const shot = towerVolley(state, b).find((e) => e.type === "towerShot");
      return shot?.type === "towerShot" ? shot.targetId : null;
    };
    // Gap 5: the quick one is there this turn (5 + 1), the slow one (3 + 1) is not, although its speed 4 + 1 would be.
    expect(shotAt(5)).toBe(quick.id);
    // Gap 10: within 2 × 5 + 1 of the quick one only.
    expect(shotAt(10)).toBe(quick.id);
  });
});
