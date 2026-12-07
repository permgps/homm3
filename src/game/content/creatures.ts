import type { Resources, Tier } from "../core";

export interface CreatureDef {
  /** Faction key; "neutral" for creatures of no faction. */
  faction: string;
  tier: Tier;
  upgraded: boolean;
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
  /** Semantic sprite name, resolved to an atlas frame in render/sprites.ts. */
  sprite: string;
  /** May appear as a neutral stack on the adventure map. */
  neutral: boolean;
}

/**
 * Prototype creatures: our own ids and numbers, designed by the method of
 * docs/mechanics/creature-balance.md#design-method-for-our-creatures (stats in
 * their tier corridor, values by the weighted method, cost by the tier's gold
 * per AI value, growth by tier). Names are in i18n.
 */
export const CREATURES: Record<string, CreatureDef> = {
  // Player troops.
  militia: { faction: "neutral", tier: 1, upgraded: false, attack: 4, defense: 5, minDamage: 1, maxDamage: 3, hp: 9, speed: 4, shots: 0, cost: { gold: 60 }, growth: 14, aiValue: 85, fightValue: 94, sprite: "unitBlueSoldier", neutral: false },
  archer: { faction: "neutral", tier: 2, upgraded: false, attack: 6, defense: 3, minDamage: 2, maxDamage: 3, hp: 11, speed: 4, shots: 12, cost: { gold: 105 }, growth: 8, aiValue: 135, fightValue: 119, sprite: "unitBlueScout", neutral: false },
  swordsman: { faction: "neutral", tier: 3, upgraded: false, attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 22, speed: 5, shots: 0, cost: { gold: 175 }, growth: 7, aiValue: 237, fightValue: 247, sprite: "unitBlueKnight", neutral: false },
  // Neutral stacks.
  bandit: { faction: "neutral", tier: 2, upgraded: false, attack: 5, defense: 3, minDamage: 1, maxDamage: 4, hp: 10, speed: 6, shots: 0, cost: { gold: 95 }, growth: 8, aiValue: 123, fightValue: 119, sprite: "unitRedSoldier", neutral: true },
  cultist: { faction: "neutral", tier: 2, upgraded: false, attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 11, speed: 5, shots: 6, cost: { gold: 120 }, growth: 8, aiValue: 152, fightValue: 124, sprite: "unitRedMage", neutral: true },
  sentinel: { faction: "neutral", tier: 3, upgraded: false, attack: 8, defense: 10, minDamage: 4, maxDamage: 6, hp: 30, speed: 3, shots: 0, cost: { gold: 185 }, growth: 7, aiValue: 253, fightValue: 311, sprite: "unitGreySentinel", neutral: true },
  marauder: { faction: "neutral", tier: 2, upgraded: false, attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 10, speed: 7, shots: 0, cost: { gold: 110 }, growth: 8, aiValue: 137, fightValue: 127, sprite: "unitGreySoldier", neutral: true },
  warden: { faction: "neutral", tier: 3, upgraded: false, attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 24, speed: 5, shots: 0, cost: { gold: 185 }, growth: 7, aiValue: 249, fightValue: 261, sprite: "unitGreenWarden", neutral: true },
  // Raised by the raising skill after a won battle (SKILLS.necromancy.raises); not placed on the map in stage 1.
  // Tier-1 base corridor; aiValue / fightValue by the weighted method; cost = 75 × 0.6909 ≈ 52.
  boneWarrior: { faction: "neutral", tier: 1, upgraded: false, attack: 5, defense: 4, minDamage: 1, maxDamage: 3, hp: 7, speed: 4, shots: 0, cost: { gold: 52 }, growth: 14, aiValue: 75, fightValue: 82, sprite: "boneWarrior", neutral: false },
};

export const NEUTRAL_CREATURES = Object.keys(CREATURES).filter((id) => CREATURES[id].neutral);
