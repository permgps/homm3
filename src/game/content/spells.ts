// Spells: schools, level, kind, the four costs and the targets and effects per
// school level (index 0 none, 1 basic, 2 advanced, 3 expert). Numbers 1:1 from
// docs/mechanics/spell-book.md#content-tables (costs, kinds),
// docs/mechanics/battle-spells.md#content-tables and the four school files
// (battle-spells-air.md, -fire.md, -earth.md, -water.md; targets and effects).
// The eight adventure spells' effects and per-level limits come from
// docs/mechanics/adventure-spells.md#content-tables. No boat spell (fixed by the user) and no
// creature-only spell (battle-spells.md#creature-only-spells). Names and
// descriptions are in src/i18n/ru.ts (ru.spells).
import type { BonusSpec, BonusType, RevealKind, School } from "../core";

/** Who a spell may be aimed at, relative to the caster's side; "none" = no unit (a hex, the field, the hero itself). */
export type SpellSide = "ally" | "enemy" | "any" | "none";

/**
 * What a cast covers: one unit ("single"), every unit of the side ("all"), a
 * field hex for an obstacle line ("hex"), the hexes within a radius of the
 * chosen hex (`excludeCenter`: a ring), no choice ("field": random hexes or a
 * summon), a hex holding an obstacle ("obstacle"); adventure spells: the hero
 * ("self"), a map tile ("tile"), an own town ("town").
 */
export type SpellArea =
  | "single"
  | "all"
  | "hex"
  | { radius: number; excludeCenter?: boolean }
  | "self"
  | "tile"
  | "town"
  | "field"
  | "obstacle";

/** Which units a spell takes besides the side rule (docs/mechanics/battle-spells.md#shapes, battle-spells-earth.md#what-we-change-and-why). */
export type SpellTargetFilter = "ranged" | "living" | "undead" | "notUndead";

/** A spell's targets: the side, the area per school level, an optional unit filter and, where the side changes with the level, one side per level. */
export interface SpellTarget {
  side: SpellSide;
  area: [SpellArea, SpellArea, SpellArea, SpellArea];
  filter?: SpellTargetFilter;
  /** Overrides `side` per school level (dispel: own units below advanced, any unit from advanced on). */
  sideByLevel?: [SpellSide, SpellSide, SpellSide, SpellSide];
}

/** How a controlled unit behaves (docs/mechanics/battle-spells.md#control, battle-spells-water.md#forgetfulness). */
export type ControlMode = "berserk" | "hypnotize" | "blind" | "forgetful";

/** Kinds of battlefield obstacle a spell makes or removes ("natural": the field's own rocks and trees); `breathFire` is left by a breath along a line. */
export type SpellObstacleKind = "fire" | "mine" | "force" | "quicksand" | "breathFire";

/** One effect of a spell at one school level. */
export type SpellEffectSpec =
  | { kind: "damage"; base: number; perPower: number; element?: School }
  | { kind: "bonus"; bonus: BonusSpec; durationBase: number; durationPerPower: number }
  | { kind: "heal"; base: number; perPower: number }
  | { kind: "resurrect"; base: number; perPower: number; permanent: boolean; undeadOnly?: boolean }
  | { kind: "summon"; creature: string; perPower: number }
  | { kind: "dispel"; which: "all" | "positive" | "negative"; keep?: string[] }
  | {
      kind: "control";
      mode: ControlMode;
      durationBase: number;
      durationPerPower: number;
      retaliationPercent?: number;
      hpLimitBase?: number;
      hpLimitPerPower?: number;
      shootPercent?: number;
      meleePercent?: number;
    }
  | {
      kind: "hexObstacle";
      obstacle: SpellObstacleKind;
      hexes: number;
      placement: "line" | "random";
      /** Rounds the obstacle stays; null = no round limit (until touched or the battle ends). */
      durationBase: number | null;
      damageBase?: number;
      damagePerPower?: number;
    }
  | { kind: "teleport"; crossMoat: boolean; crossWalls: boolean }
  | { kind: "sacrifice"; base: number; perPower: number }
  | { kind: "wallDamage"; segments: number }
  | { kind: "chain"; jumps: number; falloffPercent: number }
  | { kind: "clone"; maxTier: number; durationBase: number; durationPerPower: number }
  | { kind: "removeObstacle"; kinds: ("natural" | SpellObstacleKind)[]; all?: boolean }
  // Adventure kinds (docs/mechanics/adventure-spells.md#content-tables), applied by adventure/spells.ts.
  /**
   * The caster's player sees `reveal` for `days` days (1 = until the day ends); a stack-size reveal
   * surrounds the hero with radius max(radiusMin, radiusPerPower × spell power).
   */
  | { kind: "reveal"; reveal: RevealKind; radiusMin?: number; radiusPerPower?: number; days: number }
  /** A timed bonus on the casting hero (its duration in the spec). */
  | { kind: "heroEffect"; bonus: BonusSpec }
  /** The hero jumps to a free tile at most `rangeUp` rows up and `rangeOther` tiles in every other direction. */
  | { kind: "mapTeleport"; rangeUp: number; rangeOther: number }
  /** The hero jumps to an own town with a free entrance: one it chooses (`choose`), else the nearest. */
  | { kind: "townTeleport"; choose: boolean };

/**
 * Per-school-level limits of an adventure spell: casts per day (null = no limit), movement points
 * spent, and whether the hero must keep more points than it spends (else at least as many).
 */
export interface AdventureLimits {
  usesPerDay: [number | null, number | null, number | null, number | null];
  movementCost: [number, number, number, number];
  keepsMovement: boolean;
}

/** One spell. Tuples are indexed by the caster's school level: 0 none, 1 basic, 2 advanced, 3 expert. */
export interface SpellDef {
  schools: School[];
  level: 1 | 2 | 3 | 4 | 5;
  kind: "battle" | "adventure";
  cost: [number, number, number, number];
  target: SpellTarget;
  effects: [SpellEffectSpec[], SpellEffectSpec[], SpellEffectSpec[], SpellEffectSpec[]];
  /** A mind spell: units immune to the mind ignore it. */
  mind: boolean;
  /** "damage", "positive", "negative", "summon", "obstacle", "control", "area", "siege"; "noGuild": a guild never offers it. */
  tags: string[];
  /** Effects (spell ids) this spell removes from its target. */
  counters?: string[];
  /** A mind spell that still takes undead (docs/mechanics/battle-spells-water.md#what-we-change-and-why). */
  mindAffectsUndead?: boolean;
  /** Creature immunities do not block it; an `immunity` bonus naming it still does. */
  piercesImmunity?: boolean;
  /** An adventure spell's limits per school level (absent: none). */
  adventure?: AdventureLimits;
}

type Four<T> = [T, T, T, T];

const ALL_SCHOOLS: School[] = ["air", "earth", "fire", "water"];

/** The same value at the four school levels. */
function four<T>(x: T): Four<T> {
  return [x, x, x, x];
}

/** One unit of the side at none, basic and advanced, every unit of it at expert (the mass version). */
function massAtExpert(side: SpellSide, filter?: SpellTargetFilter): SpellTarget {
  return { side, area: ["single", "single", "single", "all"], ...(filter ? { filter } : {}) };
}

/** One unit of the side at every school level. */
function single(side: SpellSide, filter?: SpellTargetFilter): SpellTarget {
  return { side, area: four<SpellArea>("single"), ...(filter ? { filter } : {}) };
}

/** No unit is chosen: random hexes, a summon, a siege effect. */
const FIELD: SpellTarget = { side: "none", area: four<SpellArea>("field") };

/** Every unit of both sides, with an optional filter. */
function everyUnit(filter?: SpellTargetFilter): SpellTarget {
  return { side: "any", area: four<SpellArea>("all"), ...(filter ? { filter } : {}) };
}

/** The hexes within `r` of the chosen hex, both sides. */
function radius(r: Four<number>, excludeCenter = false): SpellTarget {
  return { side: "any", area: r.map((x) => (excludeCenter ? { radius: x, excludeCenter } : { radius: x })) as Four<SpellArea> };
}

/** No daily limit and no movement cost (docs/mechanics/adventure-spells.md#what-we-adopt). */
const FREE_CAST: AdventureLimits = { usesPerDay: [null, null, null, null], movementCost: [0, 0, 0, 0], keepsMovement: false };

/** An adventure spell: no unit target, the area it needs, its effects and limits per school level. */
function adventure(
  schools: School[],
  level: SpellDef["level"],
  cost: Four<number>,
  area: SpellArea,
  effects: Four<SpellEffectSpec[]>,
  limits: AdventureLimits = FREE_CAST,
): SpellDef {
  return { schools, level, kind: "adventure", cost, target: { side: "none", area: four(area) }, effects, mind: false, tags: [], adventure: limits };
}

/** Reveals of these kinds for one day, one list per school level. */
function reveals(kinds: Four<RevealKind[]>): Four<SpellEffectSpec[]> {
  return kinds.map((row) => row.map((reveal): SpellEffectSpec => ({ kind: "reveal", reveal, days: 1 }))) as Four<SpellEffectSpec[]>;
}

/** A hero effect of `type` until the end of the day, one value per school level. */
function heroEffect(type: BonusType, values: Four<number>): Four<SpellEffectSpec[]> {
  return values.map((value) => [{ kind: "heroEffect", bonus: { type, value, mode: "add", duration: { kind: "untilEndOfDay" } } }]) as Four<SpellEffectSpec[]>;
}

/** `damage(b + f×P)` per school level. */
function damage(rows: Four<[number, number]>): Four<SpellEffectSpec[]> {
  return rows.map(([base, perPower]) => [{ kind: "damage", base, perPower }]) as Four<SpellEffectSpec[]>;
}

/** A timed bonus lasting `durationBase + durationPerPower × power` rounds (rounds filled at the cast). */
function timed(type: BonusType, value: number, opts: { subtype?: string; mode?: "add" | "percent"; durationBase?: number; durationPerPower?: number } = {}): SpellEffectSpec {
  const bonus: BonusSpec = { type, value, mode: opts.mode ?? "add", duration: { kind: "rounds", rounds: 0 } };
  if (opts.subtype !== undefined) bonus.subtype = opts.subtype;
  return { kind: "bonus", bonus, durationBase: opts.durationBase ?? 0, durationPerPower: opts.durationPerPower ?? 1 };
}

/** `bonus(type[subtype] v, 0 + 1×P)` with one value per school level. */
function buff(type: BonusType, values: Four<number>, opts: { subtype?: string; mode?: "add" | "percent" } = {}): Four<SpellEffectSpec[]> {
  return values.map((v) => [timed(type, v, opts)]) as Four<SpellEffectSpec[]>;
}

/** `summon(creature, perPower)` per school level. */
function summon(creature: string, perPower: Four<number>): Four<SpellEffectSpec[]> {
  return perPower.map((p) => [{ kind: "summon", creature, perPower: p }]) as Four<SpellEffectSpec[]>;
}

const DISPEL_KEEP = ["disruptingRay", "acidBreath", "poison"];

export const SPELLS = {
  // --- All four schools (docs/mechanics/battle-spells.md#content-table-row-of-the-spell-of-all-schools) ---
  magicArrow: {
    schools: ALL_SCHOOLS,
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: single("enemy"),
    effects: damage([[10, 10], [10, 10], [20, 10], [30, 10]]),
    mind: false,
    tags: ["damage", "negative"],
  },

  // --- Air (docs/mechanics/battle-spells-air.md#content-tables) ---
  haste: {
    schools: ["air"],
    level: 1,
    kind: "battle",
    cost: [6, 5, 5, 5],
    target: massAtExpert("ally"),
    effects: buff("speed", [3, 3, 5, 5]),
    mind: false,
    tags: ["positive"],
    counters: ["slow"],
  },
  disruptingRay: {
    schools: ["air"],
    level: 2,
    kind: "battle",
    cost: [10, 8, 8, 8],
    target: single("enemy"),
    effects: ([-3, -3, -4, -5] as Four<number>).map((v) => [
      { kind: "bonus", bonus: { type: "defense", value: v, mode: "add", duration: { kind: "untilEndOfBattle" } }, durationBase: 0, durationPerPower: 0 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["negative"],
  },
  fortune: {
    schools: ["air"],
    level: 2,
    kind: "battle",
    cost: [7, 5, 5, 5],
    target: massAtExpert("ally"),
    effects: buff("luck", [1, 1, 2, 2]),
    mind: false,
    tags: ["positive"],
  },
  lightningBolt: {
    schools: ["air"],
    level: 2,
    kind: "battle",
    cost: [10, 8, 8, 8],
    target: single("enemy"),
    effects: damage([[10, 25], [10, 25], [20, 25], [50, 25]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  precision: {
    schools: ["air"],
    level: 2,
    kind: "battle",
    cost: [8, 6, 6, 6],
    target: massAtExpert("ally", "ranged"),
    effects: buff("rangedAttack", [3, 3, 6, 6]),
    mind: false,
    tags: ["positive"],
  },
  protectionFromAir: {
    schools: ["air"],
    level: 2,
    kind: "battle",
    cost: [7, 5, 5, 5],
    target: massAtExpert("ally"),
    effects: buff("spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "air" }),
    mind: false,
    tags: ["positive"],
  },
  airShield: {
    schools: ["air"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: massAtExpert("ally"),
    effects: buff("strikeDamageReductionPercent", [25, 25, 50, 50], { subtype: "ranged" }),
    mind: false,
    tags: ["positive"],
  },
  destroyUndead: {
    schools: ["air"],
    level: 3,
    kind: "battle",
    cost: [15, 12, 12, 12],
    target: everyUnit("undead"),
    effects: damage([[10, 10], [10, 10], [20, 10], [50, 10]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  hypnotize: {
    schools: ["air"],
    level: 3,
    kind: "battle",
    cost: [18, 15, 15, 15],
    target: single("enemy"),
    effects: ([10, 10, 20, 50] as Four<number>).map((hpLimitBase) => [
      { kind: "control", mode: "hypnotize", durationBase: 0, durationPerPower: 1, hpLimitBase, hpLimitPerPower: 25 },
    ]) as Four<SpellEffectSpec[]>,
    mind: true,
    tags: ["negative", "control"],
  },
  chainLightning: {
    schools: ["air"],
    level: 4,
    kind: "battle",
    cost: [24, 20, 20, 20],
    target: single("enemy"),
    effects: ([[25, 3], [25, 3], [50, 4], [100, 4]] as Four<[number, number]>).map(([base, jumps]) => [
      { kind: "damage", base, perPower: 40 },
      { kind: "chain", jumps, falloffPercent: 50 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["damage", "negative"],
  },
  counterstrike: {
    schools: ["air"],
    level: 4,
    kind: "battle",
    cost: [24, 20, 20, 20],
    target: massAtExpert("ally"),
    effects: buff("retaliationsPerRound", [1, 1, 2, 2]),
    mind: false,
    tags: ["positive"],
  },
  magicMirror: {
    schools: ["air"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    target: single("ally"),
    effects: buff("spellReflectChance", [20, 20, 30, 40]),
    mind: false,
    tags: ["positive"],
  },
  summonAirSpirit: {
    schools: ["air"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    target: FIELD,
    effects: summon("airSpirit", [2, 2, 3, 4]),
    mind: false,
    tags: ["summon", "positive"],
  },

  // --- Fire (docs/mechanics/battle-spells-fire.md#content-tables) ---
  bloodlust: {
    schools: ["fire"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally"),
    effects: buff("meleeAttack", [3, 3, 6, 6]),
    mind: false,
    tags: ["positive"],
  },
  curse: {
    schools: ["fire"],
    level: 1,
    kind: "battle",
    cost: [6, 5, 5, 5],
    // Undead do not take the curse (docs/mechanics/battle-spells.md#immunity-and-vulnerability).
    target: massAtExpert("enemy", "notUndead"),
    effects: buff("damageRoll", [0, 0, -1, -1], { subtype: "min" }),
    mind: false,
    tags: ["negative"],
    counters: ["bless"],
  },
  protectionFromFire: {
    schools: ["fire"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally"),
    effects: buff("spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "fire" }),
    mind: false,
    tags: ["positive"],
  },
  blind: {
    schools: ["fire"],
    level: 2,
    kind: "battle",
    cost: [10, 8, 8, 8],
    target: single("enemy"),
    effects: ([50, 50, 25, 0] as Four<number>).map((retaliationPercent) => [
      { kind: "control", mode: "blind", durationBase: 0, durationPerPower: 1, retaliationPercent },
    ]) as Four<SpellEffectSpec[]>,
    mind: true,
    tags: ["negative", "control"],
  },
  fireWall: {
    schools: ["fire"],
    level: 2,
    kind: "battle",
    cost: [8, 6, 6, 6],
    target: { side: "none", area: four<SpellArea>("hex") },
    effects: ([[2, 10], [2, 10], [3, 20], [3, 50]] as Four<[number, number]>).map(([hexes, damageBase]) => [
      { kind: "hexObstacle", obstacle: "fire", hexes, placement: "line", durationBase: 2, damageBase, damagePerPower: 10 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["damage", "negative", "obstacle"],
  },
  fireball: {
    schools: ["fire"],
    level: 3,
    kind: "battle",
    cost: [15, 12, 12, 12],
    target: radius([1, 1, 1, 1]),
    effects: damage([[15, 10], [15, 10], [30, 10], [60, 10]]),
    mind: false,
    tags: ["damage", "negative", "area"],
  },
  landMine: {
    schools: ["fire"],
    level: 3,
    kind: "battle",
    cost: [18, 15, 15, 15],
    target: FIELD,
    effects: ([[4, 25], [4, 25], [6, 50], [8, 100]] as Four<[number, number]>).map(([hexes, damageBase]) => [
      { kind: "hexObstacle", obstacle: "mine", hexes, placement: "random", durationBase: null, damageBase, damagePerPower: 10 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["damage", "negative", "obstacle"],
  },
  misfortune: {
    schools: ["fire"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: massAtExpert("enemy"),
    effects: buff("luck", [-1, -1, -2, -2]),
    mind: false,
    tags: ["negative"],
  },
  armageddon: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [24, 20, 20, 20],
    target: everyUnit(),
    effects: damage([[30, 50], [30, 50], [60, 50], [120, 50]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  berserk: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [20, 16, 16, 16],
    target: radius([0, 0, 1, 2]),
    // durationBase = BERSERK_MAX_TURNS (docs/mechanics/battle-spells.md#configts-keys); the effect ends after one attack.
    effects: four<SpellEffectSpec[]>([{ kind: "control", mode: "berserk", durationBase: 255, durationPerPower: 0 }]),
    mind: true,
    tags: ["negative", "control", "area"],
  },
  fireShield: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: single("ally"),
    effects: buff("meleeDamageReflectPercent", [20, 20, 25, 30]),
    mind: false,
    tags: ["positive"],
  },
  frenzy: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: single("ally"),
    effects: ([100, 100, 150, 200] as Four<number>).map((v) => [timed("defenseToAttackPercent", v, { durationBase: 1, durationPerPower: 0 })]) as Four<
      SpellEffectSpec[]
    >,
    mind: true,
    tags: ["positive"],
  },
  // Provisional id (docs/mechanics/battle-spells-fire.md#what-we-change-and-why: its wiki name is a proper name).
  fireBlast: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: radius([2, 2, 2, 2]),
    effects: damage([[20, 10], [20, 10], [40, 10], [80, 10]]),
    mind: false,
    tags: ["damage", "negative", "area"],
  },
  slayer: {
    schools: ["fire"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: single("ally"),
    effects: (["1", "1", "2", "3"] as Four<string>).map((subtype) => [timed("attackAgainstClass", 8, { subtype })]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  sacrifice: {
    schools: ["fire"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    // An own living stack is the victim; the stack it raises is chosen by the cast.
    target: single("ally"),
    effects: ([3, 3, 6, 10] as Four<number>).map((base) => [{ kind: "sacrifice", base, perPower: 1 }]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  summonFireSpirit: {
    schools: ["fire"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    target: FIELD,
    effects: summon("fireSpirit", [2, 2, 3, 4]),
    mind: false,
    tags: ["summon", "positive"],
  },

  // --- Earth (docs/mechanics/battle-spells-earth.md#content-tables) ---
  slow: {
    schools: ["earth"],
    level: 1,
    kind: "battle",
    cost: [6, 5, 5, 5],
    target: massAtExpert("enemy"),
    effects: buff("speed", [-25, -25, -50, -50], { mode: "percent" }),
    mind: false,
    tags: ["negative"],
    counters: ["haste"],
  },
  stoneSkin: {
    schools: ["earth"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally"),
    effects: buff("defense", [3, 3, 6, 6]),
    mind: false,
    tags: ["positive"],
  },
  shield: {
    schools: ["earth"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally"),
    effects: buff("strikeDamageReductionPercent", [15, 15, 30, 30], { subtype: "melee" }),
    mind: false,
    tags: ["positive"],
  },
  quicksand: {
    schools: ["earth"],
    level: 2,
    kind: "battle",
    cost: [8, 6, 6, 6],
    target: FIELD,
    effects: ([4, 4, 6, 8] as Four<number>).map((hexes) => [
      { kind: "hexObstacle", obstacle: "quicksand", hexes, placement: "random", durationBase: null },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["negative", "obstacle"],
  },
  deathRipple: {
    schools: ["earth"],
    level: 2,
    kind: "battle",
    cost: [10, 8, 8, 8],
    target: everyUnit("notUndead"),
    effects: damage([[10, 5], [10, 5], [20, 5], [30, 5]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  animateDead: {
    schools: ["earth"],
    level: 3,
    kind: "battle",
    cost: [15, 12, 12, 12],
    target: single("ally", "undead"),
    effects: ([30, 30, 60, 160] as Four<number>).map((base) => [
      { kind: "resurrect", base, perPower: 50, permanent: true, undeadOnly: true },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  antiMagic: {
    schools: ["earth"],
    level: 3,
    kind: "battle",
    cost: [15, 12, 12, 12],
    target: single("ally"),
    effects: ([3, 3, 4, 5] as Four<number>).map((v) => [
      { kind: "dispel", which: "negative", keep: DISPEL_KEEP },
      timed("spellLevelImmunity", v),
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  earthquake: {
    schools: ["earth"],
    level: 3,
    kind: "battle",
    cost: [20, 17, 17, 17],
    target: FIELD,
    effects: ([2, 2, 3, 4] as Four<number>).map((segments) => [{ kind: "wallDamage", segments }]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["siege"],
  },
  forceField: {
    schools: ["earth"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: { side: "none", area: four<SpellArea>("hex") },
    effects: ([2, 2, 3, 3] as Four<number>).map((hexes) => [
      { kind: "hexObstacle", obstacle: "force", hexes, placement: "line", durationBase: 2 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["obstacle"],
  },
  protectionFromEarth: {
    schools: ["earth"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: massAtExpert("ally"),
    effects: buff("spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "earth" }),
    mind: false,
    tags: ["positive"],
  },
  meteorShower: {
    schools: ["earth"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: radius([1, 1, 1, 1]),
    effects: damage([[25, 25], [25, 25], [50, 25], [100, 25]]),
    mind: false,
    tags: ["damage", "negative", "area"],
  },
  resurrection: {
    schools: ["earth"],
    level: 4,
    kind: "battle",
    cost: [20, 16, 16, 16],
    target: single("ally", "living"),
    effects: ([[40, false], [40, false], [80, true], [160, true]] as Four<[number, boolean]>).map(([base, permanent]) => [
      { kind: "resurrect", base, perPower: 50, permanent },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  sorrow: {
    schools: ["earth"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: massAtExpert("enemy"),
    effects: buff("morale", [-1, -1, -2, -2]),
    mind: true,
    tags: ["negative"],
  },
  implosion: {
    schools: ["earth"],
    level: 5,
    kind: "battle",
    cost: [30, 25, 25, 25],
    target: single("enemy"),
    effects: damage([[100, 75], [100, 75], [200, 75], [300, 75]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  summonEarthSpirit: {
    schools: ["earth"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    target: FIELD,
    effects: summon("earthSpirit", [2, 2, 3, 4]),
    mind: false,
    tags: ["summon", "positive"],
  },

  // --- Water (docs/mechanics/battle-spells-water.md#content-tables) ---
  bless: {
    schools: ["water"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally", "notUndead"),
    effects: buff("damageRoll", [0, 0, 1, 1], { subtype: "max" }),
    mind: false,
    tags: ["positive"],
    counters: ["curse"],
  },
  cure: {
    schools: ["water"],
    level: 1,
    kind: "battle",
    cost: [6, 5, 5, 5],
    target: massAtExpert("ally"),
    effects: ([10, 10, 20, 30] as Four<number>).map((base) => [
      { kind: "dispel", which: "negative", keep: ["disruptingRay", "acidBreath", "binding"] },
      { kind: "heal", base, perPower: 5 },
    ]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  dispel: {
    schools: ["water"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: { side: "ally", area: ["single", "single", "single", "all"], sideByLevel: ["ally", "ally", "any", "any"] },
    effects: [
      [{ kind: "dispel", which: "all", keep: DISPEL_KEEP }],
      [{ kind: "dispel", which: "all", keep: DISPEL_KEEP }],
      [{ kind: "dispel", which: "all", keep: DISPEL_KEEP }],
      [
        { kind: "dispel", which: "all", keep: DISPEL_KEEP },
        { kind: "removeObstacle", kinds: ["fire", "breathFire", "force", "quicksand", "mine"], all: true },
      ],
    ],
    mind: false,
    tags: [],
    piercesImmunity: true,
  },
  protectionFromWater: {
    schools: ["water"],
    level: 1,
    kind: "battle",
    cost: [5, 4, 4, 4],
    target: massAtExpert("ally"),
    effects: buff("spellSchoolProtectionPercent", [30, 30, 50, 50], { subtype: "water" }),
    mind: false,
    tags: ["positive"],
  },
  iceBolt: {
    schools: ["water"],
    level: 2,
    kind: "battle",
    cost: [8, 6, 6, 6],
    target: single("enemy"),
    effects: damage([[10, 20], [10, 20], [20, 20], [50, 20]]),
    mind: false,
    tags: ["damage", "negative"],
  },
  removeObstacle: {
    schools: ["water"],
    level: 2,
    kind: "battle",
    cost: [7, 5, 5, 5],
    target: { side: "none", area: four<SpellArea>("obstacle") },
    effects: [
      [{ kind: "removeObstacle", kinds: ["natural"] }],
      [{ kind: "removeObstacle", kinds: ["natural"] }],
      [{ kind: "removeObstacle", kinds: ["natural", "fire", "breathFire"] }],
      [{ kind: "removeObstacle", kinds: ["natural", "fire", "breathFire", "force", "quicksand", "mine"] }],
    ],
    mind: false,
    tags: ["obstacle"],
  },
  weakness: {
    schools: ["water"],
    level: 2,
    kind: "battle",
    cost: [8, 6, 6, 6],
    target: massAtExpert("enemy"),
    effects: buff("attack", [-3, -3, -6, -6]),
    mind: false,
    tags: ["negative"],
  },
  forgetfulness: {
    schools: ["water"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: { side: "enemy", area: ["single", "single", "all", "all"], filter: "ranged" },
    effects: ([50, 50, 0, 0] as Four<number>).map((shootPercent) => [
      { kind: "control", mode: "forgetful", durationBase: 0, durationPerPower: 1, shootPercent, meleePercent: 50 },
    ]) as Four<SpellEffectSpec[]>,
    mind: true,
    tags: ["negative", "control"],
    mindAffectsUndead: true,
  },
  frostRing: {
    schools: ["water"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: radius([1, 1, 1, 1], true),
    effects: damage([[15, 10], [15, 10], [30, 10], [60, 10]]),
    mind: false,
    tags: ["damage", "negative", "area"],
  },
  mirth: {
    schools: ["water"],
    level: 3,
    kind: "battle",
    cost: [12, 9, 9, 9],
    target: massAtExpert("ally"),
    effects: buff("morale", [1, 1, 2, 2]),
    mind: true,
    tags: ["positive"],
  },
  teleport: {
    schools: ["water"],
    level: 3,
    kind: "battle",
    cost: [15, 12, 6, 3],
    // An own unit, then a free hex chosen by the cast.
    target: single("ally"),
    effects: [
      [{ kind: "teleport", crossMoat: false, crossWalls: false }],
      [{ kind: "teleport", crossMoat: false, crossWalls: false }],
      [{ kind: "teleport", crossMoat: true, crossWalls: false }],
      [{ kind: "teleport", crossMoat: true, crossWalls: true }],
    ],
    mind: false,
    tags: ["positive"],
  },
  clone: {
    schools: ["water"],
    level: 4,
    kind: "battle",
    cost: [24, 20, 20, 20],
    target: single("ally"),
    effects: ([5, 5, 6, 7] as Four<number>).map((maxTier) => [{ kind: "clone", maxTier, durationBase: 0, durationPerPower: 1 }]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  prayer: {
    schools: ["water"],
    level: 4,
    kind: "battle",
    cost: [16, 12, 12, 12],
    target: massAtExpert("ally"),
    effects: ([2, 2, 4, 4] as Four<number>).map((v) => [timed("attack", v), timed("defense", v), timed("speed", v)]) as Four<SpellEffectSpec[]>,
    mind: false,
    tags: ["positive"],
  },
  summonWaterSpirit: {
    schools: ["water"],
    level: 5,
    kind: "battle",
    cost: [25, 20, 20, 20],
    target: FIELD,
    effects: summon("waterSpirit", [2, 2, 3, 4]),
    mind: false,
    tags: ["summon", "positive"],
  },

  // --- Adventure spells (costs: docs/mechanics/spell-book.md#content-tables; effects and limits:
  // docs/mechanics/adventure-spells.md#content-tables) ---
  visions: adventure(
    ALL_SCHOOLS,
    2,
    [4, 2, 2, 2],
    "self",
    ([1, 1, 2, 3] as Four<number>).map((perPower) => [{ kind: "reveal", reveal: "stackCounts", radiusMin: 3, radiusPerPower: perPower, days: 1 }]) as Four<
      SpellEffectSpec[]
    >,
  ),
  disguise: adventure(["air"], 2, [4, 2, 2, 2], "self", heroEffect("disguised", [1, 1, 2, 3])),
  viewAir: adventure(["air"], 1, [2, 1, 1, 1], "self", reveals([["artifacts"], ["artifacts"], ["artifacts", "heroes"], ["artifacts", "heroes", "towns"]])),
  viewEarth: adventure(["earth"], 1, [2, 1, 1, 1], "self", reveals([["resources"], ["resources"], ["resources", "mines"], ["resources", "mines", "terrain"]])),
  fly: adventure(["air"], 5, [20, 15, 15, 15], "self", heroEffect("flight", [140, 140, 120, 100])),
  waterWalk: adventure(["water"], 4, [12, 8, 8, 8], "self", heroEffect("waterWalking", [140, 140, 120, 100])),
  dimensionDoor: adventure(["air"], 5, [25, 20, 20, 20], "tile", four<SpellEffectSpec[]>([{ kind: "mapTeleport", rangeUp: 8, rangeOther: 9 }]), {
    usesPerDay: [2, 2, 3, 4],
    movementCost: [300, 300, 300, 200],
    keepsMovement: true,
  }),
  townPortal: adventure(
    ["earth"],
    4,
    [16, 12, 12, 12],
    "town",
    ([false, false, true, true] as Four<boolean>).map((choose) => [{ kind: "townTeleport", choose }]) as Four<SpellEffectSpec[]>,
    { usesPerDay: [null, null, null, null], movementCost: [300, 300, 300, 200], keepsMovement: false },
  ),
} satisfies Record<string, SpellDef>;

/** A key of SPELLS. */
export type SpellId = keyof typeof SPELLS;

/** Whether `id` is a key of SPELLS (an injected test spell included). */
export function isSpellId(id: string): id is SpellId {
  return Object.prototype.hasOwnProperty.call(SPELLS, id);
}

/** The definition of a spell id, or undefined (reads SPELLS as a table, so injected rows count). */
export function spellDef(id: string): SpellDef | undefined {
  return isSpellId(id) ? (SPELLS as Record<string, SpellDef>)[id] : undefined;
}

/** Every spell id, in table order. */
export function spellIds(): string[] {
  return Object.keys(SPELLS);
}

/** The side a spell may be aimed at, at a school level. */
export function spellSide(def: SpellDef, schoolLevel: 0 | 1 | 2 | 3): SpellSide {
  return def.target.sideByLevel?.[schoolLevel] ?? def.target.side;
}
