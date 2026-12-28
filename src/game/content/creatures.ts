import type { Resources, Tier } from "../core";
import type { AbilityId, AbilitySpec } from "./abilities";
import type { DirectionId } from "./stages";

export interface CreatureDef {
  /** Faction key; "neutral" for creatures of no faction. */
  faction: string;
  tier: Tier;
  /** The line it belongs to: the id of the base creature the line grows from, its own id for a base creature. */
  line: string;
  /** Its stage in the line: 0 for a base creature (a key of STAGES). */
  stage: number;
  /** The direction it was reached by; null for a base creature. */
  direction: DirectionId | null;
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  /** Hexes per turn in battle; also sets turn order. */
  speed: number;
  /** Ammunition; 0 = melee only. */
  shots: number;
  /** Recruitment price of one creature. */
  cost: Partial<Resources> & { gold: number };
  /** Weekly growth of the creature's dwelling. */
  growth: number;
  /** Worth of one creature: AI target choice, army strength, neutral stack sizes. */
  aiValue: number;
  /** Battle worth of one creature. */
  fightValue: number;
  /** Abilities with their parameters (content/abilities.ts), those of its base included; those of a stack are read by stackDef (content/stages.ts). */
  abilities: AbilitySpec[];
  /** Those of its abilities that its stage brings: a stack that goes on keeps them. Empty for a base creature. */
  trait: readonly AbilityId[];
  /** Hexes the creature occupies in battle: 1, or 2 for a large creature. */
  size: 1 | 2;
  /** Only a summon spell brings it into a battle: never recruited, never a neutral stack, never in a starting army. */
  summonOnly?: true;
}

/**
 * Creature definitions: the neutral line-up (the eight prototype creatures and
 * the bone warrior, docs/mechanics/neutral-creatures.md#content-tables), the
 * summoned spirits and the 32 creatures of the two factions. Our own ids and
 * numbers, designed by the method of
 * docs/mechanics/creature-balance.md#design-method-for-our-creatures (stats in
 * their tier corridor, values by the weighted method, cost by the tier's gold
 * per AI value, growth by tier). Names are in i18n.
 */
export const CREATURES: Record<string, CreatureDef> = {
  // Abilities fit each creature's role: pikes against a charge, drilled parries,
  // hit and run, a caster at ease in melee, a stone guard, a mounted raider, a
  // grove keeper that heals (ids of docs/mechanics/creature-abilities.md#coverage).
  militia: { faction: "neutral", tier: 1, line: "militia", stage: 0, direction: null, attack: 4, defense: 5, minDamage: 1, maxDamage: 3, hp: 9, speed: 4, shots: 0, cost: { gold: 60 }, growth: 14, aiValue: 85, fightValue: 94, abilities: [{ id: "chargeImmunity" }], trait: [], size: 1 },
  archer: { faction: "neutral", tier: 2, line: "archer", stage: 0, direction: null, attack: 6, defense: 3, minDamage: 2, maxDamage: 3, hp: 11, speed: 4, shots: 12, cost: { gold: 105 }, growth: 8, aiValue: 135, fightValue: 119, abilities: [{ id: "shooter" }], trait: [], size: 1 },
  swordsman: { faction: "neutral", tier: 3, line: "swordsman", stage: 0, direction: null, attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 22, speed: 5, shots: 0, cost: { gold: 175 }, growth: 7, aiValue: 237, fightValue: 247, abilities: [{ id: "retaliations", params: { count: 2 } }], trait: [], size: 1 },
  bandit: { faction: "neutral", tier: 2, line: "bandit", stage: 0, direction: null, attack: 5, defense: 3, minDamage: 1, maxDamage: 4, hp: 10, speed: 6, shots: 0, cost: { gold: 95 }, growth: 8, aiValue: 123, fightValue: 119, abilities: [{ id: "strikeAndReturn" }], trait: [], size: 1 },
  cultist: { faction: "neutral", tier: 2, line: "cultist", stage: 0, direction: null, attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 11, speed: 5, shots: 6, cost: { gold: 120 }, growth: 8, aiValue: 152, fightValue: 124, abilities: [{ id: "shooter" }, { id: "noMeleePenalty" }], trait: [], size: 1 },
  sentinel: { faction: "neutral", tier: 3, line: "sentinel", stage: 0, direction: null, attack: 8, defense: 10, minDamage: 4, maxDamage: 6, hp: 30, speed: 3, shots: 0, cost: { gold: 185 }, growth: 7, aiValue: 253, fightValue: 311, abilities: [{ id: "nonLiving" }, { id: "fearless" }], trait: [], size: 1 },
  marauder: { faction: "neutral", tier: 2, line: "marauder", stage: 0, direction: null, attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 10, speed: 7, shots: 0, cost: { gold: 110 }, growth: 8, aiValue: 137, fightValue: 127, abilities: [{ id: "chargeBonus" }], trait: [], size: 1 },
  warden: { faction: "neutral", tier: 3, line: "warden", stage: 0, direction: null, attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 24, speed: 5, shots: 0, cost: { gold: 185 }, growth: 7, aiValue: 249, fightValue: 261, abilities: [{ id: "regeneration" }], trait: [], size: 1 },
  // Raised by the raising skill after a won battle (SKILLS.necromancy.raises); of no faction, so also a neutral stack.
  // Tier-1 base corridor; aiValue / fightValue by the weighted method; cost = 75 × 0.6909 ≈ 52.
  boneWarrior: { faction: "neutral", tier: 1, line: "boneWarrior", stage: 0, direction: null, attack: 5, defense: 4, minDamage: 1, maxDamage: 3, hp: 7, speed: 4, shots: 0, cost: { gold: 52 }, growth: 14, aiValue: 75, fightValue: 82, abilities: [{ id: "undead" }], trait: [], size: 1 },

  // Summoned spirits (docs/mechanics/battle-spells-air.md, -fire.md, -earth.md, -water.md, "Our creature"):
  // summon-only, tiers from the school files, stats in the tier's base corridor, aiValue / fightValue by the
  // weighted method, gold = the tier's gold per AI value × aiValue (rounded to 5), growth = TIER_GROWTH.
  airSpirit: { faction: "neutral", tier: 2, line: "airSpirit", stage: 0, direction: null, attack: 8, defense: 8, minDamage: 2, maxDamage: 6, hp: 22, speed: 7, shots: 0, cost: { gold: 225 }, growth: 8, aiValue: 287, fightValue: 271, abilities: [{ id: "fearless" }, { id: "nonLiving" }, { id: "mindImmunity" }, { id: "spellImmunity", params: { spells: ["meteorShower"] } }, { id: "elementVulnerability", params: { spells: ["armageddon", "lightningBolt", "chainLightning"], percent: 100 } }, { id: "hatred", params: { creatures: ["earthSpirit"], percent: 100 } }], trait: [], size: 1, summonOnly: true },
  fireSpirit: { faction: "neutral", tier: 4, line: "fireSpirit", stage: 0, direction: null, attack: 11, defense: 8, minDamage: 4, maxDamage: 7, hp: 32, speed: 6, shots: 0, cost: { gold: 255 }, growth: 4, aiValue: 415, fightValue: 412, abilities: [{ id: "fearless" }, { id: "nonLiving" }, { id: "mindImmunity" }, { id: "spellImmunity", params: { schools: ["fire"] } }, { id: "elementVulnerability", params: { spells: ["iceBolt", "frostRing"], percent: 100 } }, { id: "hatred", params: { creatures: ["waterSpirit"], percent: 100 } }, { id: "lineBreath", params: { element: "fire", length: 2, percent: 75, uses: 2 } }], trait: [], size: 1, summonOnly: true },
  earthSpirit: { faction: "neutral", tier: 5, line: "earthSpirit", stage: 0, direction: null, attack: 11, defense: 11, minDamage: 5, maxDamage: 9, hp: 45, speed: 4, shots: 0, cost: { gold: 285 }, growth: 3, aiValue: 467, fightValue: 529, abilities: [{ id: "fearless" }, { id: "nonLiving" }, { id: "mindImmunity" }, { id: "spellImmunity", params: { spells: ["armageddon", "lightningBolt", "chainLightning"] } }, { id: "elementVulnerability", params: { spells: ["meteorShower"], percent: 100 } }, { id: "hatred", params: { creatures: ["airSpirit"], percent: 100 } }], trait: [], size: 1, summonOnly: true },
  waterSpirit: { faction: "neutral", tier: 3, line: "waterSpirit", stage: 0, direction: null, attack: 8, defense: 9, minDamage: 3, maxDamage: 6, hp: 28, speed: 5, shots: 0, cost: { gold: 220 }, growth: 7, aiValue: 297, fightValue: 312, abilities: [{ id: "fearless" }, { id: "nonLiving" }, { id: "mindImmunity" }, { id: "spellImmunity", params: { spells: ["iceBolt", "frostRing"] } }, { id: "elementVulnerability", params: { spells: ["armageddon", "fireball", "fireBlast"], percent: 100 } }, { id: "hatred", params: { creatures: ["fireSpirit"], percent: 100 } }, { id: "lineBreath", params: { element: "ice", length: 3, percent: 60, uses: 2 } }], trait: [], size: 2, summonOnly: true },

  // Faction creatures (the line-ups of the two factions). Designed by
  // docs/mechanics/creature-balance.md#design-method-for-our-creatures: stats in the tier
  // corridor, aiValue / fightValue by the weighted method, gold = the tier's gold per AI
  // value × aiValue (rounded to 5), growth = TIER_GROWTH; each faction's weekly strength lies
  // within the tolerance of the reference average (creature-balance.md#faction-strength).
  // Upgraded creatures keep their base abilities. Spell abilities follow the library rows of
  // docs/mechanics/creature-abilities.md#coverage: the swarm's weakness on a hit is cast at
  // the reference weakness-on-hit school level 2 and power 3, with 20 % (the reference chance
  // of a single on-hit spell: blind, curse, lightning strike); the archdruid blesses like the
  // reference fixed-spell ally casters, school level 2 and power 6, 2 casts a battle (the user's
  // line-up).
  // Order.
  slinger: { faction: "order", tier: 1, line: "slinger", stage: 0, direction: null, attack: 4, defense: 2, minDamage: 1, maxDamage: 2, hp: 5, speed: 4, shots: 8, cost: { gold: 45 }, growth: 14, aiValue: 65, fightValue: 56, abilities: [{ id: "shooter" }], trait: [], size: 1 },
  hurler: { faction: "order", tier: 1, line: "slinger", stage: 1, direction: "onslaught", attack: 5, defense: 3, minDamage: 1, maxDamage: 3, hp: 5, speed: 6, shots: 12, cost: { gold: 65 }, growth: 14, aiValue: 91, fightValue: 69, abilities: [{ id: "shooter" }, { id: "noRangePenalty" }], trait: ["noRangePenalty"], size: 1 },
  shieldbearer: { faction: "order", tier: 2, line: "shieldbearer", stage: 0, direction: null, attack: 5, defense: 8, minDamage: 2, maxDamage: 3, hp: 16, speed: 4, shots: 0, cost: { gold: 110 }, growth: 8, aiValue: 137, fightValue: 154, abilities: [{ id: "retaliations", params: { count: 2 } }], trait: [], size: 1 },
  ironclad: { faction: "order", tier: 2, line: "shieldbearer", stage: 1, direction: "fortitude", attack: 6, defense: 9, minDamage: 2, maxDamage: 4, hp: 18, speed: 5, shots: 0, cost: { gold: 145 }, growth: 8, aiValue: 183, fightValue: 192, abilities: [{ id: "retaliations", params: { count: 2 } }, { id: "chargeImmunity" }], trait: ["chargeImmunity"], size: 1 },
  wolfhound: { faction: "order", tier: 3, line: "wolfhound", stage: 0, direction: null, attack: 8, defense: 5, minDamage: 2, maxDamage: 5, hp: 20, speed: 8, shots: 0, cost: { gold: 200 }, growth: 7, aiValue: 270, fightValue: 244, abilities: [{ id: "strikeAndReturn" }], trait: [], size: 1 },
  warhound: { faction: "order", tier: 3, line: "wolfhound", stage: 1, direction: "onslaught", attack: 8, defense: 6, minDamage: 3, maxDamage: 5, hp: 22, speed: 11, shots: 0, cost: { gold: 330 }, growth: 7, aiValue: 447, fightValue: 356, abilities: [{ id: "strikeAndReturn" }, { id: "noRetaliation" }], trait: ["noRetaliation"], size: 1 },
  crossbowman: { faction: "order", tier: 4, line: "crossbowman", stage: 0, direction: null, attack: 11, defense: 9, minDamage: 5, maxDamage: 8, hp: 30, speed: 5, shots: 10, cost: { gold: 295 }, growth: 4, aiValue: 483, fightValue: 398, abilities: [{ id: "shooter" }], trait: [], size: 1 },
  heavyCrossbowman: { faction: "order", tier: 4, line: "crossbowman", stage: 1, direction: "fortitude", attack: 12, defense: 10, minDamage: 5, maxDamage: 8, hp: 32, speed: 6, shots: 16, cost: { gold: 350 }, growth: 4, aiValue: 568, fightValue: 446, abilities: [{ id: "shooter" }, { id: "noMeleePenalty" }], trait: ["noMeleePenalty"], size: 1 },
  siegeCrossbowman: { faction: "order", tier: 4, line: "crossbowman", stage: 1, direction: "onslaught", attack: 13, defense: 9, minDamage: 6, maxDamage: 9, hp: 32, speed: 5, shots: 14, cost: { gold: 345 }, growth: 4, aiValue: 565, fightValue: 466, abilities: [{ id: "shooter" }, { id: "noObstaclePenalty" }, { id: "defenseReduction", params: { percent: 20 } }], trait: ["noObstaclePenalty", "defenseReduction"], size: 1 },
  standardBearer: { faction: "order", tier: 5, line: "standardBearer", stage: 0, direction: null, attack: 11, defense: 13, minDamage: 8, maxDamage: 12, hp: 50, speed: 5, shots: 0, cost: { gold: 395 }, growth: 3, aiValue: 646, fightValue: 673, abilities: [{ id: "moraleAura", params: { value: 1, side: "own" } }], trait: [], size: 1 },
  guardCaptain: { faction: "order", tier: 5, line: "standardBearer", stage: 1, direction: "fortitude", attack: 13, defense: 14, minDamage: 9, maxDamage: 14, hp: 55, speed: 7, shots: 0, cost: { gold: 555 }, growth: 3, aiValue: 909, fightValue: 856, abilities: [{ id: "moraleAura", params: { value: 1, side: "own" } }, { id: "luckAura", params: { value: 1, side: "own" } }], trait: ["luckAura"], size: 1 },
  templar: { faction: "order", tier: 6, line: "templar", stage: 0, direction: null, attack: 15, defense: 14, minDamage: 14, maxDamage: 20, hp: 90, speed: 6, shots: 0, cost: { gold: 805 }, growth: 2, aiValue: 1405, fightValue: 1394, abilities: [{ id: "mindImmunity" }], trait: [], size: 1 },
  paladin: { faction: "order", tier: 6, line: "templar", stage: 1, direction: "onslaught", attack: 16, defense: 16, minDamage: 16, maxDamage: 24, hp: 95, speed: 8, shots: 0, cost: { gold: 1345 }, growth: 2, aiValue: 2345, fightValue: 2066, abilities: [{ id: "mindImmunity" }, { id: "noRetaliation" }], trait: ["noRetaliation"], size: 1 },
  oathkeeper: { faction: "order", tier: 6, line: "templar", stage: 1, direction: "fortitude", attack: 16, defense: 18, minDamage: 20, maxDamage: 28, hp: 120, speed: 7, shots: 0, cost: { gold: 1245 }, growth: 2, aiValue: 2173, fightValue: 2055, abilities: [{ id: "mindImmunity" }, { id: "magicResistanceAura", params: { percent: 20 } }, { id: "retaliations", params: { count: 2 } }], trait: ["magicResistanceAura", "retaliations"], size: 1 },
  sunLion: { faction: "order", tier: 7, line: "sunLion", stage: 0, direction: null, attack: 19, defense: 18, minDamage: 30, maxDamage: 45, hp: 190, speed: 9, shots: 0, cost: { gold: 2240 }, growth: 1, aiValue: 4223, fightValue: 3708, abilities: [{ id: "attackAllAdjacent" }], trait: [], size: 2 },
  giantLion: { faction: "order", tier: 7, line: "sunLion", stage: 1, direction: "onslaught", attack: 24, defense: 22, minDamage: 35, maxDamage: 50, hp: 260, speed: 12, shots: 0, cost: { gold: 3890 }, growth: 1, aiValue: 7338, fightValue: 6025, abilities: [{ id: "attackAllAdjacent" }, { id: "moraleAura", params: { value: -1, side: "enemy" } }], trait: ["moraleAura"], size: 2 },
  // Forest.
  hornetSwarm: { faction: "forest", tier: 1, line: "hornetSwarm", stage: 0, direction: null, attack: 3, defense: 2, minDamage: 1, maxDamage: 3, hp: 4, speed: 7, shots: 0, cost: { gold: 45 }, growth: 14, aiValue: 67, fightValue: 56, abilities: [{ id: "flying" }], trait: [], size: 1 },
  royalSwarm: { faction: "forest", tier: 1, line: "hornetSwarm", stage: 1, direction: "fortitude", attack: 4, defense: 3, minDamage: 1, maxDamage: 3, hp: 4, speed: 9, shots: 0, cost: { gold: 55 }, growth: 14, aiValue: 78, fightValue: 61, abilities: [{ id: "flying" }, { id: "spellOnHit", params: { spell: ["weakness"], chance: 20, schoolLevel: 2, power: 3 } }], trait: ["spellOnHit"], size: 1 },
  falconer: { faction: "forest", tier: 2, line: "falconer", stage: 0, direction: null, attack: 6, defense: 4, minDamage: 2, maxDamage: 4, hp: 10, speed: 5, shots: 10, cost: { gold: 120 }, growth: 8, aiValue: 154, fightValue: 124, abilities: [{ id: "shooter" }], trait: [], size: 1 },
  masterFalconer: { faction: "forest", tier: 2, line: "falconer", stage: 1, direction: "onslaught", attack: 7, defense: 5, minDamage: 2, maxDamage: 5, hp: 12, speed: 6, shots: 16, cost: { gold: 165 }, growth: 8, aiValue: 207, fightValue: 158, abilities: [{ id: "shooter" }, { id: "noRangePenalty" }], trait: ["noRangePenalty"], size: 1 },
  boar: { faction: "forest", tier: 3, line: "boar", stage: 0, direction: null, attack: 9, defense: 6, minDamage: 3, maxDamage: 6, hp: 26, speed: 6, shots: 0, cost: { gold: 230 }, growth: 7, aiValue: 315, fightValue: 312, abilities: [{ id: "defenseReduction", params: { percent: 20 } }], trait: [], size: 2 },
  tusker: { faction: "forest", tier: 3, line: "boar", stage: 1, direction: "onslaught", attack: 10, defense: 7, minDamage: 3, maxDamage: 7, hp: 30, speed: 7, shots: 0, cost: { gold: 295 }, growth: 7, aiValue: 399, fightValue: 378, abilities: [{ id: "defenseReduction", params: { percent: 40 } }], trait: ["defenseReduction"], size: 2 },
  brownBear: { faction: "forest", tier: 4, line: "brownBear", stage: 0, direction: null, attack: 12, defense: 10, minDamage: 6, maxDamage: 9, hp: 36, speed: 5, shots: 0, cost: { gold: 295 }, growth: 4, aiValue: 480, fightValue: 501, abilities: [{ id: "fearless" }], trait: [], size: 2 },
  rogueBear: { faction: "forest", tier: 4, line: "brownBear", stage: 1, direction: "onslaught", attack: 13, defense: 9, minDamage: 5, maxDamage: 8, hp: 40, speed: 6, shots: 0, cost: { gold: 330 }, growth: 4, aiValue: 541, fightValue: 541, abilities: [{ id: "fearless" }, { id: "doubleStrike" }], trait: ["doubleStrike"], size: 2 },
  stoneBear: { faction: "forest", tier: 4, line: "brownBear", stage: 1, direction: "fortitude", attack: 12, defense: 12, minDamage: 6, maxDamage: 9, hp: 42, speed: 5, shots: 0, cost: { gold: 325 }, growth: 4, aiValue: 533, fightValue: 560, abilities: [{ id: "fearless" }, { id: "retaliations", params: { count: 2 } }], trait: ["retaliations"], size: 2 },
  druid: { faction: "forest", tier: 5, line: "druid", stage: 0, direction: null, attack: 10, defense: 9, minDamage: 9, maxDamage: 13, hp: 35, speed: 5, shots: 8, cost: { gold: 385 }, growth: 3, aiValue: 632, fightValue: 509, abilities: [{ id: "shooter" }], trait: [], size: 1 },
  archdruid: { faction: "forest", tier: 5, line: "druid", stage: 1, direction: "fortitude", attack: 11, defense: 11, minDamage: 10, maxDamage: 14, hp: 40, speed: 6, shots: 12, cost: { gold: 495 }, growth: 3, aiValue: 807, fightValue: 618, abilities: [{ id: "shooter" }, { id: "spellcaster", params: { spells: ["bless"], casts: 2, schoolLevel: 2, power: 6, target: "ally", choice: "fixed" } }], trait: ["spellcaster"], size: 1 },
  thornDruid: { faction: "forest", tier: 5, line: "druid", stage: 1, direction: "onslaught", attack: 12, defense: 10, minDamage: 11, maxDamage: 14, hp: 38, speed: 6, shots: 12, cost: { gold: 500 }, growth: 3, aiValue: 816, fightValue: 622, abilities: [{ id: "shooter" }, { id: "spellOnHit", params: { spell: ["weakness"], chance: 20, schoolLevel: 2, power: 3 } }], trait: ["spellOnHit"], size: 1 },
  werewolf: { faction: "forest", tier: 6, line: "werewolf", stage: 0, direction: null, attack: 16, defense: 13, minDamage: 15, maxDamage: 22, hp: 85, speed: 8, shots: 0, cost: { gold: 950 }, growth: 2, aiValue: 1655, fightValue: 1494, abilities: [{ id: "regeneration" }], trait: [], size: 1 },
  packLeader: { faction: "forest", tier: 6, line: "werewolf", stage: 1, direction: "onslaught", attack: 17, defense: 15, minDamage: 18, maxDamage: 26, hp: 90, speed: 10, shots: 0, cost: { gold: 1545 }, growth: 2, aiValue: 2694, fightValue: 2201, abilities: [{ id: "regeneration" }, { id: "noRetaliation" }], trait: ["noRetaliation"], size: 1 },
  emeraldSerpent: { faction: "forest", tier: 7, line: "emeraldSerpent", stage: 0, direction: null, attack: 18, defense: 17, minDamage: 35, maxDamage: 50, hp: 170, speed: 11, shots: 0, cost: { gold: 2340 }, growth: 1, aiValue: 4413, fightValue: 3587, abilities: [{ id: "breath" }, { id: "lineBreath", params: { element: "acid", length: 3, percent: 75, uses: 2 } }], trait: [], size: 2 },
  ancientSerpent: { faction: "forest", tier: 7, line: "emeraldSerpent", stage: 1, direction: "fortitude", attack: 25, defense: 24, minDamage: 40, maxDamage: 55, hp: 240, speed: 14, shots: 0, cost: { gold: 4360 }, growth: 1, aiValue: 8218, fightValue: 6394, abilities: [{ id: "breath" }, { id: "lineBreath", params: { element: "acid", length: 3, percent: 75, uses: 2 } }, { id: "magicResistance", params: { percent: 20 } }], trait: ["magicResistance"], size: 2 },
};

/** Creatures of no faction: the generator places them as neutral stacks. */
export const NEUTRAL_CREATURES = Object.keys(CREATURES).filter((id) => CREATURES[id].faction === "neutral" && !CREATURES[id].summonOnly);
