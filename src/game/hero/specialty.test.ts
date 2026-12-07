// Hero specialties: one case per kind built in stage 1 (creature, resource,
// skill, speed). The `spell` kind's case comes with the spells (stage 4) and
// the `warMachine` kind's case with the war machines (stage 5): their
// conversions need those tables (F-18).
import { afterEach, describe, expect, it } from "vitest";
import { heroMovementPoints } from ".";
import { endTurn } from "../adventure";
import { creatureBonuses, specialtyBonuses, total, unitBonuses } from "../bonus";
import { CREATURES, HERO_DEF_NAMES, HEROES, type CreatureDef, type HeroDef } from "../content";
import type { GameState, Hero } from "../core";
import { addHero, battleOf, flatWorld } from "../testing";

const creatureTable = CREATURES as Record<string, CreatureDef>;
const addedHeroes: string[] = [];
const addedCreatures: string[] = [];

/** A hero definition injected for one test: a marshal of the order faction with the given specialty and no skills. */
function injectHero(id: string, specialty: HeroDef["specialty"]): void {
  HEROES[id] = { faction: "order", classId: "marshal", specialty, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
  HERO_DEF_NAMES[id] = id;
  addedHeroes.push(id);
}

function injectCreature(id: string, def: Partial<CreatureDef>): void {
  creatureTable[id] = { ...CREATURES.militia, faction: "testland", ...def };
  addedCreatures.push(id);
}

afterEach(() => {
  for (const id of addedHeroes.splice(0)) {
    delete HEROES[id];
    delete HERO_DEF_NAMES[id];
  }
  for (const id of addedCreatures.splice(0)) delete creatureTable[id];
});

function heroAt(state: GameState, defId: string, level: number): Hero {
  const hero = addHero(state, { x: 2, y: 2, defId });
  hero.level = level;
  hero.skills = [];
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  return hero;
}

describe("creature specialty", () => {
  /** Total attack, defense and speed of the unit of `creature` in a hand-made battle, on the specialist's side or the other. */
  function unitStats(state: GameState, hero: Hero, creature: string, side: 0 | 1) {
    const b = battleOf([
      { side: 0, creature: "militia", count: 5, x: 1, y: 1 },
      { side: 0, creature, count: 5, x: 1, y: 2 },
      { side: 1, creature, count: 5, x: 9, y: 2 },
    ]);
    b.heroId = hero.id;
    const unit = b.units.find((u) => u.creature === creature && u.side === side)!;
    const bonuses = unitBonuses(state, b, unit.id);
    return { attack: total(bonuses, "attack"), defense: total(bonuses, "defense"), speed: total(bonuses, "speed") };
  }

  it("gives the creature speed and a share of attack and defense per step of tier-many levels, rounded up, to its own side only", () => {
    // Our creature of tier 3 with attack 7 and defense 7, upgraded 9 and 9 (the shape of the brief's level-60 example).
    injectCreature("tf3", { tier: 3, upgraded: false, attack: 7, defense: 7, speed: 6 });
    injectCreature("tf3u", { tier: 3, upgraded: true, attack: 9, defense: 9, speed: 7 });
    injectHero("specTf3", { kind: "creature", creature: "tf3" });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specTf3", 60);
    // brief: docs/mechanics/specialties.md#formula — level 60, tier 3: 20 steps of 5 % = 100 %, so +7 / +7 and, for the upgrade, +9 / +9, speed +1 each
    expect(unitStats(state, hero, "tf3", 0)).toEqual({ attack: 7 + 7, defense: 7 + 7, speed: 6 + 1 });
    expect(unitStats(state, hero, "tf3u", 0)).toEqual({ attack: 9 + 9, defense: 9 + 9, speed: 7 + 1 });
    // The enemy's units of the same creature get nothing.
    expect(unitStats(state, hero, "tf3", 1)).toEqual({ attack: 7, defense: 7, speed: 6 });
    // The militia of the same side is not the specialty creature.
    const b = battleOf([{ side: 0, creature: "militia", count: 5, x: 1, y: 1 }]);
    b.heroId = hero.id;
    expect(total(unitBonuses(state, b, 1), "attack")).toBe(CREATURES.militia.attack);
  });

  it("rounds the stat bonus up and counts whole steps only", () => {
    // Tier 2 with attack 6 and defense 3 (the brief's upgraded shooter): level 60 is 30 steps.
    injectCreature("ts2", { tier: 2, upgraded: false, attack: 6, defense: 3, speed: 4 });
    injectHero("specTs2", { kind: "creature", creature: "ts2" });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specTs2", 60);
    // brief: docs/mechanics/specialties.md#formula — ceil(6 × 5 × 30 / 100) = 9 attack, ceil(3 × 5 × 30 / 100) = 5 defense: 14 in all
    expect(unitStats(state, hero, "ts2", 0)).toEqual({ attack: 6 + 9, defense: 3 + 5, speed: 4 + 1 });
    // Level 3 is one step of tier 2: 5 % of 6 = 0.3 and of 3 = 0.15 round up to 1 each.
    hero.level = 3;
    expect(unitStats(state, hero, "ts2", 0)).toEqual({ attack: 6 + 1, defense: 3 + 1, speed: 4 + 1 });
    // Level 1 completes no step: no stat bonus, the speed bonus stays.
    hero.level = 1;
    expect(unitStats(state, hero, "ts2", 0)).toEqual({ attack: 6, defense: 3, speed: 4 + 1 });
  });

  it("covers a faction creature's upgrade only when one exists", () => {
    const state = flatWorld(16, 16);
    injectHero("specMilitia", { kind: "creature", creature: "militia" });
    const hero = heroAt(state, "specMilitia", 5);
    // The militia is a neutral: its bonuses name the creature alone.
    const list = specialtyBonuses(state, hero);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((b) => b.limiter?.creature?.length === 1 && b.limiter.creature[0] === "militia")).toBe(true);
    expect(list.every((b) => b.source.kind === "specialty" && b.source.id === "specMilitia" && b.duration.kind === "permanent")).toBe(true);
    // brief: docs/mechanics/specialties.md#formula — level 5, tier 1: 5 steps of 5 %: ceil(4 × 25 / 100) = 1 attack, ceil(5 × 25 / 100) = 2 defense
    expect(total(list, "attack")).toBe(1);
    expect(total(list, "defense")).toBe(2);
    expect(total(creatureBonuses("militia"), "speed")).toBe(CREATURES.militia.speed);
  });
});

describe("resource specialty", () => {
  /** What one endTurn adds to the player's stock of `resource`. */
  function dayGain(state: GameState, resource: "gold" | "crystal"): number {
    const stock = state.players[0].resources;
    const before = stock[resource];
    endTurn(state);
    return stock[resource] - before;
  }

  it("adds its resource to the player's stock every day, whatever the hero's level", () => {
    injectHero("specCrystal", { kind: "resource", resource: "crystal", perDay: 1 });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specCrystal", 1);
    // brief: docs/mechanics/specialties.md#resource — +1 of a rare resource a day
    expect(dayGain(state, "crystal")).toBe(1);
    hero.level = 9;
    expect(dayGain(state, "crystal")).toBe(1);
  });

  it("a gold specialty adds gold", () => {
    injectHero("specGold", { kind: "resource", resource: "gold", perDay: 350 });
    const state = flatWorld(16, 16);
    heroAt(state, "specGold", 4);
    // brief: docs/mechanics/specialties.md#resource — +350 gold a day
    expect(dayGain(state, "gold")).toBe(350);
  });
});

describe("skill specialty", () => {
  it("raises the effect of a skill the hero has by 5 % of it per hero level", () => {
    injectHero("specLogistics", { kind: "skill", skill: "logistics" });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specLogistics", 1);
    hero.skills = [{ id: "logistics", level: 1 }];
    hero.army = [{ creature: "militia", count: 10 }];
    // Logistics basic: +10 % movement; the militia's speed 4 gives 1560 points before bonuses.
    // brief: docs/mechanics/specialties.md#formula — effect × (1 + 0.05 × L): level 1: 10 % × 1.05 = 10.5 % -> floor(1560 × 1.105) = 1723
    expect(heroMovementPoints(state, hero)).toBe(1723);
    // Level 10: 10 % × 1.5 = 15 % -> 1794
    hero.level = 10;
    expect(heroMovementPoints(state, hero)).toBe(1794);
    // Level 20: 10 % × 2 = 20 % -> 1872
    hero.level = 20;
    expect(heroMovementPoints(state, hero)).toBe(1872);
    // The skill at expert: 30 % × 2 = 60 % -> 2496
    hero.skills = [{ id: "logistics", level: 3 }];
    expect(heroMovementPoints(state, hero)).toBe(2496);
  });

  it("gives nothing while the hero lacks the skill", () => {
    injectHero("specLogistics2", { kind: "skill", skill: "logistics" });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specLogistics2", 20);
    hero.army = [{ creature: "militia", count: 10 }];
    expect(specialtyBonuses(state, hero)).toEqual([]);
    expect(heroMovementPoints(state, hero)).toBe(1560);
  });
});

describe("speed specialty", () => {
  it("adds speed to every unit of the hero's own side, not the enemy's", () => {
    injectHero("specSpeed", { kind: "speed", value: 2 });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specSpeed", 7);
    const b = battleOf([
      { side: 0, creature: "militia", count: 5, x: 1, y: 1 },
      { side: 0, creature: "archer", count: 5, x: 1, y: 2 },
      { side: 1, creature: "militia", count: 5, x: 9, y: 2 },
    ]);
    b.heroId = hero.id;
    const speedOf = (id: number) => total(unitBonuses(state, b, id), "speed");
    // brief: docs/mechanics/specialties.md#speed — +2 speed to all creatures of the army
    expect(speedOf(1)).toBe(CREATURES.militia.speed + 2);
    expect(speedOf(2)).toBe(CREATURES.archer.speed + 2);
    expect(speedOf(3)).toBe(CREATURES.militia.speed);
  });
});
