import { afterEach, describe, expect, it } from "vitest";
import { breakdown, expire, heroBonuses, tickRounds, total, unitBonuses, type BonusContext } from ".";
import type { BattleState, Bonus, BonusLimiter, BonusSource, BonusType, GameState, Hero } from "../core";
import { CREATURES } from "../content";
import { createBattle, startRound } from "../battle";
import { startNewDay, finishBattle } from "../adventure";
import { addHero, addMonster, battleOf, flatWorld, versusMonster } from "../testing";

const PERMANENT = { kind: "permanent" } as const;

/** A bonus of `type` from `source` (default: artifact "x"). */
function bonus(
  type: BonusType,
  value: number,
  opts: { mode?: Bonus["mode"]; source?: BonusSource; subtype?: string; limiter?: BonusLimiter; duration?: Bonus["duration"] } = {},
): Bonus {
  return {
    type,
    ...(opts.subtype === undefined ? {} : { subtype: opts.subtype }),
    value,
    mode: opts.mode ?? "add",
    source: opts.source ?? { kind: "artifact", id: "x" },
    duration: opts.duration ?? PERMANENT,
    ...(opts.limiter ? { limiter: opts.limiter } : {}),
  };
}
const base = (type: BonusType, value: number) => bonus(type, value, { mode: "base", source: { kind: "hero", id: "1" } });
const artifact = (id: string) => ({ kind: "artifact" as const, id });
const spell = (id: string) => ({ kind: "spell" as const, id });

/** A hero with no primary skills, so only the bonuses a test adds reach its units. */
function blankHero(state: GameState): Hero {
  const hero = addHero(state, { x: 1, y: 1 });
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.skills = [];
  return hero;
}

/** A battle of side-0 units led by `hero` against side-1 units, on `terrain`. */
function battleWith(hero: Hero | null, units: { side: 0 | 1; creature: string }[], terrain: BattleState["terrain"] = "grass"): BattleState {
  const b = battleOf(units.map((u, i) => ({ ...u, count: 10, x: u.side === 0 ? 0 : 14, y: i })));
  b.sides[0].heroId = hero ? hero.id : null;
  b.terrain = terrain;
  return b;
}

const unitTotal = (state: GameState, b: BattleState, unitId: number, type: BonusType) => total(unitBonuses(state, b, unitId), type);

describe("stacking", () => {
  it("additive sources of one type sum", () => {
    // brief: docs/mechanics/bonus-system.md#tests — base 3, artifact +2, skill +1 → 6
    expect(total([base("attack", 3), bonus("attack", 2), bonus("attack", 1, { source: { kind: "skill", id: "offense" } })], "attack")).toBe(6);
    // brief: docs/mechanics/bonus-system.md#tests — two different artifacts +2 and +2 on base 3 → 7
    expect(total([base("attack", 3), bonus("attack", 2, { source: artifact("x") }), bonus("attack", 2, { source: artifact("y") })], "attack")).toBe(7);
  });

  it("the same source counts once: a repeated artifact or spell does not add to itself", () => {
    // brief: docs/mechanics/bonus-system.md#tests — base 3, artifact X +2 twice → 5
    expect(total([base("attack", 3), bonus("attack", 2), bonus("attack", 2)], "attack")).toBe(5);
    // brief: docs/mechanics/bonus-system.md#tests — base 5, spell S +3 twice → 8, not 11
    expect(total([base("defense", 5), bonus("defense", 3, { source: spell("s") }), bonus("defense", 3, { source: spell("s") })], "defense")).toBe(8);
    // brief: docs/mechanics/bonus-system.md#tests — spell S +3 and then spell S +5 → 10 (the recast counts)
    expect(total([base("defense", 5), bonus("defense", 3, { source: spell("s") }), bonus("defense", 5, { source: spell("s") })], "defense")).toBe(10);
  });

  it("income types always stack; school level takes the highest", () => {
    // brief: docs/mechanics/bonus-system.md#tests — goldPerDay +500 twice from one artifact → 1000
    expect(total([bonus("goldPerDay", 500), bonus("goldPerDay", 500)], "goldPerDay")).toBe(1000);
    // brief: docs/mechanics/bonus-system.md#tests — fire level 2 from a skill and 3 from an artifact → 3
    const levels = [
      bonus("schoolLevel", 2, { subtype: "fire", source: { kind: "skill", id: "fireMagic" } }),
      bonus("schoolLevel", 3, { subtype: "fire" }),
    ];
    expect(total(levels, "schoolLevel", "fire")).toBe(3);
  });

  it("percent applies to the base after the add step, rounded down once", () => {
    // brief: docs/mechanics/bonus-system.md#tests — floor(10 × 150 / 100) + 4 = 19 (adding first would give 21)
    expect(total([base("hp", 10), bonus("hp", 50, { mode: "percent" }), bonus("hp", 4, { source: artifact("y") })], "hp")).toBe(19);
    // brief: docs/mechanics/bonus-system.md#tests — floor(7 × 125 / 100) + 1 = 9
    expect(total([base("hp", 7), bonus("hp", 25, { mode: "percent" }), bonus("hp", 1, { source: artifact("y") })], "hp")).toBe(9);
    // brief: docs/mechanics/bonus-system.md#tests — percent with no base → 0
    expect(total([bonus("hp", 50, { mode: "percent" })], "hp")).toBe(0);
  });

  it("subtypes and negative totals", () => {
    const damage = [bonus("spellDamagePercent", 10), bonus("spellDamagePercent", 50, { subtype: "fire", source: artifact("y") })];
    // brief: docs/mechanics/bonus-system.md#tests — +10 for every school, +50 for fire
    expect(total(damage, "spellDamagePercent", "fire")).toBe(60);
    expect(total(damage, "spellDamagePercent", "water")).toBe(10);
    expect(total(damage, "spellDamagePercent")).toBe(10);
    // brief: docs/mechanics/bonus-system.md#tests — base 2, add −3 → −1
    expect(total([base("attack", 2), bonus("attack", -3)], "attack")).toBe(-1);
  });

  it("breakdown lists each contributing source once, in list order", () => {
    const morale = [
      bonus("morale", 1, { source: { kind: "skill", id: "leadership" } }),
      bonus("morale", 1),
      bonus("morale", 1),
      bonus("luck", 2),
    ];
    expect(breakdown(morale, "morale")).toEqual([
      { source: { kind: "skill", id: "leadership" }, value: 1 },
      { source: { kind: "artifact", id: "x" }, value: 1 },
    ]);
  });
});

describe("limiter", () => {
  // A test creature of a real faction, for the faction and native-terrain cases.
  const TEST = "testOrderFootman";
  afterEach(() => {
    delete CREATURES[TEST];
  });
  const addTestCreature = () => {
    CREATURES[TEST] = { ...CREATURES.militia, faction: "order" };
  };

  /** brief: docs/mechanics/bonus-system.md#tests — base 5, attack +2 under the limiter. */
  const limited = (limiter: BonusLimiter, ctx?: BonusContext) => total([base("attack", 5), bonus("attack", 2, { limiter })], "attack", undefined, ctx);

  it("tier, terrain, faction and ranged limiters through total", () => {
    // brief: docs/mechanics/bonus-system.md#tests — tier 3: 7 / 5 / 5
    expect(limited({ tier: [3] }, { tier: 3 })).toBe(7);
    expect(limited({ tier: [3] }, { tier: 2 })).toBe(5);
    expect(limited({ tier: [3] }, {})).toBe(5);
    // brief: docs/mechanics/bonus-system.md#tests — terrain grass: 7 / 5 / 5
    expect(limited({ terrain: ["grass"] }, { terrain: "grass" })).toBe(7);
    expect(limited({ terrain: ["grass"] }, { terrain: "sand" })).toBe(5);
    expect(limited({ terrain: ["grass"] }, { tier: 1 })).toBe(5);
    // brief: docs/mechanics/bonus-system.md#tests — faction order: 7 / 5
    expect(limited({ faction: ["order"] }, { faction: "order" })).toBe(7);
    expect(limited({ faction: ["order"] }, { faction: "forest" })).toBe(5);
    // brief: docs/mechanics/bonus-system.md#tests — ranged: 7 / 5
    expect(limited({ ranged: true }, { ranged: true })).toBe(7);
    expect(limited({ ranged: true }, { ranged: false })).toBe(5);
    // brief: docs/mechanics/bonus-system.md#tests — tier 3 and ranged: both must pass
    expect(limited({ tier: [3], ranged: true }, { tier: 3, ranged: true })).toBe(7);
    expect(limited({ tier: [3], ranged: true }, { tier: 3, ranged: false })).toBe(5);
    // Side: own / enemy.
    expect(limited({ side: "own" }, { side: "own" })).toBe(7);
    expect(limited({ side: "own" }, { side: "enemy" })).toBe(5);
    expect(limited({ side: "own" }, {})).toBe(5);
    // Without a context no limiter is checked.
    expect(limited({ tier: [3] })).toBe(7);
  });

  it("a hero's attack and defense reach its own units only", () => {
    const s = flatWorld(4, 4);
    const hero = blankHero(s);
    hero.primary.attack = 2;
    hero.primary.defense = 1;
    hero.effects.push(bonus("attack", 1));
    const b = battleWith(hero, [
      { side: 0, creature: "swordsman" },
      { side: 1, creature: "swordsman" },
    ]);
    // brief: docs/mechanics/bonus-system.md#tests — propagation: attack 7 + 2 + 1, defense 8 + 1
    expect(unitTotal(s, b, 1, "attack")).toBe(10);
    expect(unitTotal(s, b, 1, "defense")).toBe(9);
    // brief: docs/mechanics/bonus-system.md#tests — the enemy unit without a hero keeps 7 / 8
    expect(unitTotal(s, b, 2, "attack")).toBe(7);
    expect(unitTotal(s, b, 2, "defense")).toBe(8);
  });

  it("own and enemy side limiters through unitBonuses", () => {
    const s = flatWorld(4, 4);
    const hero = blankHero(s);
    hero.effects.push(bonus("morale", -1, { source: artifact("drum"), limiter: { side: "enemy" } }));
    hero.effects.push(bonus("morale", 1, { source: artifact("banner"), limiter: { side: "own" } }));
    const b = battleWith(hero, [
      { side: 0, creature: "militia" },
      { side: 1, creature: "bandit" },
    ]);
    // brief: docs/mechanics/bonus-system.md#tests — own unit +1, the other side's unit −1
    expect(unitTotal(s, b, 1, "morale")).toBe(1);
    expect(unitTotal(s, b, 2, "morale")).toBe(-1);
  });

  it("tier, creature, terrain and ranged limiters through unitBonuses", () => {
    const s = flatWorld(4, 4);
    const hero = blankHero(s);
    hero.effects.push(bonus("attack", 3, { source: artifact("tier3"), limiter: { tier: [3] } }));
    hero.effects.push(bonus("defense", 2, { source: artifact("shooters"), limiter: { ranged: true } }));
    hero.effects.push(bonus("speed", 1, { source: artifact("grassBoots"), limiter: { terrain: ["grass"] } }));
    hero.effects.push(bonus("hp", 5, { source: artifact("militiaOnly"), limiter: { creature: ["militia"] } }));
    const units = [
      { side: 0 as const, creature: "swordsman" }, // tier 3, melee
      { side: 0 as const, creature: "militia" }, // tier 1, melee
      { side: 0 as const, creature: "archer" }, // tier 2, shooter
      { side: 1 as const, creature: "bandit" },
    ];
    const grass = battleWith(hero, units, "grass");
    // brief: docs/mechanics/bonus-system.md#tests — a tier-limited bonus reaches tier 3 only
    expect(unitTotal(s, grass, 1, "attack")).toBe(7 + 3);
    expect(unitTotal(s, grass, 2, "attack")).toBe(4);
    // Ranged limiter: the archer only.
    expect(unitTotal(s, grass, 3, "defense")).toBe(3 + 2);
    expect(unitTotal(s, grass, 1, "defense")).toBe(8);
    // Creature limiter: militia only.
    expect(unitTotal(s, grass, 2, "hp")).toBe(9 + 5);
    expect(unitTotal(s, grass, 1, "hp")).toBe(22);
    // Terrain limiter: on grass, not on sand.
    expect(unitTotal(s, grass, 1, "speed")).toBe(5 + 1);
    expect(unitTotal(s, battleWith(hero, units, "sand"), 1, "speed")).toBe(5);
    // The enemy's unit gets none of the hero's bonuses.
    expect(unitTotal(s, grass, 4, "attack")).toBe(5);
  });

  it("faction limiter and the native-terrain bonus", () => {
    addTestCreature();
    const s = flatWorld(4, 4);
    const hero = blankHero(s);
    hero.effects.push(bonus("attack", 2, { source: artifact("orderBanner"), limiter: { faction: ["order"] } }));
    const units = [
      { side: 0 as const, creature: TEST },
      { side: 0 as const, creature: "militia" },
      { side: 1 as const, creature: "bandit" },
    ];
    // The order faction's native terrain is grass: +1 attack, defense and speed there.
    const grass = battleWith(hero, units, "grass");
    const sand = battleWith(hero, units, "sand");
    // brief: docs/mechanics/bonus-system.md#what-a-modifier-is-in-the-reference-rules — native terrain +1 / +1 / +1
    expect(unitTotal(s, grass, 1, "attack")).toBe(4 + 2 + 1);
    expect(unitTotal(s, grass, 1, "defense")).toBe(5 + 1);
    expect(unitTotal(s, grass, 1, "speed")).toBe(4 + 1);
    expect(unitTotal(s, sand, 1, "attack")).toBe(4 + 2);
    expect(unitTotal(s, sand, 1, "speed")).toBe(4);
    // A neutral creature: neither the faction bonus nor native terrain.
    expect(unitTotal(s, grass, 2, "attack")).toBe(4);
    expect(unitTotal(s, grass, 2, "speed")).toBe(4);
  });

  it("hero-wide types never reach a unit", () => {
    const s = flatWorld(4, 4);
    const hero = blankHero(s);
    hero.primary.knowledge = 5;
    hero.effects.push(bonus("movementLand", 400));
    const b = battleWith(hero, [
      { side: 0, creature: "militia" },
      { side: 1, creature: "bandit" },
    ]);
    const types = unitBonuses(s, b, 1).map((x) => x.type);
    expect(types).not.toContain("knowledge");
    expect(types).not.toContain("movementLand");
    expect(types).toContain("attack");
  });
});

describe("duration", () => {
  it("a rounds effect runs down one round at a time and is removed at 0", () => {
    const effects = [bonus("attack", 2, { source: spell("s"), duration: { kind: "rounds", rounds: 2 } }), bonus("defense", 1)];
    expect(tickRounds(effects)).toEqual([]);
    expect(effects).toHaveLength(2);
    expect(effects[0].duration).toEqual({ kind: "rounds", rounds: 1 });
    const removed = tickRounds(effects);
    expect(removed.map((e) => e.type)).toEqual(["attack"]);
    expect(effects.map((e) => e.type)).toEqual(["defense"]);
  });

  it("a one-round effect on a unit ends when the next round starts", () => {
    const s = flatWorld(4, 4);
    const b = battleOf([
      { side: 0, creature: "militia", count: 5, x: 0, y: 0 },
      { side: 1, creature: "bandit", count: 5, x: 14, y: 0 },
    ]);
    b.units[0].effects.push(bonus("speed", 2, { source: spell("haste"), duration: { kind: "rounds", rounds: 1 } }));
    expect(unitTotal(s, b, 1, "speed")).toBe(6);
    startRound(s, b, []);
    expect(b.units[0].effects).toEqual([]);
    expect(unitTotal(s, b, 1, "speed")).toBe(4);
  });

  it("battle end clears battle-long effects; an until-next-battle effect is gone after the next battle", () => {
    const effects = [
      bonus("attack", 1, { source: spell("a"), duration: { kind: "untilEndOfBattle" } }),
      bonus("attack", 1, { source: spell("b"), duration: { kind: "rounds", rounds: 3 } }),
      bonus("luck", 1, { source: { kind: "object", id: "fountain" }, duration: { kind: "untilNextBattle" } }),
      bonus("defense", 1),
    ];
    expect(expire(effects, "battleEnd").map((e) => e.source.id)).toEqual(["a", "b"]);
    expect(expire(effects, "nextBattle").map((e) => e.source.id)).toEqual(["fountain"]);
    expect(effects.map((e) => e.source.id)).toEqual(["x"]);

    const s = flatWorld(10, 10);
    const hero = addHero(s, { x: 2, y: 2, army: [{ creature: "swordsman", count: 40 }] });
    hero.effects.push(bonus("luck", 1, { source: { kind: "object", id: "fountain" }, duration: { kind: "untilNextBattle" } }));
    hero.effects.push(bonus("morale", 1, { source: { kind: "object", id: "shrine" } }));
    const monster = addMonster(s, { x: 3, y: 2, creature: "bandit", count: 2 });
    const b = createBattle(s, versusMonster(hero.id, monster.id));
    // Still there while the battle is fought.
    expect(heroBonuses(s, hero.id).some((e) => e.source.id === "fountain")).toBe(true);
    s.battle = b;
    b.units.filter((u) => u.side === 1).forEach((u) => (u.count = 0));
    b.winner = 0;
    finishBattle(s, b);
    expect(hero.effects.map((e) => e.source.id)).toEqual(["shrine"]);
  });

  it("day and week effects end with their day and week", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    s.day = 1; // the second day of week 1
    hero.effects.push(bonus("movementLand", 400, { source: { kind: "object", id: "stable" }, duration: { kind: "untilEndOfWeek" } }));
    hero.effects.push(bonus("luck", 1, { source: { kind: "object", id: "well" }, duration: { kind: "untilEndOfDay" } }));
    startNewDay(s); // day 2
    expect(hero.effects.map((e) => e.source.id)).toEqual(["stable"]);
    for (let day = 3; day < 7; day++) startNewDay(s);
    expect(s.day).toBe(6);
    expect(hero.effects.map((e) => e.source.id)).toEqual(["stable"]);
    startNewDay(s); // day 7: the first day of week 2
    expect(hero.effects).toEqual([]);
  });

  it("permanent effects never expire", () => {
    const effects = [bonus("attack", 1)];
    for (const event of ["battleEnd", "nextBattle", "dayEnd", "weekEnd"] as const) expect(expire(effects, event)).toEqual([]);
    expect(tickRounds(effects)).toEqual([]);
    expect(effects).toHaveLength(1);
  });
});

describe("purity", () => {
  function deepFreeze<T>(value: T): T {
    if (value && typeof value === "object") {
      for (const v of Object.values(value)) deepFreeze(v);
      Object.freeze(value);
    }
    return value;
  }

  it("collecting and totalling read the state without changing it", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.effects.push(bonus("attack", 1, { source: spell("s"), duration: { kind: "rounds", rounds: 2 } }));
    const b = battleOf([
      { side: 0, creature: "militia", count: 5, x: 0, y: 0 },
      { side: 1, creature: "bandit", count: 5, x: 14, y: 0 },
    ]);
    b.sides[0].heroId = hero.id;
    s.battle = b;
    const before = JSON.stringify(s);
    deepFreeze(s);
    const run = () => {
      const hb = heroBonuses(s, hero.id);
      const ub = unitBonuses(s, s.battle!, 1);
      return { hb, ub, attack: total(ub, "attack"), ctx: total(hb, "attack", undefined, { side: "own" }), rows: breakdown(hb, "attack") };
    };
    const first = run();
    expect(run()).toEqual(first);
    expect(JSON.stringify(s)).toBe(before);
  });
});
