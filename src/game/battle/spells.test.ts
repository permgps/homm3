// Battle spells: one case per hero-castable battle spell and school level at
// spell power 5 ("spell table"), the general rules of casting ("rules") and the
// summons ("summon"). Oracle: docs/mechanics/battle-spells.md and the four
// school files; every expected number is a literal copied from their Tests
// tables (power 5 is the briefs' `example` input). Battles are hero versus
// monster: a test hero (no skills but the school, no artifacts but the book)
// on side 0, test creatures added to CREATURES and removed after each case.
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import {
  actionRefusal,
  applyAction,
  buildSiege,
  castRefusal,
  castSpell,
  damageRange,
  hexGeometry,
  isLegal,
  reachable,
  startRound,
  type BattleEvent,
} from ".";
import { CREATURES, HERO_DEF_NAMES, HEROES, SIEGE_LAYOUTS, SPELLS, type AbilitySpec, type CreatureDef, type SpellDef } from "../content";
import { total, unitBonuses } from "../bonus";
import { manaCost } from "../magic";
import { hexDistance, occupiedHexes, type BattleAction, type BattleState, type BattleUnit, type GameState, type Hero, type Hex, type School, type Side } from "../core";
import { addHero, battleOf, flatWorld, rngStateFor } from "../testing";

type Level = 0 | 1 | 2 | 3;
const LEVELS: Level[] = [0, 1, 2, 3];
const LEVEL_NAMES = ["none", "basic", "advanced", "expert"] as const;
type Four<T> = [T, T, T, T];

/** Battle spells whose code and cases are still to come (none: the wall-damage spells came with the siege). */
const DEFERRED_SPELLS: string[] = [];

// ---------------------------------------------------------------------------
// Test content

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
const TEST_HERO = "testSpellHero";

afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack 10, defense 10, damage 20, 100 health, speed 5, tier 1, one hex; abilities and stats overridable. */
function creature(id: string, abilities: AbilitySpec[] = [], stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = {
    ...CREATURES.militia,
    faction: "neutral",
    tier: 1,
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

/** Health that soaks up any spell of the tables, so the damage reads off the health lost. */
const BIG = { hp: 10000 };

type UnitSpec = { side: Side; creature: string; count: number; x: number; y: number };
const unit = (side: Side, c: string, count: number, x: number, y: number): UnitSpec => ({ side, creature: c, count, x, y });

interface Setup {
  state: GameState;
  hero: Hero;
  b: BattleState;
}

/**
 * A battle of `units` (the first one acting, on side 0) led by a test hero of
 * spell power `power` (5 by default, the briefs' example) with `spells`, the
 * book, plenty of mana and the school skill of `school` at `level` (none: no
 * skill). The hero's specialty gives no bonus.
 */
function setup(units: UnitSpec[], opts: { spells: string[]; level?: Level; school?: School; power?: number; rngState?: number }): Setup {
  HEROES[TEST_HERO] = {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "resource", resource: "gold", perDay: 0 },
    startingSkills: [],
    startingArmy: [],
    portrait: "unitBlueKing",
  };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
  const state = flatWorld(8, 8);
  const hero = addHero(state, { x: 1, y: 1, defId: TEST_HERO, spells: opts.spells, book: true });
  const level = opts.level ?? 0;
  hero.skills = level > 0 ? [{ id: `${opts.school ?? "air"}Magic`, level: level as 1 | 2 | 3 }] : [];
  hero.primary = { attack: 0, defense: 0, power: opts.power ?? 5, knowledge: 0 };
  hero.artifacts = { equipped: { spellbook: "spellbook" }, locked: [], backpack: [] };
  hero.effects = [];
  hero.mana = 999;
  const b = battleOf(units, { rngState: opts.rngState });
  b.sides[0].heroId = hero.id;
  state.battle = b;
  return { state, hero, b };
}

/** Both sides may cast again this round (as at a round start). */
function resetCasts(b: BattleState): void {
  for (const side of b.sides) side.castThisRound = false;
}

const castAction = (spell: string, target: Hex | null, to?: Hex): BattleAction =>
  to ? { type: "cast", spell, target, to } : { type: "cast", spell, target };

/** Casts and expects the cast to be legal. */
function cast(s: Setup, spell: string, target: Hex | null, to?: Hex): BattleEvent[] {
  const action = castAction(spell, target, to) as Extract<BattleAction, { type: "cast" }>;
  expect(castRefusal(s.state, s.b, action), `${spell} refused`).toBeNull();
  return castSpell(s.state, s.b, action);
}

/** The refusal of a cast (null: allowed, nothing cast); a refused cast leaves the state unchanged. */
function refused(s: Setup, spell: string, target: Hex | null, to?: Hex): string | null {
  const action = castAction(spell, target, to) as Extract<BattleAction, { type: "cast" }>;
  const reason = castRefusal(s.state, s.b, action);
  if (reason !== null) {
    const before = JSON.stringify(s.state);
    expect(castSpell(s.state, s.b, action)).toEqual([]);
    expect(JSON.stringify(s.state)).toBe(before);
  }
  return reason;
}

/** Ends the battle for side 0: the hero's magic arrow kills the last enemy unit (one creature at 1 health). */
function endBattle(s: Setup, foe: BattleUnit): void {
  foe.count = 1;
  foe.hp = 1;
  resetCasts(s.b);
  if (!s.hero.spells.includes("magicArrow")) s.hero.spells.push("magicArrow");
  applyAction(s.state, s.b, { type: "cast", spell: "magicArrow", target: at(foe) });
  expect(s.b.winner).toBe(0);
}

const maxHp = (s: Setup, u: BattleUnit) => total(unitBonuses(s.state, s.b, u.id), "hp");
const health = (s: Setup, u: BattleUnit) => (u.count > 0 ? (u.count - 1) * maxHp(s, u) + u.hp : 0);
const stat = (s: Setup, u: BattleUnit, type: Parameters<typeof total>[1], subtype?: string) => total(unitBonuses(s.state, s.b, u.id), type, subtype);
const effectOf = (u: BattleUnit, spell: string) =>
  u.effects.find((e) => e.source.kind === "spell" && (e.source.id === spell || e.source.id.startsWith(`${spell}:`)));
const roundsOf = (u: BattleUnit, spell: string) => {
  const e = effectOf(u, spell);
  return e?.duration.kind === "rounds" ? e.duration.rounds : e?.duration.kind;
};
const at = (u: BattleUnit): Hex => ({ x: u.x, y: u.y });
const ofType = <K extends BattleEvent["type"]>(events: BattleEvent[], type: K) =>
  events.filter((e): e is Extract<BattleEvent, { type: K }> => e.type === type);

/** The school a test casts the spell with (the first of its schools). */
const schoolOf = (spell: string): School => (SPELLS as Record<string, SpellDef>)[spell].schools[0];

// ---------------------------------------------------------------------------
// Spell table

const covered = new Set<string>();

/** Registers one case per school level of `spell`, `run` getting the level and its expected value. */
function spellCases<T>(spell: string, expected: Four<T>, run: (level: Level, want: T) => void): void {
  covered.add(spell);
  for (const level of LEVELS) it(`${spell} at ${LEVEL_NAMES[level]}`, () => run(level, expected[level]));
}

/** Own units A (active) and B, enemy units E and F, of the given creatures. */
function field(spell: string, level: Level, own: string, foe: string, extra: { power?: number; count?: number } = {}): Setup & { A: BattleUnit; B: BattleUnit; E: BattleUnit; F: BattleUnit } {
  const n = extra.count ?? 1;
  const s = setup([unit(0, own, n, 2, 5), unit(0, own, n, 2, 3), unit(1, foe, n, 12, 5), unit(1, foe, n, 12, 3)], {
    spells: [spell],
    level,
    school: schoolOf(spell),
    power: extra.power,
  });
  const [A, B, E, F] = s.b.units;
  return { ...s, A, B, E, F };
}

/** Damage to one enemy unit standing where `target` aims (or no target). */
function damageCase(spell: string, values: Four<number>, target: (E: BattleUnit) => Hex | null, foe: () => string = () => creature("tFoe", [], BIG)): void {
  spellCases(spell, values, (level, want) => {
    const s = field(spell, level, creature("tOwn", [], BIG), foe());
    const before = health(s, s.E);
    cast(s, spell, target(s.E));
    expect(before - health(s, s.E)).toBe(want);
  });
}

/** A bonus spell: the total of `type` (`subtype`) on the target changes by the value for 5 rounds; at expert on every unit of the side. */
function bonusCase(
  spell: string,
  type: Parameters<typeof total>[1],
  values: Four<number>,
  opts: { subtype?: string; side: "ally" | "enemy"; massAtExpert: boolean; rounds?: number | "untilEndOfBattle"; abilities?: AbilitySpec[]; stats?: Partial<CreatureDef> },
): void {
  spellCases(spell, values, (level, want) => {
    const c = creature("tUnit", opts.abilities ?? [], opts.stats);
    const s = field(spell, level, c, c);
    const [targets, others] = opts.side === "ally" ? [[s.A, s.B], [s.E, s.F]] : [[s.E, s.F], [s.A, s.B]];
    const before = [...targets, ...others].map((u) => stat(s, u, type, opts.subtype));
    const mass = opts.massAtExpert && level === 3;
    const events = cast(s, spell, mass ? null : at(targets[0]));
    const after = [...targets, ...others].map((u) => stat(s, u, type, opts.subtype));
    const delta = after.map((v, i) => v - before[i]);
    expect(delta).toEqual(mass ? [want, want, 0, 0] : [want, 0, 0, 0]);
    expect(roundsOf(targets[0], spell)).toBe(opts.rounds ?? 5);
    expect(ofType(events, "effectApplied")[0]).toMatchObject({ unitId: targets[0].id, bonusType: type });
  });
}

describe("spell table", () => {
  // --- the spell of all schools
  // brief: docs/mechanics/battle-spells.md#magicarrow-at-power-5
  damageCase("magicArrow", [60, 60, 70, 80], at);

  // --- air
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("haste", "speed", [3, 3, 5, 5], { side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("disruptingRay", "defense", [-3, -3, -4, -5], { side: "enemy", massAtExpert: false, rounds: "untilEndOfBattle" });
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("fortune", "luck", [1, 1, 2, 2], { side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-air.md#tests
  damageCase("lightningBolt", [135, 135, 145, 175], at);
  // brief: docs/mechanics/battle-spells-air.md#tests — ranged attack only, every own shooter at expert
  bonusCase("precision", "rangedAttack", [3, 3, 6, 6], { side: "ally", massAtExpert: true, abilities: [{ id: "shooter" }], stats: { shots: 10 } });
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("protectionFromAir", "spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "air", side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("airShield", "strikeDamageReductionPercent", [25, 25, 50, 50], { subtype: "ranged", side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-air.md#tests — every undead stack, both sides
  damageCase("destroyUndead", [60, 60, 70, 100], () => null, () => creature("tBones", [{ id: "undead" }], BIG));
  // brief: docs/mechanics/battle-spells-air.md#tests — thresholds 135 / 135 / 145 / 175 (10 health per creature), 5 rounds
  spellCases("hypnotize", [135, 135, 145, 175], (level, threshold) => {
    const take = (count: number) => {
      const s = field("hypnotize", level, creature("tOwn"), creature("tTen", [], { hp: 10 }), { count });
      return { s, reason: refused(s, "hypnotize", at(s.E)) };
    };
    const under = Math.floor((threshold - 1) / 10);
    expect(take(under + 1).reason).toBe("illegal");
    const { s } = take(under);
    cast(s, "hypnotize", at(s.E));
    expect(s.E.side).toBe(0);
    expect(roundsOf(s.E, "hypnotize")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-air.md#tests — 4 stacks at none and basic, 5 at advanced and expert, halved per jump
  spellCases(
    "chainLightning",
    [
      [225, 112, 56, 28],
      [225, 112, 56, 28],
      [250, 125, 62, 31, 15],
      [300, 150, 75, 37, 18],
    ],
    (level, want) => {
      const foe = creature("tFoe", [], BIG);
      const s = setup(
        [unit(0, creature("tOwn", [], BIG), 1, 0, 5), ...[1, 3, 5, 7, 9].map((y) => unit(1, foe, 1, 12, y))],
        { spells: ["chainLightning"], level, school: "air" },
      );
      const before = new Map(s.b.units.map((u) => [u.id, health(s, u)]));
      const events = cast(s, "chainLightning", { x: 12, y: 5 });
      const hit = ofType(events, "spellCast")[0].affected;
      expect(hit.map((id) => before.get(id)! - health(s, s.b.units.find((u) => u.id === id)!))).toEqual(want);
    },
  );
  // brief: docs/mechanics/battle-spells-air.md#tests — +1 / +1 / +2 / +2 retaliations per round
  spellCases("counterstrike", [2, 2, 3, 3], (level, retaliations) => {
    const s = field("counterstrike", level, creature("tOwn"), creature("tFoe"));
    cast(s, "counterstrike", level === 3 ? null : at(s.A));
    startRound(s.state, s.b, []);
    expect(s.A.retaliationsLeft).toBe(retaliations);
    expect(s.B.retaliationsLeft).toBe(level === 3 ? retaliations : 1);
    expect(roundsOf(s.A, "counterstrike")).toBe(4);
  });
  // brief: docs/mechanics/battle-spells-air.md#tests
  bonusCase("magicMirror", "spellReflectChance", [20, 20, 30, 40], { side: "ally", massAtExpert: false });
  summonCase("summonAirSpirit", "airSpirit");

  // --- fire
  // brief: docs/mechanics/battle-spells-fire.md#tests
  bonusCase("bloodlust", "meleeAttack", [3, 3, 6, 6], { side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-fire.md#tests — a 2–8 creature rolls 2 / 2 / 1 / 1 (attack equal to defense, one creature)
  spellCases("curse", [2, 2, 1, 1], (level, roll) => {
    const s = field("curse", level, creature("tOwn"), creature("tRoller", [], { minDamage: 2, maxDamage: 8 }));
    cast(s, "curse", level === 3 ? null : at(s.E));
    expect(damageRange(s.state, s.b, s.E, s.A, false)).toEqual([roll, roll]);
    if (level === 3) expect(damageRange(s.state, s.b, s.F, s.A, false)).toEqual([roll, roll]);
    expect(roundsOf(s.E, "curse")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-fire.md#tests
  bonusCase("protectionFromFire", "spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "fire", side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-fire.md#tests — 5 rounds; the freeing blow is retaliated at 50 / 50 / 25 / 0 %
  spellCases("blind", [50, 50, 25, 0], (level, percent) => {
    const s = field("blind", level, creature("tOwn"), creature("tFoe"));
    cast(s, "blind", at(s.E));
    const held = s.E.effects.find((e) => e.type === "control");
    expect(held).toMatchObject({ subtype: "blind", value: percent, duration: { kind: "rounds", rounds: 5 } });
  });
  obstacleCase("fireWall", [[2, 60], [2, 60], [3, 70], [3, 100]], 2, false);
  // brief: docs/mechanics/battle-spells-fire.md#tests — every stack within 1 hex (7 hexes)
  damageCase("fireball", [65, 65, 80, 110], at);
  obstacleCase("landMine", [[4, 75], [4, 75], [6, 100], [8, 150]], null, true);
  // brief: docs/mechanics/battle-spells-fire.md#tests
  bonusCase("misfortune", "luck", [-1, -1, -2, -2], { side: "enemy", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-fire.md#tests — every stack, both sides
  damageCase("armageddon", [280, 280, 310, 370], () => null);
  // brief: docs/mechanics/battle-spells-fire.md#tests — the units on 1 / 1 / 7 / 19 hexes
  spellCases("berserk", [1, 1, 7, 19], (level, hexes) => {
    const foe = creature("tFoe");
    const s = setup([unit(0, creature("tOwn"), 1, 0, 0), unit(1, foe, 1, 8, 5), unit(1, foe, 1, 9, 5), unit(1, foe, 1, 10, 5), unit(1, foe, 1, 11, 5)], {
      spells: ["berserk"],
      level,
      school: "fire",
    });
    const radius = (SPELLS.berserk.target.area[level] as { radius: number }).radius;
    expect(hexGeometry(s.b).hexesInRadius({ x: 8, y: 5 }, radius)).toHaveLength(hexes);
    const events = cast(s, "berserk", { x: 8, y: 5 });
    // The units at hex distance 0, 1 and 2 from the target.
    expect(ofType(events, "spellCast")[0].affected).toEqual([2, 3, 4].slice(0, radius + 1));
  });
  // brief: docs/mechanics/battle-spells-fire.md#tests — melee damage taken 100 → the attacker takes 20 / 20 / 25 / 30; 3 → 0
  spellCases("fireShield", [20, 20, 25, 30], (level, reflected) => {
    const s = setup(
      [unit(0, creature("tOwn"), 10, 6, 5), unit(1, creature("tHitter", [{ id: "noRetaliation" }], BIG), 5, 7, 5)],
      { spells: ["fireShield"], level, school: "fire" },
    );
    const [A, E] = s.b.units;
    cast(s, "fireShield", at(A));
    expect(roundsOf(A, "fireShield")).toBe(5);
    applyAction(s.state, s.b, { type: "wait" });
    const before = health(s, E);
    applyAction(s.state, s.b, { type: "attack", targetId: A.id, from: at(E) });
    expect(before - health(s, E)).toBe(reflected);
  });
  // brief: docs/mechanics/battle-spells-fire.md#tests — defense 10 → attack +10 / +10 / +15 / +20, defense 0, 1 round
  spellCases("frenzy", [10, 10, 15, 20], (level, raised) => {
    const s = field("frenzy", level, creature("tOwn"), creature("tFoe"));
    cast(s, "frenzy", at(s.A));
    // One creature of damage 20, attack 10 + raised against defense 10: +5 % per point.
    expect(damageRange(s.state, s.b, s.A, s.E, false)[0]).toBe(Math.floor((20 * (100 + 5 * raised)) / 100));
    // Its defense counts as 0: the enemy's attack 10 is 10 points above it.
    expect(damageRange(s.state, s.b, s.E, s.A, false)[0]).toBe(30);
    expect(roundsOf(s.A, "frenzy")).toBe(1);
  });
  // brief: docs/mechanics/battle-spells-fire.md#tests
  damageCase("fireBlast", [70, 70, 90, 130], at);
  // brief: docs/mechanics/battle-spells-fire.md#tests — attack +8 against class 1 / 1 / 2 / 3 (attackAgainstClass[1] / [1] / [2] / [3]), 5 rounds
  spellCases("slayer", ["1", "1", "2", "3"], (level, cls) => {
    const s = field("slayer", level, creature("tOwn"), creature("tFoe"));
    cast(s, "slayer", at(s.A));
    expect(stat(s, s.A, "attackAgainstClass", cls)).toBe(8);
    expect(stat(s, s.B, "attackAgainstClass", cls)).toBe(0);
    expect(roundsOf(s.A, "slayer")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-fire.md#tests — 10 victims of health 10 → 180 / 180 / 210 / 250 health restored, for good
  spellCases("sacrifice", [180, 180, 210, 250], (level, hp) => {
    const victim = creature("tVictim", [], { hp: 10 });
    const s = setup([unit(0, creature("tOwn"), 1, 2, 7), unit(0, victim, 10, 2, 5), unit(0, victim, 40, 2, 3), unit(1, creature("tFoe"), 1, 12, 5)], {
      spells: ["sacrifice"],
      level,
      school: "fire",
    });
    const [, V, D] = s.b.units;
    D.count = 0;
    D.hp = 0;
    const events = cast(s, "sacrifice", at(V), at(D));
    expect(V.count).toBe(0);
    expect(D.count).toBe(hp / 10);
    expect(ofType(events, "unitHealed")[0].hp).toBe(hp);
    expect(D.lowestCount).toBeUndefined();
  });
  summonCase("summonFireSpirit", "fireSpirit");

  // --- earth
  // brief: docs/mechanics/battle-spells-earth.md#tests — a speed-7 stack moves 5 / 5 / 3 / 3
  spellCases("slow", [5, 5, 3, 3], (level, speed) => {
    const s = field("slow", level, creature("tOwn"), creature("tSeven", [], { speed: 7 }));
    cast(s, "slow", level === 3 ? null : at(s.E));
    expect(stat(s, s.E, "speed")).toBe(speed);
    expect(stat(s, s.F, "speed")).toBe(level === 3 ? speed : 7);
    expect(roundsOf(s.E, "slow")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-earth.md#tests
  bonusCase("stoneSkin", "defense", [3, 3, 6, 6], { side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-earth.md#tests — a melee strike of 100 deals 85 / 85 / 70 / 70; a shot of 100 deals 100
  spellCases("shield", [85, 85, 70, 70], (level, melee) => {
    const s = field("shield", level, creature("tOwn"), creature("tFive", [{ id: "shooter" }, { id: "noMeleePenalty" }], { shots: 10 }), { count: 5 });
    // Within the distance of a full shot.
    s.E.x = s.A.x + LONG_SHOT_DISTANCE;
    cast(s, "shield", level === 3 ? null : at(s.A));
    expect(damageRange(s.state, s.b, s.E, s.A, false)[0]).toBe(melee);
    expect(damageRange(s.state, s.b, s.E, s.A, true)[0]).toBe(100);
    expect(roundsOf(s.A, "shield")).toBe(5);
  });
  obstacleCase("quicksand", [[4, 0], [4, 0], [6, 0], [8, 0]], null, true);
  // brief: docs/mechanics/battle-spells-earth.md#tests — every stack that is not undead, both sides
  damageCase("deathRipple", [35, 35, 45, 55], () => null);
  // brief: docs/mechanics/battle-spells-earth.md#tests — health restored to an own undead stack, for good
  raiseCase("animateDead", [280, 280, 310, 410], [true, true, true, true], [{ id: "undead" }]);
  // brief: docs/mechanics/battle-spells-earth.md#tests — immune to spell levels 1–3 / 1–3 / 1–4 / 1–5, 5 rounds
  bonusCase("antiMagic", "spellLevelImmunity", [3, 3, 4, 5], { side: "ally", massAtExpert: false });
  obstacleCase("forceField", [[2, 0], [2, 0], [3, 0], [3, 0]], 2, false);
  // brief: docs/mechanics/battle-spells-earth.md#tests
  bonusCase("protectionFromEarth", "spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "earth", side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-earth.md#tests — every stack on the 7 hexes
  damageCase("meteorShower", [150, 150, 175, 225], at);
  // brief: docs/mechanics/battle-spells-earth.md#tests — for this battle at none and basic, permanent at advanced and expert
  raiseCase("resurrection", [290, 290, 330, 410], [false, false, true, true], []);
  // brief: docs/mechanics/battle-spells-earth.md#tests
  bonusCase("sorrow", "morale", [-1, -1, -2, -2], { side: "enemy", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-earth.md#tests
  damageCase("implosion", [475, 475, 575, 675], at);
  summonCase("summonEarthSpirit", "earthSpirit");

  // --- water
  // brief: docs/mechanics/battle-spells-water.md#tests — a 2–8 creature rolls 8 / 8 / 9 / 9
  spellCases("bless", [8, 8, 9, 9], (level, roll) => {
    const s = field("bless", level, creature("tRoller", [], { minDamage: 2, maxDamage: 8 }), creature("tFoe"));
    cast(s, "bless", level === 3 ? null : at(s.A));
    expect(damageRange(s.state, s.b, s.A, s.E, false)).toEqual([roll, roll]);
    if (level === 3) expect(damageRange(s.state, s.b, s.B, s.E, false)).toEqual([roll, roll]);
    expect(roundsOf(s.A, "bless")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-water.md#tests — heals 35 / 35 / 45 / 55; negative effects removed
  spellCases("cure", [35, 35, 45, 55], (level, heal) => {
    const s = field("cure", level, creature("tOwn"), creature("tFoe"));
    for (const u of [s.A, s.B]) {
      u.hp = 1;
      u.effects.push({ type: "attack", value: -3, mode: "add", source: { kind: "spell", id: "weakness" }, duration: { kind: "rounds", rounds: 3 } });
    }
    cast(s, "cure", level === 3 ? null : at(s.A));
    expect([s.A.hp, s.B.hp]).toEqual([1 + heal, level === 3 ? 1 + heal : 1]);
    expect(effectOf(s.A, "weakness")).toBeUndefined();
  });
  // brief: docs/mechanics/battle-spells-water.md#tests — own stack only at none and basic; either side at advanced; every unit and every spell obstacle at expert
  spellCases("dispel", ["own", "own", "any", "all"] as const, (level, reach) => {
    const s = field("dispel", level, creature("tOwn"), creature("tFoe"));
    const haste = { type: "speed" as const, value: 3, mode: "add" as const, source: { kind: "spell" as const, id: "haste" }, duration: { kind: "rounds" as const, rounds: 3 } };
    for (const u of [s.A, s.E]) u.effects.push({ ...haste });
    s.b.spellObstacles.push({ hex: 7 + 8 * s.b.width, obstacle: "fire", side: 1, roundsLeft: 2, spell: "fireWall", damage: 60, revealed: true });
    if (reach === "all") {
      const events = cast(s, "dispel", null);
      expect([s.A.effects, s.E.effects, s.b.spellObstacles]).toEqual([[], [], []]);
      expect(ofType(events, "hexObstacleRemoved")).toHaveLength(1);
      return;
    }
    if (reach === "own") expect(refused(s, "dispel", at(s.E))).toBe("illegal");
    else cast(s, "dispel", at(s.E));
    resetCasts(s.b);
    cast(s, "dispel", at(s.A));
    expect(s.A.effects).toEqual([]);
    expect(s.E.effects).toHaveLength(reach === "own" ? 1 : 0);
    expect(s.b.spellObstacles).toHaveLength(1);
  });
  // brief: docs/mechanics/battle-spells-water.md#tests
  bonusCase("protectionFromWater", "spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "water", side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-water.md#tests
  damageCase("iceBolt", [110, 110, 120, 150], at);
  // brief: docs/mechanics/battle-spells-water.md#tests — natural / natural / natural and fire / every kind
  spellCases("removeObstacle", [["natural"], ["natural"], ["natural", "fire"], ["natural", "fire", "force"]], (level, kinds) => {
    const s = field("removeObstacle", level, creature("tOwn"), creature("tFoe"));
    const w = s.b.width;
    s.b.obstacles = [6 + 5 * w];
    s.b.spellObstacles = [
      { hex: 7 + 5 * w, obstacle: "fire", side: 1, roundsLeft: 2, spell: "fireWall", damage: 60, revealed: true },
      { hex: 8 + 5 * w, obstacle: "force", side: 1, roundsLeft: 2, spell: "forceField", damage: 0, revealed: true },
    ];
    const hexes: Record<string, Hex> = { natural: { x: 6, y: 5 }, fire: { x: 7, y: 5 }, force: { x: 8, y: 5 } };
    for (const kind of ["natural", "fire", "force"]) {
      resetCasts(s.b);
      if (kinds.includes(kind)) {
        const events = cast(s, "removeObstacle", hexes[kind]);
        expect(ofType(events, "hexObstacleRemoved")[0]).toMatchObject({ hex: hexes[kind].x + 5 * w, obstacle: kind });
      } else expect(refused(s, "removeObstacle", hexes[kind])).toBe("illegal");
    }
  });
  // brief: docs/mechanics/battle-spells-water.md#tests
  bonusCase("weakness", "attack", [-3, -3, -6, -6], { side: "enemy", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-water.md#tests — a shot of 100 deals 50 at none and basic, no shot at advanced and expert (every enemy shooter); melee 100 → 50
  spellCases("forgetfulness", [50, 50, 0, 0], (level, shot) => {
    const archer = creature("tArcher", [{ id: "shooter" }, { id: "noMeleePenalty" }], { shots: 10 });
    const s = field("forgetfulness", level, creature("tOwn"), archer, { count: 5 });
    s.E.x = s.A.x + LONG_SHOT_DISTANCE;
    cast(s, "forgetfulness", level >= 2 ? null : at(s.E));
    if (shot > 0) expect(damageRange(s.state, s.b, s.E, s.A, true)[0]).toBe(shot);
    else expect(s.b.units.filter((u) => u.side === 1).every((u) => u.effects.some((e) => e.type === "control" && e.value === 0))).toBe(true);
    expect(damageRange(s.state, s.b, s.E, s.A, false)[0]).toBe(50);
    expect(roundsOf(s.E, "forgetfulness")).toBe(5);
  });
  // brief: docs/mechanics/battle-spells-water.md#tests — the 6 hexes round the target; none on the target hex
  damageCase("frostRing", [65, 65, 80, 110], (E) => ({ x: E.x - 1, y: E.y }));
  // brief: docs/mechanics/battle-spells-water.md#tests
  bonusCase("mirth", "morale", [1, 1, 2, 2], { side: "ally", massAtExpert: true });
  // brief: docs/mechanics/battle-spells-water.md#tests — costs 15 / 12 / 6 / 3; the own stack stands on the chosen free hex
  spellCases("teleport", [15, 12, 6, 3], (level, cost) => {
    const s = field("teleport", level, creature("tOwn"), creature("tFoe"));
    expect(manaCost(s.state, s.hero.id, "teleport")).toBe(cost);
    expect(refused(s, "teleport", at(s.A), at(s.E))).toBe("illegal");
    cast(s, "teleport", at(s.A), { x: 10, y: 9 });
    expect(at(s.A)).toEqual({ x: 10, y: 9 });
    expect(s.hero.mana).toBe(999 - cost);
  });
  // brief: docs/mechanics/battle-spells-water.md#tests — a copy of an own stack of tier up to 5 / 5 / 6 / 7 for 5 rounds
  spellCases("clone", [5, 5, 6, 7], (level, maxTier) => {
    const s = setup([unit(0, creature("tTop", [], { tier: maxTier as CreatureDef["tier"] }), 4, 2, 5), unit(0, creature("tOver", [], { tier: Math.min(7, maxTier + 1) as CreatureDef["tier"] }), 4, 2, 3), unit(1, creature("tFoe"), 1, 12, 5)], {
      spells: ["clone"],
      level,
      school: "water",
    });
    const [A, O] = s.b.units;
    if (maxTier < 7) expect(refused(s, "clone", at(O))).toBe("illegal");
    const events = cast(s, "clone", at(A));
    const copy = s.b.units.find((u) => u.id === ofType(events, "unitSummoned")[0].unitId)!;
    expect(copy).toMatchObject({ creature: A.creature, count: 4, cloneOf: A.id, summoned: true });
    expect(copy.effects[0].duration).toEqual({ kind: "rounds", rounds: 5 });
  });
  // brief: docs/mechanics/battle-spells-water.md#tests — attack, defense and speed +2 / +2 / +4 / +4
  spellCases("prayer", [2, 2, 4, 4], (level, v) => {
    const s = field("prayer", level, creature("tOwn"), creature("tFoe"));
    cast(s, "prayer", level === 3 ? null : at(s.A));
    expect([stat(s, s.A, "attack"), stat(s, s.A, "defense"), stat(s, s.A, "speed")]).toEqual([10 + v, 10 + v, 5 + v]);
    expect(stat(s, s.B, "attack")).toBe(level === 3 ? 10 + v : 10);
    expect(roundsOf(s.A, "prayer")).toBe(5);
  });
  summonCase("summonWaterSpirit", "waterSpirit");

  // brief: docs/mechanics/battle-spells-earth.md#tests — 2 / 2 / 3 / 4 intact wall parts lose 1 point each
  spellCases("earthquake", [2, 2, 3, 4], (level, parts) => {
    const s = field("earthquake", level, creature("tOwn"), creature("tFoe"));
    // A citadel's siege: four segments and the gate of 2 points, the keep of 2 (docs/mechanics/siege.md#tests).
    s.b.siege = buildSiege(SIEGE_LAYOUTS.standard, 2);
    const before = siegeParts(s.b);
    cast(s, "earthquake", null);
    const after = siegeParts(s.b);
    const lost = Object.keys(before).map((id) => before[id] - after[id]);
    expect(lost.filter((x) => x === 1)).toHaveLength(parts);
    expect(lost.every((x) => x === 0 || x === 1)).toBe(true);
  });

  it("earthquake: fewer intact parts than its count are each hit once; refused with no segment standing or no siege", () => {
    // brief: docs/mechanics/battle-spells-earth.md#tests — expert on a wall with 3 intact parts hits all 3, 1 point each
    const s = field("earthquake", 3, creature("tOwn"), creature("tFoe"));
    s.b.siege = buildSiege(SIEGE_LAYOUTS.standard, 1);
    const siege = s.b.siege;
    siege.walls[0].hp = 0;
    siege.walls[1].hp = 0;
    siege.walls[2].hp = 1;
    // Standing: lowerMiddle (1), lower (2), the gate (2); no tower at fort level 1.
    cast(s, "earthquake", null);
    expect([siege.walls.map((w) => w.hp), siege.gate.hp]).toEqual([[0, 0, 0, 1], 1]);
    // No segment standing (the gate still does): refused, nothing changes.
    siege.walls[3].hp = 0;
    s.b.sides[0].castThisRound = false;
    expect(refused(s, "earthquake", null)).toBe("illegal");
    // No siege at all.
    s.b.siege = null;
    expect(refused(s, "earthquake", null)).toBe("illegal");
  });

  it("covers every battle spell but the deferred ones", () => {
    const battle = Object.entries(SPELLS as Record<string, SpellDef>).filter(([, d]) => d.kind === "battle");
    expect(DEFERRED_SPELLS).toEqual([]);
    expect([...covered].sort()).toEqual(battle.map(([id]) => id).filter((id) => !DEFERRED_SPELLS.includes(id)).sort());
  });
});

/** The hit points of every siege part by id (walls, "gate", towers). */
function siegeParts(b: BattleState): Record<string, number> {
  const siege = b.siege!;
  return Object.fromEntries([...siege.walls.map((w) => [w.id, w.hp]), ["gate", siege.gate.hp], ...siege.towers.map((t) => [t.id, t.hp])]);
}

/** A summon spell: one stack of `creature` of 10 / 10 / 15 / 20 at power 5. */
function summonCase(spell: string, kind: string): void {
  // brief: docs/mechanics/battle-spells-air.md#tests, battle-spells-fire.md#tests, battle-spells-earth.md#tests, battle-spells-water.md#tests — 2 / 2 / 3 / 4 per point of power
  spellCases(spell, [10, 10, 15, 20], (level, count) => {
    const s = field(spell, level, creature("tOwn"), creature("tFoe"));
    const events = cast(s, spell, null);
    const summoned = s.b.units.filter((u) => u.summoned);
    expect(summoned).toHaveLength(1);
    expect(summoned[0]).toMatchObject({ creature: kind, count, side: 0, x: CREATURES[kind].size === 2 ? 1 : 0 });
    expect(ofType(events, "unitSummoned")).toEqual([{ type: "unitSummoned", unitId: summoned[0].id }]);
  });
}

/**
 * An obstacle spell: `hexes` obstacles, each with its damage per entry, for `rounds` rounds (null: no limit),
 * each naming the spell that made it; a `hidden` kind starts unrevealed (the enemy does not see it), the
 * others are shown to both sides from the start.
 */
function obstacleCase(spell: string, rows: Four<[number, number]>, rounds: number | null, hidden: boolean): void {
  // brief: docs/mechanics/battle-spells-fire.md#tests, battle-spells-earth.md#tests — hexes, damage at power 5, rounds
  // brief: docs/mechanics/battle-spells.md#obstacles (mines invisible to the enemy), battle-spells-earth.md#quicksand (the enemy does not see an unrevealed pit)
  spellCases(spell, rows, (level, [hexes, damage]) => {
    const s = field(spell, level, creature("tOwn"), creature("tFoe"));
    const line = (SPELLS as Record<string, SpellDef>)[spell].target.area[level] === "hex";
    const events = cast(s, spell, line ? { x: 7, y: 2 } : null);
    expect(s.b.spellObstacles).toHaveLength(hexes);
    expect(s.b.spellObstacles.every((o) => o.damage === damage && o.roundsLeft === rounds && o.side === 0)).toBe(true);
    expect(s.b.spellObstacles.map((o) => [o.spell, o.revealed])).toEqual(Array.from({ length: hexes }, () => [spell, !hidden]));
    if (line) expect(s.b.spellObstacles.map((o) => o.hex)).toEqual(Array.from({ length: hexes }, (_, i) => 7 + (2 + i) * s.b.width));
    expect(ofType(events, "hexObstacleCreated")).toHaveLength(hexes);
  });
}

/** A raising spell: health restored to a stack of health 10 down to one creature; `permanent` per level. */
function raiseCase(spell: string, values: Four<number>, permanent: Four<boolean>, abilities: AbilitySpec[]): void {
  spellCases(spell, values, (level, hp) => {
    const kind = creature("tTen", abilities, { hp: 10 });
    const s = setup([unit(0, creature("tOwn"), 1, 2, 7), unit(0, kind, 100, 2, 5), unit(1, creature("tFoe"), 1, 12, 5)], {
      spells: [spell],
      level,
      school: "earth",
    });
    const D = s.b.units[1];
    D.count = 1;
    const events = cast(s, spell, at(D));
    expect(ofType(events, "unitHealed")[0].hp).toBe(hp);
    expect(D.count).toBe(1 + hp / 10);
    expect(ofType(events, "unitResurrected")[0]).toEqual({ type: "unitResurrected", unitId: D.id, count: hp / 10 });
    expect(D.lowestCount).toBe(permanent[level] ? undefined : 1);
  });
}

// ---------------------------------------------------------------------------
// Rules

describe("rules", () => {
  const foeAt = (extra: AbilitySpec[] = []) => creature("tFoe", extra, BIG);

  it("immunity: the immune unit is neither a target nor affected by an area cast; a higher level reaches it", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — maxLevel 3 blocks fireball (level 3), not armageddon (level 4)
    const ward = creature("tWard", [{ id: "spellImmunity", params: { maxLevel: 3 } }], BIG);
    const s = setup([unit(0, creature("tOwn", [], BIG), 1, 2, 5), unit(1, ward, 1, 12, 5), unit(1, foeAt(), 1, 12, 6)], { spells: ["fireball", "armageddon", "magicArrow"] });
    const [, W, E] = s.b.units;
    expect(refused(s, "magicArrow", at(W))).toBe("illegal");
    const events = cast(s, "fireball", at(W));
    expect(ofType(events, "spellCast")[0].affected).toEqual([E.id]);
    expect(health(s, W)).toBe(10000);
    resetCasts(s.b);
    cast(s, "armageddon", null);
    expect(health(s, W)).toBe(10000 - 280);
  });

  it("resistance: a forced roll below the chance resists, at the chance it applies; own units are never rolled", () => {
    const resistant = creature("tResist", [{ id: "magicResistance", params: { percent: 20 } }], BIG);
    const run = (rng: number) => {
      const s = setup([unit(0, creature("tWall", [{ id: "magicResistance", params: { percent: 100 } }], BIG), 1, 2, 5), unit(1, resistant, 1, 12, 5)], { spells: ["lightningBolt", "armageddon"], rngState: rng });
      return s;
    };
    // brief: docs/mechanics/battle-spells.md#rule-cases — resistance 20: a roll of 19 resists, a roll of 20 does not
    const low = run(rngStateFor((r) => r < 0.2));
    const events = cast(low, "lightningBolt", at(low.b.units[1]));
    expect(ofType(events, "spellResisted")).toEqual([{ type: "spellResisted", unitId: 2 }]);
    expect(health(low, low.b.units[1])).toBe(10000);
    const high = run(rngStateFor((r) => r >= 0.2));
    cast(high, "lightningBolt", at(high.b.units[1]));
    expect(health(high, high.b.units[1])).toBe(10000 - 135);
    // An own unit with resistance 100 takes its own side's armageddon.
    const own = run(rngStateFor((r) => r >= 0.2));
    cast(own, "armageddon", null);
    expect(health(own, own.b.units[0])).toBe(10000 - 280);
  });

  it("a resisting stack in a chain takes nothing and the chain goes on", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — the second target resists, the third is still hit
    const foe = foeAt();
    const resistant = creature("tResist", [{ id: "magicResistance", params: { percent: 100 } }], BIG);
    const s = setup([unit(0, creature("tOwn", [], BIG), 1, 0, 5), unit(1, foe, 1, 12, 5), unit(1, resistant, 1, 12, 7), unit(1, foe, 1, 12, 9)], { spells: ["chainLightning"] });
    const events = cast(s, "chainLightning", { x: 12, y: 5 });
    // The fourth jump finds the own unit (a chain takes either side) and is not rolled for resistance.
    expect(ofType(events, "spellCast")[0].affected).toEqual([2, 3, 4, 1]);
    expect(ofType(events, "spellResisted")).toEqual([{ type: "spellResisted", unitId: 3 }]);
    expect(s.b.units.map((u) => 10000 - health(s, u))).toEqual([28, 225, 0, 56]);
  });

  it("mind spells do not take undead or mind-immune units; haste does", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — blind, berserk, hypnotize, frenzy refused on mindImmunity and undead; haste accepted
    for (const abilities of [[{ id: "undead" }], [{ id: "mindImmunity" }]] as AbilitySpec[][]) {
      const kind = creature("tMindless", abilities);
      const s = setup([unit(0, kind, 1, 2, 5), unit(1, kind, 1, 12, 5)], { spells: ["blind", "berserk", "hypnotize", "frenzy", "haste"] });
      const [A, E] = s.b.units;
      expect(refused(s, "blind", at(E))).toBe("illegal");
      expect(refused(s, "hypnotize", at(E))).toBe("illegal");
      expect(refused(s, "frenzy", at(A))).toBe("illegal");
      const events = cast(s, "berserk", at(E));
      expect(ofType(events, "spellCast")[0].affected).toEqual([]);
      resetCasts(s.b);
      cast(s, "haste", at(A));
      expect(stat(s, A, "speed")).toBe(8);
      delete creatureTable.tMindless;
    }
  });

  it("one hero cast per round: a second cast is refused until the next round; the cast keeps the turn", () => {
    const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(0, creature("tOwn"), 1, 2, 3), unit(1, foeAt(), 1, 12, 5)], { spells: ["magicArrow"] });
    const E = s.b.units[2];
    const action: BattleAction = { type: "cast", spell: "magicArrow", target: at(E) };
    applyAction(s.state, s.b, action);
    // brief: docs/mechanics/battle-spells.md#rule-cases — the same unit is still the active unit
    expect(s.b.activeId).toBe(1);
    expect(s.b.sides.map((x) => x.castThisRound)).toEqual([true, false]);
    // brief: docs/mechanics/battle-spells.md#rule-cases — a second cast in round 1 is refused, state unchanged
    const before = JSON.stringify(s.state);
    expect(isLegal(s.state, s.b, action)).toBe(false);
    expect(applyAction(s.state, s.b, action)).toEqual([]);
    expect(JSON.stringify(s.state)).toBe(before);
    startRound(s.state, s.b, []);
    expect(s.b.sides.map((x) => x.castThisRound)).toEqual([false, false]);
    expect(isLegal(s.state, s.b, action)).toBe(true);
  });

  it("mass at expert: expert haste gives +5 speed to every own unit that is not immune and to no enemy", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — expert haste
    const s = setup(
      [unit(0, creature("tOwn"), 1, 2, 5), unit(0, creature("tOwn2"), 1, 2, 3), unit(0, creature("tWard", [{ id: "spellImmunity", params: { maxLevel: 5 } }]), 1, 2, 7), unit(1, foeAt(), 1, 12, 5)],
      { spells: ["haste"], level: 3, school: "air" },
    );
    const events = cast(s, "haste", null);
    expect(ofType(events, "spellCast")[0].affected).toEqual([1, 2]);
    expect(s.b.units.map((u) => stat(s, u, "speed"))).toEqual([10, 10, 5, 5]);
  });

  it("area damage hits own units in the area; a two-hex unit is hit once", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — fireball next to an own unit: the same 65 as the enemies; our value: a two-hex unit once
    const big = creature("tBig", [], { ...BIG, size: 2 });
    const s = setup([unit(0, creature("tOwn", [], BIG), 1, 6, 5), unit(1, foeAt(), 1, 8, 5), unit(1, big, 1, 8, 4)], { spells: ["fireball"], school: "fire" });
    const events = cast(s, "fireball", { x: 7, y: 5 });
    expect(ofType(events, "spellCast")[0].affected).toEqual([1, 2, 3]);
    expect(s.b.units.map((u) => 10000 - health(s, u))).toEqual([65, 65, 65]);
  });

  it("vulnerability, spell damage reduction and protection change a bolt's damage", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — basic bolt 135: ×2 = 270; reduction 50 → 67; under basic protection from air → 94
    const bolt = (abilities: AbilitySpec[], prepare: (s: Setup) => void = () => {}) => {
      const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, creature("tTarget", abilities, BIG), 1, 12, 5)], { spells: ["lightningBolt"], level: 1, school: "air" });
      prepare(s);
      cast(s, "lightningBolt", at(s.b.units[1]));
      const dealt = 10000 - health(s, s.b.units[1]);
      delete creatureTable.tTarget;
      return dealt;
    };
    expect(bolt([{ id: "elementVulnerability", params: { spells: ["lightningBolt"], percent: 100 } }])).toBe(270);
    expect(bolt([{ id: "spellDamageReduction", params: { percent: 50 } }])).toBe(67);
    const shielded = (s: Setup) =>
      s.b.units[1].effects.push({ type: "spellSchoolProtectionPercent", subtype: "air", value: 30, mode: "add", source: { kind: "spell", id: "protectionFromAir" }, duration: { kind: "rounds", rounds: 5 } });
    expect(bolt([], shielded)).toBe(94);
  });

  it("Sorcery raises spell damage by 5 / 10 / 15 %; a school orb multiplies with it", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — damage 100 (example: magicArrow at power 9) → 105, 110, 115
    const arrow = (sorcery: 0 | 1 | 2 | 3, orb = 0) => {
      const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["magicArrow"], power: 9 });
      if (sorcery > 0) s.hero.skills = [{ id: "sorcery", level: sorcery as 1 | 2 | 3 }];
      if (orb > 0) s.hero.effects = [{ type: "spellDamagePercent", subtype: "fire", value: orb, mode: "add", source: { kind: "artifact", id: "testOrb" }, duration: { kind: "permanent" } }];
      cast(s, "magicArrow", at(s.b.units[1]));
      return 10000 - health(s, s.b.units[1]);
    };
    expect([arrow(0), arrow(1), arrow(2), arrow(3)]).toEqual([100, 105, 110, 115]);
    // brief: docs/mechanics/battle-spells.md#rule-cases — orb +50 and expert Sorcery: floor(100 × 1.5 × 1.15) = 172
    expect(arrow(3, 50)).toBe(172);
  });

  it("a power-scaled buff lasts power + spellDuration rounds; a fixed duration does not grow", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — spellDuration +2 at power 5: 7 rounds; fireWall still 2
    const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["haste", "fireWall"] });
    s.hero.effects = [{ type: "spellDuration", value: 2, mode: "add", source: { kind: "artifact", id: "testRing" }, duration: { kind: "permanent" } }];
    cast(s, "haste", at(s.b.units[0]));
    expect(roundsOf(s.b.units[0], "haste")).toBe(7);
    resetCasts(s.b);
    cast(s, "fireWall", { x: 7, y: 2 });
    expect(s.b.spellObstacles.map((o) => o.roundsLeft)).toEqual([2, 2]);
  });

  it("stacking: rays add up, a second haste replaces the first, haste removes slow", () => {
    const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["disruptingRay", "haste"], level: 1, school: "air" });
    const [A, E] = s.b.units;
    const again = () => resetCasts(s.b);
    cast(s, "disruptingRay", at(E));
    again();
    cast(s, "disruptingRay", at(E));
    // brief: docs/mechanics/battle-spells-air.md#tests — two basic rays: defense −6
    expect(stat(s, E, "defense")).toBe(10 - 6);
    A.effects.push({ type: "speed", value: -25, mode: "percent", source: { kind: "spell", id: "slow" }, duration: { kind: "rounds", rounds: 5 } });
    again();
    const events = cast(s, "haste", at(A));
    // brief: docs/mechanics/battle-spells.md#rule-cases — haste on a slowed unit removes the slow
    expect(ofType(events, "effectExpired")).toEqual([{ type: "effectExpired", unitId: A.id, spell: "slow" }]);
    again();
    cast(s, "haste", at(A));
    expect(A.effects.filter((e) => e.source.id === "haste")).toHaveLength(1);
    expect(stat(s, A, "speed")).toBe(8);
  });

  it("raising: temporary raises fall back after the battle, permanent ones stay; undead only for animate, living only for resurrection", () => {
    const living = creature("tTwentyNine", [], { hp: 29 });
    const bones = creature("tBones", [{ id: "undead" }], { hp: 20 });
    const statue = creature("tStatue", [{ id: "nonLiving" }], { hp: 20 });
    const s = setup([unit(0, creature("tOwn"), 1, 2, 9), unit(0, living, 10, 2, 5), unit(0, bones, 20, 2, 3), unit(0, statue, 20, 2, 1), unit(1, foeAt(), 1, 12, 5)], {
      spells: ["resurrection", "animateDead"],
      level: 1,
      school: "earth",
    });
    const [, L, U, N, E] = s.b.units;
    for (const u of [L, U, N]) {
      u.count = u === L ? 0 : 6;
      if (u === L) u.hp = 0;
    }
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — undead only for animate, living only for resurrection
    expect(refused(s, "animateDead", at(L))).toBe("illegal");
    expect(refused(s, "resurrection", at(U))).toBe("illegal");
    expect(refused(s, "resurrection", at(N))).toBe("illegal");
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — a basic resurrection (290) brings 10 of health 29 back for the battle
    cast(s, "resurrection", at(L));
    expect(L.count).toBe(10);
    resetCasts(s.b);
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — animate (280) on health 20 that lost 14: 14 back for good
    cast(s, "animateDead", at(U));
    expect(U.count).toBe(20);
    // The battle ends: the temporary raise falls back to its lowest count (0), the permanent one stays.
    endBattle(s, E);
    expect([L.count, U.count]).toEqual([0, 20]);
  });

  it("heal never raises: cure brings the top creature to full and the count stays", () => {
    // brief: docs/mechanics/battle-spells-water.md#rule-cases-of-the-water-school — 10 of health 30, 3 dead, top at 10: cure (35) → top 30, count 7
    const s = setup([unit(0, creature("tThirty", [], { hp: 30 }), 10, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["cure"] });
    const A = s.b.units[0];
    A.count = 7;
    A.hp = 10;
    cast(s, "cure", at(A));
    expect({ count: A.count, top: A.hp }).toEqual({ count: 7, top: 30 });
  });

  it("a force field blocks movement and is gone at the start of the round after its last, with hexObstacleRemoved", () => {
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — cast in round 1: blocks in rounds 1 and 2, gone at the start of round 3
    const s = setup([unit(0, creature("tOwn"), 1, 5, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["forceField"], level: 1, school: "earth" });
    cast(s, "forceField", { x: 6, y: 4 });
    const field = [6 + 4 * s.b.width, 6 + 5 * s.b.width];
    expect(s.b.spellObstacles.map((o) => o.hex)).toEqual(field);
    expect(isLegal(s.state, s.b, { type: "move", to: { x: 6, y: 5 } })).toBe(false);
    expect([...reachable(s.state, s.b, s.b.units[0]).keys()]).not.toContain(field[1]);
    const r2: BattleEvent[] = [];
    startRound(s.state, s.b, r2);
    expect(s.b.spellObstacles).toHaveLength(2);
    expect(ofType(r2, "hexObstacleRemoved")).toEqual([]);
    const r3: BattleEvent[] = [];
    startRound(s.state, s.b, r3);
    expect(s.b.spellObstacles).toEqual([]);
    expect(ofType(r3, "hexObstacleRemoved")).toEqual(field.map((hex) => ({ type: "hexObstacleRemoved", hex, obstacle: "force", side: 0 })));
    expect(isLegal(s.state, s.b, { type: "move", to: { x: 6, y: 5 } })).toBe(true);
  });

  it("a fire wall burns a walker once and lets it through; a mine burns the first enemy and is spent; a pit stops a walker", () => {
    const walker = creature("tWalker", [], { ...BIG, speed: 6 });
    // brief: docs/mechanics/battle-spells.md#rule-cases — an enemy moving through a fire wall takes its damage once and still reaches its hex
    const s = setup([unit(1, walker, 1, 9, 4), unit(0, creature("tOwn"), 1, 0, 0)], { spells: [] });
    const W = s.b.units[0];
    const w = s.b.width;
    s.b.spellObstacles.push({ hex: 7 + 4 * w, obstacle: "fire", side: 0, roundsLeft: 2, spell: "fireWall", damage: 60, revealed: true });
    applyAction(s.state, s.b, { type: "move", to: { x: 5, y: 4 } });
    expect(at(W)).toEqual({ x: 5, y: 4 });
    expect(10000 - health(s, W)).toBe(60);
    // brief: docs/mechanics/battle-spells.md#rule-cases — the first enemy entering a mine takes its damage and the mine disappears
    const m = setup([unit(1, walker, 1, 9, 4), unit(0, creature("tOwn"), 1, 0, 0)], { spells: [] });
    m.b.spellObstacles.push({ hex: 7 + 4 * w, obstacle: "mine", side: 0, roundsLeft: null, spell: "landMine", damage: 75, revealed: false });
    const events = applyAction(m.state, m.b, { type: "move", to: { x: 5, y: 4 } });
    expect(10000 - health(m, m.b.units[0])).toBe(75);
    expect(m.b.spellObstacles).toEqual([]);
    expect(ofType(events, "hexObstacleRemoved")).toEqual([{ type: "hexObstacleRemoved", hex: 7 + 4 * w, obstacle: "mine", side: 0 }]);
    // brief: docs/mechanics/battle-spells-earth.md#rule-cases-of-the-earth-school — a walker crossing a pit ends there, its turn over, the pit revealed
    const q = setup([unit(1, walker, 1, 9, 4), unit(0, creature("tOwn"), 1, 0, 0)], { spells: [] });
    q.b.spellObstacles.push({ hex: 7 + 4 * w, obstacle: "quicksand", side: 0, roundsLeft: null, spell: "quicksand", damage: 0, revealed: false });
    applyAction(q.state, q.b, { type: "move", to: { x: 5, y: 4 } });
    expect(at(q.b.units[0])).toEqual({ x: 7, y: 4 });
    expect(q.b.spellObstacles[0].revealed).toBe(true);
    expect(q.b.activeId).toBe(2);
  });

  it("summoned stacks and copies are gone and temporary raises reverted when the battle ends", () => {
    const s = setup([unit(0, creature("tOwn", [], BIG), 3, 2, 5), unit(0, creature("tTen", [], { hp: 10 }), 10, 2, 3), unit(1, foeAt(), 1, 12, 5)], {
      spells: ["summonAirSpirit", "clone", "resurrection"],
      level: 1,
      school: "air",
    });
    const [A, T, E] = s.b.units;
    cast(s, "summonAirSpirit", null);
    resetCasts(s.b);
    cast(s, "clone", at(A));
    resetCasts(s.b);
    T.count = 2;
    s.hero.skills = [{ id: "earthMagic", level: 1 }];
    cast(s, "resurrection", at(T));
    expect(T.count).toBe(10);
    expect(s.b.units).toHaveLength(5);
    endBattle(s, E);
    // brief: docs/mechanics/battle-spells.md#summon — summoned stacks leave at the battle's end; battle-spells-earth.md — a temporary raise drops to the lowest count
    expect(s.b.units.map((u) => u.id)).toEqual([A.id, T.id, E.id]);
    expect(T.count).toBe(2);
  });

  it("control: a blind unit loses its turns until struck; a hypnotized one fights for the caster and goes back", () => {
    const s = setup([unit(0, creature("tOwn"), 5, 10, 5), unit(1, creature("tTen", [], { hp: 10 }), 5, 11, 5), unit(1, foeAt(), 1, 14, 9)], {
      spells: ["blind", "hypnotize"],
      level: 3,
      school: "fire",
    });
    const [A, H, E] = s.b.units;
    cast(s, "blind", at(E));
    // The blind unit's turn is skipped: after A acts, H acts, then the round starts again with A.
    applyAction(s.state, s.b, { type: "defend" });
    expect(s.b.activeId).toBe(H.id);
    applyAction(s.state, s.b, { type: "defend" });
    expect(s.b.activeId).toBe(A.id);
    // brief: docs/mechanics/battle-spells-air.md#tests — hypnotized: the unit changes sides for 5 rounds
    s.hero.skills = [{ id: "airMagic", level: 1 }];
    cast(s, "hypnotize", at(H));
    expect(H.side).toBe(0);
    for (let r = 0; r < 5; r++) startRound(s.state, s.b, []);
    expect(H.side).toBe(1);
  });

  it("the copy vanishes at the first damage, without retaliating", () => {
    // brief: docs/mechanics/battle-spells-water.md#rule-cases-of-the-water-school — the copy takes 1 damage and vanishes without retaliating
    const s = setup([unit(0, creature("tOwn"), 4, 2, 5), unit(1, creature("tFoe", [], { minDamage: 1, maxDamage: 1 }), 1, 9, 5)], { spells: ["clone"], level: 1, school: "water" });
    const [A, E] = s.b.units;
    cast(s, "clone", at(A));
    const copy = s.b.units[2];
    // The copy is moved next to the enemy for the strike.
    copy.x = 8;
    copy.y = 5;
    applyAction(s.state, s.b, { type: "defend" });
    expect(s.b.activeId).toBe(E.id);
    const events = applyAction(s.state, s.b, { type: "attack", targetId: copy.id, from: at(E) });
    expect(copy.count).toBe(0);
    expect(ofType(events, "strike").filter((e) => e.retaliation)).toEqual([]);
    // A second copy of the same original is allowed again once the first is gone.
    startRound(s.state, s.b, []);
    s.b.activeId = A.id;
    expect(refused(s, "clone", at(A))).toBeNull();
  });

  it("a copy fights with the experience of its original, a summoned stack has none", () => {
    // brief: docs/mechanics/stack-experience.md#edge-cases
    const s = setup([unit(0, creature("tOwn"), 4, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["clone", "summonAirSpirit"], level: 1, school: "water" });
    const [A] = s.b.units;
    A.exp = 80;
    cast(s, "clone", at(A));
    resetCasts(s.b);
    cast(s, "summonAirSpirit", null);
    const [copy, spirit] = s.b.units.slice(2);
    expect([copy.exp, stat(s, copy, "attack") - stat(s, A, "attack")]).toEqual([80, 0]);
    expect(spirit).not.toHaveProperty("exp");
  });

  it("a second summon of another kind in the same battle is refused", () => {
    // brief: docs/mechanics/battle-spells.md#rule-cases — one summoned kind per battle
    const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["summonAirSpirit", "summonFireSpirit"] });
    cast(s, "summonAirSpirit", null);
    resetCasts(s.b);
    expect(refused(s, "summonFireSpirit", null)).toBe("illegal");
    // The same kind again adds to the stack.
    cast(s, "summonAirSpirit", null);
    expect(s.b.units.filter((u) => u.summoned).map((u) => u.count)).toEqual([20]);
  });

  it("refusals: unknown spell id, not known, no book, no mana, siege spell", () => {
    const s = setup([unit(0, creature("tOwn"), 1, 2, 5), unit(1, foeAt(), 1, 12, 5)], { spells: ["magicArrow", "earthquake"] });
    const E = s.b.units[1];
    expect(refused(s, "noSuchSpell", at(E))).toBe("invalid");
    expect(refused(s, "lightningBolt", at(E))).toBe("illegal");
    expect(refused(s, "earthquake", null)).toBe("illegal");
    s.hero.mana = 4;
    expect(refused(s, "magicArrow", at(E))).toBe("illegal");
    s.hero.mana = 999;
    delete s.hero.artifacts.equipped.spellbook;
    expect(refused(s, "magicArrow", at(E))).toBe("illegal");
  });

  it("teleport and sacrifice: the battle action without `to` is refused and changes nothing; with `to` it acts", () => {
    // The cast action's optional `to` is the second hex of a two-step spell.
    // brief: docs/mechanics/battle-spells-water.md#tests — the own stack stands on the chosen free hex
    const t = field("teleport", 0, creature("tOwn"), creature("tFoe"));
    const move: BattleAction = { type: "cast", spell: "teleport", target: at(t.A) };
    const before = JSON.stringify(t.state);
    expect(actionRefusal(t.state, t.b, move)).toBe("illegal");
    expect(applyAction(t.state, t.b, move)).toEqual([]);
    expect(JSON.stringify(t.state)).toBe(before);
    expect(actionRefusal(t.state, t.b, { ...move, to: { x: 10, y: 9 } })).toBeNull();
    applyAction(t.state, t.b, { ...move, to: { x: 10, y: 9 } });
    expect(at(t.A)).toEqual({ x: 10, y: 9 });

    // brief: docs/mechanics/battle-spells-fire.md#tests — 10 victims of health 10 raise the dead own stack by 180 health at none
    const victim = creature("tVictim", [], { hp: 10 });
    const s = setup([unit(0, creature("tOwn"), 1, 2, 7), unit(0, victim, 10, 2, 5), unit(0, victim, 40, 2, 3), unit(1, creature("tFoe"), 1, 12, 5)], {
      spells: ["sacrifice"],
      school: "fire",
    });
    const [, V, D] = s.b.units;
    D.count = 0;
    D.hp = 0;
    const trade: BattleAction = { type: "cast", spell: "sacrifice", target: at(V) };
    const kept = JSON.stringify(s.state);
    expect(actionRefusal(s.state, s.b, trade)).toBe("illegal");
    expect(applyAction(s.state, s.b, trade)).toEqual([]);
    expect(JSON.stringify(s.state)).toBe(kept);
    expect(actionRefusal(s.state, s.b, { ...trade, to: at(D) })).toBeNull();
    applyAction(s.state, s.b, { ...trade, to: at(D) });
    expect([V.count, D.count]).toEqual([0, 18]);
  });
});

// ---------------------------------------------------------------------------
// Summon

describe("the room for a stack that a spell puts on the field", () => {
  // Oracle: docs/mechanics/two-hex-creatures.md#formula — the tail lies on the side the head looks away from: looking right
  // (facing 1) at x - 1, looking left (facing 0) at x + 1. The field is 15 hexes wide.
  const places = (u: BattleUnit) => occupiedHexes(u).map((h) => `${h.x},${h.y}`);
  /** The mover on `side` looking toward `facing`, and an enemy of it far away. */
  const mover = (side: Side, facing: 0 | 1, size: 1 | 2 = 2, others: UnitSpec[] = []) => {
    const own = creature("tLong", [], { size });
    const s = setup([unit(side, own, 4, 6, 5), unit(0, creature("tOne"), 1, 0, 0), unit(1, creature("tFoe"), 1, 14, 10), ...others], { spells: ["teleport", "clone", "summonAirSpirit"], level: 3, school: "water" });
    s.b.units[0].facing = facing;
    s.b.sides[1].heroId = s.b.sides[side].heroId ?? s.hero.id;
    if (side === 1) s.b.sides[0].heroId = null;
    return { ...s, me: s.b.units[0] };
  };

  it.each([
    // As its side looks at the start, and turned round by a strike.
    { side: 0 as const, facing: 1 as const, left: "illegal", right: null },
    { side: 0 as const, facing: 0 as const, left: null, right: "illegal" },
    { side: 1 as const, facing: 0 as const, left: null, right: "illegal" },
    { side: 1 as const, facing: 1 as const, left: "illegal", right: null },
  ])("teleport of a large stack of side $side looking toward $facing: its tail must be on the field and on a free hex", ({ side, facing, left, right }) => {
    const s = mover(side, facing, 2, [unit(0, creature("tBlock"), 1, 10, 3)]);
    // The head in the first and in the last column: the tail lies beside it on the field, or beyond the edge.
    expect([refused(s, "teleport", at(s.me), { x: 0, y: 8 }), refused(s, "teleport", at(s.me), { x: 14, y: 8 })]).toEqual([left, right]);
    // A stack stands at (10, 3): with the head at (9, 3) the tail of one looking left lies on it, at (11, 3) of one looking right.
    expect([refused(s, "teleport", at(s.me), { x: 9, y: 3 }), refused(s, "teleport", at(s.me), { x: 11, y: 3 })]).toEqual(facing === 0 ? ["illegal", null] : [null, "illegal"]);
    const to = facing === 0 ? { x: 0, y: 8 } : { x: 14, y: 8 };
    cast(s, "teleport", at(s.me), to);
    expect([s.me.facing, places(s.me)]).toEqual([facing, facing === 0 ? ["0,8", "1,8"] : ["14,8", "13,8"]]);
  });

  it("a copy of a stack that has turned looks as its side does and stands on free hexes", () => {
    const s = mover(0, 0);
    // The turned original stands on (6, 5) and (7, 5). The copy looks right: with its head at (5, 4), beside the
    // original, its tail is at (4, 4), and an obstacle there leaves the next place, the head at (6, 4) with the tail at (5, 4).
    s.b.obstacles = [4 * 15 + 4];
    cast(s, "clone", at(s.me));
    const copy = s.b.units.find((u) => u.cloneOf === s.me.id)!;
    expect([copy.facing, places(copy)]).toEqual([1, ["6,4", "5,4"]]);
  });

  it("a large summoned stack stands in the first column of its side with its whole body on the field", () => {
    for (const side of [0, 1] as const) {
      const s = mover(side, 1);
      const [spirit, { size }] = ["airSpirit", CREATURES.airSpirit];
      try {
        CREATURES[spirit].size = 2;
        cast(s, "summonAirSpirit", null);
      } finally {
        CREATURES[spirit].size = size;
      }
      const summoned = s.b.units.find((u) => u.summoned)!;
      expect(places(summoned)).toEqual(side === 0 ? ["1,5", "0,5"] : ["13,5", "14,5"]);
    }
  });

  it("in a siege nobody is put into a standing wall; into the gate only a defender, into a breach everybody", () => {
    const siege = (side: Side) => {
      const s = mover(side, side === 0 ? 1 : 0, 1);
      s.b.siege = buildSiege(SIEGE_LAYOUTS.standard, 3);
      s.b.obstacles = [...(SIEGE_LAYOUTS.standard.fixed ?? [])];
      return s;
    };
    // The segment of row 3 and the gate of row 5 stand in column 9.
    const [wall, gate] = [{ x: 9, y: 3 }, { x: 9, y: 5 }];
    for (const side of [0, 1] as const) {
      const s = siege(side);
      expect([refused(s, "teleport", at(s.me), wall), refused(s, "teleport", at(s.me), gate)]).toEqual(["illegal", side === 0 ? "illegal" : null]);
      for (const w of s.b.siege!.walls) w.hp = 0;
      s.b.siege!.gate.hp = 0;
      expect([refused(s, "teleport", at(s.me), wall), refused(s, "teleport", at(s.me), gate)]).toEqual([null, null]);
    }
    // A copy beside the wall: the hexes around the defender at (10, 3) are the wall (9, 3), the wall piece (10, 2) and the
    // other four, taken here; the next ones lie two hexes away.
    const s = siege(1);
    Object.assign(s.me, { x: 10, y: 3 });
    s.b.obstacles.push(2 * 15 + 11, 3 * 15 + 11, 4 * 15 + 10, 4 * 15 + 11);
    cast(s, "clone", at(s.me));
    const copy = s.b.units.find((u) => u.cloneOf === s.me.id)!;
    expect(at(copy)).not.toEqual(wall);
    expect(hexDistance(copy, s.me)).toBe(2);
  });
});

describe("summon", () => {
  it("each summon spell creates one stack of its school's summon-only creature of the brief's size at each school level", () => {
    // brief: docs/mechanics/battle-spells-air.md#tests, battle-spells-fire.md#tests, battle-spells-earth.md#tests, battle-spells-water.md#tests — 10 / 10 / 15 / 20 at power 5
    const sizes: Four<number> = [10, 10, 15, 20];
    const spirits: Record<string, string> = { summonAirSpirit: "airSpirit", summonFireSpirit: "fireSpirit", summonEarthSpirit: "earthSpirit", summonWaterSpirit: "waterSpirit" };
    for (const [spell, kind] of Object.entries(spirits)) {
      expect(CREATURES[kind].summonOnly).toBe(true);
      for (const level of LEVELS) {
        const s = setup([unit(0, creature("tOwn"), 1, 0, 5), unit(1, creature("tFoe"), 1, 14, 5)], { spells: [spell], level, school: schoolOf(spell) });
        cast(s, spell, null);
        const summoned = s.b.units.filter((u) => u.summoned);
        expect(summoned.map((u) => ({ creature: u.creature, count: u.count, side: u.side }))).toEqual([{ creature: kind, count: sizes[level], side: 0 }]);
        // The free hex of the first column nearest the middle row (row 5 is taken: row 4).
        expect({ x: summoned[0].x, y: summoned[0].y }).toEqual({ x: CREATURES[kind].size === 2 ? 1 : 0, y: 4 });
        expect(total(unitBonuses(s.state, s.b, summoned[0].id), "hp")).toBe(summoned[0].hp);
      }
    }
  });

  it("refused when the first column has no free hex", () => {
    const own = creature("tOwn");
    const units = Array.from({ length: 11 }, (_, y) => unit(0, own, 1, 0, y));
    const s = setup([...units, unit(1, creature("tFoe"), 1, 14, 5)], { spells: ["summonAirSpirit"] });
    expect(refused(s, "summonAirSpirit", null)).toBe("illegal");
  });
});

// ---------------------------------------------------------------------------
// Creature casters (docs/mechanics/creature-abilities.md#formula): the same effect code as the hero's cast.

describe("creature cast", () => {
  type CreatureCast = Extract<BattleAction, { type: "creatureCast" }>;
  const creatureCast = (spell: string, target: Hex): CreatureCast => ({ type: "creatureCast", spell, target });
  /** The spellcaster ability of the case: bless on an ally, 2 casts, at `level` and `power`. */
  const blesser = (level: Level, power: number): AbilitySpec => ({
    id: "spellcaster",
    params: { spells: ["bless"], casts: 2, schoolLevel: level, power, target: "ally", choice: "fixed" },
  });
  /** An effect without its source, for comparing a hero's and a creature's cast. */
  const effectShape = (u: BattleUnit, spell: string) => {
    const e = effectOf(u, spell);
    return e && { type: e.type, subtype: e.subtype, value: e.value, mode: e.mode, duration: e.duration, source: e.source };
  };

  for (const level of [1, 2] as Level[]) {
    it(`a creature's bless equals the hero's bless at the same level and power (${LEVEL_NAMES[level]})`, () => {
      // brief: docs/mechanics/creature-abilities.md#formula (a creature casts through the library at its schoolLevel and power); power 5 example
      const foe = creature("testFoe", [], BIG);
      const ally = creature("testAlly", [], { minDamage: 2, maxDamage: 8 });
      const hero = setup([unit(0, ally, 10, 2, 5), unit(1, foe, 10, 12, 5)], { spells: ["bless"], level, school: "water", power: 5 });
      cast(hero, "bless", at(hero.b.units[0]));
      const druid = creature("testDruid", [blesser(level, 5)], { speed: 9 });
      const crowd = setup([unit(0, druid, 3, 2, 3), unit(0, ally, 10, 2, 5), unit(1, foe, 10, 12, 5)], { spells: [] });
      const events = castSpell(crowd.state, crowd.b, creatureCast("bless", at(crowd.b.units[1])));
      expect(ofType(events, "spellCast")).toEqual([{ type: "spellCast", side: 0, caster: { kind: "creature", unitId: 1 }, spell: "bless", target: { x: 2, y: 5 }, affected: [2] }]);
      expect(effectOf(hero.b.units[0], "bless")).toBeDefined();
      expect(effectShape(crowd.b.units[1], "bless")).toEqual(effectShape(hero.b.units[0], "bless"));
      // No mana and no hero cast of the round spent.
      expect(crowd.hero.mana).toBe(999);
      expect(crowd.b.sides[0].castThisRound).toBe(false);
    });
  }

  it("two casts spend castsLeft to 0; a third is illegal", () => {
    const druid = creature("testDruid", [blesser(1, 3)], { speed: 9 });
    const s = setup([unit(0, druid, 3, 2, 3), unit(0, creature("testAlly"), 10, 2, 5), unit(1, creature("testFoe"), 10, 12, 5)], { spells: [] });
    const target = at(s.b.units[1]);
    // brief: docs/mechanics/creature-abilities.md#coverage — casts 2
    expect(castSpell(s.state, s.b, creatureCast("bless", target)).length).toBeGreaterThan(0);
    expect(s.b.units[0].castsLeft).toBe(1);
    expect(castSpell(s.state, s.b, creatureCast("bless", target)).length).toBeGreaterThan(0);
    expect(s.b.units[0].castsLeft).toBe(0);
    expect(castRefusal(s.state, s.b, creatureCast("bless", target))).toBe("illegal");
    const before = JSON.stringify(s.state);
    expect(castSpell(s.state, s.b, creatureCast("bless", target))).toEqual([]);
    expect(JSON.stringify(s.state)).toBe(before);
  });

  it("the cast action ends the caster's turn", () => {
    const druid = creature("testDruid", [blesser(1, 3)], { speed: 9 });
    const s = setup([unit(0, druid, 3, 2, 3), unit(0, creature("testAlly"), 10, 2, 5), unit(1, creature("testFoe"), 10, 12, 5)], { spells: [] });
    expect(s.b.activeId).toBe(1);
    expect(isLegal(s.state, s.b, creatureCast("bless", at(s.b.units[1])))).toBe(true);
    applyAction(s.state, s.b, creatureCast("bless", at(s.b.units[1])));
    expect(s.b.activeId).not.toBe(1);
  });

  it("spellOnHit applies weakness like the library's weakness", () => {
    // brief: docs/mechanics/creature-abilities.md#formula (spellOnHit casts its spell at schoolLevel and power on the unit hit); power 5 example
    const foe = creature("testFoe", [], BIG);
    const hero = setup([unit(0, creature("testAlly"), 10, 2, 5), unit(1, foe, 10, 12, 5)], { spells: ["weakness"], level: 1, school: "water", power: 5 });
    cast(hero, "weakness", at(hero.b.units[1]));
    const hexer = creature("testHexer", [{ id: "spellOnHit", params: { spell: ["weakness"], chance: 100, schoolLevel: 1, power: 5 } }], { speed: 9 });
    const s = setup([unit(0, hexer, 1, 6, 5), unit(1, foe, 10, 7, 5)], { spells: [] });
    const events = applyAction(s.state, s.b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect(ofType(events, "spellCast")).toEqual([{ type: "spellCast", side: 0, caster: { kind: "creature", unitId: 1 }, spell: "weakness", target: { x: 7, y: 5 }, affected: [2] }]);
    expect(effectOf(hero.b.units[1], "weakness")).toBeDefined();
    expect(effectShape(s.b.units[1], "weakness")).toEqual(effectShape(hero.b.units[1], "weakness"));
  });
});
