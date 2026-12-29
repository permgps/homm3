// The counts and the drawn armies of the balance bench. Oracle: docs/mechanics/battle-zones.md#bench.
import { describe, expect, it } from "vitest";
import { armiesBattle, benchArmy, countNeutralBattles, countPlayerDay, countTactic, damageCounts, linesOf, neutralBattlesPerWeek, noNeutralCounts, noTactics, tacticArmies } from ".";

import type { BattleEvent } from "../battle";
import { CREATURES } from "../content";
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

describe("battles with neutrals", () => {
  // Oracle: docs/mechanics/neutral-creatures.md#bench.
  const finished = (kind: string) => ({ type: "battleFinished", result: {}, target: { kind, id: 1 } }) as unknown as Parameters<typeof countNeutralBattles>[1][number];

  it("counts battles with stacks of the map from day 14 to 56, divided by the weeks of the players alive", () => {
    const counts = noNeutralCounts();
    for (const day of [13, 14, 55, 56]) countNeutralBattles(counts, [finished("monster"), finished("hero"), finished("town"), finished("guard")], day);
    const state = flatWorld(4, 4);
    state.players.push({ ...state.players[0], id: 1 }, { ...state.players[0], id: 2, eliminated: true });
    for (const day of [13, ...Array.from({ length: 7 }, (_, i) => 14 + i), 56]) countPlayerDay(counts, Object.assign(state, { day }));
    // Two battles (days 14 and 55) in one week of two living players.
    expect(neutralBattlesPerWeek(counts)).toBe(1);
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
    expect(linesOf("order", 1)).toEqual(["hurler", "spearman", "warhound", "siegeCrossbowman", "vanguardBearer", "paladin", "giantLion"]);
    expect(linesOf("forest", 1)).toEqual(["poisonSwarm", "masterFalconer", "tusker", "rogueBear", "thornDruid", "packLeader", "fangedSerpent"]);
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

describe("the tactics on the same battles", () => {
  // Oracle: docs/mechanics/battle-ai.md#bench-of-the-tactics.
  it("counts the own losses in AI value, the wins, those without a loss and the battles cut off by the last round", () => {
    const begun = battleOf([{ side: 0, creature: "archer", count: 5, x: 0, y: 5 }, { side: 0, creature: "militia", count: 4, x: 0, y: 6 }, { side: 1, creature: "militia", count: 9, x: 14, y: 5 }]);
    const count = noTactics().field.guard;
    const ended = (left: number[], round: number, winner: 0 | 1) => ({ ...begun, round, winner, units: begun.units.map((u, i) => ({ ...u, count: left[i] })) });
    countTactic(count, begun, ended([5, 4, 0], 4, 0), 0);
    countTactic(count, begun, ended([4, 2, 0], 6, 0), 0);
    countTactic(count, begun, ended([0, 0, 9], 100, 1), 0);
    const army = 5 * 135 + 4 * 85;
    expect(count).toEqual({ battles: 3, wins: 2, lost: 135 + 2 * 85 + army, army: 3 * army, unhurt: 1, rounds: 110, capped: 1 });
  });

  it("a pack is four stacks of one creature, weaker than the army; those that shoot meet it apart", () => {
    for (const meeting of ["pack", "shooterPack"] as const)
      for (const index of [0, 1, 6, 9]) {
        const [own, pack] = tacticArmies(meeting, index, ["order", "forest"]);
        expect([own.length, pack.length, new Set(pack.map((s) => s.creature)).size]).toEqual([7, 4, 1]);
        expect(CREATURES[pack[0].creature].shots > 0).toBe(meeting === "shooterPack");
        expect(armyStrength(flatWorld(4, 4), pack, null)).toBeLessThan(armyStrength(flatWorld(4, 4), own, null));
      }
  });
});
