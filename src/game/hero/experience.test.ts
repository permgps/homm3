import { describe, expect, it } from "vitest";
import { addExperience, hasPendingChoice, resolveLevelUp } from ".";
import type { GameState, Hero } from "../core";
import { LEVEL_EXP } from "../config";
import { addHero, flatWorld } from "../testing";

/** A level-1 hero with no experience and no secondary skills (so no experience bonus). */
function freshHero(): { s: GameState; hero: Hero } {
  const s = flatWorld(4, 4);
  const hero = addHero(s, { x: 1, y: 1 });
  hero.skills = [];
  hero.level = 1;
  hero.exp = 0;
  return { s, hero };
}

describe("thresholds", () => {
  const levelAfter = (exp: number) => {
    const { s, hero } = freshHero();
    addExperience(s, hero.id, exp);
    return hero.level;
  };

  it.each([
    // brief: docs/mechanics/core-numbers.md#tests
    [999, 1],
    [1000, 2],
    [1999, 2],
    [2000, 3],
    [2001, 3],
    [20600, 12],
    [24319, 12],
    [24320, 13],
    [24321, 13],
    [1508362195, 74],
    [2000000000, 74],
  ])("%i experience is level %i", (exp, level) => {
    expect(levelAfter(exp)).toBe(level);
  });

  it("the table is the brief's: 1000, 2000, 3200 for levels 2–4, level 74 last", () => {
    // brief: docs/mechanics/mana-and-experience.md#tests — thresholds 1000 / 2000 / 3200; cap 74 (core-numbers.md)
    expect(LEVEL_EXP.slice(2, 5)).toEqual([1000, 2000, 3200]);
    expect(LEVEL_EXP.length - 1).toBe(74);
  });

  it("999 + 1 experience is one level-up with one pending choice", () => {
    const { s, hero } = freshHero();
    hero.exp = 999;
    const events = addExperience(s, hero.id, 1);
    // brief: docs/mechanics/mana-and-experience.md#tests — level 2, one pending level-up
    expect(hero.level).toBe(2);
    expect(hero.levelUps).toHaveLength(1);
    expect(events.map((e) => e.type)).toEqual(["expGained", "levelUp"]);
  });

  it("at level 74 experience still grows and no level comes", () => {
    const { s, hero } = freshHero();
    hero.level = 74;
    hero.exp = LEVEL_EXP[74];
    addExperience(s, hero.id, 10_000);
    // brief: docs/mechanics/mana-and-experience.md#tests — +10 000, level stays 74, nothing pending
    expect(hero.exp).toBe(LEVEL_EXP[74] + 10_000);
    expect(hero.level).toBe(74);
    expect(hero.levelUps).toEqual([]);
  });

  it("learning raises every gain, rounded down", () => {
    const { s, hero } = freshHero();
    hero.skills = [{ id: "learning", level: 2 }];
    const events = addExperience(s, hero.id, 1005);
    // brief: docs/mechanics/mana-and-experience.md#tests — +10 %: 1005 → floor(1105.5) = 1105
    expect(hero.exp).toBe(1105);
    expect(events[0]).toEqual({ type: "expGained", heroId: hero.id, amount: 1105 });
  });
});

describe("multi", () => {
  it("one gain over three levels queues three level-ups in level order", () => {
    const { s, hero } = freshHero();
    const primaryBefore = Object.values(hero.primary).reduce((a, b) => a + b, 0);
    const events = addExperience(s, hero.id, 3200);
    // brief: docs/mechanics/mana-and-experience.md#tests — 3200 from level 1: level 4, pending level-ups 2, 3, 4, primary +3
    expect(hero.level).toBe(4);
    expect(hero.levelUps.map((o) => o.level)).toEqual([2, 3, 4]);
    expect(events.filter((e) => e.type === "levelUp").map((e) => (e.type === "levelUp" ? e.level : 0))).toEqual([2, 3, 4]);
    expect(events.map((e) => e.type)).toEqual(["expGained", "levelUp", "levelUp", "levelUp"]);
    expect(Object.values(hero.primary).reduce((a, b) => a + b, 0)).toBe(primaryBefore + 3);
    for (const o of hero.levelUps) expect(o.skills.length).toBe(2);
  });

  it("the level-ups are resolved one by one, each offer drawn against the skills already taken", () => {
    const { s, hero } = freshHero();
    addExperience(s, hero.id, 3200);
    for (let i = 0; i < 3; i++) {
      expect(hasPendingChoice(s, hero.id)).toBe(true);
      const offer = hero.levelUps[0];
      // Every offer shown is one the hero can take now: its level is the next one.
      for (const o of offer.skills) expect(o.level).toBe((hero.skills.find((k) => k.id === o.skill)?.level ?? 0) + 1);
      const chosen = offer.skills[0];
      const r = resolveLevelUp(s, hero.id, 0);
      expect(r).toEqual({ ok: true, events: [{ type: "skillLearned", heroId: hero.id, skill: chosen.skill, level: chosen.level }] });
      expect(hero.skills).toContainEqual({ id: chosen.skill, level: chosen.level });
      expect(hero.levelUps).toHaveLength(2 - i);
    }
    expect(hasPendingChoice(s, hero.id)).toBe(false);
  });

  it("a level-up with no offer is resolved with null", () => {
    const { s, hero } = freshHero();
    addExperience(s, hero.id, 1000);
    hero.levelUps[0].skills = [];
    expect(resolveLevelUp(s, hero.id, 0)).toEqual({ ok: false, reason: "invalid" });
    expect(resolveLevelUp(s, hero.id, null)).toEqual({ ok: true, events: [] });
    expect(hasPendingChoice(s, hero.id)).toBe(false);
  });

  it("an out-of-range or missing choice is refused and changes nothing", () => {
    const { s, hero } = freshHero();
    addExperience(s, hero.id, 3200);
    const before = JSON.stringify(s);
    expect(resolveLevelUp(s, hero.id, 2 as 0)).toEqual({ ok: false, reason: "invalid" });
    expect(resolveLevelUp(s, hero.id, null)).toEqual({ ok: false, reason: "invalid" });
    expect(resolveLevelUp(s, 12345, 0)).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(s)).toBe(before);
    hero.levelUps = [];
    const empty = JSON.stringify(s);
    expect(resolveLevelUp(s, hero.id, 0)).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(s)).toBe(empty);
  });
});
