// The counts and the drawn armies of the balance bench. Oracle: docs/mechanics/battle-zones.md#bench.
import { describe, expect, it } from "vitest";
import { armiesBattle, benchArmy, damageCounts, linesOf } from ".";
import type { BattleEvent } from "../battle";
import { armyStrength } from "../hero";
import { battleOf, flatWorld } from "../testing";

describe("who does the damage", () => {
  it("counts the shots of creature stacks against all strikes: blows, retaliations, the ballista's shots too", () => {
    const begun = battleOf([{ side: 0, creature: "archer", count: 5, x: 0, y: 5 }, { side: 0, creature: "militia", count: 1, x: 0, y: 6 }, { side: 1, creature: "militia", count: 5, x: 14, y: 5 }]);
    begun.units[1].machine = "ballista";
    const strike = (attackerId: number, damage: number, ranged: boolean, retaliation = false) => ({ type: "strike", attackerId, targetId: 9, damage, ranged, retaliation }) as unknown as BattleEvent;
    expect(damageCounts(begun, [strike(1, 30, true), strike(2, 20, true), strike(3, 40, false), strike(1, 10, false, true), { type: "roundStarted", round: 2 }])).toEqual({ shots: 30, all: 100 });
  });
});

describe("the armies of equal strength", () => {
  it("the bits of the number: who begins, the faction, the stage", () => {
    const of = (n: number) => armiesBattle(n, ["a", "b"] as never);
    expect(of(0)).toEqual({ kinds: ["meleeOnly", "halfShooters"], faction: "a", stage: 0 });
    expect(of(1)).toEqual({ kinds: ["halfShooters", "meleeOnly"], faction: "a", stage: 0 });
    expect(of(2)).toEqual({ kinds: ["meleeOnly", "halfShooters"], faction: "b", stage: 0 });
    expect(of(7)).toEqual({ kinds: ["halfShooters", "meleeOnly"], faction: "b", stage: 1 });
    expect(of(8)).toEqual(of(0));
  });

  it("the upgraded stage takes the form that goes for attack where there are two", () => {
    expect(linesOf("order", 1)).toEqual(["hurler", "ironclad", "warhound", "siegeCrossbowman", "guardCaptain", "paladin", "giantLion"]);
    expect(linesOf("forest", 1)).toEqual(["royalSwarm", "masterFalconer", "tusker", "rogueBear", "thornDruid", "packLeader", "ancientSerpent"]);
  });

  it.each([["order", 0], ["order", 1], ["forest", 0], ["forest", 1]] as const)("%s, stage %i: 30 000 each, one stack a line, half of it shooting", (faction, stage) => {
    const state = flatWorld(4, 4);
    const [melee, half] = [benchArmy("meleeOnly", faction, stage), benchArmy("halfShooters", faction, stage)];
    expect([melee.length, half.length]).toEqual([5, 7]);
    // Whole creatures: at most half of the dearest one off in each line.
    for (const army of [melee, half]) expect(Math.abs(armyStrength(state, army, null) - 30_000)).toBeLessThan(6000);
    const shooting = armyStrength(state, half.slice(0, 2), null);
    expect(Math.abs(shooting - 15_000)).toBeLessThan(1000);
  });
});
