// Two-hex units: deployment, movement, attack and retaliation through either
// hex, turning around. Oracle: docs/mechanics/two-hex-creatures.md. A test
// creature of size 2 is added to CREATURES for each case and removed after it.
// The two ability cases (attackAllAdjacent, breath from a two-hex unit) check
// the ability rules of a two-hex attacker.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyAction, attackHexes, createBattle, isLegal, occupiedHexes, reachable, tailHex, unitAt } from ".";
import { CREATURES } from "../content";
import type { BattleState, GameState } from "../core";
import { addHero, addMonster, battleOf, flatWorld, versusMonster } from "../testing";

const GIANT = "testGiant";
const idx = (b: BattleState, x: number, y: number) => y * b.width + x;

beforeEach(() => {
  CREATURES[GIANT] = { ...CREATURES.militia, size: 2 };
});
afterEach(() => {
  delete CREATURES[GIANT];
});

describe("two-hex units", () => {
  it("deploys on both sides", () => {
    const state: GameState = flatWorld(8, 8);
    const hero = addHero(state, { x: 2, y: 2, army: [{ creature: GIANT, count: 5 }, { creature: "militia", count: 5 }] });
    const monster = addMonster(state, { x: 3, y: 2, creature: GIANT, count: 30 });
    const b = createBattle(state, versusMonster(hero.id, monster.id));
    for (const u of b.units) {
      const hexes = occupiedHexes(u);
      expect(hexes.every((h) => h.x >= 0 && h.x < b.width && h.y >= 0 && h.y < b.height), `unit ${u.id}`).toBe(true);
      if (u.creature !== GIANT) {
        expect(hexes).toHaveLength(1);
        continue;
      }
      expect(hexes).toHaveLength(2);
      // brief: docs/mechanics/two-hex-creatures.md#formula — the tail stands on the side's edge column, the head one column inward.
      if (u.side === 0) {
        expect({ facing: u.facing, head: { x: u.x, y: u.y }, tail: tailHex(u) }).toEqual({ facing: 1, head: { x: 1, y: u.y }, tail: { x: 0, y: u.y } });
      } else {
        expect({ facing: u.facing, head: { x: u.x, y: u.y }, tail: tailHex(u) }).toEqual({
          facing: 0,
          head: { x: b.width - 2, y: u.y },
          tail: { x: b.width - 1, y: u.y },
        });
      }
    }
    expect(b.units.filter((u) => u.creature === GIANT && u.side === 1).length).toBeGreaterThan(1);
    // No two units share a hex, and no obstacle lies under a unit.
    const taken = b.units.flatMap((u) => occupiedHexes(u).map((h) => idx(b, h.x, h.y)));
    expect(new Set(taken).size).toBe(taken.length);
    for (const i of taken) expect(b.obstacles).not.toContain(i);
  });

  it("tail blocked by obstacle", () => {
    const state = flatWorld(8, 8);
    const b0 = battleOf([
      { side: 0, creature: GIANT, count: 5, x: 5, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 13, y: 1 },
    ]);
    const b = battleOf(
      [
        { side: 0, creature: GIANT, count: 5, x: 5, y: 5 },
        { side: 1, creature: "militia", count: 5, x: 13, y: 1 },
      ],
      { obstacles: [idx(b0, 7, 5)] },
    );
    const giant = b.units[0];
    const reach = reachable(state, b, giant);
    // The head hex (8, 5) is free, but the tail would stand on the obstacle at (7, 5).
    expect(reach.has(idx(b, 8, 5))).toBe(false);
    expect(isLegal(state, b, { type: "move", to: { x: 8, y: 5 } })).toBe(false);
    // One row up both hexes are free.
    expect(reach.has(idx(b, 8, 4))).toBe(true);
    // Without the obstacle the same place is reachable.
    expect(reachable(state, b0, b0.units[0]).has(idx(b0, 8, 5))).toBe(true);
  });

  it("tail blocked by field edge", () => {
    const state = flatWorld(8, 8);
    const b = battleOf([
      { side: 0, creature: GIANT, count: 5, x: 3, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 13, y: 1 },
    ]);
    const reach = reachable(state, b, b.units[0]);
    // Head on the edge column: the tail would stand outside the field.
    expect(reach.has(idx(b, 0, 5))).toBe(false);
    expect(isLegal(state, b, { type: "move", to: { x: 0, y: 5 } })).toBe(false);
    // Head one column inward: the tail stands on the edge.
    expect(reach.has(idx(b, 1, 5))).toBe(true);
  });

  it("attacked via the tail", () => {
    const state = flatWorld(8, 8);
    // The giant looks left (side 1): head (8, 5), tail (9, 5). The attacker stands next to the tail only.
    const b = battleOf([
      { side: 0, creature: "militia", count: 10, x: 10, y: 5 },
      { side: 1, creature: GIANT, count: 5, x: 8, y: 5 },
    ]);
    const [attacker, giant] = b.units;
    expect(unitAt(b, 9, 5)).toBe(giant);
    expect(attackHexes(state, b, attacker, giant)).toContainEqual({ x: 10, y: 5 });
    expect(isLegal(state, b, { type: "attack", targetId: giant.id, from: { x: 10, y: 5 } })).toBe(true);
    const before = (giant.count - 1) * CREATURES[GIANT].hp + giant.hp;
    const events = applyAction(state, b, { type: "attack", targetId: giant.id, from: { x: 10, y: 5 } });
    const hit = events.find((e) => e.type === "strike" && e.attackerId === attacker.id);
    expect(hit).toBeDefined();
    expect((giant.count - 1) * CREATURES[GIANT].hp + giant.hp).toBeLessThan(before);
  });

  it("retaliates", () => {
    const state = flatWorld(8, 8);
    const b = battleOf([
      { side: 0, creature: "militia", count: 10, x: 10, y: 5 },
      { side: 1, creature: GIANT, count: 5, x: 8, y: 5 },
    ]);
    const [attacker, giant] = b.units;
    const events = applyAction(state, b, { type: "attack", targetId: giant.id, from: { x: 10, y: 5 } });
    const strikes = events.filter((e) => e.type === "strike");
    expect(strikes).toHaveLength(2);
    expect(strikes[1]).toMatchObject({ attackerId: giant.id, targetId: attacker.id, retaliation: true });
    expect(giant.retaliationsLeft).toBe(0);
  });

  it("turns to face", () => {
    const state = flatWorld(8, 8);
    const b = battleOf([
      { side: 0, creature: "militia", count: 10, x: 10, y: 5 },
      { side: 1, creature: GIANT, count: 5, x: 8, y: 5 },
    ]);
    const [attacker, giant] = b.units;
    const hexesBefore = occupiedHexes(giant);
    applyAction(state, b, { type: "attack", targetId: giant.id, from: { x: 10, y: 5 } });
    // brief: docs/mechanics/two-hex-creatures.md#formula — attacked from behind, it turns: facing flips, head and tail swap, the same two hexes.
    expect(giant.facing).toBe(1);
    expect({ head: { x: giant.x, y: giant.y }, tail: tailHex(giant) }).toEqual({ head: { x: 9, y: 5 }, tail: { x: 8, y: 5 } });
    expect([...occupiedHexes(giant)].sort((p, q) => p.x - q.x)).toEqual([...hexesBefore].sort((p, q) => p.x - q.x));
    // The attacker (side 0, looking right) had the giant on its left, so it turned as well.
    expect(attacker.facing).toBe(0);
  });

  it("attackAllAdjacent hits both hexes' neighbours", () => {
    const state = flatWorld(8, 8);
    CREATURES[GIANT].abilities = [{ id: "attackAllAdjacent" }];
    // The giant looks right: head (5, 5), tail (4, 5). Enemies next to the head only (6, 5) and (6, 6),
    // next to the tail only (3, 5) and (4, 4), and one two hexes away (8, 5).
    const b = battleOf([
      { side: 0, creature: GIANT, count: 5, x: 5, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 6, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 6, y: 6 },
      { side: 1, creature: "militia", count: 5, x: 3, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 4, y: 4 },
      { side: 1, creature: "militia", count: 5, x: 8, y: 5 },
    ]);
    const giant = b.units[0];
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 5, y: 5 } });
    // brief: docs/mechanics/two-hex-creatures.md#tests — every enemy next to either occupied hex is struck, once; a two-hex unit counts once
    const struck = events.filter((e) => e.type === "strike" && e.attackerId === giant.id).map((e) => (e.type === "strike" ? e.targetId : 0));
    expect([...struck].sort()).toEqual([2, 3, 4, 5]);
  });

  it("breath from a two-hex unit", () => {
    const state = flatWorld(8, 8);
    CREATURES[GIANT].abilities = [{ id: "breath" }];
    const struckBy = (events: ReturnType<typeof applyAction>, id: number) =>
      events.filter((e) => e.type === "strike" && e.attackerId === id).map((e) => (e.type === "strike" ? e.targetId : 0));

    // Straight ahead: head (5, 5) strikes (6, 5); the unit behind it on (7, 5) is hit.
    const ahead = battleOf([
      { side: 0, creature: GIANT, count: 5, x: 5, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 6, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 7, y: 5 },
    ]);
    expect(struckBy(applyAction(state, ahead, { type: "attack", targetId: 2, from: { x: 5, y: 5 } }), 1)).toEqual([2, 3]);

    // Vertically from above: head (5, 4) and tail (4, 4) both touch the target on (4, 5). It did not
    // move (a straight vertical approach) and its army faces right, so the rear hex to the left, (4, 6),
    // is hit and the rear hex to the right, (5, 6), is not.
    // brief: docs/mechanics/creature-abilities.md#edge-cases — a two-hex attacker striking vertically picks the rear hex by its approach, or by its army's facing
    const vertical = battleOf([
      { side: 0, creature: GIANT, count: 5, x: 5, y: 4 },
      { side: 1, creature: "militia", count: 5, x: 4, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 4, y: 6 },
      { side: 1, creature: "militia", count: 5, x: 5, y: 6 },
    ]);
    expect(struckBy(applyAction(state, vertical, { type: "attack", targetId: 2, from: { x: 5, y: 4 } }), 1)).toEqual([2, 3]);
  });
});
