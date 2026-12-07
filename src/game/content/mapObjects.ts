// Visitable map objects: what each of the sixteen types gives and when it may
// be visited again. Pure data, no display text (names and descriptions are in
// src/i18n/ru.ts, frames in src/render/sprites.ts). The visit rules read the
// visit rule and the effect kinds only, never a type id.
// docs/mechanics/map-objects.md#content-tables
import type { BonusSpec, PrimarySkills, ResourceId, Resources } from "../core";

/**
 * When an object may be used again: `oncePerHero` each hero once; `oncePerWeek` the first visitor of
 * a week; `always` every visit (a bonus it gives does not stack while the hero holds it); `oncePerPlayer`
 * once for each player; `single` once, then the object is removed.
 */
export type VisitRule = "oncePerHero" | "oncePerWeek" | "always" | "oncePerPlayer" | "single";

/** What a visit gives (docs/mechanics/map-objects.md#what-we-adopt). */
export type MapObjectEffect =
  /** One resource drawn from `pool`, an amount drawn in min…max; `firstWeek`: the amount in the game's first week. */
  | { kind: "resources"; pool: readonly ResourceId[]; min: number; max: number; firstWeek?: number }
  /** Experience to the hero (the experience bonus applies). */
  | { kind: "experience"; amount: number }
  /** The experience the hero lacks for its next level, for a fee: the object's `level` picks one of the fee options. */
  | { kind: "levelUp"; fee: readonly Partial<Resources>[] }
  /** The player picks one of the primary skills; it rises by `amount`. */
  | { kind: "primaryChoice"; options: readonly (keyof PrimarySkills)[]; amount: number }
  | { kind: "primary"; skill: keyof PrimarySkills; amount: number }
  /** The object's skill (`skill`) at basic level. */
  | { kind: "learnSkill" }
  /** The object's spell (`spell`, of the object's `level`). */
  | { kind: "learnSpell" }
  /** The hero's spell points up to the maximum. */
  | { kind: "restoreMana" }
  /**
   * A bonus on the hero with the object type as its source; `lastDayOfWeek`: its value on the last day of a
   * week; `addNow`: a movementLand bonus also adds its value to the hero's points at once.
   */
  | { kind: "bonus"; bonus: BonusSpec; lastDayOfWeek?: number; addNow?: boolean }
  /** The object's prisoner (`prisonHero`) joins the visitor's player. */
  | { kind: "freeHero" };

export interface MapObjectDef {
  visitRule: VisitRule;
  effects: MapObjectEffect[];
  /** SPRITES key of the object's frame. */
  sprite: string;
  /** The object stands on its tile (a hero visits it from next to it) instead of being stepped on. */
  blocksTile: boolean;
  /** The generator's value of the object: the treasure range it fits and its guard. */
  value: number;
  /** The generator's frequency: its chance against other objects of a fitting value. */
  frequency: number;
}

export const MAP_OBJECTS = {
  windmill: {
    visitRule: "oncePerWeek", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "resources", pool: ["mercury", "ore", "sulfur", "crystal", "gems"], min: 3, max: 6 }], // brief: docs/mechanics/map-objects.md#configts-keys
    sprite: "windmill",
    blocksTile: false,
    value: 2500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 90, // brief: docs/mechanics/map-generator.md#content-tables
  },
  waterWheel: {
    visitRule: "oncePerWeek", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "resources", pool: ["gold"], min: 1000, max: 1000, firstWeek: 500 }], // brief: docs/mechanics/map-objects.md#configts-keys
    sprite: "waterWheel",
    blocksTile: false,
    value: 750, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 30, // brief: docs/mechanics/map-generator.md#content-tables
  },
  learningStone: {
    visitRule: "oncePerHero", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "experience", amount: 1000 }], // brief: docs/mechanics/map-objects.md#configts-keys
    sprite: "learningStone",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 200, // brief: docs/mechanics/map-generator.md#content-tables
  },
  treeOfKnowledge: {
    visitRule: "oncePerHero", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "levelUp", fee: [{}, { gold: 2000 }, { gems: 10 }] }], // brief: docs/mechanics/map-objects.md#configts-keys
    sprite: "treeOfKnowledge",
    blocksTile: false,
    value: 2500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 50, // brief: docs/mechanics/map-generator.md#content-tables
  },
  arena: {
    visitRule: "oncePerHero", // fixed by the user (CL-162)
    effects: [{ kind: "primaryChoice", options: ["attack", "defense"], amount: 2 }], // fixed by the user (CL-162)
    sprite: "arena",
    blocksTile: false,
    value: 3000, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 50, // brief: docs/mechanics/map-generator.md#content-tables
  },
  attackShrine: {
    visitRule: "oncePerHero", // fixed by the user (CL-162)
    effects: [{ kind: "primary", skill: "attack", amount: 1 }], // fixed by the user (CL-162)
    sprite: "attackShrine",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  defenseShrine: {
    visitRule: "oncePerHero", // fixed by the user (CL-162)
    effects: [{ kind: "primary", skill: "defense", amount: 1 }], // fixed by the user (CL-162)
    sprite: "defenseShrine",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  powerShrine: {
    visitRule: "oncePerHero", // fixed by the user (CL-162)
    effects: [{ kind: "primary", skill: "power", amount: 1 }], // fixed by the user (CL-162)
    sprite: "powerShrine",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  knowledgeShrine: {
    visitRule: "oncePerHero", // fixed by the user (CL-162)
    effects: [{ kind: "primary", skill: "knowledge", amount: 1 }], // fixed by the user (CL-162)
    sprite: "knowledgeShrine",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  witchHut: {
    visitRule: "oncePerHero", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "learnSkill" }],
    sprite: "witchHut",
    blocksTile: false,
    value: 1500, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 80, // brief: docs/mechanics/map-generator.md#content-tables
  },
  spellShrine: {
    visitRule: "always", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "learnSpell" }],
    sprite: "spellShrine",
    blocksTile: false,
    value: 2000, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  manaWell: {
    visitRule: "always", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [
      { kind: "restoreMana" },
      // One drink a day (brief: docs/mechanics/map-objects.md#content-tables): a day marker of value 0, so the
      // always-rule turns away a second well the same day.
      { kind: "bonus", bonus: { type: "manaRegen", value: 0, mode: "add", duration: { kind: "untilEndOfDay" } } },
    ],
    sprite: "manaWell",
    blocksTile: false,
    value: 250, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  stables: {
    visitRule: "always", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [
      // brief: docs/mechanics/map-objects.md#configts-keys (+400); duration fixed by the user (CL-162)
      { kind: "bonus", bonus: { type: "movementLand", value: 400, mode: "add", duration: { kind: "untilEndOfWeek" } }, addNow: true },
    ],
    sprite: "stables",
    blocksTile: false,
    value: 200, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 40, // brief: docs/mechanics/map-generator.md#content-tables
  },
  temple: {
    visitRule: "always", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [
      // brief: docs/mechanics/map-objects.md#configts-keys (+1, +2 on day 7); duration fixed by the user (CL-162)
      { kind: "bonus", bonus: { type: "morale", value: 1, mode: "add", duration: { kind: "untilNextBattle" } }, lastDayOfWeek: 2 },
    ],
    sprite: "temple",
    blocksTile: false,
    value: 100, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  fountain: {
    visitRule: "always", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [
      // Always +1 luck until the next battle: user decision 2026-12-08 (docs/mechanics/map-objects.md#what-we-change-and-why).
      { kind: "bonus", bonus: { type: "luck", value: 1, mode: "add", duration: { kind: "untilNextBattle" } } },
    ],
    sprite: "fountain",
    blocksTile: false,
    value: 100, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 100, // brief: docs/mechanics/map-generator.md#content-tables
  },
  prison: {
    visitRule: "single", // brief: docs/mechanics/map-objects.md#content-tables
    effects: [{ kind: "freeHero" }],
    sprite: "prison",
    blocksTile: false,
    value: 5000, // brief: docs/mechanics/map-generator.md#content-tables
    frequency: 30, // brief: docs/mechanics/map-generator.md#content-tables
  },
} satisfies Record<string, MapObjectDef>;

/** The visitable object types (keys of MAP_OBJECTS). */
export type VisitableType = keyof typeof MAP_OBJECTS;

/** Whether an id is a visitable object type. */
export function isVisitableType(id: string): id is VisitableType {
  return Object.prototype.hasOwnProperty.call(MAP_OBJECTS, id);
}

/** The definition of a visitable object type, or undefined for an unknown id. */
export function mapObjectDef(id: string): MapObjectDef | undefined {
  return isVisitableType(id) ? (MAP_OBJECTS as Record<string, MapObjectDef>)[id] : undefined;
}
