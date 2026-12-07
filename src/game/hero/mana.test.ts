import { describe, expect, it } from "vitest";
import { maxMana, regenerateMana, restoreMana } from ".";
import type { GameState, Hero } from "../core";
import { addHero, flatWorld } from "../testing";

/** A hero with knowledge 3 (maximum 30 spell points) and only `skills`. */
function heroOf(skills: Hero["skills"], mana: number): { s: GameState; hero: Hero } {
  const s = flatWorld(4, 4);
  const hero = addHero(s, { x: 1, y: 1 });
  hero.skills = skills;
  hero.primary.knowledge = 3;
  hero.mana = mana;
  return { s, hero };
}

describe("regeneration", () => {
  const day = (skills: Hero["skills"], mana: number) => {
    const { s, hero } = heroOf(skills, mana);
    regenerateMana(s, hero.owner);
    return hero.mana;
  };

  it("a day gives back 1 point without the regeneration skill", () => {
    // brief: docs/mechanics/mana-and-experience.md#tests — 10 of 30 → 11
    expect(day([], 10)).toBe(11);
  });

  it("each level of the regeneration skill gives back more", () => {
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — from 10: basic 12, advanced 13, expert 14
    expect(([1, 2, 3] as const).map((level) => day([{ id: "mysticism", level }], 10))).toEqual([12, 13, 14]);
  });

  it("no regeneration beyond the maximum; points above it are kept", () => {
    // brief: docs/mechanics/mana-and-experience.md#tests — 30 of 30 → 30; 45 of 30 → 45
    expect(day([], 30)).toBe(30);
    expect(day([], 45)).toBe(45);
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — expert from 28 → 30, from 30 → 30
    expect(day([{ id: "mysticism", level: 3 }], 28)).toBe(30);
    expect(day([{ id: "mysticism", level: 3 }], 30)).toBe(30);
  });

  it("only the given player's heroes regenerate", () => {
    const { s, hero } = heroOf([], 10);
    regenerateMana(s, hero.owner + 1);
    expect(hero.mana).toBe(10);
  });
});

describe("restore", () => {
  it("a full restore ends at the maximum from 0 and from a partial value", () => {
    for (const from of [0, 7]) {
      const { s, hero } = heroOf([], from);
      const events = restoreMana(s, hero.id, "full");
      // brief: docs/mechanics/mana-and-experience.md#tests — from 0 → 30; from 7 → 30
      expect(hero.mana).toBe(maxMana(s, hero));
      expect(hero.mana).toBe(30);
      expect(events).toEqual([{ type: "manaRestored", heroId: hero.id, amount: 30 - from, full: true }]);
    }
  });

  it("a full restore never lowers points above the maximum", () => {
    const { s, hero } = heroOf([], 45);
    // brief: docs/mechanics/mana-and-experience.md#tests — from 45 → 45
    expect(restoreMana(s, hero.id, "full")).toEqual([]);
    expect(hero.mana).toBe(45);
  });

  it("a number adds points up to the maximum", () => {
    const { s, hero } = heroOf([], 25);
    expect(restoreMana(s, hero.id, 10)).toEqual([{ type: "manaRestored", heroId: hero.id, amount: 5, full: false }]);
    expect(hero.mana).toBe(30);
  });
});
