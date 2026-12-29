// Battle abilities: one describe block per `battle` ability id of the library,
// each on a hand-made battle with test creatures added to CREATURES and removed
// after the case. Oracle: docs/mechanics/creature-abilities.md (Tests and
// Formula). Inputs are the brief's `example` values; a roll is forced with
// rngStateFor (one predicate per battle draw, in draw order). Without a hero a
// unit has no luck and no morale roll, so the draws of a strike are: the death
// blow (only for its carrier), then the damage roll.
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { applyAction, attackHexes, canRevive, castRefusal, castSpell, channelMana, isLegal, moraleOf, reachable, reviveAlly, type BattleEvent } from ".";
import { ABILITIES, ABILITY_IDS, CREATURES, hasAbility, type AbilityId, type AbilitySpec, type CreatureDef } from "../content";
import { total, unitBonuses } from "../bonus";
import type { BattleAction, BattleState, BattleUnit, Bonus, GameState, Hero, Hex, Side } from "../core";
import { addHero, battleOf, flatWorld, rngStateFor } from "../testing";

/**
 * Battle ids whose rule is not built yet; empty when every row of the coverage
 * table has its rule. An id in this list needs no describe block.
 */
const DEFERRED_ABILITIES: AbilityId[] = [];

/** The ids with a test file of their own: lineBreath.test.ts. */
const covered = new Set<string>(["lineBreath"]);
/** A describe block named by the ability id it covers (recorded for the meta-test). */
function ability(id: AbilityId, body: () => void): void {
  covered.add(id);
  describe(id, body);
}

// ---------------------------------------------------------------------------
// Test creatures

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
});

/**
 * A test creature: attack 10, defense 10, base damage 20 per creature (so one
 * creature deals "damage 20" against an equal defense), 100 health, speed 5,
 * no ammunition, one hex; `abilities` and any stat may be overridden.
 */
function creature(id: string, abilities: AbilitySpec[] = [], stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = {
    ...CREATURES.militia,
    faction: "neutral",
    attack: 10,
    defense: 10,
    minDamage: 20,
    maxDamage: 20,
    hp: 100,
    speed: 5,
    shots: 0,
    size: 1,
    abilities,
    ...stats,
  };
  added.push(id);
  return id;
}

type UnitSpec = { side: Side; creature: string; count: number; x: number; y: number };
const unit = (side: Side, c: string, count: number, x: number, y: number): UnitSpec => ({ side, creature: c, count, x, y });
const idx = (b: BattleState, x: number, y: number) => y * b.width + x;

type Strike = Extract<BattleEvent, { type: "strike" }>;
const strikes = (events: BattleEvent[]): Strike[] => events.filter((e): e is Strike => e.type === "strike");
const strikesBy = (events: BattleEvent[], u: BattleUnit) => strikes(events).filter((e) => e.attackerId === u.id);
const healed = (events: BattleEvent[]) => events.filter((e) => e.type === "unitHealed");
const any = () => true;

/** A world for the battle rules to read; units fight without heroes unless a case adds one. */
const world = (): GameState => flatWorld(8, 8);

/** A hero with no skills, artifacts or effects: only what a test gives it counts. */
function bareHero(state: GameState, army: Hero["army"]): Hero {
  const hero = addHero(state, { x: 1, y: 1, army });
  hero.skills = [];
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  hero.effects = [];
  return hero;
}

/**
 * A hero of spell power 5 (the spell briefs' example) with the book, `spells`,
 * plenty of mana and `skills`, leading side 0 of `b`; the battle becomes the
 * world's battle so the spell rules can read it.
 */
function caster(state: GameState, b: BattleState, spells: string[], skills: Hero["skills"] = []): Hero {
  const hero = bareHero(state, []);
  hero.primary.power = 5;
  hero.spells = spells;
  hero.skills = skills;
  hero.artifacts.equipped.spellbook = "spellbook";
  hero.mana = 999;
  b.sides[0].heroId = hero.id;
  state.battle = b;
  return hero;
}

type Cast = Extract<BattleAction, { type: "cast" }>;
/** The hero's cast of `spell` at `target`: its refusal, or its events when it is legal. */
function heroSpell(state: GameState, b: BattleState, spell: string, target: Hex | null): { refusal: string | null; events: BattleEvent[] } {
  const action: Cast = { type: "cast", spell, target };
  for (const side of b.sides) side.castThisRound = false;
  const refusal = castRefusal(state, b, action);
  return { refusal, events: refusal === null ? castSpell(state, b, action) : [] };
}
/** Health of a unit, from its count and its top creature (creatures of `hp` health). */
const healthOf = (u: BattleUnit, hp: number) => (u.count > 0 ? (u.count - 1) * hp + u.hp : 0);

const moraleEffect = (value: number): Bonus => ({
  type: "morale",
  value,
  mode: "add",
  source: { kind: "spell", id: "test-morale" },
  duration: { kind: "permanent" },
});

// ---------------------------------------------------------------------------
// Movement

ability("flying", () => {
  it("passes over the stacks that block a walker", () => {
    const state = world();
    const flier = creature("testFlier", [{ id: "flying" }]);
    const walker = creature("testWalker");
    const wall = creature("testWall");
    // A two-row field: the two enemy stacks fill column 2, so the straight path from (0, 0) to (4, 0) is closed.
    const layout = (c: string) => battleOf([unit(0, c, 1, 0, 0), unit(1, wall, 1, 2, 0), unit(1, wall, 1, 2, 1)], { height: 2 });
    const fb = layout(flier);
    const wb = layout(walker);
    // brief: docs/mechanics/creature-abilities.md#coverage — speed 5, a hex 4 away: the flier reaches it, a walker with the same speed cannot
    expect(reachable(state, fb, fb.units[0]).has(idx(fb, 4, 0))).toBe(true);
    expect(reachable(state, wb, wb.units[0]).has(idx(wb, 4, 0))).toBe(false);
    expect(isLegal(state, wb, { type: "move", to: { x: 4, y: 0 } })).toBe(false);
    applyAction(state, fb, { type: "move", to: { x: 4, y: 0 } });
    expect({ x: fb.units[0].x, y: fb.units[0].y }).toEqual({ x: 4, y: 0 });
    // Beyond its speed it cannot land.
    expect(reachable(state, fb, fb.units[0]).has(idx(fb, 10, 0))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Shooting

ability("shooter", () => {
  it("shoots while it has ammunition and no enemy is adjacent", () => {
    const state = world();
    const archer = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    const foe = creature("testFoe");
    const b = battleOf([unit(0, archer, 1, 2, 5), unit(1, foe, 10, 7, 5)]);
    const [a, e] = b.units;
    // brief: docs/mechanics/creature-abilities.md#coverage — 12 shots, target 5 hexes away: a ranged attack, 11 shots left
    expect(isLegal(state, b, { type: "shoot", targetId: e.id })).toBe(true);
    const events = applyAction(state, b, { type: "shoot", targetId: e.id });
    expect(strikesBy(events, a)).toMatchObject([{ ranged: true }]);
    expect(a.shots).toBe(11);
    // The enemy moves next to it: only melee is legal.
    applyAction(state, b, { type: "move", to: { x: 3, y: 5 } });
    expect(b.activeId).toBe(a.id);
    expect(isLegal(state, b, { type: "shoot", targetId: e.id })).toBe(false);
    expect(isLegal(state, b, { type: "attack", targetId: e.id, from: { x: 2, y: 5 } })).toBe(true);
  });

  it("with 0 shots only melee is legal", () => {
    const state = world();
    const archer = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    const b = battleOf([unit(0, archer, 1, 2, 5), unit(1, creature("testFoe"), 10, 4, 5)]);
    b.units[0].shots = 0;
    expect(isLegal(state, b, { type: "shoot", targetId: 2 })).toBe(false);
    expect(attackHexes(state, b, b.units[0], b.units[1]).length).toBeGreaterThan(0);
  });

  it("a creature without the ability never shoots", () => {
    const state = world();
    const b = battleOf([unit(0, creature("testThrower", [], { shots: 12 }), 1, 2, 5), unit(1, creature("testFoe"), 10, 7, 5)]);
    expect(isLegal(state, b, { type: "shoot", targetId: 2 })).toBe(false);
  });
});

ability("noMeleePenalty", () => {
  it("a shooter deals full damage in melee", () => {
    const state = world();
    const foe = creature("testFoe");
    const steady = creature("testSteady", [{ id: "shooter" }, { id: "noMeleePenalty" }], { shots: 12 });
    const plain = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    const melee = (c: string) => {
      const b = battleOf([unit(0, c, 1, 3, 5), unit(1, foe, 10, 4, 5)]);
      return strikesBy(applyAction(state, b, { type: "attack", targetId: 2, from: { x: 3, y: 5 } }), b.units[0])[0].damage;
    };
    // brief: docs/mechanics/creature-abilities.md#coverage — a shooter with damage 20 in melee: 20 (without the ability: 10)
    expect(melee(steady)).toBe(20);
    expect(melee(plain)).toBe(10);
  });
});

ability("noRangePenalty", () => {
  it("a long shot deals full damage", () => {
    const state = world();
    const foe = creature("testFoe");
    const keen = creature("testKeen", [{ id: "shooter" }, { id: "noRangePenalty" }], { shots: 12 });
    const plain = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    // 12 hexes away: beyond the 10-hex range limit of core-numbers.md.
    const shot = (c: string) => {
      const b = battleOf([unit(0, c, 1, 1, 5), unit(1, foe, 10, 13, 5)]);
      return strikesBy(applyAction(state, b, { type: "shoot", targetId: 2 }), b.units[0])[0].damage;
    };
    // brief: docs/mechanics/creature-abilities.md#coverage — damage 20 beyond the range limit: 20 (without: 10)
    expect(shot(keen)).toBe(20);
    expect(shot(plain)).toBe(10);
  });
});

ability("doubleShot", () => {
  it("fires twice, spending two shots, without a retaliation", () => {
    const state = world();
    const twice = creature("testTwice", [{ id: "shooter" }, { id: "doubleShot" }], { shots: 12 });
    const b = battleOf([unit(0, twice, 1, 2, 5), unit(1, creature("testFoe"), 10, 7, 5)]);
    const events = applyAction(state, b, { type: "shoot", targetId: 2 });
    // brief: docs/mechanics/creature-abilities.md#coverage — two shots, 10 shots left, no retaliation
    expect(strikesBy(events, b.units[0]).map((s) => s.ranged)).toEqual([true, true]);
    expect(b.units[0].shots).toBe(10);
    expect(strikes(events).filter((s) => s.retaliation)).toHaveLength(0);
  });

  it("with an enemy adjacent, one melee blow", () => {
    const state = world();
    const twice = creature("testTwice", [{ id: "shooter" }, { id: "doubleShot" }], { shots: 12 });
    const b = battleOf([unit(0, twice, 1, 3, 5), unit(1, creature("testFoe"), 10, 4, 5)]);
    expect(isLegal(state, b, { type: "shoot", targetId: 2 })).toBe(false);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 3, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — one melee blow
    expect(strikesBy(events, b.units[0])).toMatchObject([{ ranged: false }]);
    expect(b.units[0].shots).toBe(12);
  });
});

ability("doubleStrike", () => {
  it("strikes again after the retaliation, with the survivors", () => {
    const state = world();
    // 10 attackers of 10 health dealing 2 each; the defender's retaliation deals 40 and kills 4.
    const twin = creature("testTwin", [{ id: "doubleStrike" }], { hp: 10, minDamage: 2, maxDamage: 2 });
    const brute = creature("testBrute", [], { hp: 1000, minDamage: 40, maxDamage: 40 });
    const b = battleOf([unit(0, twin, 10, 3, 5), unit(1, brute, 1, 4, 5)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 3, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — 10 attackers, the retaliation kills 4: the second blow is dealt by 6, after the retaliation
    expect(strikes(events).map((s) => ({ by: s.attackerId, damage: s.damage, killed: s.killed, retaliation: s.retaliation }))).toEqual([
      { by: 1, damage: 20, killed: 0, retaliation: false },
      { by: 2, damage: 40, killed: 4, retaliation: true },
      { by: 1, damage: 12, killed: 0, retaliation: false },
    ]);
  });

  it("the second blow is lost when the target dies on the first", () => {
    const state = world();
    const twin = creature("testTwin", [{ id: "doubleStrike" }]);
    const b = battleOf([unit(0, twin, 1, 3, 5), unit(1, creature("testFrail", [], { hp: 10 }), 1, 4, 5), unit(1, creature("testFoe"), 1, 12, 1)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 3, y: 5 } });
    expect(strikesBy(events, b.units[0])).toHaveLength(1);
  });
});

ability("strikeAndReturn", () => {
  it("takes the retaliation and ends its turn on its start hex", () => {
    const state = world();
    const raider = creature("testRaider", [{ id: "strikeAndReturn" }]);
    const b = battleOf([unit(0, raider, 5, 2, 5), unit(1, creature("testFoe"), 5, 6, 5)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 5, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — starts on S, attacks a target 4 hexes away, takes the retaliation, ends on S
    expect(strikes(events).map((s) => s.retaliation)).toEqual([false, true]);
    expect({ x: b.units[0].x, y: b.units[0].y }).toEqual({ x: 2, y: 5 });
    expect(events.filter((e) => e.type === "unitMoved").at(-1)).toEqual({ type: "unitMoved", unitId: 1, path: [{ x: 2, y: 5 }] });
  });
});

ability("noRetaliation", () => {
  it("the defender does not strike back and keeps its retaliation", () => {
    const state = world();
    const swift = creature("testSwift", [{ id: "noRetaliation" }]);
    const plain = creature("testPlain");
    const b = battleOf([unit(0, swift, 1, 6, 5), unit(0, plain, 1, 8, 5), unit(1, creature("testFoe"), 10, 7, 5)]);
    const first = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — no retaliation; the defender still has 1, and a second attacker is retaliated
    expect(strikes(first).filter((s) => s.retaliation)).toHaveLength(0);
    expect(b.units[2].retaliationsLeft).toBe(1);
    const second = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 8, y: 5 } });
    expect(strikes(second).filter((s) => s.retaliation)).toMatchObject([{ attackerId: 3, targetId: 2 }]);
  });
});

ability("retaliations", () => {
  const threeAttacks = (count: number | "unlimited") => {
    const state = world();
    const guard = creature("testGuard", [{ id: "retaliations", params: { count } }], { hp: 1000, minDamage: 1, maxDamage: 1 });
    const foe = creature("testFoe", [], { hp: 1000, minDamage: 1, maxDamage: 1 });
    // Three attackers around the guard at (7, 5), each striking from where it stands.
    const b = battleOf([unit(0, foe, 1, 6, 5), unit(0, foe, 1, 8, 5), unit(0, foe, 1, 7, 4), unit(1, guard, 1, 7, 5)]);
    const events = [
      ...applyAction(state, b, { type: "attack", targetId: 4, from: { x: 6, y: 5 } }),
      ...applyAction(state, b, { type: "attack", targetId: 4, from: { x: 8, y: 5 } }),
      ...applyAction(state, b, { type: "attack", targetId: 4, from: { x: 7, y: 4 } }),
    ];
    expect(b.round).toBe(1);
    return { retaliated: strikes(events).filter((s) => s.retaliation).length, b };
  };

  it("count 2: two retaliations per round", () => {
    // brief: docs/mechanics/creature-abilities.md#coverage — count = 2, three melee attacks in one round: 2 retaliations
    expect(threeAttacks(2).retaliated).toBe(2);
  });

  it("unlimited: every attack is retaliated, and the stored count stays a number", () => {
    const { retaliated, b } = threeAttacks("unlimited");
    // brief: docs/mechanics/creature-abilities.md#coverage — with "unlimited", 3
    expect(retaliated).toBe(3);
    expect(Number.isFinite(b.units[3].retaliationsLeft)).toBe(true);
    expect(JSON.parse(JSON.stringify(b))).toEqual(b);
  });

  it("a new round restores the count", () => {
    const state = world();
    const guard = creature("testGuard", [{ id: "retaliations", params: { count: 2 } }]);
    const b = battleOf([unit(1, guard, 1, 7, 5), unit(0, creature("testFoe"), 1, 2, 5)]);
    b.units[0].retaliationsLeft = 0;
    applyAction(state, b, { type: "defend" });
    applyAction(state, b, { type: "defend" });
    expect(b.round).toBe(2);
    expect(b.units[0].retaliationsLeft).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Area attacks

ability("attackAllAdjacent", () => {
  it("hits every adjacent enemy, never an ally; only the target retaliates", () => {
    const state = world();
    const hydra = creature("testHydra", [{ id: "attackAllAdjacent" }], { hp: 1000 });
    const foe = creature("testFoe");
    const friend = creature("testFriend");
    // The hydra at (7, 5): enemies W, E and NW of it, an ally SE, a far enemy.
    const b = battleOf([
      unit(0, hydra, 1, 7, 5),
      unit(1, foe, 5, 6, 5),
      unit(1, foe, 5, 8, 5),
      unit(1, foe, 5, 7, 4),
      unit(0, friend, 5, 8, 6),
      unit(1, foe, 5, 12, 5),
    ]);
    const events = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 7, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — three enemies damaged, the ally untouched, at most one retaliation (from the chosen target)
    expect(strikesBy(events, b.units[0]).map((s) => s.targetId).sort()).toEqual([2, 3, 4]);
    expect(b.units[4].count).toBe(5);
    expect(b.units[4].hp).toBe(100);
    expect(strikes(events).filter((s) => s.retaliation).map((s) => s.attackerId)).toEqual([3]);
  });
});

ability("frontArcAttack", () => {
  it("hits the target and the enemies on the two hexes flanking it", () => {
    // The brief left the hex set Stopped; the creature page that its coverage
    // row links (docs/mechanics/creature-abilities.md#coverage) gives the target
    // hex and the hexes to its left and right as seen from the attacker: the two
    // hexes next to both the attacking hex and the target hex.
    const state = world();
    const hound = creature("testHound", [{ id: "frontArcAttack" }], { hp: 1000 });
    const foe = creature("testFoe");
    // Attacking east from (6, 5) at (7, 5): the flanking hexes are (7, 4) and (7, 6).
    const b = battleOf([
      unit(0, hound, 1, 6, 5),
      unit(1, foe, 5, 7, 5),
      unit(1, foe, 5, 7, 4),
      unit(1, foe, 5, 7, 6),
      unit(1, foe, 5, 8, 5),
      unit(1, foe, 5, 5, 4),
    ]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(strikesBy(events, b.units[0]).map((s) => s.targetId).sort()).toEqual([2, 3, 4]);
    expect(strikes(events).filter((s) => s.retaliation).map((s) => s.attackerId)).toEqual([2]);
  });
});

ability("breath", () => {
  it("also hits the unit behind the target, ally or enemy, each with its own damage", () => {
    const state = world();
    const drake = creature("testDrake", [{ id: "breath" }], { hp: 1000 });
    const foe = creature("testFoe");
    const friend = creature("testFriend", [], { defense: 0 });
    // Attacking east from (6, 5) at (7, 5); the drake's own ally stands behind the target on (8, 5).
    const b = battleOf([unit(0, drake, 1, 6, 5), unit(1, foe, 5, 7, 5), unit(0, friend, 5, 8, 5), unit(1, foe, 5, 7, 4)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — both take damage, computed separately
    // (attack 10 against defense 10: 20; against defense 0: 20 × (1 + 10 × 0.05) = 30); the ally beside the
    // target adds 10 % to the first strike, its own side's strike gets nothing (docs/mechanics/surround.md): 22
    expect(strikesBy(events, b.units[0]).map((s) => [s.targetId, s.damage])).toEqual([
      [2, 22],
      [3, 30],
    ]);
  });

  it("a two-hex target spanning both hexes takes it once", () => {
    const state = world();
    const drake = creature("testDrake", [{ id: "breath" }], { hp: 1000 });
    const giant = creature("testCalm", [], { size: 2 });
    // The giant looks left: head (7, 5), tail (8, 5) — the hex behind its head is its own tail.
    const b = battleOf([unit(0, drake, 1, 6, 5), unit(1, giant, 5, 7, 5)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — a two-hex target spanning both hexes takes it once
    expect(strikesBy(events, b.units[0])).toHaveLength(1);
  });
});

ability("areaShot", () => {
  const volley = (livingOnly: boolean) => {
    const state = world();
    const mortar = creature("testMortar", [{ id: "shooter" }, { id: "areaShot", params: { radius: 1, livingOnly } }], { shots: 12 });
    const foe = creature("testFoe");
    const friend = creature("testFriend");
    const bones = creature("testBones", [{ id: "undead" }]);
    // Target (10, 5); around it: enemies W and E, an ally NW, an undead enemy SE; one enemy two hexes away.
    const b = battleOf([
      unit(0, mortar, 1, 2, 5),
      unit(1, foe, 5, 10, 5),
      unit(1, foe, 5, 9, 5),
      unit(1, foe, 5, 11, 5),
      unit(0, friend, 5, 10, 4),
      unit(1, bones, 5, 11, 6),
      unit(1, foe, 5, 12, 5),
    ]);
    const events = applyAction(state, b, { type: "shoot", targetId: 2 });
    return strikesBy(events, b.units[0]).map((s) => s.targetId).sort();
  };

  it("radius 1 hits every unit around the target, allies included", () => {
    // brief: docs/mechanics/creature-abilities.md#coverage — livingOnly = false: 5 units hit (target, 2 enemies, ally, undead)
    expect(volley(false)).toEqual([2, 3, 4, 5, 6]);
  });

  it("livingOnly skips the undead", () => {
    // brief: docs/mechanics/creature-abilities.md#coverage — livingOnly = true: the undead is skipped, 4 hit
    expect(volley(true)).toEqual([2, 3, 4, 5]);
  });
});

// ---------------------------------------------------------------------------
// Creature kinds

ability("fearless", () => {
  it("morale 0, no extra turn, and fear does not take its turn", () => {
    const state = world();
    const dread = creature("testDread", [{ id: "fear", params: { chance: 10 } }], { speed: 6 });
    const golem = creature("testGolem", [{ id: "fearless" }]);
    const b = battleOf([unit(1, dread, 1, 12, 5), unit(0, golem, 1, 2, 5)], { rngState: rngStateFor((r) => r < 0.1, (r) => r < 0.1) });
    const fearless = b.units[1];
    fearless.effects.push(moraleEffect(3));
    // brief: docs/mechanics/creature-abilities.md#coverage — army morale +3: morale 0
    expect(moraleOf(state, b, fearless)).toBe(0);
    applyAction(state, b, { type: "defend" });
    // brief: docs/mechanics/creature-abilities.md#coverage — a fear roll forced to hit: it still acts
    expect(b.activeId).toBe(fearless.id);
    const events = applyAction(state, b, { type: "defend" });
    // brief: docs/mechanics/creature-abilities.md#coverage — no extra turn
    expect(events.some((e) => e.type === "moraleTriggered")).toBe(false);
    expect(b.round).toBe(2);
    expect(b.activeId).toBe(1);
  });
});

ability("undead", () => {
  it("living allies lose 1 morale; the undead has morale 0 and no roll", () => {
    const state = world();
    // Two factions in the army, so the faction mix adds 0 (morale-luck.md) and only the undead counts.
    const bones = creature("testBones", [{ id: "undead" }], { faction: "testFactionB" });
    const living = creature("testLiving");
    const hero = bareHero(state, [
      { creature: living, count: 5 },
      { creature: bones, count: 5 },
    ]);
    const b = battleOf([unit(0, living, 5, 2, 3), unit(0, bones, 5, 2, 7), unit(1, creature("testFoe"), 5, 12, 5)]);
    b.sides[0].heroId = hero.id;
    const [alive, dead] = b.units;
    dead.effects.push(moraleEffect(-3));
    // brief: docs/mechanics/creature-abilities.md#coverage — living stack morale −1; undead morale 0
    expect(moraleOf(state, b, alive)).toBe(-1);
    expect(moraleOf(state, b, dead)).toBe(0);
    // Its turn starts without a morale draw.
    const rng = b.rngState;
    applyAction(state, b, { type: "defend" });
    expect(b.activeId).toBe(dead.id);
    expect(b.rngState).toBe(rng);
  });

  it("a life drain on the undead heals 0", () => {
    const state = world();
    const leech = creature("testLeech", [{ id: "lifeDrain" }]);
    const bones = creature("testBones", [{ id: "undead" }]);
    const b = battleOf([unit(0, leech, 10, 6, 5), unit(1, bones, 5, 7, 5)]);
    b.units[0].count = 7;
    b.units[1].retaliationsLeft = 0;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — a life drain on the undead heals 0
    expect(healed(events)).toEqual([]);
    expect(b.units[0].count).toBe(7);
  });

  it("spells: resurrection is refused on it, animate dead raises it for good, a mind spell is refused", () => {
    const state = world();
    const bones = creature("testBones", [{ id: "undead" }], { hp: 20 });
    const b = battleOf([unit(0, creature("testOwn"), 1, 2, 7), unit(0, bones, 20, 2, 5), unit(1, creature("testFoe"), 1, 12, 5)]);
    caster(state, b, ["resurrection", "animateDead", "blind"]);
    const dead = b.units[1];
    dead.count = 6;
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — resurrection on an undead stack is refused
    expect(heroSpell(state, b, "resurrection", { x: 2, y: 5 }).refusal).toBe("illegal");
    // brief: docs/mechanics/battle-spells.md#rule-cases — blind (a mind spell) is refused on an undead unit
    expect(heroSpell(state, b, "blind", { x: 2, y: 5 }).refusal).toBe("illegal");
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — animate (280) on health 20 that lost 14: 14 back for good
    heroSpell(state, b, "animateDead", { x: 2, y: 5 });
    expect(dead.count).toBe(20);
    expect(dead.lowestCount).toBeUndefined();
  });
});

ability("nonLiving", () => {
  it("a death stare with every roll hitting kills none of it; a living stack loses creatures", () => {
    const state = world();
    // percent 100 makes every roll hit (example).
    const gazer = creature("testGazer", [{ id: "deathStare", params: { percent: 100 } }], { minDamage: 1, maxDamage: 1 });
    const statue = creature("testStatue", [{ id: "nonLiving" }]);
    const living = creature("testLiving");
    const stare = (target: string) => {
      const b = battleOf([unit(0, gazer, 15, 6, 5), unit(1, target, 20, 7, 5)]);
      b.units[1].retaliationsLeft = 0;
      applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
      return b.units[1].count;
    };
    // brief: docs/mechanics/creature-abilities.md#coverage — 15 attackers, all rolls forced to hit, on a nonLiving stack: 0 kills
    expect(stare(statue)).toBe(20);
    expect(stare(living)).toBe(5);
  });

  it("a life drain on it heals 0", () => {
    const state = world();
    const leech = creature("testLeech", [{ id: "lifeDrain" }]);
    const statue = creature("testStatue", [{ id: "nonLiving" }]);
    const b = battleOf([unit(0, leech, 10, 6, 5), unit(1, statue, 5, 7, 5)]);
    b.units[0].count = 7;
    b.units[1].retaliationsLeft = 0;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — a life drain on it heals 0
    expect(healed(events)).toEqual([]);
    expect(b.units[0].count).toBe(7);
  });
});

// ---------------------------------------------------------------------------
// Damage terms

/** One attack, without a move, by a single `attacker` creature on 10 `target` creatures that do not retaliate. */
function oneBlow(state: GameState, attacker: string, target: string, rngState?: number): BattleEvent[] {
  const b = battleOf([unit(0, attacker, 1, 6, 5), unit(1, target, 10, 7, 5)], { rngState });
  b.units[1].retaliationsLeft = 0;
  return applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
}
const damageOf = (events: BattleEvent[]) => strikes(events).find((s) => s.attackerId === 1)!.damage;

ability("defenseReduction", () => {
  it("ignores a share of the target's defense for that attack only", () => {
    const state = world();
    // Attack 9 against defense 15. 40 %: defense used 15 − floor(6) = 9, difference 0, damage 20;
    // 80 %: 15 − floor(12) = 3, difference +6, 20 × 1.3 = 26; without: −6, 20 × (1 − 0.15) = 17.
    const crusher40 = creature("testCrusher40", [{ id: "defenseReduction", params: { percent: 40 } }], { attack: 9 });
    const crusher80 = creature("testCrusher80", [{ id: "defenseReduction", params: { percent: 80 } }], { attack: 9 });
    const plain = creature("testPlain", [], { attack: 9 });
    const wall = creature("testWall", [], { defense: 15 });
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 40, defense 15: defense used 9; percent = 80: 3
    expect(damageOf(oneBlow(state, crusher40, wall))).toBe(20);
    expect(damageOf(oneBlow(state, crusher80, wall))).toBe(26);
    expect(damageOf(oneBlow(state, plain, wall))).toBe(17);
    // After the attack the target's defense is 15 again.
    const b = battleOf([unit(0, crusher40, 1, 6, 5), unit(1, wall, 10, 7, 5)]);
    applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(total(unitBonuses(state, b, 2), "defense")).toBe(15);
  });
});

ability("hatred", () => {
  it("raises the base damage against the listed creatures", () => {
    const state = world();
    const rival = creature("testRival");
    const other = creature("testOther");
    const zealot = creature("testZealot", [{ id: "hatred", params: { creatures: [rival], percent: 50 } }]);
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 50, damage 20: 30 against a listed creature and 20 against another
    expect(damageOf(oneBlow(state, zealot, rival))).toBe(30);
    expect(damageOf(oneBlow(state, zealot, other))).toBe(20);
  });
});

ability("deathBlow", () => {
  it("doubles the base damage when its roll hits", () => {
    const state = world();
    const reaper = creature("testReaper", [{ id: "deathBlow", params: { chance: 20 } }]);
    const foe = creature("testFoe");
    // The death-blow draw comes first, then the damage roll.
    const hit = oneBlow(state, reaper, foe, rngStateFor((r) => r < 0.11 && r >= 0.09));
    const miss = oneBlow(state, reaper, foe, rngStateFor((r) => r >= 0.5 && r < 0.51));
    // brief: docs/mechanics/creature-abilities.md#coverage — chance = 20, damage 20; roll 0.10, then 0.50: 40, then 20
    expect(damageOf(hit)).toBe(40);
    expect(hit).toContainEqual({ type: "abilityTriggered", unitId: 1, ability: "deathBlow", targetId: 2 });
    expect(damageOf(miss)).toBe(20);
    expect(miss.some((e) => e.type === "abilityTriggered")).toBe(false);
  });
});

ability("chargeBonus", () => {
  it("adds 6 % per hex run before the attack, not on a retaliation", () => {
    const state = world();
    const lancer = creature("testLancer", [{ id: "chargeBonus" }], { speed: 10 });
    const foe = creature("testFoe");
    const pike = creature("testPike", [{ id: "chargeImmunity" }]);
    // brief: docs/mechanics/creature-abilities.md#coverage — damage 20, moves 6 hexes then attacks: 20 × 1.36 = 27; against a chargeImmunity unit 20
    expect(damageOf(oneBlow(state, lancer, foe))).toBe(20);
    const run = (target: string) => {
      const b = battleOf([unit(0, lancer, 1, 0, 5), unit(1, target, 10, 7, 5)]);
      b.units[1].retaliationsLeft = 0;
      return damageOf(applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } }));
    };
    expect(run(foe)).toBe(27);
    expect(run(pike)).toBe(20);
    // As a retaliation: 20.
    const b = battleOf([unit(1, foe, 1, 7, 5), unit(0, lancer, 1, 6, 5)]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 7, y: 5 } });
    expect(strikes(events).find((s) => s.retaliation)?.damage).toBe(20);
  });
});

ability("chargeImmunity", () => {
  it("a charging attacker gets no bonus against it", () => {
    const state = world();
    const lancer = creature("testLancer", [{ id: "chargeBonus" }], { speed: 10 });
    const pike = creature("testPike", [{ id: "chargeImmunity" }]);
    const b = battleOf([unit(0, lancer, 1, 0, 5), unit(1, pike, 10, 7, 5)]);
    b.units[1].retaliationsLeft = 0;
    // brief: docs/mechanics/creature-abilities.md#coverage — moves 6 hexes and attacks it: damage 20 (no +36 %)
    expect(damageOf(applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } }))).toBe(20);
  });
});

ability("immuneTargetPenalty", () => {
  it("deals less damage to targets with the named immunity", () => {
    const state = world();
    const spirit = creature("testSpirit", [{ id: "immuneTargetPenalty", params: { immunity: "mind", percent: 50 } }], {
      minDamage: 40,
      maxDamage: 40,
    });
    const calm = creature("testCalm", [{ id: "mindImmunity" }]);
    const other = creature("testOther");
    // brief: docs/mechanics/creature-abilities.md#coverage — immunity = "mind", percent = 50, damage 40: 20 against a mindImmunity target, 40 against another
    expect(damageOf(oneBlow(state, spirit, calm))).toBe(20);
    expect(damageOf(oneBlow(state, spirit, other))).toBe(40);
  });
});

// ---------------------------------------------------------------------------
// On-hit effects

ability("lifeDrain", () => {
  it("raises dead members first, then heals the top one", () => {
    const state = world();
    // Max health 40, start count 10, now 7 with the top at 20; 7 × 10 = 70 damage.
    const leech = creature("testLeech", [{ id: "lifeDrain" }], { hp: 40, minDamage: 10, maxDamage: 10 });
    const b = battleOf([unit(0, leech, 10, 6, 5), unit(1, creature("testFoe", [], { hp: 1000 }), 5, 7, 5)]);
    const v = b.units[0];
    v.count = 7;
    v.hp = 20;
    b.units[1].retaliationsLeft = 0;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — pool 260 + 70 = 330: count 9, top 10
    expect(damageOf(events)).toBe(70);
    expect({ count: v.count, top: v.hp }).toEqual({ count: 9, top: 10 });
    expect(healed(events)).toEqual([{ type: "unitHealed", unitId: 1, hp: 70, resurrected: 2 }]);
  });

  it("drains at most the target's total health", () => {
    const state = world();
    // Max health 40, start count 10, now 5 at full (pool 200); 5 × 80 = 400 damage on a target of 30 total health.
    const leech = creature("testLeech", [{ id: "lifeDrain" }], { hp: 40, minDamage: 80, maxDamage: 80 });
    const b = battleOf([unit(0, leech, 10, 6, 5), unit(1, creature("testFrail", [], { hp: 10 }), 3, 7, 5), unit(1, creature("testFoe"), 1, 12, 1)]);
    const v = b.units[0];
    v.count = 5;
    v.hp = 40;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — with 400 damage on a target of 30 total health, only 30 is drained
    expect(healed(events)).toEqual([{ type: "unitHealed", unitId: 1, hp: 30, resurrected: 1 }]);
    expect({ count: v.count, top: v.hp }).toEqual({ count: 6, top: 30 });
  });

  it("never above the starting count", () => {
    const state = world();
    const leech = creature("testLeech", [{ id: "lifeDrain" }], { hp: 40, minDamage: 10, maxDamage: 10 });
    const b = battleOf([unit(0, leech, 10, 6, 5), unit(1, creature("testFoe", [], { hp: 1000 }), 5, 7, 5)]);
    b.units[0].hp = 30;
    b.units[1].retaliationsLeft = 0;
    applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect({ count: b.units[0].count, top: b.units[0].hp }).toEqual({ count: 10, top: 40 });
  });
});

ability("deathStare", () => {
  it("each creature rolls to kill one, capped at a tenth of the stack rounded up", () => {
    const state = world();
    const gazer = creature("testGazer", [{ id: "deathStare", params: { percent: 10 } }], { minDamage: 1, maxDamage: 1 });
    const hit = (r: number) => r < 0.1;
    const miss = (r: number) => r >= 0.1;
    // The damage roll, then one death-stare roll per attacker: 3 of the 15 hit.
    const rng = rngStateFor(any, hit, hit, hit, ...Array.from({ length: 12 }, () => miss));
    const b = battleOf([unit(0, gazer, 15, 6, 5), unit(1, creature("testLiving"), 20, 7, 5)], { rngState: rng });
    b.units[1].retaliationsLeft = 0;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 10, 15 attackers, 3 rolls hit: 2 kills (cap ceil(1.5) = 2)
    expect(b.units[1].count).toBe(18);
    expect(b.units[1].hp).toBe(100);
    expect(events).toContainEqual({ type: "abilityTriggered", unitId: 1, ability: "deathStare", targetId: 2 });
  });
});

ability("binding", () => {
  it("a unit hit by the binder cannot move until the binder moves", () => {
    const state = world();
    const vine = creature("testVine", [{ id: "binding" }], { hp: 1000 });
    const b = battleOf([unit(0, creature("testFoe", [], { hp: 1000 }), 5, 6, 5), unit(1, vine, 5, 7, 5)]);
    const [attacker, binder] = b.units;
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(events).toContainEqual({ type: "abilityTriggered", unitId: 2, ability: "binding", targetId: 1 });
    applyAction(state, b, { type: "defend" });
    // brief: docs/mechanics/creature-abilities.md#coverage — the attacker cannot move on its next turn
    expect(b.activeId).toBe(attacker.id);
    expect(reachable(state, b, attacker).size).toBe(0);
    expect(isLegal(state, b, { type: "move", to: { x: 5, y: 5 } })).toBe(false);
    expect(isLegal(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } })).toBe(true);
    applyAction(state, b, { type: "defend" });
    // brief: docs/mechanics/creature-abilities.md#coverage — after the binder moves, it can
    applyAction(state, b, { type: "move", to: { x: 8, y: 5 } });
    expect(binder.x).toBe(8);
    expect(b.activeId).toBe(attacker.id);
    expect(reachable(state, b, attacker).size).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Turn start

ability("regeneration", () => {
  it("heals the top creature at its turn start, never raising the dead", () => {
    const state = world();
    const troll = creature("testTroll", [{ id: "regeneration" }], { hp: 40 });
    const ogre = creature("testOgre", [{ id: "regeneration" }], { hp: 100 });
    const b = battleOf([unit(1, creature("testFoe"), 5, 12, 5), unit(0, troll, 5, 2, 3), unit(0, ogre, 5, 2, 7)]);
    const [, small, big] = b.units;
    small.count = 3;
    small.hp = 5;
    big.hp = 20;
    const first = applyAction(state, b, { type: "defend" });
    const second = applyAction(state, b, { type: "defend" });
    // brief: docs/mechanics/creature-abilities.md#coverage — max 40, top at 5: 40 (capped); another stack at 20 of max 100: 70; no dead raised
    expect({ count: small.count, top: small.hp }).toEqual({ count: 3, top: 40 });
    expect(big.hp).toBe(70);
    expect(healed(first)).toEqual([{ type: "unitHealed", unitId: 2, hp: 35, resurrected: 0 }]);
    expect(healed(second)).toEqual([{ type: "unitHealed", unitId: 3, hp: 50, resurrected: 0 }]);
  });
});

ability("fear", () => {
  const fearTurn = (target: string, want: (r: number) => boolean) => {
    const state = world();
    const dread = creature("testDread", [{ id: "fear", params: { chance: 10 } }], { speed: 6 });
    const b = battleOf([unit(0, dread, 1, 2, 5), unit(1, target, 1, 12, 5)], { rngState: rngStateFor(want) });
    const events = applyAction(state, b, { type: "defend" });
    return { b, events };
  };

  it("an enemy loses its turn when the roll hits", () => {
    const { b, events } = fearTurn(creature("testFoe"), (r) => r < 0.06 && r >= 0.04);
    // brief: docs/mechanics/creature-abilities.md#coverage — chance = 10; roll 0.05: it loses its turn
    expect(events).toContainEqual({ type: "abilityTriggered", unitId: 1, ability: "fear", targetId: 2 });
    expect(events.some((e) => e.type === "turnStarted" && e.unitId === 2)).toBe(false);
    expect(b.round).toBe(2);
    expect(b.activeId).toBe(1);
  });

  it("an enemy acts when the roll misses", () => {
    const { b } = fearTurn(creature("testFoe"), (r) => r >= 0.5 && r < 0.51);
    // brief: docs/mechanics/creature-abilities.md#coverage — roll 0.50: it acts
    expect(b.activeId).toBe(2);
  });

  it("an undead enemy is not affected", () => {
    const { b, events } = fearTurn(creature("testBones", [{ id: "undead" }]), (r) => r < 0.06 && r >= 0.04);
    // brief: docs/mechanics/creature-abilities.md#coverage — an undead enemy with roll 0.05: the undead acts
    expect(b.activeId).toBe(2);
    expect(events.some((e) => e.type === "abilityTriggered")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Death and revival

ability("rebirth", () => {
  it("rises once: a fifth for sure, each of the rest on a roll", () => {
    const state = world();
    const firebird = creature("testFirebird", [{ id: "rebirth", params: { percent: 20 } }], { hp: 10 });
    const killer = creature("testKiller", [], { hp: 1000, minDamage: 1000, maxDamage: 1000 });
    const hit = (r: number) => r < 0.2;
    const miss = (r: number) => r >= 0.2;
    // The damage roll, then one roll per creature that is not reborn for sure, falling as 0.10, 0.50, 0.15, 0.90 do: hit, miss, hit, miss.
    const rng = rngStateFor(any, hit, miss, hit, miss);
    const b = battleOf([unit(0, killer, 1, 6, 5), unit(0, killer, 1, 8, 5), unit(1, firebird, 4, 7, 5)], { rngState: rng });
    const bird = b.units[2];
    const first = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — start count 4, wiped out, rolls 0.10, 0.50, 0.15, 0.90: 0 sure + 2 rolled = 2 reborn
    expect({ count: bird.count, top: bird.hp }).toEqual({ count: 2, top: 10 });
    expect(healed(first)).toEqual([{ type: "unitHealed", unitId: 3, hp: 20, resurrected: 2 }]);
    // brief: docs/mechanics/creature-abilities.md#coverage — a second wipe-out: no rebirth
    expect(b.activeId).toBe(2);
    const second = applyAction(state, b, { type: "attack", targetId: 3, from: { x: 8, y: 5 } });
    expect(bird.count).toBe(0);
    expect(healed(second)).toEqual([]);
    expect(b.winner).toBe(0);
  });

  it("start count 10: 2 for sure and 8 rolls", () => {
    const state = world();
    const firebird = creature("testFirebird", [{ id: "rebirth", params: { percent: 20 } }], { hp: 10 });
    const killer = creature("testKiller", [], { hp: 1000, minDamage: 1000, maxDamage: 1000 });
    const hit = (r: number) => r < 0.2;
    const miss = (r: number) => r >= 0.2;
    // The damage roll, then 8 rolls: the first 3 hit.
    const rng = rngStateFor(any, hit, hit, hit, miss, miss, miss, miss, miss);
    const b = battleOf([unit(0, killer, 1, 6, 5), unit(1, firebird, 10, 7, 5)], { rngState: rng });
    applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage — start count 10: 2 sure, 8 rolled (here 3 of them hit)
    expect(b.units[1].count).toBe(5);
  });
});

ability("reviveAlly", () => {
  it("restores health per caster up to the starting count, once per cast", () => {
    const state = world();
    const angel = creature("testAngel", [{ id: "reviveAlly", params: { hpPerCreature: 100, casts: 1 } }]);
    const squire = creature("testSquire", [], { hp: 25 });
    const b = battleOf([unit(0, angel, 3, 2, 3), unit(0, squire, 10, 2, 7), unit(1, creature("testFoe"), 5, 12, 5)]);
    const [caster, target] = b.units;
    target.count = 6;
    // brief: docs/mechanics/creature-abilities.md#coverage — hpPerCreature = 100, 3 casters: 300 health; max 25, start 10, now 6 at full: back to 10 (capped)
    expect(canRevive(state, b, caster, target)).toBe(true);
    const events = reviveAlly(state, b, caster.id, target.id);
    expect(events).toEqual([
      { type: "abilityTriggered", unitId: 1, ability: "reviveAlly", targetId: 2 },
      { type: "unitHealed", unitId: 2, hp: 100, resurrected: 4 },
    ]);
    expect({ count: target.count, top: target.hp }).toEqual({ count: 10, top: 25 });
    // brief: docs/mechanics/creature-abilities.md#coverage — casts = 1: a second cast is refused
    target.count = 6;
    const before = JSON.stringify(b);
    expect(reviveAlly(state, b, caster.id, target.id)).toBeNull();
    expect(JSON.stringify(b)).toBe(before);
  });

  it("not on undead or enemy stacks", () => {
    const state = world();
    const angel = creature("testAngel", [{ id: "reviveAlly", params: { hpPerCreature: 100, casts: 1 } }]);
    const bones = creature("testBones", [{ id: "undead" }]);
    const b = battleOf([unit(0, angel, 3, 2, 3), unit(0, bones, 10, 2, 7), unit(1, creature("testFoe"), 10, 12, 5)]);
    b.units[1].count = 5;
    b.units[2].count = 5;
    expect(reviveAlly(state, b, 1, 2)).toBeNull();
    expect(reviveAlly(state, b, 1, 3)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Spell abilities

ability("mindImmunity", () => {
  it("a mind spell cast on it is refused, with no effect; a spell that is not of the mind still takes it", () => {
    const state = world();
    const giant = creature("testCalm", [{ id: "mindImmunity" }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn"), 1, 2, 5), unit(1, giant, 1, 12, 5)]);
    caster(state, b, ["blind", "magicArrow"]);
    const before = JSON.stringify(b);
    // brief: docs/mechanics/creature-abilities.md#coverage — a mind spell cast on it: refused, no effect
    expect(heroSpell(state, b, "blind", { x: 12, y: 5 }).refusal).toBe("illegal");
    expect(JSON.stringify(b)).toBe(before);
    heroSpell(state, b, "magicArrow", { x: 12, y: 5 });
    // brief: docs/mechanics/battle-spells.md#magicarrow-at-power-5 — 60 at none
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 60);
  });

  it("the four summoned spirits carry it: a mind spell cast on them is refused, and a mind-penalty attacker deals them half damage", () => {
    // brief: docs/mechanics/creature-abilities.md#coverage — elementals carry fearless, nonLiving and mindImmunity;
    // battle-spells-{air,fire,earth,water}.md "Our creature": each spirit carries the elemental's ability ids
    for (const spirit of ["airSpirit", "fireSpirit", "earthSpirit", "waterSpirit"]) {
      expect(hasAbility(CREATURES[spirit], "mindImmunity"), spirit).toBe(true);
      // Mind spells of the air and earth schools: no spirit's spellImmunity names them, so only the mind rule refuses them.
      for (const spell of ["hypnotize", "sorrow"]) {
        const state = world();
        const b = battleOf([unit(0, creature("testOwn"), 1, 2, 5), unit(1, spirit, 1, 12, 5)]);
        caster(state, b, [spell]);
        const before = JSON.stringify(b);
        // brief: docs/mechanics/battle-spells.md#rule-cases — a mind spell on a mindImmunity target: refused, no effect
        expect(heroSpell(state, b, spell, { x: 12, y: 5 }).refusal, `${spell} on ${spirit}`).toBe("illegal");
        expect(JSON.stringify(b), `${spell} on ${spirit}`).toBe(before);
      }
      // Attack equal to the spirit's defense: no attack/defense term, damage 40 per strike as the brief's example.
      const state = world();
      const stats = { attack: CREATURES[spirit].defense, minDamage: 40, maxDamage: 40 };
      const penalty = creature(`testPenalty_${spirit}`, [{ id: "immuneTargetPenalty", params: { immunity: "mind", percent: 50 } }], stats);
      const plain = creature(`testPlain_${spirit}`, [], stats);
      // brief: docs/mechanics/creature-abilities.md#coverage — immunity = "mind", percent = 50, damage 40: 20 against a mindImmunity target
      expect(damageOf(oneBlow(state, penalty, spirit)), spirit).toBe(20);
      expect(damageOf(oneBlow(state, plain, spirit)), spirit).toBe(40);
    }
  });
});

ability("spellImmunity", () => {
  it("maxLevel 3: a level-3 spell has no effect, a level-4 spell applies", () => {
    const state = world();
    const dragon = creature("testWarded", [{ id: "spellImmunity", params: { maxLevel: 3 } }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn", [], { hp: 10000 }), 1, 2, 5), unit(1, dragon, 1, 12, 5)]);
    caster(state, b, ["fireball", "armageddon"]);
    // brief: docs/mechanics/creature-abilities.md#coverage — maxLevel = 3: level 3: no effect
    const ball = heroSpell(state, b, "fireball", { x: 12, y: 5 });
    expect(ball.refusal).toBeNull();
    expect(healthOf(b.units[1], 10000)).toBe(10000);
    // brief: docs/mechanics/creature-abilities.md#coverage — level 4: applies (armageddon 280 at power 5, battle-spells-fire.md#tests)
    heroSpell(state, b, "armageddon", null);
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 280);
  });

  it("schools [fire]: every fire spell refused, an air spell applies", () => {
    const state = world();
    const fireWard = creature("testFireWard", [{ id: "spellImmunity", params: { schools: ["fire"] } }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn"), 1, 2, 5), unit(1, fireWard, 1, 12, 5)]);
    caster(state, b, ["fireBlast", "curse", "misfortune", "lightningBolt"]);
    // brief: docs/mechanics/creature-abilities.md#coverage — schools = [fire]: every fire spell refused
    for (const spell of ["curse", "misfortune"]) expect(heroSpell(state, b, spell, { x: 12, y: 5 }).refusal, spell).toBe("illegal");
    // An area fire spell on its hex is cast, but the unit is not in its affected list and takes nothing.
    const blast = heroSpell(state, b, "fireBlast", { x: 12, y: 5 });
    expect(blast.events.find((e) => e.type === "spellCast")).toMatchObject({ affected: [] });
    expect(healthOf(b.units[1], 10000)).toBe(10000);
    // brief: docs/mechanics/battle-spells-air.md#tests — lightningBolt 135 at none
    expect(heroSpell(state, b, "lightningBolt", { x: 12, y: 5 }).refusal).toBeNull();
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 135);
  });
});

ability("spellDamageReduction", () => {
  it("percent 50: a spell of 100 deals 50", () => {
    const state = world();
    const dampened = creature("testDampened", [{ id: "spellDamageReduction", params: { percent: 50 } }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn"), 1, 2, 5), unit(1, dampened, 1, 12, 5)]);
    const hero = caster(state, b, ["magicArrow"]);
    // magicArrow at power 9 and no school: 10 + 10 × 9 = 100 (battle-spells.md#magicarrow-at-power-5).
    hero.primary.power = 9;
    heroSpell(state, b, "magicArrow", { x: 12, y: 5 });
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 50, a spell deals 100: 50
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 50);
  });
});

ability("elementVulnerability", () => {
  it("a listed spell deals double; another spell does not", () => {
    const state = world();
    const spirit = creature("testSpirit", [{ id: "elementVulnerability", params: { spells: ["lightningBolt"], percent: 100 } }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn"), 1, 2, 5), unit(1, spirit, 1, 12, 5)]);
    caster(state, b, ["lightningBolt", "magicArrow"], [{ id: "airMagic", level: 1 }]);
    heroSpell(state, b, "lightningBolt", { x: 12, y: 5 });
    // brief: docs/mechanics/battle-spells.md#rule-cases — a basic bolt 135 on a unit vulnerable to it: 270
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 270);
    heroSpell(state, b, "magicArrow", { x: 12, y: 5 });
    // brief: docs/mechanics/battle-spells.md#magicarrow-at-power-5 — 60 at basic
    expect(healthOf(b.units[1], 10000)).toBe(10000 - 270 - 60);
  });
});

ability("spellReflection", () => {
  it("chance 100: a hostile one-unit spell goes back to the caster's side; a bonus spell is not reflected", () => {
    const state = world();
    const fairy = creature("testMirror", [{ id: "spellReflection", params: { chance: 100 } }], { hp: 10000 });
    const b = battleOf([unit(0, creature("testOwn", [], { hp: 10000 }), 1, 2, 5), unit(1, fairy, 1, 12, 5)]);
    caster(state, b, ["magicArrow", "haste"]);
    const { events } = heroSpell(state, b, "magicArrow", { x: 12, y: 5 });
    // brief: docs/mechanics/battle-spells-air.md#tests — the mirror sends the spell to a unit of the caster's side (magicArrow 60)
    expect(events.find((e) => e.type === "abilityTriggered")).toMatchObject({ ability: "spellReflection", unitId: 2, targetId: 1 });
    expect([healthOf(b.units[0], 10000), healthOf(b.units[1], 10000)]).toEqual([10000 - 60, 10000]);
  });
});

ability("damageReflect", () => {
  it("percent 20: a melee hit of 100 on the carrier sends 20 back; a fire-immune attacker takes none", () => {
    const state = world();
    const flameShell = creature("testFlameShell", [{ id: "damageReflect", params: { percent: 20 } }]);
    const attack = (attackerAbilities: AbilitySpec[]) => {
      const hitter = creature("testHitter", [{ id: "noRetaliation" }, ...attackerAbilities], { hp: 10000 });
      const b = battleOf([unit(0, hitter, 5, 6, 5), unit(1, flameShell, 10, 7, 5)]);
      const before = healthOf(b.units[0], 10000);
      applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
      delete creatureTable.testHitter;
      return before - healthOf(b.units[0], 10000);
    };
    // brief: docs/mechanics/battle-spells-fire.md#tests — melee damage taken 100 → the attacker takes 20 (the fire shield's number at none)
    expect(attack([])).toBe(20);
    // brief: docs/mechanics/creature-abilities.md#coverage — fire-immune attackers take none
    expect(attack([{ id: "spellImmunity", params: { schools: ["fire"] } }])).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Creature spells (docs/mechanics/creature-abilities.md#formula)

/** The attack total of a unit (its effects included). */
const attackOf = (state: GameState, b: BattleState, u: BattleUnit) => total(unitBonuses(state, b, u.id), "attack");

ability("spellOnHit", () => {
  const weakening = (chance: number, extra: Record<string, unknown> = {}): AbilitySpec => ({ id: "spellOnHit", params: { spell: ["weakness"], chance, schoolLevel: 1, ...extra } });

  it("a damaging blow casts its spell on the unit hit", () => {
    const state = world();
    const b = battleOf([unit(0, creature("testHexer", [weakening(100)]), 1, 6, 5), unit(1, creature("testFoe", [], { hp: 1000 }), 5, 7, 5)]);
    const foe = b.units[1];
    const before = attackOf(state, b, foe);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    // brief: docs/mechanics/creature-abilities.md#coverage (spellOnHit, chance 100) and battle-spells-earth.md#content-tables (weakness −3 at basic)
    expect(events).toContainEqual({ type: "spellCast", side: 0, caster: { kind: "creature", unitId: 1 }, spell: "weakness", target: { x: 7, y: 5 }, affected: [2] });
    expect(attackOf(state, b, foe)).toBe(before - 3);
  });

  it("chance 0 never casts; a retaliation casts only with onRetaliation", () => {
    const state = world();
    const b = battleOf([unit(0, creature("testHexer", [weakening(0)]), 1, 6, 5), unit(1, creature("testFoe", [], { hp: 1000 }), 5, 7, 5)]);
    expect(applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } }).some((e) => e.type === "spellCast")).toBe(false);
    // The foe hexes on its retaliation only with the parameter.
    const retaliating = (extra: Record<string, unknown>) => {
      const r = battleOf([unit(0, creature("testFoe2", [], { hp: 1000 }), 5, 6, 5), unit(1, creature("testHexer2", [weakening(100, extra)], { hp: 1000 }), 1, 7, 5)]);
      const events = applyAction(state, r, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
      delete creatureTable.testFoe2;
      delete creatureTable.testHexer2;
      return events.some((e) => e.type === "spellCast");
    };
    expect(retaliating({})).toBe(false);
    expect(retaliating({ onRetaliation: true })).toBe(true);
  });

  it("an immune target is left alone", () => {
    const state = world();
    const b = battleOf([
      unit(0, creature("testHexer", [weakening(100)]), 1, 6, 5),
      unit(1, creature("testWard", [{ id: "spellImmunity", params: { spells: ["weakness"] } }], { hp: 1000 }), 5, 7, 5),
    ]);
    const before = attackOf(state, b, b.units[1]);
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(events.some((e) => e.type === "spellCast")).toBe(false);
    expect(attackOf(state, b, b.units[1])).toBe(before);
  });
});

ability("spellcaster", () => {
  const blesser = (extra: Record<string, unknown> = {}): AbilitySpec => ({
    id: "spellcaster",
    params: { spells: ["bless"], casts: 2, schoolLevel: 1, power: 3, target: "ally", choice: "fixed", ...extra },
  });
  type CreatureCast = Extract<BattleAction, { type: "creatureCast" }>;
  const cast = (spell: string, target: Hex): CreatureCast => ({ type: "creatureCast", spell, target });

  it("casts on an ally as its action: one cast spent, the turn ends", () => {
    const state = world();
    const b = battleOf([unit(0, creature("testDruid", [blesser()], { speed: 9 }), 3, 2, 5), unit(0, creature("testAlly"), 5, 2, 3), unit(1, creature("testFoe"), 5, 12, 5)]);
    const druid = b.units[0];
    expect(b.activeId).toBe(druid.id);
    // brief: docs/mechanics/creature-abilities.md#coverage — spellcaster casts 2: bless on an ally, castsLeft 2 → 1, the next unit acts
    const events = applyAction(state, b, cast("bless", { x: 2, y: 3 }));
    expect(events[0]).toEqual({ type: "spellCast", side: 0, caster: { kind: "creature", unitId: druid.id }, spell: "bless", target: { x: 2, y: 3 }, affected: [2] });
    expect(druid.castsLeft).toBe(1);
    expect(b.activeId).not.toBe(druid.id);
    expect(b.units[1].effects.some((e) => e.source.kind === "spell" && e.source.id === "bless")).toBe(true);
  });

  it("refuses an enemy target, a spell it does not have, an unknown spell, and a caster with no casts left", () => {
    const state = world();
    const b = battleOf([unit(0, creature("testDruid", [blesser()], { speed: 9 }), 3, 2, 5), unit(1, creature("testFoe"), 5, 12, 5)]);
    expect(castRefusal(state, b, cast("bless", { x: 12, y: 5 }))).toBe("illegal");
    expect(castRefusal(state, b, cast("haste", { x: 2, y: 5 }))).toBe("illegal");
    expect(castRefusal(state, b, cast("noSuchSpell", { x: 2, y: 5 }))).toBe("invalid");
    expect(castRefusal(state, b, cast("bless", { x: 2, y: 5 }))).toBeNull();
    b.units[0].castsLeft = 0;
    expect(castRefusal(state, b, cast("bless", { x: 2, y: 5 }))).toBe("illegal");
    // A creature without the ability casts nothing.
    const plain = battleOf([unit(0, creature("testPlain", [], { speed: 9 }), 3, 2, 5), unit(1, creature("testFoe"), 5, 12, 5)]);
    expect(castRefusal(state, plain, cast("bless", { x: 2, y: 5 }))).toBe("illegal");
  });

  it("a random caster draws one of its spells valid on the target", () => {
    const state = world();
    const b = battleOf([
      unit(0, creature("testShaman", [blesser({ spells: ["bless", "haste", "weakness"], choice: "random", casts: 1 })], { speed: 9 }), 3, 2, 5),
      unit(1, creature("testFoe"), 5, 12, 5),
    ]);
    const events = applyAction(state, b, cast("bless", { x: 2, y: 5 }));
    const cast0 = events.find((e) => e.type === "spellCast");
    // brief: docs/mechanics/creature-abilities.md#formula — weakness (an enemy spell) is never drawn on an ally
    expect(cast0 && cast0.type === "spellCast" && ["bless", "haste"].includes(cast0.spell)).toBe(true);
    expect(b.units[0].castsLeft).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Meta

// ---------------------------------------------------------------------------
// Abilities that need a hero on the enemy side

ability("manaDrain", () => {
  /** Two drainer stacks on side 0, a foe on side 1 led by a hero of `mana`; every unit defends through round 1. */
  const drained = (mana: number, withHero = true) => {
    const state = world();
    const wraith = creature("testWraith", [{ id: "manaDrain", params: { points: 2 } }]);
    const b = battleOf([unit(0, wraith, 3, 2, 3), unit(0, wraith, 3, 2, 7), unit(1, creature("testFoe"), 5, 12, 5)]);
    const foe = bareHero(state, []);
    foe.mana = mana;
    b.sides[1].heroId = withHero ? foe.id : null;
    const events: BattleEvent[] = [];
    for (let i = 0; i < 10 && b.round === 1; i++) events.push(...applyAction(state, b, { type: "defend" }));
    return { foe, events, b };
  };

  it("takes points from the enemy hero at each round start, per carrier stack, never below 0", () => {
    const { foe, events, b } = drained(20);
    // brief: docs/mechanics/creature-abilities.md#coverage — points = 2, two carrier stacks, enemy hero mana 20 → 16 after one round
    expect(b.round).toBe(2);
    expect(foe.mana).toBe(16);
    expect(events.filter((e) => e.type === "abilityTriggered" && e.ability === "manaDrain")).toHaveLength(2);
    // brief: docs/mechanics/creature-abilities.md#coverage — at 1 mana, 0
    expect(drained(1).foe.mana).toBe(0);
  });

  it("does nothing without an enemy hero", () => {
    const { foe, events } = drained(20, false);
    expect(foe.mana).toBe(20);
    expect(events.some((e) => e.type === "abilityTriggered" && e.ability === "manaDrain")).toBe(false);
  });
});

ability("manaChannel", () => {
  /** Two channeler stacks on side 1 led by a hero of mana 10; side 0's hero casts. */
  const channel = () => {
    const state = world();
    const imp = creature("testImp", [{ id: "manaChannel", params: { percent: 20 } }]);
    const b = battleOf([unit(0, creature("testOwn"), 5, 2, 5), unit(1, imp, 3, 12, 3), unit(1, imp, 3, 12, 7)]);
    const caster0 = caster(state, b, ["magicArrow"]);
    const own = bareHero(state, []);
    own.mana = 10;
    b.sides[1].heroId = own.id;
    return { state, b, caster: caster0, own };
  };

  it("gives the carriers' hero a share of the enemy's spell cost, once for all stacks", () => {
    const { state, b, own } = channel();
    const events = channelMana(state, b, 0, 24);
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 20, the enemy hero casts for 24, two carrier stacks: own hero +4 (floor 4.8), once
    expect(own.mana).toBe(14);
    expect(events).toHaveLength(1);
  });

  it("acts on a real cast of the enemy hero and stops when every carrier is dead", () => {
    const { state, b, own } = channel();
    const first = heroSpell(state, b, "magicArrow", { x: 12, y: 3 });
    expect(first.refusal).toBeNull();
    expect(first.events.some((e) => e.type === "abilityTriggered" && e.ability === "manaChannel")).toBe(true);
    expect(own.mana).toBeGreaterThan(10);
    for (const u of b.units) if (u.side === 1) u.count = 0;
    const before = own.mana;
    expect(channelMana(state, b, 0, 24)).toEqual([]);
    expect(own.mana).toBe(before);
  });
});


// ---------------------------------------------------------------------------
// Walls: a hand-made siege of fort level 1 on the standard layout.

/**
 * Puts a fort-level-1 siege into the battle, written out as data (the standard layout: segments of 2 points
 * at (10, 1), (9, 3), (9, 7), (10, 9), the gate at (9, 5), no tower; the indestructible pieces as obstacles).
 */
function besiege(b: BattleState): BattleState {
  const at = (x: number, y: number) => y * b.width + x;
  const segment = (id: string, x: number, y: number) => ({ id, hexes: [at(x, y)], hp: 2, maxHp: 2 });
  b.siege = {
    walls: [segment("upper", 10, 1), segment("upperMiddle", 9, 3), segment("lowerMiddle", 9, 7), segment("lower", 10, 9)],
    gate: { hexes: [at(9, 5)], hp: 2, maxHp: 2 },
    towers: [],
    moat: [],
  };
  b.obstacles = [at(11, 0), at(10, 2), at(9, 4), at(9, 6), at(10, 8), at(11, 10)];
  return b;
}

ability("wallBreaker", () => {
  it("throws `attacks` times at a wall segment instead of shooting, with basic-ballistics odds", () => {
    const state = world();
    const breaker = creature("testBreaker", [{ id: "shooter" }, { id: "wallBreaker", params: { attacks: 2 } }], { shots: 12 });
    // Each throw draws its hit (< 60 % at basic) and its damage (< 50 %: 1 point): four draws below 0.5.
    const b = besiege(battleOf([unit(0, breaker, 1, 3, 1), unit(1, creature("testFoe"), 10, 13, 5)], { rngState: rngStateFor(...Array(4).fill((r: number) => r < 0.5)) }));
    const action: BattleAction = { type: "catapultShot", segment: "upper" };
    expect(isLegal(state, b, action)).toBe(true);
    const events = applyAction(state, b, action);
    // brief: docs/mechanics/creature-abilities.md#coverage — `attacks = 2`: two throws resolved; siege.md: basic odds, 1–2 points a hit
    const throws = events.filter((e) => e.type === "catapultFired");
    expect(throws).toEqual([
      { type: "catapultFired", segment: "upper", hit: true, struck: "upper", damage: 1 },
      { type: "catapultFired", segment: "upper", hit: true, struck: "upper", damage: 1 },
    ]);
    expect(b.siege!.walls.find((w) => w.id === "upper")!.hp).toBe(0);
    // A throw is not a shot: no ammunition spent, no creature hit.
    expect(b.units[0].shots).toBe(12);
    expect(strikes(events)).toEqual([]);
  });

  it("only at a standing wall segment, only by the attacker, only when it could shoot", () => {
    const state = world();
    const breaker = creature("testBreaker", [{ id: "shooter" }, { id: "wallBreaker", params: { attacks: 1 } }], { shots: 12 });
    const plain = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    const at = (segment: string) => ({ type: "catapultShot", segment }) as BattleAction;
    // The gate, a tower or a destroyed segment is no target of a creature's throw.
    const b = besiege(battleOf([unit(0, breaker, 1, 3, 1), unit(1, creature("testFoe"), 10, 13, 5)]));
    expect(isLegal(state, b, at("gate"))).toBe(false);
    b.siege!.walls[0].hp = 0;
    expect(isLegal(state, b, at("upper"))).toBe(false);
    expect(isLegal(state, b, at("lower"))).toBe(true);
    // A shooter without the ability cannot.
    const p = besiege(battleOf([unit(0, plain, 1, 3, 1), unit(1, creature("testFoe"), 10, 13, 5)]));
    expect(isLegal(state, p, at("lower"))).toBe(false);
    // Not on the defender's side, and not with an enemy next to it (it could not shoot either).
    const d = besiege(battleOf([unit(1, breaker, 1, 13, 1), unit(0, creature("testFoe"), 10, 3, 5)]));
    expect(isLegal(state, d, at("lower"))).toBe(false);
    const n = besiege(battleOf([unit(0, breaker, 1, 3, 1), unit(1, creature("testFoe"), 10, 4, 1)]));
    expect(isLegal(state, n, at("lower"))).toBe(false);
    // Outside a siege the action names nothing.
    const field = battleOf([unit(0, breaker, 1, 3, 1), unit(1, creature("testFoe"), 10, 13, 5)]);
    expect(isLegal(state, field, at("upper"))).toBe(false);
  });
});

ability("noObstaclePenalty", () => {
  it("a shot across a standing town wall deals full damage", () => {
    const state = world();
    const foe = creature("testFoe");
    const keen = creature("testKeen", [{ id: "shooter" }, { id: "noObstaclePenalty" }], { shots: 12 });
    const plain = creature("testArcher", [{ id: "shooter" }], { shots: 12 });
    // The shooter outside the wall, at the distance of a full shot; the target behind the whole segment `upperMiddle` (9, 3).
    const shot = (c: string, wall = true) => {
      const b = besiege(battleOf([unit(0, c, 1, 12 - LONG_SHOT_DISTANCE, 3), unit(1, foe, 10, 12, 3)]));
      if (!wall) b.siege!.walls.find((w) => w.id === "upperMiddle")!.hp = 0;
      return strikesBy(applyAction(state, b, { type: "shoot", targetId: 2 }), b.units[0])[0].damage;
    };
    // brief: docs/mechanics/creature-abilities.md#coverage — damage 20 across a wall: 20 (without: the siege brief's 50 %, 10)
    expect(shot(keen)).toBe(20);
    expect(shot(plain)).toBe(10);
    // brief: docs/mechanics/siege.md#tests — after the segment is destroyed, 100 %
    expect(shot(plain, false)).toBe(20);
  });
});

describe("meta", () => {
  it("every battle id covered", () => {
    const battleIds = ABILITY_IDS.filter((id) => ABILITIES[id].effect === "battle");
    // Every deferred id is a battle id, listed once.
    expect(DEFERRED_ABILITIES.every((id) => battleIds.includes(id))).toBe(true);
    expect(new Set(DEFERRED_ABILITIES).size).toBe(DEFERRED_ABILITIES.length);
    expect([...covered].sort()).toEqual(battleIds.filter((id) => !DEFERRED_ABILITIES.includes(id)).sort());
  });
});
