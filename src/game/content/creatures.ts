export interface CreatureDef {
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  /** Hexes per turn in battle; also sets turn order. */
  speed: number;
  /** Ammunition; 0 = melee only. */
  shots: number;
  /** Value of one creature: experience reward, AI target choice, neutral stack sizes. */
  power: number;
  /** Semantic sprite name, resolved to an atlas frame in render/sprites.ts. */
  sprite: string;
  /** May appear as a neutral stack on the adventure map. */
  neutral: boolean;
}

/**
 * Prototype creatures: our own ids and numbers (placeholders until the
 * factions are designed). Keep stats small and readable. Names are in i18n.
 */
export const CREATURES: Record<string, CreatureDef> = {
  // Player troops.
  militia: { attack: 4, defense: 5, minDamage: 1, maxDamage: 3, hp: 10, speed: 4, shots: 0, power: 6, sprite: "unitBlueSoldier", neutral: false },
  archer: { attack: 6, defense: 3, minDamage: 2, maxDamage: 3, hp: 10, speed: 4, shots: 12, power: 10, sprite: "unitBlueScout", neutral: false },
  swordsman: { attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 22, speed: 5, shots: 0, power: 16, sprite: "unitBlueKnight", neutral: false },
  // Neutral stacks.
  bandit: { attack: 5, defense: 3, minDamage: 1, maxDamage: 4, hp: 8, speed: 6, shots: 0, power: 6, sprite: "unitRedSoldier", neutral: true },
  cultist: { attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 11, speed: 5, shots: 6, power: 10, sprite: "unitRedMage", neutral: true },
  sentinel: { attack: 8, defense: 12, minDamage: 4, maxDamage: 6, hp: 40, speed: 3, shots: 0, power: 28, sprite: "unitGreySentinel", neutral: true },
  marauder: { attack: 6, defense: 4, minDamage: 2, maxDamage: 3, hp: 10, speed: 7, shots: 0, power: 8, sprite: "unitGreySoldier", neutral: true },
  warden: { attack: 7, defense: 8, minDamage: 3, maxDamage: 5, hp: 24, speed: 5, shots: 0, power: 19, sprite: "unitGreenWarden", neutral: true },
};

export const NEUTRAL_CREATURES = Object.keys(CREATURES).filter((id) => CREATURES[id].neutral);
