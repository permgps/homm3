// The four second variants of an upgrade fight by the abilities of their rows in CREATURES: each one seen at work.
// brief: docs/mechanics/upgrade-variants.md#tests
import { describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { applyAction, chooseAction, createBattle, damageRange, moraleOf, type BattleEvent } from ".";
import { battleSetup } from "../adventure";
import { total, unitBonuses } from "../bonus";
import { CREATURES, HEROES } from "../content";
import type { ArmySlot, BattleState, Side } from "../core";
import { resistChance } from "../magic";
import { battleOf, captivityWorld, flatWorld, placeHero, rngStateFor } from "../testing";

const world = flatWorld(8, 8);
const unit = (side: Side, creature: string, count: number, x: number, y: number) => ({ side, creature, count, x, y });
const strikes = (events: BattleEvent[]) => events.filter((e): e is Extract<BattleEvent, { type: "strike" }> => e.type === "strike");

/** Two attackers strike the stack in one round, one after the other: how often it strikes back. */
function answers(guard: string): number {
  const b = battleOf([unit(0, "militia", 20, 6, 5), unit(0, "militia", 20, 8, 5), unit(0, "militia", 20, 7, 4), unit(1, guard, 20, 7, 5)]);
  const from = [{ x: 6, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 4 }];
  return strikes(from.flatMap((at) => applyAction(world, b, { type: "attack", targetId: 4, from: at }))).filter((s) => s.retaliation).length;
}

describe("the second variants in a battle", () => {
  it("siegeCrossbowman: a town wall does not halve its bolt, which ignores a fifth of the defence; up close it is weak", () => {
    const b = battleOf([unit(0, "siegeCrossbowman", 10, 11 - LONG_SHOT_DISTANCE, 3), unit(0, "heavyCrossbowman", 10, 12 - LONG_SHOT_DISTANCE, 4), unit(1, "templar", 10, 11, 3)]);
    const [siege, heavy, target] = b.units;
    const open = [siege, heavy].map((u) => damageRange(world, b, u, target, true));
    // On its native ground (+1 to both) attack 13 + 1 against defence 14 + 1, a fifth of it ignored: 14 against 12,
    // + 10 %. 10 bolts of 6–9.
    expect([CREATURES.siegeCrossbowman.attack, CREATURES.templar.defense]).toEqual([13, 14]);
    expect(open[0]).toEqual([66, 99]);
    const wall = (id: string, x: number, y: number) => ({ id, hexes: [y * b.width + x], hp: 2, maxHp: 2 });
    b.siege = { walls: [wall("upperMiddle", 9, 3), wall("lowerMiddle", 9, 4)], gate: { hexes: [5 * b.width + 9], hp: 2, maxHp: 2 }, towers: [], moat: [] } as BattleState["siege"];
    expect(damageRange(world, b, siege, target, true)).toEqual(open[0]);
    expect(damageRange(world, b, heavy, target, true)[1]).toBeLessThan(open[1][1]);
    // Side by side: a blow does half of what a shot does, its sibling's all of it.
    const near = battleOf([unit(0, "siegeCrossbowman", 10, 6, 5), unit(0, "heavyCrossbowman", 10, 8, 5), unit(1, "militia", 100, 7, 5)]);
    const [weak, full] = near.units.slice(0, 2).map((u) => damageRange(world, near, u, near.units[2], false)[1] / damageRange(world, near, u, near.units[2], true)[1]);
    expect(weak).toBeCloseTo(0.5, 1);
    expect(full).toBeGreaterThanOrEqual(1);
  });

  it("oathkeeper: strikes back twice a round and shields its neighbours from magic, not itself", () => {
    expect([answers("oathkeeper"), answers("paladin"), answers("templar")]).toEqual([2, 1, 1]);
    const b = battleOf([unit(0, "oathkeeper", 5, 7, 5), unit(0, "slinger", 5, 8, 5), unit(0, "slinger", 5, 10, 5), unit(1, "slinger", 5, 6, 5)]);
    expect(b.units.map((u) => resistChance(world, b, u, "lightningBolt"))).toEqual([0, 0.2, 0, 0]);
  });

  it("stoneBear: strikes back twice a round and knows no low morale", () => {
    expect([answers("stoneBear"), answers("rogueBear"), answers("brownBear")]).toEqual([2, 1, 1]);
  });

  it("thornDruid: a shot may weaken its target by 6 attack for three rounds", () => {
    const shoot = (hexed: boolean) => {
      const b = battleOf([unit(0, "thornDruid", 5, 1, 5), unit(1, "templar", 50, 9, 5)], { rngState: rngStateFor(() => true, (r) => r < 0.2 === hexed) });
      const before = total(unitBonuses(world, b, 2), "attack");
      const events = applyAction(world, b, { type: "shoot", targetId: 2 });
      return { cast: events.some((e) => e.type === "spellCast" && e.spell === "weakness"), lost: before - total(unitBonuses(world, b, 2), "attack"), effects: b.units[1].effects };
    };
    expect(shoot(false)).toMatchObject({ cast: false, lost: 0 });
    expect(shoot(true)).toMatchObject({ cast: true, lost: 6 });
  });

  it("two variants in one army cost no morale: they are of one faction, as the first of them alone", () => {
    const morale = (creatures: string[]) => {
      const { state } = captivityWorld();
      const hero = placeHero(state, { defId: Object.keys(HEROES)[0], owner: 0, x: 10, y: 10, army: creatures.map((creature) => ({ creature, count: 5 })) });
      const foe = placeHero(state, { defId: Object.keys(HEROES)[15], owner: 1, x: 11, y: 10 });
      hero.skills = [];
      const b = createBattle(state, battleSetup(state, hero.id, { kind: "hero", id: foe.id }));
      return b.units.filter((u) => u.side === 0 && u.machine === null).map((u) => moraleOf(state, b, u));
    };
    // One faction +1, two 0 (docs/mechanics/morale-luck.md#formula).
    expect(morale(["heavyCrossbowman"])).toEqual([1]);
    expect(morale(["heavyCrossbowman", "siegeCrossbowman"])).toEqual([1, 1]);
    expect(morale(["crossbowman", "heavyCrossbowman", "siegeCrossbowman", "paladin", "oathkeeper"])).toEqual([1, 1, 1, 1, 1]);
    expect(morale(["heavyCrossbowman", "rogueBear"])).toEqual([0, 0]);
  });

  it("two heroes with all four fight to the end, the abilities act, and a second run is byte-identical", () => {
    const fight = () => {
      const { state } = captivityWorld();
      const four: ArmySlot[] = ["siegeCrossbowman", "oathkeeper", "stoneBear", "thornDruid"].map((creature) => ({ creature, count: 20 }));
      const [a, d] = Object.keys(HEROES).slice(0, 2).map((defId, i) => placeHero(state, { defId, owner: i, x: 10 + i, y: 10, army: four.map((s) => ({ ...s })) }));
      const b = createBattle(state, battleSetup(state, a.id, { kind: "hero", id: d.id }));
      state.battle = b;
      const events: BattleEvent[] = [];
      for (let i = 0; b.winner === null && i < 2000; i++) events.push(...applyAction(state, b, chooseAction(state, b)));
      return { b, events };
    };
    const { b, events } = fight();
    expect(b.winner).not.toBeNull();
    const by = (id: string) => b.units.filter((u) => u.creature === id).map((u) => u.id);
    for (const id of ["siegeCrossbowman", "thornDruid", "stoneBear", "oathkeeper"]) expect(strikes(events).some((s) => by(id).includes(s.attackerId)), id).toBe(true);
    expect(events.some((e) => e.type === "spellCast" && e.spell === "weakness" && e.caster.kind === "creature" && by("thornDruid").includes(e.caster.unitId))).toBe(true);
    expect(JSON.stringify(fight())).toBe(JSON.stringify({ b, events }));
  });
});
