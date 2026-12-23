import type { ArmyRef, ArtifactLocation, BonusDuration, BonusType, PrimarySkills, SkillOffer, SlotId } from "../core";

/**
 * What happened to a hero: experience and levels, skills, timed effects, spell
 * points and raised creatures. Only files under hero/ construct these; other
 * modules forward the events the hero functions return.
 */
export type HeroEvent =
  /** Experience actually added (after the experience bonus). */
  | { type: "expGained"; heroId: number; amount: number }
  /** A level reached: the primary skill it raised and the skill offers it holds (one event per level, in order). */
  | { type: "levelUp"; heroId: number; level: number; primary: keyof PrimarySkills; skills: SkillOffer[] }
  | { type: "skillLearned"; heroId: number; skill: string; level: 1 | 2 | 3 }
  /** The hero picked a title (a RANK_TITLES key). */
  | { type: "rankChosen"; heroId: number; rank: string }
  /** The hero's own primary skill rose by `amount` (a map object). */
  | { type: "primaryChanged"; heroId: number; skill: keyof PrimarySkills; amount: number }
  | { type: "heroEffectAdded"; heroId: number; bonusType: BonusType; duration: BonusDuration }
  | { type: "manaRestored"; heroId: number; amount: number; full: boolean }
  | { type: "creaturesRaised"; heroId: number; creature: string; count: number }
  | { type: "artifactEquipped"; heroId: number; artifact: string; slot: SlotId }
  | { type: "artifactUnequipped"; heroId: number; artifact: string; slot: SlotId }
  /** Equipping the last part of a combination put the combination in `slot`. */
  | { type: "artifactAssembled"; heroId: number; artifact: string; slot: SlotId }
  | { type: "artifactDisassembled"; heroId: number; artifact: string; slot: SlotId }
  /** `to` is where it landed on the receiving hero. */
  | { type: "artifactTransferred"; fromHeroId: number; toHeroId: number; artifact: string; to: ArtifactLocation }
  | { type: "stackMoved"; from: ArmyRef; fromSlot: number; to: ArmyRef; toSlot: number }
  | { type: "stackSplit"; ref: ArmyRef; fromSlot: number; toSlot: number; count: number }
  | { type: "heroDismissed"; heroId: number; owner: number };

/** Every HeroEvent type; the Record type makes the compiler demand new ones here. */
export const HERO_EVENT_TYPES: Record<HeroEvent["type"], true> = {
  expGained: true,
  levelUp: true,
  skillLearned: true,
  rankChosen: true,
  primaryChanged: true,
  heroEffectAdded: true,
  manaRestored: true,
  creaturesRaised: true,
  artifactEquipped: true,
  artifactUnequipped: true,
  artifactAssembled: true,
  artifactDisassembled: true,
  artifactTransferred: true,
  stackMoved: true,
  stackSplit: true,
  heroDismissed: true,
};
