// Hero specialties: one case per kind built so far (creature, resource, skill,
// speed, and the `spell` kind with the battle spells of stage 4). The
// `warMachine` kind's case comes with the war machines (stage 5): its
// conversion needs that table (F-18).
import { afterEach, describe, expect, it } from "vitest";
import { heroMovementPoints } from ".";
import { castSpell, createBattle } from "../battle";
import { spellSpecialtyPercent } from "../magic";
import { startNewDay } from "../adventure";
import { creatureBonuses, specialtyBonuses, total, unitBonuses } from "../bonus";
import { CREATURES, HERO_DEF_NAMES, HEROES, type CreatureDef, type HeroDef } from "../content";
import type { GameState, Hero } from "../core";
import { addHero, addMonster, battleOf, flatWorld, versusMonster } from "../testing";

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
    b.sides[0].heroId = hero.id;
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
    b.sides[0].heroId = hero.id;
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
  /** What one startNewDay adds to the player's stock of `resource`. */
  function dayGain(state: GameState, resource: "gold" | "crystal"): number {
    const stock = state.players[0].resources;
    const before = stock[resource];
    startNewDay(state);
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
    b.sides[0].heroId = hero.id;
    const speedOf = (id: number) => total(unitBonuses(state, b, id), "speed");
    // brief: docs/mechanics/specialties.md#speed — +2 speed to all creatures of the army
    expect(speedOf(1)).toBe(CREATURES.militia.speed + 2);
    expect(speedOf(2)).toBe(CREATURES.archer.speed + 2);
    expect(speedOf(3)).toBe(CREATURES.militia.speed);
  });
});

describe("spell specialty", () => {
  /**
   * The damage of the specialist's magic arrow at spell power 1 and no school
   * (C = 10 + 10 × 1 = 20, docs/mechanics/battle-spells.md#magicarrow-at-power-5)
   * on a unit of a creature of `tier`, at hero level `level`.
   */
  function arrowOn(tier: CreatureDef["tier"], level: number): number {
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specArrow", level);
    hero.primary.power = 1;
    hero.spells = ["magicArrow"];
    hero.artifacts = { equipped: { spellbook: "spellbook" }, locked: [], backpack: [] };
    hero.effects = [];
    hero.mana = 100;
    injectCreature("specTarget", { tier, hp: 1000, abilities: [] });
    const b = battleOf([
      { side: 0, creature: "militia", count: 1, x: 2, y: 5 },
      { side: 1, creature: "specTarget", count: 1, x: 12, y: 5 },
    ]);
    b.sides[0].heroId = hero.id;
    state.battle = b;
    castSpell(state, b, { type: "cast", spell: "magicArrow", target: { x: 12, y: 5 } });
    delete creatureTable.specTarget;
    return 1000 - b.units[1].hp;
  }

  it("raises its spell's effect by 3 % per hero level divided by the target's tier", () => {
    injectHero("specArrow", { kind: "spell", spell: "magicArrow" });
    // brief: docs/mechanics/specialties.md#tests — C = 20, hero level 10: tier 1 → 26; tier 2 → 23; tier 7 → 20
    expect(arrowOn(1, 10)).toBe(26);
    expect(arrowOn(2, 10)).toBe(23);
    expect(arrowOn(7, 10)).toBe(20);
  });

  it("level 18 on a tier-4 target: 13.5 %", () => {
    injectHero("specArrow", { kind: "spell", spell: "magicArrow" });
    const state = flatWorld(16, 16);
    const hero = heroAt(state, "specArrow", 18);
    // brief: docs/mechanics/specialties.md#tests — level 18 on a tier-4 target → 3 × 18 / 4 = 13.5 %
    expect(spellSpecialtyPercent(state, hero.id, "magicArrow") / 4).toBe(13.5);
    // floor(20 × 113.5 / 100) = 22
    expect(arrowOn(4, 18)).toBe(22);
    // Another spell gets nothing.
    expect(spellSpecialtyPercent(state, hero.id, "lightningBolt")).toBe(0);
  });
});

describe("war machine specialty", () => {
  it("warMachine-specialty", () => {
    injectHero("specBallista", { kind: "warMachine", machine: "ballista" });
    /** The ballista's attack and defense totals in a battle of the specialist at `level` (attack 0) against a stack. */
    const ballistaAt = (level: number) => {
      const state = flatWorld(16, 16);
      const hero = heroAt(state, "specBallista", level);
      hero.army = [{ creature: "militia", count: 5 }];
      hero.artifacts.equipped.ballista = "ballista";
      const monster = addMonster(state, { x: 3, y: 2, creature: "militia", count: 5 });
      const b = createBattle(state, versusMonster(hero.id, monster.id));
      // The banner of a hero (battle-banner.md) is not measured here.
      b.sides[0].banner = null;
      const ballista = b.units.find((u) => u.machine === "ballista");
      expect(ballista, "the specialist's ballista is on the field").toBeDefined();
      const bonuses = unitBonuses(state, b, ballista!.id);
      // The hero's other units are not raised.
      const stack = b.units.find((u) => u.side === 0 && u.machine === null)!;
      expect(total(unitBonuses(state, b, stack.id), "attack")).toBe(CREATURES.militia.attack);
      return [total(bonuses, "attack"), total(bonuses, "defense")];
    };
    // brief: docs/mechanics/specialties.md#tests — ballista attack 10, defense 10: level 4 → +0 / +0; level 5 → +1 / +1; level 25 → +3 / +3
    expect(ballistaAt(4)).toEqual([10, 10]);
    expect(ballistaAt(5)).toEqual([11, 11]);
    expect(ballistaAt(25)).toEqual([13, 13]);
  });
});
