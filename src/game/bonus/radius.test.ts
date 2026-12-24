// Bonuses within a radius of a source unit (BonusLimiter.radius), as the collector gives them, and the aura of magic
// resistance that uses it. Oracle: docs/mechanics/bonus-system.md (Radius), docs/mechanics/creature-abilities.md
// (magicResistanceAura). Row 5 is odd: the neighbours of (7, 5) are (8, 5), (8, 4), (7, 4), (6, 5), (7, 6) and (8, 6).
import { afterEach, describe, expect, it } from "vitest";
import { total, unitBonuses } from ".";
import { resistChance } from "../magic";
import { ABILITIES, CREATURES, type AbilitySpec, type CreatureDef } from "../content";
import type { BattleState, BonusLimiter, Side } from "../core";
import { battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
const moraleSpec = ABILITIES.moraleAura.bonuses![0].spec as { limiter?: BonusLimiter };
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
  delete moraleSpec.limiter;
});

function creature(id: string, abilities: AbilitySpec[] = [], stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", size: 1, abilities, ...stats };
  added.push(id);
  return id;
}
const aura = (percent: number): AbilitySpec[] => [{ id: "magicResistanceAura", params: { percent } }];
type Spec = [Side, string, number, number];
const field = (...units: Spec[]): BattleState => battleOf(units.map(([side, id, x, y]) => ({ side, creature: id, count: 5, x, y })));
const state = flatWorld(4, 4);
const resistance = (b: BattleState, id: number): number => total(unitBonuses(state, b, id), "magicResistance");

describe("the aura of magic resistance is a bonus of the collector with radius 1", () => {
  it("reaches own stacks on the next hexes, not the carrier, not one hex farther, not the enemy", () => {
    const [carrier, plain] = [creature("tCarrier", aura(20)), creature("tPlain")];
    const b = field([0, carrier, 7, 5], [0, plain, 8, 4], [0, plain, 9, 5], [1, plain, 6, 5]);
    expect([1, 2, 3, 4].map((id) => resistance(b, id))).toEqual([0, 20, 0, 0]);
    expect(resistChance(state, b, b.units[1], "lightningBolt")).toBe(0.2);
  });

  it("reaches a large stack by either hex, and spreads from either hex of a large carrier", () => {
    const [carrier, large, plain] = [creature("tCarrier", aura(20)), creature("tLarge", [], { size: 2 }), creature("tPlain")];
    // Side 0 looks right: head (9, 5), tail (8, 5) beside the carrier; then head (6, 5), tail (5, 5).
    const b = field([0, carrier, 7, 5], [0, large, 9, 5], [0, large, 6, 5], [0, large, 11, 7]);
    expect([2, 3, 4].map((id) => resistance(b, id))).toEqual([20, 20, 0]);
    const wide = creature("tWide", aura(20), { size: 2 });
    const w = field([0, wide, 7, 5], [0, plain, 8, 5], [0, plain, 5, 5], [0, plain, 4, 5]);
    expect([2, 3, 4].map((id) => resistance(w, id))).toEqual([20, 20, 0]);
  });

  it("counts once however many carriers stand near, the greatest one, whatever their order", () => {
    const [weak, strong, plain] = [creature("tWeak", aura(20)), creature("tStrong", aura(30)), creature("tPlain")];
    expect(resistance(field([0, weak, 6, 5], [0, plain, 7, 5], [0, strong, 8, 5]), 2)).toBe(30);
    expect(resistance(field([0, strong, 6, 5], [0, plain, 7, 5], [0, weak, 8, 5]), 2)).toBe(30);
    // Two carriers side by side cover each other.
    const pair = field([0, weak, 6, 5], [0, strong, 7, 5]);
    expect([1, 2].map((id) => resistance(pair, id))).toEqual([30, 20]);
  });

  it("adds to the stack's own resistance, follows the side a stack fights for, and ends with the carrier", () => {
    const [carrier, plain] = [creature("tCarrier", aura(20)), creature("tTough", [{ id: "magicResistance", params: { percent: 10 } }])];
    const b = field([0, carrier, 7, 5], [0, plain, 8, 5], [1, plain, 6, 5]);
    expect([2, 3].map((id) => resistance(b, id))).toEqual([30, 10]);
    b.units[0].side = 1;
    expect([2, 3].map((id) => resistance(b, id))).toEqual([10, 30]);
    b.units[0].count = 0;
    expect([2, 3].map((id) => resistance(b, id))).toEqual([10, 10]);
  });
});

describe("a radius written into a table row", () => {
  it("any radius works, with the source or without it", () => {
    const [carrier, plain] = [creature("tBanner", [{ id: "moraleAura", params: { value: 1, side: "own" } }]), creature("tPlain")];
    const b = field([0, carrier, 7, 5], [0, plain, 9, 5], [0, plain, 10, 5], [0, plain, 0, 0]);
    const morale = () => [1, 2, 3, 4].map((id) => total(unitBonuses(state, b, id), "morale"));
    expect(morale()).toEqual([1, 1, 1, 1]);
    moraleSpec.limiter = { radius: { hexes: 2, self: true } };
    expect(morale()).toEqual([1, 1, 0, 0]);
    moraleSpec.limiter = { radius: { hexes: 3, self: false } };
    expect(morale()).toEqual([0, 1, 1, 0]);
  });
});
