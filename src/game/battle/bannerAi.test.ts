// The computer player and the banner: whom it gives the banner to and what a blow at the enemy bearer is worth to it.
// Oracle: docs/mechanics/battle-ai.md (The banner), docs/mechanics/battle-banner.md. Test creatures have attack and defense
// 10 and damage 20; the values are literals.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, chooseAction, damageRange, meleeScore, type BattleEvent } from ".";
import { AI_BANNER_VALUE } from "../config";
import { CREATURES, type AbilitySpec, type CreatureDef } from "../content";
import type { BattleUnit, Side } from "../core";
import { addHero, battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});

function creature(id: string, stats: Partial<CreatureDef> = {}, abilities: AbilitySpec[] = []): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100, speed: 5, shots: 0, size: 1, aiValue: 100, abilities, ...stats };
  added.push(id);
  return id;
}
const shooter = (id: string, stats: Partial<CreatureDef> = {}) => creature(id, { shots: 10, ...stats }, [{ id: "shooter" }]);

type Spec = [Side, string, number, number, number];
/** Stacks [side, creature, x, y, count], ids in order, the first active; both sides have a hero that adds nothing. */
function field(units: Spec[], bearers: [number | null, number | null]) {
  const state = flatWorld(8, 8);
  const b = battleOf(units.map(([side, id, x, y, count]) => ({ side, creature: id, count, x, y })));
  bearers.forEach((unitId, side) => {
    const hero = addHero(state, { x: 1 + side, y: 1, army: [] });
    hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    hero.skills = [];
    b.sides[side].heroId = hero.id;
    if (unitId !== null) b.sides[side].banner = { unitId, fallen: false, passable: true };
  });
  state.battle = b;
  return { state, b, units: b.units as BattleUnit[] };
}

describe("whom the computer player gives the banner to", () => {
  it("the stack with the greatest product of health and defense, before its first action", () => {
    const [weak, tough, armoured] = [creature("tWeak"), creature("tTough", { hp: 200 }), creature("tArmoured", { hp: 150, defense: 20 })];
    // Health × defense with the banner's +1: 1000 × 11, 2000 × 11, 1500 × 21.
    const { state, b } = field([[0, weak, 5, 5, 10], [0, tough, 1, 1, 10], [0, armoured, 1, 9, 10], [1, weak, 13, 5, 10]], [1, null]);
    expect(chooseAction(state, b)).toEqual({ type: "passBanner", unitId: 3 });
    applyAction(state, b, { type: "passBanner", unitId: 3 });
    // Once it is there the turn goes on.
    expect(chooseAction(state, b).type).not.toBe("passBanner");
  });

  it("counts the health the stack has left", () => {
    const [c, big] = [creature("tPlain"), creature("tBig", { hp: 1000 })];
    const { state, b, units } = field([[0, c, 5, 5, 10], [0, c, 1, 1, 9], [0, big, 1, 9, 1], [1, c, 13, 5, 10]], [2, null]);
    units[2].hp = 950;
    expect(chooseAction(state, b)).toEqual({ type: "passBanner", unitId: 1 });
    units[0].count = 9;
    expect(chooseAction(state, b)).toEqual({ type: "passBanner", unitId: 3 });
  });

  it("does not give it to a shooter, and takes it from one", () => {
    const [c, archer] = [creature("tPlain"), shooter("tArcher", { hp: 1000 })];
    const { state, b } = field([[0, c, 5, 5, 10], [0, archer, 1, 1, 10], [1, c, 13, 5, 10]], [2, null]);
    expect(chooseAction(state, b)).toEqual({ type: "passBanner", unitId: 1 });
    b.sides[0].banner!.unitId = 1;
    expect(chooseAction(state, b).type).not.toBe("passBanner");
  });

  it("keeps it when there are only shooters, among equal stacks, and after the first action", () => {
    const [c, tough, archer] = [creature("tPlain"), creature("tTough", { hp: 200 }), shooter("tArcher")];
    const shooters = field([[0, archer, 5, 5, 5], [0, archer, 1, 1, 10], [1, c, 13, 5, 10]], [1, null]);
    expect(chooseAction(shooters.state, shooters.b).type).toBe("shoot");
    const equal = field([[0, c, 5, 5, 10], [0, c, 1, 1, 10], [1, c, 13, 5, 10]], [2, null]);
    expect(chooseAction(equal.state, equal.b).type).not.toBe("passBanner");
    const late = field([[0, c, 5, 5, 10], [0, tough, 1, 1, 10], [1, c, 13, 5, 10]], [1, null]);
    late.b.sides[0].banner!.passable = false;
    expect(chooseAction(late.state, late.b).type).not.toBe("passBanner");
  });

  it("gives it over while it places its stacks", () => {
    const [c, tough] = [creature("tPlain"), creature("tTough", { hp: 200 })];
    const { state, b } = field([[0, c, 1, 5, 10], [0, tough, 1, 1, 10], [1, c, 13, 5, 10]], [1, null]);
    b.phase = "tactics";
    b.sides[0].tacticsColumns = 3;
    expect(chooseAction(state, b)).toEqual({ type: "passBanner", unitId: 2 });
    applyAction(state, b, { type: "passBanner", unitId: 2 });
    expect(chooseAction(state, b)).toEqual({ type: "endTactics" });
  });
});

describe("the enemy bearer as a target", () => {
  /** What the banner adds to the score: the score less that of the same field where the enemy hero has no banner, the damage being the same. */
  const extra = (fieldOf: () => ReturnType<typeof field>, targetId: number, from: { x: number; y: number }): number => {
    const { state, b, units } = fieldOf();
    const target = units[targetId - 1];
    const without = fieldOf();
    without.b.sides[1].banner = null;
    // One point of defense in place of the banner's, so that both blows deal the same.
    for (const u of without.b.units) if (u.side === 1) u.effects.push({ type: "defense", value: 1, mode: "add", source: { kind: "spell", id: "stoneSkin" }, duration: { kind: "untilEndOfBattle" } }, { type: "attack", value: 1, mode: "add", source: { kind: "spell", id: "bloodlust" }, duration: { kind: "untilEndOfBattle" } });
    expect(damageRange(state, b, units[0], target, false)).toEqual(damageRange(without.state, without.b, without.units[0], without.units[targetId - 1], false));
    return meleeScore(state, b, units[0], target, from) - meleeScore(without.state, without.b, without.units[0], without.units[targetId - 1], from);
  };

  it("a blow is worth 250 × the share of the bearer's remaining health it takes, more", () => {
    expect(AI_BANNER_VALUE).toBe(250);
    const c = creature("tPlain");
    // 195 damage of 1000 health; a blow that kills the whole stack counts whole, not more.
    expect(extra(() => field([[0, c, 6, 5, 10], [1, c, 7, 5, 10]], [null, 2]), 2, { x: 6, y: 5 })).toBeCloseTo(48.75, 6);
    expect(extra(() => field([[0, c, 6, 5, 10], [1, c, 7, 5, 1]], [null, 2]), 2, { x: 6, y: 5 })).toBeCloseTo(250, 6);
  });

  it("the other stacks of the enemy are worth no more, and a fallen banner nothing", () => {
    const c = creature("tPlain");
    expect(extra(() => field([[0, c, 6, 5, 10], [1, c, 7, 5, 10], [1, c, 8, 5, 10]], [null, 3]), 2, { x: 6, y: 5 })).toBe(0);
    const { state, b, units } = field([[0, c, 6, 5, 10], [1, c, 7, 5, 10]], [null, 2]);
    b.sides[1].banner!.fallen = true;
    const fallen = meleeScore(state, b, units[0], units[1], { x: 6, y: 5 });
    b.sides[1].banner = null;
    expect(meleeScore(state, b, units[0], units[1], { x: 6, y: 5 })).toBe(fallen);
  });

  it("tips the choice between two like stacks, in melee and at range, but does not outweigh a much better target", () => {
    for (const active of [creature("tPlain"), shooter("tArcher")]) {
      const kind = active === "tPlain" ? "attack" : "shoot";
      const c = table.tVictim ? "tVictim" : creature("tVictim");
      const choose = (bearer: number | null, second = c) => {
        const at = kind === "attack" ? 7 : 12;
        const { state, b } = field([[0, active, 4, 5, 10], [1, c, at, 4, 10], [1, second, at, 6, 10]], [null, bearer]);
        return chooseAction(state, b);
      };
      expect(choose(null)).toMatchObject({ type: kind, targetId: 2 });
      expect(choose(3)).toMatchObject({ type: kind, targetId: 3 });
      const dear = table.tDear ? "tDear" : creature("tDear", { aiValue: 2000 });
      expect(choose(2, dear)).toMatchObject({ type: kind, targetId: 3 });
    }
  });

  it("is a target for a ballista that acts by itself too", () => {
    const c = creature("tPlain");
    const { state, b, units } = field([[0, c, 0, 0, 1], [1, c, 12, 4, 10], [1, c, 12, 6, 10]], [null, 3]);
    Object.assign(units[0], { machine: "ballista", creature: "ballista", shots: 100, hp: 250 });
    expect(chooseAction(state, b)).toEqual({ type: "shoot", targetId: 3 });
  });

  it("chooses the same again from the same field and changes nothing", () => {
    const c = creature("tPlain");
    const { state, b } = field([[0, c, 4, 5, 10], [0, c, 1, 1, 30], [1, c, 7, 4, 10], [1, c, 7, 6, 10]], [1, 4]);
    const before = JSON.stringify(b);
    const first = chooseAction(state, b);
    expect(first).toEqual({ type: "passBanner", unitId: 2 });
    expect(chooseAction(state, b)).toEqual(first);
    expect(JSON.stringify(b)).toBe(before);
    const events: BattleEvent[] = applyAction(state, b, first);
    expect(events).toEqual([{ type: "bannerPassed", side: 0, unitId: 2 }]);
    expect(chooseAction(state, b)).toMatchObject({ type: "attack", targetId: 4 });
  });
});
