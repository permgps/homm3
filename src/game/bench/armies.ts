// Two armies of one faction and of equal strength, one of melee stacks only, the other half of shooters: what each is
// made of and who won. docs/mechanics/battle-zones.md#bench
import { newStack, type ArmySlot, type Tier } from "../core";
import { CREATURES, FACTIONS, type FactionId } from "../content";

/** The strength of an army (armyStrength without a hero: the AI value of its creatures). */
const ARMY_STRENGTH = 30_000;
const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

export const ARMY_KINDS = ["meleeOnly", "halfShooters"] as const;
export type ArmyKind = (typeof ARMY_KINDS)[number];

/** Battle `index` of a run: bit 0 says who begins, bit 1 the faction, bit 2 the stage of the creatures (0 basic, 1 upgraded). */
export interface ArmiesBattle {
  /** The kind of army on the attacker's side, then on the defender's. */
  kinds: [ArmyKind, ArmyKind];
  faction: FactionId;
  stage: 0 | 1;
}

export function armiesBattle(index: number, factions: readonly FactionId[]): ArmiesBattle {
  const kinds: [ArmyKind, ArmyKind] = index & 1 ? ["halfShooters", "meleeOnly"] : ["meleeOnly", "halfShooters"];
  return { kinds, faction: factions[(index >> 1) & 1], stage: ((index >> 2) & 1) as 0 | 1 };
}

/** The creature of every tier of the faction at the stage; of two upgraded forms the one that goes for attack: the greatest attack less defense. */
export function linesOf(faction: FactionId, stage: 0 | 1): string[] {
  const edge = (id: string) => CREATURES[id].attack - CREATURES[id].defense;
  return TIERS.map((tier) => {
    const { base, upgraded } = FACTIONS[faction].creatures[tier];
    return stage === 0 ? base : upgraded.reduce((best, id) => (edge(id) > edge(best) ? id : best));
  });
}

/**
 * The army of a kind: one stack of every melee line, or half of the strength in the shooter lines and half in the melee
 * lines; the lines of a half share it equally, each in whole creatures, the nearest number.
 */
export function benchArmy(kind: ArmyKind, faction: FactionId, stage: 0 | 1): ArmySlot[] {
  const lines = linesOf(faction, stage);
  const shooters = lines.filter((id) => CREATURES[id].shots > 0);
  const melee = lines.filter((id) => CREATURES[id].shots === 0);
  const half = kind === "meleeOnly" ? 0 : ARMY_STRENGTH / 2;
  const stacks = (ids: string[], strength: number) => ids.map((id) => newStack(id, Math.max(1, Math.round(strength / ids.length / CREATURES[id].aiValue))));
  return [...stacks(kind === "meleeOnly" ? [] : shooters, half), ...stacks(melee, ARMY_STRENGTH - half)];
}
