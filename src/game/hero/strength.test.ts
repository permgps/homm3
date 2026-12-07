// Army strength: the one estimate of an army with its leading hero.
import { describe, expect, it } from "vitest";
import { addHero, flatWorld } from "../testing";
import { armyStrength } from ".";

describe("armyStrength", () => {
  it("no hero", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests — 85 × 10 + 237 × 2; an empty stack counts nothing.
    const state = flatWorld(4, 4);
    const army = [
      { creature: "militia", count: 10 },
      { creature: "swordsman", count: 2 },
      { creature: "bandit", count: 0 },
    ];
    expect(armyStrength(state, army, null)).toBe(1324);
    expect(armyStrength(state, [], null)).toBe(0);
  });

  it("hero raises", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests — floor(850 × √(1.1 × 1.1)) and floor(850 × √1.2).
    const state = flatWorld(4, 4);
    const army = [{ creature: "militia", count: 10 }];
    const hero = addHero(state, { x: 1, y: 1, army });
    hero.skills = [];
    hero.primary.attack = 0;
    hero.primary.defense = 0;
    expect(armyStrength(state, army, hero.id)).toBe(850);
    hero.primary.attack = 2;
    hero.primary.defense = 2;
    expect(armyStrength(state, army, hero.id)).toBe(935);
    hero.primary.attack = 4;
    hero.primary.defense = 0;
    expect(armyStrength(state, army, hero.id)).toBe(931);
  });

  it("pure", () => {
    const state = flatWorld(4, 4);
    const hero = addHero(state, { x: 1, y: 1 });
    const before = JSON.stringify(state);
    armyStrength(state, hero.army, hero.id);
    armyStrength(state, hero.army, null);
    expect(JSON.stringify(state)).toBe(before);
  });
});
