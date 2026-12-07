import { describe, expect, it } from "vitest";
import { addEffect, addExperience, applyNecromancy, heroMovementPoints, learnSkill, maxMana, regenerateMana, rollSkillOffers, scoutingRadius } from ".";
import { rngStep, type BonusType, type GameState, type Hero, type SkillOffer } from "../core";
import { HERO_CLASSES, SKILLS, type SkillId } from "../content";
import { MOVEMENT_POINTS_SEA } from "../config";
import { heroBonuses, total } from "../bonus";
import { startNewDay, finishBattle, stepCost } from "../adventure";
import { addHero, battleOf, flatWorld } from "../testing";

type Level = 1 | 2 | 3;
const LEVELS: Level[] = [1, 2, 3];

/** A hero of the first player whose only secondary skills are `skills`. */
function heroWith(state: GameState, skills: Hero["skills"], opts: { classId?: string; army?: Hero["army"] } = {}): Hero {
  const hero = addHero(state, { x: 1, y: 1, army: opts.army });
  hero.skills = skills;
  if (opts.classId) hero.classId = opts.classId;
  return hero;
}

// brief: docs/mechanics/secondary-skills.md#effect-table — skill, level, bonus type, subtype, value (90 rows, 84 skill levels)
const EFFECT_TABLE: [SkillId, Level, BonusType, string | null, number][] = [
  ["pathfinding", 1, "terrainPenaltyReduction", null, 25],
  ["pathfinding", 2, "terrainPenaltyReduction", null, 50],
  ["pathfinding", 3, "terrainPenaltyReduction", null, 75],
  ["archery", 1, "rangedDamagePercent", null, 10],
  ["archery", 2, "rangedDamagePercent", null, 25],
  ["archery", 3, "rangedDamagePercent", null, 50],
  ["logistics", 1, "movementLandPercent", null, 10],
  ["logistics", 2, "movementLandPercent", null, 20],
  ["logistics", 3, "movementLandPercent", null, 30],
  ["scouting", 1, "scoutingRadius", null, 1],
  ["scouting", 2, "scoutingRadius", null, 2],
  ["scouting", 3, "scoutingRadius", null, 3],
  ["diplomacy", 1, "neutralJoin", null, 1],
  ["diplomacy", 1, "surrenderCostPercent", null, -20],
  ["diplomacy", 2, "neutralJoin", null, 2],
  ["diplomacy", 2, "surrenderCostPercent", null, -40],
  ["diplomacy", 3, "neutralJoin", null, 3],
  ["diplomacy", 3, "surrenderCostPercent", null, -60],
  ["navigation", 1, "movementSea", null, 750],
  ["navigation", 2, "movementSea", null, 1500],
  ["navigation", 3, "movementSea", null, 2250],
  ["leadership", 1, "morale", null, 1],
  ["leadership", 2, "morale", null, 2],
  ["leadership", 3, "morale", null, 3],
  ["wisdom", 1, "learnSpellLevel", null, 3],
  ["wisdom", 2, "learnSpellLevel", null, 4],
  ["wisdom", 3, "learnSpellLevel", null, 5],
  ["mysticism", 1, "manaRegen", null, 1],
  ["mysticism", 2, "manaRegen", null, 2],
  ["mysticism", 3, "manaRegen", null, 3],
  ["luck", 1, "luck", null, 1],
  ["luck", 2, "luck", null, 2],
  ["luck", 3, "luck", null, 3],
  ["ballistics", 1, "ballisticsControl", null, 1],
  ["ballistics", 2, "ballisticsControl", null, 2],
  ["ballistics", 3, "ballisticsControl", null, 3],
  ["eagleEye", 1, "eagleEyeChance", null, 40],
  ["eagleEye", 1, "eagleEyeSpellLevel", null, 2],
  ["eagleEye", 2, "eagleEyeChance", null, 50],
  ["eagleEye", 2, "eagleEyeSpellLevel", null, 3],
  ["eagleEye", 3, "eagleEyeChance", null, 60],
  ["eagleEye", 3, "eagleEyeSpellLevel", null, 4],
  ["necromancy", 1, "necromancyPercent", null, 10],
  ["necromancy", 2, "necromancyPercent", null, 20],
  ["necromancy", 3, "necromancyPercent", null, 30],
  ["estates", 1, "goldPerDay", null, 125],
  ["estates", 2, "goldPerDay", null, 250],
  ["estates", 3, "goldPerDay", null, 500],
  ["fireMagic", 1, "schoolLevel", "fire", 1],
  ["fireMagic", 2, "schoolLevel", "fire", 2],
  ["fireMagic", 3, "schoolLevel", "fire", 3],
  ["airMagic", 1, "schoolLevel", "air", 1],
  ["airMagic", 2, "schoolLevel", "air", 2],
  ["airMagic", 3, "schoolLevel", "air", 3],
  ["waterMagic", 1, "schoolLevel", "water", 1],
  ["waterMagic", 2, "schoolLevel", "water", 2],
  ["waterMagic", 3, "schoolLevel", "water", 3],
  ["earthMagic", 1, "schoolLevel", "earth", 1],
  ["earthMagic", 2, "schoolLevel", "earth", 2],
  ["earthMagic", 3, "schoolLevel", "earth", 3],
  ["scholar", 1, "scholarSpellLevel", null, 2],
  ["scholar", 2, "scholarSpellLevel", null, 3],
  ["scholar", 3, "scholarSpellLevel", null, 4],
  ["tactics", 1, "tacticsColumns", null, 3],
  ["tactics", 2, "tacticsColumns", null, 5],
  ["tactics", 3, "tacticsColumns", null, 7],
  ["artillery", 1, "artilleryControl", null, 1],
  ["artillery", 2, "artilleryControl", null, 2],
  ["artillery", 3, "artilleryControl", null, 3],
  ["learning", 1, "experiencePercent", null, 5],
  ["learning", 2, "experiencePercent", null, 10],
  ["learning", 3, "experiencePercent", null, 15],
  ["offense", 1, "meleeDamagePercent", null, 10],
  ["offense", 2, "meleeDamagePercent", null, 20],
  ["offense", 3, "meleeDamagePercent", null, 30],
  ["armorer", 1, "damageReductionPercent", null, 5],
  ["armorer", 2, "damageReductionPercent", null, 10],
  ["armorer", 3, "damageReductionPercent", null, 15],
  ["intelligence", 1, "manaMaxPercent", null, 25],
  ["intelligence", 2, "manaMaxPercent", null, 50],
  ["intelligence", 3, "manaMaxPercent", null, 100],
  ["sorcery", 1, "spellDamagePercent", null, 5],
  ["sorcery", 2, "spellDamagePercent", null, 10],
  ["sorcery", 3, "spellDamagePercent", null, 15],
  ["resistance", 1, "magicResistance", null, 5],
  ["resistance", 2, "magicResistance", null, 10],
  ["resistance", 3, "magicResistance", null, 20],
  ["firstAid", 1, "firstAidHeal", null, 50],
  ["firstAid", 2, "firstAidHeal", null, 75],
  ["firstAid", 3, "firstAidHeal", null, 100],
];

/** The effect rows grouped by skill level: 84 cases. */
const EFFECT_CASES = [...new Set(EFFECT_TABLE.map(([s, l]) => `${s}:${l}`))].map((key) => {
  const [skill, level] = key.split(":");
  return { skill: skill as SkillId, level: Number(level) as Level, rows: EFFECT_TABLE.filter(([s, l]) => s === skill && l === Number(level)) };
});

/** A battle the hero has just won: every enemy creature killed. */
function wonBattle(hero: Hero, enemy: { creature: string; count: number }[]) {
  const b = battleOf([
    { side: 0, creature: hero.army[0].creature, count: hero.army[0].count, x: 0, y: 5 },
    ...enemy.map((e, i) => ({ side: 1 as const, creature: e.creature, count: e.count, x: 14, y: 1 + 2 * i })),
  ]);
  b.sides[0].heroId = hero.id;
  for (const u of b.units) if (u.side === 1) u.count = 0;
  b.winner = 0;
  return b;
}

/** Count of the raised creature in the hero's army after a won battle against 30 bandits (hp 10) and 5 swordsmen (hp 22). */
function raisedAfterBattle(level: Level | 0): number {
  const s = flatWorld(8, 8);
  const hero = heroWith(s, level ? [{ id: "necromancy", level }] : [], { army: [{ creature: "militia", count: 10 }] });
  finishBattle(s, wonBattle(hero, [{ creature: "bandit", count: 30 }, { creature: "swordsman", count: 5 }]));
  return hero.army.find((a) => a.creature === SKILLS.necromancy.raises)?.count ?? 0;
}

describe("effects", () => {
  it("the table covers 28 skills at 3 levels in 90 rows", () => {
    // brief: docs/mechanics/secondary-skills.md#effect-table
    expect(EFFECT_TABLE).toHaveLength(90);
    expect(EFFECT_CASES).toHaveLength(84);
    expect(new Set(EFFECT_TABLE.map((r) => r[0])).size).toBe(28);
  });

  for (const { skill, level, rows } of EFFECT_CASES) {
    it(`${skill} at level ${level}`, () => {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, [{ id: skill, level }]);
      const hb = heroBonuses(s, hero.id);
      for (const [, , type, subtype, value] of rows) expect(total(hb, type, subtype ?? undefined), `${skill} ${level} ${type}`).toBe(value);
    });
  }

  it("an expert skill gives the expert value only, not the sum of three levels", () => {
    const s = flatWorld(4, 4);
    const hero = heroWith(s, [{ id: "logistics", level: 3 }]);
    // brief: docs/mechanics/secondary-skills.md#effect-rows — logistics expert → 30, not 60
    expect(total(heroBonuses(s, hero.id), "movementLandPercent")).toBe(30);
  });

  it("logistics: movement points of an army whose slowest speed is 6", () => {
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — none 1700, basic 1870, advanced 2040, expert 2210
    const want = [1700, 1870, 2040, 2210];
    for (const level of [0, ...LEVELS]) {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, level ? [{ id: "logistics", level: level as Level }] : [], { army: [{ creature: "bandit", count: 5 }] });
      expect(heroMovementPoints(s, hero), `level ${level}`).toBe(want[level]);
    }
  });

  it("pathfinding: step costs on rough, sand, swamp, grass and road", () => {
    const s = flatWorld(4, 4);
    const map = (terrain: "rough" | "sand" | "swamp" | "grass", road = false) => ({
      ...s.map,
      tiles: s.map.tiles.map(() => ({ terrain, road: road ? ("cobblestone" as const) : null, variant: 0 })),
    });
    const cost = (terrain: "rough" | "sand" | "swamp" | "grass", level: Level, road = false) => {
      const hero = heroWith(s, [{ id: "pathfinding", level }]);
      const p = total(heroBonuses(s, hero.id), "terrainPenaltyReduction");
      return [stepCost(map(terrain, road), { x: 1, y: 1 }, { x: 2, y: 1 }, p), stepCost(map(terrain, road), { x: 1, y: 1 }, { x: 2, y: 2 }, p)];
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — straight / diagonal
    expect(LEVELS.map((l) => cost("rough", l))).toEqual([[100, 141], [100, 141], [100, 141]]);
    expect(LEVELS.map((l) => cost("sand", l))).toEqual([[125, 176], [100, 141], [100, 141]]);
    expect(LEVELS.map((l) => cost("swamp", l))).toEqual([[150, 212], [125, 176], [100, 141]]);
    expect(LEVELS.map((l) => cost("grass", l))).toEqual([[100, 141], [100, 141], [100, 141]]);
    expect(LEVELS.map((l) => cost("grass", l, true))).toEqual([[50, 70], [50, 70], [50, 70]]);
    // brief: docs/mechanics/core-numbers.md#tests — rough without the skill is 125
    expect(stepCost(map("rough"), { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(125);
  });

  it("scouting: sight radius", () => {
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — none 5, basic 6, advanced 7, expert 8
    const want = [5, 6, 7, 8];
    for (const level of [0, ...LEVELS]) {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, level ? [{ id: "scouting", level: level as Level }] : []);
      expect(scoutingRadius(s, hero.id), `level ${level}`).toBe(want[level]);
    }
  });

  it("estates: gold added by one day", () => {
    const goldAfterDay = (skills: Hero["skills"][]) => {
      const s = flatWorld(4, 4);
      for (const k of skills) heroWith(s, k);
      const before = s.players[0].resources.gold;
      startNewDay(s);
      return s.players[0].resources.gold - before;
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — 125, 250, 500; basic + expert heroes 625
    expect(goldAfterDay([[]])).toBe(0);
    expect(LEVELS.map((level) => goldAfterDay([[{ id: "estates", level }]]))).toEqual([125, 250, 500]);
    expect(goldAfterDay([[{ id: "estates", level: 1 }], [{ id: "estates", level: 3 }]])).toBe(625);
  });

  it("learning: experience gained", () => {
    const gained = (level: Level, amount: number) => {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, [{ id: "learning", level }]);
      const events = addExperience(s, hero.id, amount);
      expect(events[0]).toEqual({ type: "expGained", heroId: hero.id, amount: hero.exp });
      return hero.exp;
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — 1000 → 1050, 1100, 1150; 1005 → 1055, 1105, 1155
    expect(LEVELS.map((l) => gained(l, 1000))).toEqual([1050, 1100, 1150]);
    expect(LEVELS.map((l) => gained(l, 1005))).toEqual([1055, 1105, 1155]);
  });

  it("mysticism: spell points after a day's regeneration (maximum 30)", () => {
    const after = (level: Level | 0, mana: number) => {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, level ? [{ id: "mysticism", level }] : []);
      hero.primary.knowledge = 3;
      hero.mana = mana;
      regenerateMana(s, hero.owner);
      return hero.mana;
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — from 10: none 11, basic 12, advanced 13, expert 14
    expect([0, 1, 2, 3].map((l) => after(l as Level | 0, 10))).toEqual([11, 12, 13, 14]);
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — expert from 28 → 30, from 30 → 30
    expect(after(3, 28)).toBe(30);
    expect(after(3, 30)).toBe(30);
  });

  it("intelligence: maximum spell points", () => {
    const max = (level: Level | 0, knowledge: number) => {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, level ? [{ id: "intelligence", level }] : []);
      hero.primary.knowledge = knowledge;
      return maxMana(s, hero);
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — knowledge 3: 30, 37, 45, 60; knowledge 5: 50, 62, 75, 100
    expect([0, 1, 2, 3].map((l) => max(l as Level | 0, 3))).toEqual([30, 37, 45, 60]);
    expect([0, 1, 2, 3].map((l) => max(l as Level | 0, 5))).toEqual([50, 62, 75, 100]);
  });

  it("necromancy: bone warriors raised after a won battle", () => {
    // brief: docs/mechanics/secondary-skills.md#raising-cases — floor(k × min(h, H) × P / (H × 100)) per stack, H = 7 (boneWarrior):
    // basic 3 + 0 = 3, advanced 6 + 1 = 7, expert 9 + 1 = 10; no skill 0
    expect([0, 1, 2, 3].map((l) => raisedAfterBattle(l as Level | 0))).toEqual([0, 3, 7, 10]);
  });

  it("navigation: sea movement points (no boats yet: the total only)", () => {
    const sea = (level: Level | 0) => {
      const s = flatWorld(4, 4);
      const hero = heroWith(s, level ? [{ id: "navigation", level }] : []);
      return MOVEMENT_POINTS_SEA + total(heroBonuses(s, hero.id), "movementSea");
    };
    // brief: docs/mechanics/secondary-skills.md#mechanic-results-in-stage-1 — none 1500, basic 2250, advanced 3000, expert 3750
    expect([0, 1, 2, 3].map((l) => sea(l as Level | 0))).toEqual([1500, 2250, 3000, 3750]);
  });
});

/**
 * The first RNG state whose next values fall just at or above `values`, in
 * order (within 0.004, or up to 1 for a value near 1): stands in for the
 * brief's list of RNG values.
 */
function stateFor(values: number[]): number {
  next: for (let seed = 1; seed < 100_000_000; seed++) {
    let st = seed;
    for (const want of values) {
      const r = rngStep(st);
      st = r.state;
      if (r.value < want || r.value >= Math.min(1, want + 0.004)) continue next;
    }
    return seed;
  }
  throw new Error(`no RNG state for ${values.join(", ")}`);
}

/** The RNG state after `n` draws from `seed`. */
const after = (seed: number, n: number) => Array.from({ length: n }).reduce<number>((st) => rngStep(st).state, seed);

interface OfferCase {
  name: string;
  classId: string;
  level: number;
  owned: [SkillId, Level][];
  last: [number, number];
  rng: number[];
  offers: [SkillId, Level][];
  used: number;
  lastAfter: [number, number];
}

const ALL8: [SkillId, Level][] = [
  ["leadership", 3], ["offense", 1], ["armorer", 2], ["archery", 3], ["logistics", 1], ["tactics", 3], ["estates", 3], ["ballistics", 3],
];

// brief: docs/mechanics/secondary-skills.md#offer-cases — class, new level, owned, last W / S, RNG, offers, values used, last W / S after
const OFFER_CASES: OfferCase[] = [
  { name: "one upgrade and one new", classId: "marshal", level: 2, owned: [["leadership", 1]], last: [0, 0], rng: [0.0, 0.5], offers: [["leadership", 2], ["airMagic", 1]], used: 2, lastAfter: [0, 2] },
  { name: "Wisdom forced, might", classId: "marshal", level: 6, owned: [["leadership", 1]], last: [0, 4], rng: [0.3], offers: [["leadership", 2], ["wisdom", 1]], used: 1, lastAfter: [6, 4] },
  { name: "Wisdom not yet due", classId: "marshal", level: 5, owned: [["leadership", 1]], last: [0, 4], rng: [0.3, 0.9], offers: [["leadership", 2], ["armorer", 1]], used: 2, lastAfter: [0, 4] },
  { name: "both forced, magic", classId: "seer", level: 3, owned: [["wisdom", 1]], last: [0, 0], rng: [0.5], offers: [["wisdom", 2], ["waterMagic", 1]], used: 1, lastAfter: [3, 3] },
  { name: "school forced, might", classId: "marshal", level: 4, owned: [["leadership", 2]], last: [0, 0], rng: [0.0, 0.0], offers: [["leadership", 3], ["fireMagic", 1]], used: 2, lastAfter: [0, 4] },
  { name: "school met by chance earlier", classId: "marshal", level: 4, owned: [["leadership", 2], ["airMagic", 1]], last: [0, 2], rng: [0.0, 0.0], offers: [["leadership", 3], ["pathfinding", 1]], used: 2, lastAfter: [0, 2] },
  { name: "8 skills: only upgrades; Wisdom due but impossible", classId: "marshal", level: 12, owned: ALL8, last: [0, 11], rng: [0.0, 0.0], offers: [["logistics", 2], ["offense", 2]], used: 2, lastAfter: [0, 11] },
  { name: "8 skills all expert", classId: "marshal", level: 12, owned: ALL8.map(([s]) => [s, 3]), last: [0, 0], rng: [], offers: [], used: 0, lastAfter: [0, 0] },
  {
    name: "one skill left",
    classId: "marshal",
    level: 12,
    owned: [["leadership", 3], ["offense", 3], ["archery", 3], ["logistics", 3], ["tactics", 3], ["estates", 3], ["ballistics", 3], ["armorer", 2]],
    last: [11, 11],
    rng: [0.7],
    offers: [["armorer", 3]],
    used: 1,
    lastAfter: [11, 11],
  },
  { name: "nothing to upgrade", classId: "marshal", level: 2, owned: [], last: [0, 0], rng: [0.0, 0.999], offers: [["pathfinding", 1], ["firstAid", 1]], used: 2, lastAfter: [0, 0] },
  {
    name: "7 skills all expert: two new",
    classId: "marshal",
    level: 3,
    owned: [["leadership", 3], ["offense", 3], ["armorer", 3], ["archery", 3], ["logistics", 3], ["tactics", 3], ["estates", 3]],
    last: [2, 2],
    rng: [0.0, 0.0],
    offers: [["pathfinding", 1], ["scouting", 1]],
    used: 2,
    lastAfter: [2, 2],
  },
  { name: "owned raising skill never offered", classId: "marshal", level: 2, owned: [["necromancy", 1], ["leadership", 1]], last: [0, 0], rng: [0.99, 0.0], offers: [["leadership", 2], ["pathfinding", 1]], used: 2, lastAfter: [0, 0] },
  { name: "owned weight-0 skill counts 1", classId: "hunter", level: 2, owned: [["fireMagic", 1], ["archery", 1]], last: [0, 0], rng: [0.95, 0.0], offers: [["fireMagic", 2], ["pathfinding", 1]], used: 2, lastAfter: [0, 2] },
  { name: "the same, other value", classId: "hunter", level: 2, owned: [["fireMagic", 1], ["archery", 1]], last: [0, 0], rng: [0.88, 0.0], offers: [["archery", 2], ["pathfinding", 1]], used: 2, lastAfter: [0, 0] },
];

/** Rolls the offers of a level-up to `level` for a hero of `classId` owning `owned`. */
function roll(c: Pick<OfferCase, "classId" | "level" | "owned" | "last">, rngState: number) {
  const s = flatWorld(4, 4);
  const hero = heroWith(s, c.owned.map(([id, level]) => ({ id, level })), { classId: c.classId });
  hero.level = c.level;
  [hero.lastWisdomOffer, hero.lastSchoolOffer] = c.last;
  s.rngState = rngState;
  const offers = rollSkillOffers(s, hero);
  return { s, hero, offers };
}

const pairs = (offers: SkillOffer[]) => offers.map((o) => [o.skill, o.level]);

describe("offers", () => {
  for (const c of OFFER_CASES) {
    it(c.name, () => {
      const seed = stateFor(c.rng);
      const { s, hero, offers } = roll(c, seed);
      expect(pairs(offers)).toEqual(c.offers);
      expect(s.rngState, "values used").toBe(after(seed, c.used));
      expect([hero.lastWisdomOffer, hero.lastSchoolOffer], "last Wisdom / school offer after").toEqual(c.lastAfter);
    });
  }

  it("one offer upgrades an owned skill and one is new, over many rolls", () => {
    const s = flatWorld(4, 4);
    s.rngState = 9;
    const hero = heroWith(s, [{ id: "leadership", level: 1 }, { id: "offense", level: 2 }]);
    for (let i = 0; i < 1000; i++) {
      hero.level = 2;
      hero.lastWisdomOffer = 0;
      hero.lastSchoolOffer = 0;
      const [left, right] = rollSkillOffers(s, hero);
      expect(["leadership", "offense"]).toContain(left.skill);
      expect(left.level).toBe(left.skill === "leadership" ? 2 : 3);
      expect(hero.skills.some((k) => k.id === right.skill)).toBe(false);
      expect(right.level).toBe(1);
    }
  });

  it("the right offer follows the class weights: 8 / 94 and 1 / 94 for a marshal with leadership only", () => {
    const s = flatWorld(4, 4);
    s.rngState = 2026;
    const hero = heroWith(s, [{ id: "leadership", level: 1 }]);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 10_000; i++) {
      hero.level = 2;
      hero.lastWisdomOffer = 0;
      hero.lastSchoolOffer = 0;
      const [left, right] = rollSkillOffers(s, hero);
      expect(left.skill).toBe("leadership");
      counts[right.skill] = (counts[right.skill] ?? 0) + 1;
    }
    // brief: docs/mechanics/secondary-skills.md#offer-cases — ballistics ≈ 8.5 %, fireMagic ≈ 1.1 %, each ±1 point
    expect(Math.abs((counts.ballistics ?? 0) / 100 - 8.5)).toBeLessThanOrEqual(1);
    expect(Math.abs((counts.fireMagic ?? 0) / 100 - 1.1)).toBeLessThanOrEqual(1);
  });

  it("the Wisdom guarantee comes at level 6 for might and 3 for magic, the school guarantee at 4 and 3", () => {
    // brief: docs/mechanics/secondary-skills.md#config-ts-keys — Wisdom { might 6, magic 3 }, school { might 4, magic 3 }
    // The first level at which every one of 200 rolls offers it, the other guarantee kept from being due.
    const forcedFrom = (classId: string, wants: (o: SkillOffer[]) => boolean, other: "wisdom" | "school") => {
      const s = flatWorld(4, 4);
      s.rngState = 7919;
      const hero = heroWith(s, [{ id: "leadership", level: 1 }], { classId });
      const hits: number[] = [];
      for (let level = 2; level <= 8; level++) {
        let all = true;
        for (let i = 0; i < 200; i++) {
          hero.level = level;
          [hero.lastWisdomOffer, hero.lastSchoolOffer] = other === "wisdom" ? [level, 0] : [0, level];
          if (!wants(rollSkillOffers(s, hero))) all = false;
        }
        if (all) hits.push(level);
      }
      return hits[0];
    };
    const wisdom = (o: SkillOffer[]) => o.some((x) => x.skill === "wisdom");
    const school = (o: SkillOffer[]) => o.some((x) => ["fireMagic", "airMagic", "waterMagic", "earthMagic"].includes(x.skill));
    expect(forcedFrom("marshal", wisdom, "school")).toBe(6);
    expect(forcedFrom("seer", wisdom, "school")).toBe(3);
    expect(forcedFrom("marshal", school, "wisdom")).toBe(4);
    expect(forcedFrom("seer", school, "wisdom")).toBe(3);
  });

  it("learning a skill: an offer at level 3 makes it expert, a ninth new skill is refused", () => {
    const s = flatWorld(4, 4);
    const hero = heroWith(s, [{ id: "leadership", level: 2 }]);
    expect(learnSkill(s, hero.id, "leadership", 3)).toEqual([{ type: "skillLearned", heroId: hero.id, skill: "leadership", level: 3 }]);
    expect(hero.skills).toEqual([{ id: "leadership", level: 3 }]);
    hero.skills = ALL8.map(([id, level]) => ({ id, level }));
    const before = JSON.stringify(s);
    expect(learnSkill(s, hero.id, "wisdom", 1)).toEqual([]);
    expect(JSON.stringify(s)).toBe(before);
    // A new skill is appended: the list keeps the order of learning.
    hero.skills = [{ id: "offense", level: 1 }];
    learnSkill(s, hero.id, "wisdom", 1);
    expect(hero.skills.map((k) => k.id)).toEqual(["offense", "wisdom"]);
  });
});

const CLASSES = Object.keys(HERO_CLASSES);
/** Seven owned skills at basic that are neither navigation nor necromancy. */
const SEVEN: Hero["skills"] = ["leadership", "offense", "archery", "logistics", "estates", "scouting", "luck"].map((id) => ({ id, level: 1 as const }));

/** Every skill offered over 10 000 level-ups to level 2 of a `classId` hero owning `owned`. */
function offeredOver10000(classId: string, owned: Hero["skills"]): Set<string> {
  const s = flatWorld(4, 4);
  s.rngState = 424242;
  const hero = heroWith(s, owned, { classId });
  const seen = new Set<string>();
  for (let i = 0; i < 10_000; i++) {
    hero.level = 2;
    hero.lastWisdomOffer = 0;
    hero.lastSchoolOffer = 0;
    for (const o of rollSkillOffers(s, hero)) seen.add(o.skill);
  }
  return seen;
}

describe("navigation", () => {
  for (const classId of CLASSES) {
    it(`a ${classId} is never offered navigation over 10 000 level-ups`, () => {
      expect(offeredOver10000(classId, []).has("navigation")).toBe(false);
      expect(offeredOver10000(classId, SEVEN).has("navigation")).toBe(false);
    });
  }

  it("its movementSea total equals the brief at each level", () => {
    const s = flatWorld(4, 4);
    // brief: docs/mechanics/secondary-skills.md#effect-table — 750, 1500, 2250
    expect(LEVELS.map((level) => total(heroBonuses(s, heroWith(s, [{ id: "navigation", level }]).id), "movementSea"))).toEqual([750, 1500, 2250]);
  });
});

describe("necromancy", () => {
  it("no class of ours has it in its skill weights", () => {
    // brief: docs/mechanics/secondary-skills.md#what-we-change-and-why — weight 0 for all our classes (CL-67, CL-908)
    for (const classId of CLASSES) expect(HERO_CLASSES[classId].skillWeights.necromancy, classId).toBe(0);
  });

  for (const classId of CLASSES) {
    it(`a ${classId} is never offered necromancy over 10 000 level-ups, new or as an upgrade`, () => {
      expect(offeredOver10000(classId, []).has("necromancy")).toBe(false);
      expect(offeredOver10000(classId, [{ id: "necromancy", level: 1 }]).has("necromancy")).toBe(false);
    });
  }

  it("raises the brief's count of bone warriors after a won battle, at each level", () => {
    // brief: docs/mechanics/secondary-skills.md#raising-cases — 30 killed of hp 10 and 5 of hp 22, H = 7: basic 3, advanced 7, expert 10
    expect(LEVELS.map((l) => raisedAfterBattle(l))).toEqual([3, 7, 10]);
  });

  it("caps the share at 100 % and adds to an existing stack", () => {
    const s = flatWorld(8, 8);
    const hero = heroWith(s, [{ id: "necromancy", level: 3 }], { army: [{ creature: "militia", count: 10 }, { creature: "boneWarrior", count: 4 }] });
    addEffect(s, hero.id, { type: "necromancyPercent", value: 120, mode: "add", duration: { kind: "untilEndOfWeek" } }, { kind: "object", id: "test" });
    // brief: docs/mechanics/secondary-skills.md#raising-cases — P capped at 100: floor(30 × 7 × 100 / 700) + floor(5 × 7 × 100 / 700) = 30 + 5
    const events = applyNecromancy(s, hero.id, [{ creature: "bandit", count: 30 }, { creature: "swordsman", count: 5 }]);
    expect(events).toEqual([{ type: "creaturesRaised", heroId: hero.id, creature: "boneWarrior", count: 35 }]);
    expect(hero.army).toEqual([{ creature: "militia", count: 10 }, { creature: "boneWarrior", count: 39 }]);
  });

  it("raises nothing without the skill, without kills, or without a free slot", () => {
    const s = flatWorld(8, 8);
    const plain = heroWith(s, []);
    addEffect(s, plain.id, { type: "necromancyPercent", value: 10, mode: "add", duration: { kind: "untilEndOfWeek" } }, { kind: "object", id: "test" });
    // brief: docs/mechanics/secondary-skills.md#raising-cases — no skill with a +10 bonus → 0; no creature killed → 0; no stack and no slot → 0
    expect(applyNecromancy(s, plain.id, [{ creature: "bandit", count: 30 }])).toEqual([]);
    const necro = heroWith(s, [{ id: "necromancy", level: 3 }]);
    expect(applyNecromancy(s, necro.id, [])).toEqual([]);
    necro.army = ["militia", "archer", "swordsman", "bandit", "cultist", "sentinel", "marauder"].map((creature) => ({ creature, count: 1 }));
    const before = JSON.stringify(necro.army);
    expect(applyNecromancy(s, necro.id, [{ creature: "bandit", count: 30 }])).toEqual([]);
    expect(JSON.stringify(necro.army)).toBe(before);
  });

  it("uses the level held at the battle's start, before the battle's experience", () => {
    const s = flatWorld(8, 8);
    const hero = heroWith(s, [{ id: "necromancy", level: 1 }], { army: [{ creature: "militia", count: 10 }] });
    hero.exp = 999;
    const events = finishBattle(s, wonBattle(hero, [{ creature: "bandit", count: 30 }]));
    const types = events.map((e) => e.type);
    // brief: docs/mechanics/secondary-skills.md#raising-cases — basic: floor(30 × 7 × 10 / 700) = 3, raised before the level-up
    expect(types.indexOf("creaturesRaised")).toBeLessThan(types.indexOf("expGained"));
    expect(hero.army.find((a) => a.creature === "boneWarrior")?.count).toBe(3);
    expect(hero.level).toBe(2);
  });
});
