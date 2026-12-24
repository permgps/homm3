// What a stack's veteran rank does in battle. Expected values come from the brief. brief: docs/mechanics/stack-experience.md
import { describe, expect, it } from "vitest";
import type { ArmySlot, BattleState, BattleUnit, GameState } from "../core";
import { total, unitBonuses } from "../bonus";
import { addHero, addMonster, addTown, flatWorld, versusMonster } from "../testing";
import { applyAction, createBattle, moraleOf } from ".";

const RANKS = [undefined, 30, 80, 150];

/** A battle of a hero's army against twenty bandits (speed 6). */
function fight(army: ArmySlot[]): { state: GameState; b: BattleState; own: BattleUnit[] } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 3, y: 3, army });
  const monster = addMonster(state, { x: 4, y: 3, creature: "bandit", count: 20 });
  const b = createBattle(state, versusMonster(hero.id, monster.id));
  return { state, b, own: b.units.filter((u) => u.side === 0 && u.machine === null) };
}
const stats = (state: GameState, b: BattleState, u: BattleUnit) => {
  const bonuses = unitBonuses(state, b, u.id);
  return [...(["attack", "defense", "speed"] as const).map((type) => total(bonuses, type)), moraleOf(state, b, u)];
};

describe("veteran ranks in battle", () => {
  it("a unit has its stack's experience, one of recruits has no field; wandering stacks and machines have none", () => {
    const { b, own } = fight([{ creature: "militia", count: 5 }, { creature: "archer", count: 5, exp: 81 }]);
    expect(own.map((u) => u.exp)).toEqual([undefined, 81]);
    expect(own[0]).not.toHaveProperty("exp");
    for (const u of b.units) if (u.side === 1 || u.machine !== null) expect(u).not.toHaveProperty("exp");
  });

  it("the garrison of a town brings its experience too", () => {
    const state = flatWorld(12, 12);
    const hero = addHero(state, { x: 3, y: 3 });
    const town = addTown(state, "order", ["villageHall"], { x: 4, y: 3, owner: 1 });
    const army = [{ creature: "militia", count: 5, exp: 33 }];
    const b = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army, fortLevel: 0, defenderBonuses: [] } });
    expect(b.units.filter((u) => u.side === 1).map((u) => u.exp)).toEqual([33]);
  });

  it("gives +1/+1, +2/+2 with morale, +3/+3 with morale and speed: totals, not sums over the ranks", () => {
    const { state, b, own } = fight(RANKS.map((exp) => ({ creature: "militia", count: 5, ...(exp && { exp }) })));
    // The banner of a hero (battle-banner.md) is not measured here.
    b.sides[0].banner = null;
    const [a, d, s, m] = stats(state, b, own[0]);
    expect(own.map((u) => stats(state, b, u))).toEqual([
      [a, d, s, m],
      [a + 1, d + 1, s, m],
      [a + 2, d + 2, s, m + 1],
      [a + 3, d + 3, s + 1, m + 1],
    ]);
  });

  it("the bonuses name the rank as their source, for good", () => {
    const { state, b, own } = fight([{ creature: "militia", count: 5, exp: 80 }]);
    const veteran = unitBonuses(state, b, own[0].id).filter((x) => x.source.kind === "veteran");
    expect(veteran).toEqual([
      { type: "attack", value: 2, mode: "add", source: { kind: "veteran", id: "2" }, duration: { kind: "permanent" } },
      { type: "defense", value: 2, mode: "add", source: { kind: "veteran", id: "2" }, duration: { kind: "permanent" } },
      { type: "morale", value: 1, mode: "add", source: { kind: "veteran", id: "2" }, duration: { kind: "permanent" } },
    ]);
  });

  it("the undead have no morale at any rank", () => {
    const { state, b, own } = fight([{ creature: "boneWarrior", count: 5, exp: 150 }]);
    expect(moraleOf(state, b, own[0])).toBe(0);
  });

  it("three stars act earlier: a point of speed puts the stack before its equals", () => {
    // Militia have speed 4, three recruits' stacks act by their place; the last one is faster now.
    const recruits = fight([1, 2, 3].map((count) => ({ creature: "militia", count })));
    const order = ({ b, own }: ReturnType<typeof fight>) => [b.activeId, ...b.queue].filter((id) => own.some((u) => u.id === id));
    expect(order(recruits)).toEqual(recruits.own.map((u) => u.id));
    const veterans = fight([{ creature: "militia", count: 1 }, { creature: "militia", count: 2, exp: 149 }, { creature: "militia", count: 3, exp: 150 }]);
    expect(order(veterans)).toEqual([veterans.own[2].id, veterans.own[0].id, veterans.own[1].id]);
  });

  it("a battle changes no experience", () => {
    const { state, b, own } = fight([{ creature: "militia", count: 30, exp: 80 }]);
    for (let i = 0; i < 4 && b.winner === null; i++) applyAction(state, b, { type: "defend" });
    expect(own[0].exp).toBe(80);
  });
});
