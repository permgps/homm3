import { afterEach, describe, expect, it } from "vitest";
import { createHero, maxMana, rollPrimary, scoutingRadius } from ".";
import type { GameState, Hero, PrimarySkills } from "../core";
import { HERO_CLASSES, HERO_DEF_NAMES, HEROES } from "../content";
import { damageRange } from "../battle";
import { addHero, battleOf, flatWorld } from "../testing";

const SKILLS4: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];

/** A hero of class `classId` whose new level is `level`. */
function heroOf(state: GameState, classId: string, level: number): Hero {
  const hero = addHero(state, { x: 1, y: 1 });
  hero.classId = classId;
  hero.level = level;
  return hero;
}

describe("create", () => {
  it("builds a level-1 hero from its definition and class", () => {
    const hero = createHero({ id: 7, defId: "forestSeerVane", owner: 0, at: { x: 3, y: 4 }, army: [{ creature: "bandit", count: 9 }] });
    expect(hero).toMatchObject({
      id: 7,
      owner: 0,
      name: HERO_DEF_NAMES.forestSeerVane,
      classId: "seer",
      defId: "forestSeerVane",
      skills: HEROES.forestSeerVane.startingSkills,
      effects: [],
      sprite: HEROES.forestSeerVane.portrait,
      level: 1,
      exp: 0,
      x: 3,
      y: 4,
      mp: 0,
      maxMp: 0,
      path: [],
      army: [{ creature: "bandit", count: 9 }],
    });
    // brief: docs/mechanics/primary-skills.md#tests — a seer starts with 0 / 2 / 1 / 2
    expect(hero.primary).toEqual({ attack: 0, defense: 2, power: 1, knowledge: 2 });
    // A copy: changing the hero leaves the class table alone.
    hero.primary.attack = 5;
    expect(HERO_CLASSES.seer.startPrimary.attack).toBe(0);
  });
});

describe("distribution", () => {
  // brief: docs/mechanics/primary-skills.md#tests — chances in percent, attack / defense / power / knowledge
  const TABLE: Record<string, { low: number[]; high: number[] }> = {
    marshal: { low: [35, 45, 10, 10], high: [30, 30, 20, 20] },
    chaplain: { low: [20, 15, 30, 35], high: [20, 20, 30, 30] },
    hunter: { low: [35, 45, 10, 10], high: [30, 30, 20, 20] },
    seer: { low: [10, 20, 35, 35], high: [20, 20, 30, 30] },
  };
  const DRAWS = 10_000;

  for (const [classId, bands] of Object.entries(TABLE)) {
    for (const [band, level] of [["low", 5], ["high", 12]] as const) {
      it(`${classId}, ${band} band: each skill's share within ±2 points of the class table`, () => {
        const s = flatWorld(4, 4);
        s.rngState = 20261207;
        const hero = heroOf(s, classId, level);
        const counts: Record<keyof PrimarySkills, number> = { attack: 0, defense: 0, power: 0, knowledge: 0 };
        for (let i = 0; i < DRAWS; i++) counts[rollPrimary(s, hero)]++;
        SKILLS4.forEach((k, i) => {
          // brief: docs/mechanics/primary-skills.md#tests — ±2 percentage points over 10 000 rolls
          expect(Math.abs((counts[k] / DRAWS) * 100 - bands[band][i])).toBeLessThanOrEqual(2);
        });
      });
    }
  }

  it("the first five rolls of a seed-1 game RNG are fixed", () => {
    const s = flatWorld(4, 4);
    s.rngState = 1;
    const hero = heroOf(s, "marshal", 5);
    const rolls = Array.from({ length: 5 }, () => rollPrimary(s, hero));
    expect(rolls).toEqual(["defense", "attack", "defense", "knowledge", "knowledge"]);
  });

  it("a roll neither reads nor changes the hero's primary skills", () => {
    const s = flatWorld(4, 4);
    const hero = heroOf(s, "marshal", 5);
    const before = JSON.stringify(hero);
    rollPrimary(s, hero);
    expect(JSON.stringify(hero)).toBe(before);
  });
});

describe("threshold", () => {
  const TEST = "testThresholdClass";
  afterEach(() => {
    delete HERO_CLASSES[TEST];
  });

  it("levels up to 9 roll with the low band, from level 10 with the high band", () => {
    // Injected chances: the low band always gives attack, the high band always knowledge.
    HERO_CLASSES[TEST] = {
      ...HERO_CLASSES.marshal,
      primaryChances: { low: { attack: 100, defense: 0, power: 0, knowledge: 0 }, high: { attack: 0, defense: 0, power: 0, knowledge: 100 } },
    };
    const s = flatWorld(4, 4);
    for (const [level, want] of [[2, "attack"], [9, "attack"], [10, "knowledge"], [11, "knowledge"]] as const) {
      const hero = heroOf(s, TEST, level);
      for (let i = 0; i < 20; i++) expect(rollPrimary(s, hero)).toBe(want);
    }
  });

  it("a marshal reaching level 9 rolls defense about 45 % of the time, reaching 10 about 30 %", () => {
    const s = flatWorld(4, 4);
    s.rngState = 77;
    const share = (level: number) => {
      const hero = heroOf(s, "marshal", level);
      let n = 0;
      for (let i = 0; i < 10_000; i++) if (rollPrimary(s, hero) === "defense") n++;
      return n / 100;
    };
    // brief: docs/mechanics/primary-skills.md#tests — band boundary, defense 45 % then 30 %
    expect(Math.abs(share(9) - 45)).toBeLessThanOrEqual(2);
    expect(Math.abs(share(10) - 30)).toBeLessThanOrEqual(2);
  });
});

describe("mana", () => {
  it("maximum spell points are knowledge × 10", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.skills = [];
    for (const k of [0, 1, 7]) {
      hero.primary.knowledge = k;
      // brief: docs/mechanics/primary-skills.md#maximum-spell-points — knowledge × 10 (fixed by the user, CL-64)
      expect(maxMana(s, hero)).toBe(k * 10);
    }
  });

  it("the knowledge-percentage skill scales the knowledge part, rounded down", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.skills = [{ id: "intelligence", level: 1 }];
    hero.primary.knowledge = 3;
    // brief: docs/mechanics/primary-skills.md#maximum-spell-points — floor(3 × 10 × 125 / 100) = 37
    expect(maxMana(s, hero)).toBe(37);
  });
});

describe("damage", () => {
  /** Damage bounds of 10 swordsmen (attack 7, damage 3–5) led by a hero of attack `a` against 10 archers (defense 3). */
  function swordsmenAgainstArchers(a: number): [number, number] {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.skills = [];
    hero.primary.attack = a;
    const b = battleOf([
      { side: 0, creature: "swordsman", count: 10, x: 0, y: 5 },
      { side: 1, creature: "archer", count: 10, x: 1, y: 5 },
    ]);
    b.sides[0].heroId = hero.id;
    return damageRange(s, b, b.units[0], b.units[1], false);
  }

  it("a hero's attack is added to its creatures' attack", () => {
    // brief: docs/mechanics/primary-skills.md#tests — attack 7 + 2 vs defense 3: +6 → ×1.30 of 30…50
    expect(swordsmenAgainstArchers(2)).toEqual([39, 65]);
  });

  it("a hero with attack 0 deals the base formula", () => {
    // brief: docs/mechanics/core-numbers.md#tests — attack 7 vs defense 3: +4 → ×1.20 of 30…50
    expect(swordsmenAgainstArchers(0)).toEqual([36, 60]);
  });
});

describe("scouting", () => {
  it("sight is the base radius plus the scouting total", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.skills = [];
    // brief: docs/mechanics/secondary-skills.md#config-ts-keys — SCOUT_RADIUS_HERO 5
    expect(scoutingRadius(s, hero.id)).toBe(5);
    hero.skills = [{ id: "scouting", level: 2 }];
    // brief: docs/mechanics/secondary-skills.md#effect-table — scouting advanced +2
    expect(scoutingRadius(s, hero.id)).toBe(7);
  });
});
