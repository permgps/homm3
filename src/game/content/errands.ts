// The errands a player's board offers: ten single ones and two chains of three
// steps (docs/mechanics/errands.md#content-tables). Pure data: the rule reads an
// entry's fields, never its id. Names and texts are in i18n (ru.errands).
import type { ErrandDifficulty, PrimarySkills, ResourceId, Tier } from "../core";
import type { ArtifactDef } from "./artifacts";

/** What a success brings. Where several things are listed, one of them is drawn with equal chance. */
export type ErrandReward =
  | { kind: "gold"; amount: number }
  | { kind: "resource"; pool: ResourceId[]; amount: number }
  /** `weeks` of growth of the basic creature of one of `tiers`, of the player's faction. */
  | { kind: "creatures"; tiers: Tier[]; weeks: number }
  /** An artifact of the value class. */
  | { kind: "artifact"; class: ArtifactDef["class"] }
  | { kind: "primary"; options: (keyof PrimarySkills)[]; amount: number }
  /** A new hero in the player's tavern, hired for nothing. */
  | { kind: "hero" };

export interface ErrandStep {
  difficulty: ErrandDifficulty;
  /** Days the hero is away. */
  days: number;
  reward: ErrandReward[];
}

export interface ErrandDef {
  /** Who fits: a hero of a class named, or with a skill named at any level. */
  fits: { classes: string[]; skills: string[] };
  /** A chain: its steps come one after another, and a player completes it once per game. */
  chain: boolean;
  /** The steps of a chain in order; a single errand has one. */
  steps: ErrandStep[];
}

const RARE: readonly ResourceId[] = ["crystal", "gems", "sulfur", "mercury"];

// The size of a reward by difficulty (docs/mechanics/errands.md#content-tables).
const GOLD: Record<ErrandDifficulty, number> = { easy: 1000, medium: 2000, hard: 3500 };
const COMMON_AMOUNT = 5;
const RARE_AMOUNT = 4;
const CROWN_DEBT = 5000;
const CROWN_DEBT_RARE = 6;

const easy = (...reward: ErrandReward[]): ErrandStep => ({ difficulty: "easy", days: 2, reward });
const medium = (days: 3 | 4, ...reward: ErrandReward[]): ErrandStep => ({ difficulty: "medium", days, reward });
const hard = (...reward: ErrandReward[]): ErrandStep => ({ difficulty: "hard", days: 5, reward });

const gold = (amount: number): ErrandReward => ({ kind: "gold", amount });
const resource = (amount: number, ...pool: ResourceId[]): ErrandReward => ({ kind: "resource", pool, amount });
const recruits = (...tiers: Tier[]): ErrandReward => ({ kind: "creatures", tiers, weeks: 1 });
const primary = (...options: (keyof PrimarySkills)[]): ErrandReward => ({ kind: "primary", options, amount: 1 });

/** A single errand for heroes of `classes` or with one of `skills`. */
const single = (classes: string[], skills: string[], step: ErrandStep): ErrandDef => ({ fits: { classes, skills }, chain: false, steps: [step] });
/** A chain of three steps, each with the gold of its difficulty; the last one adds the chain's `result`. */
const chainOf = (skills: string[], ...result: ErrandReward[]): ErrandDef => ({
  fits: { classes: [], skills },
  chain: true,
  steps: [easy(gold(GOLD.easy)), medium(3, gold(GOLD.medium)), hard(gold(GOLD.hard), ...result)],
});

export const ERRANDS = {
  escortCaravan: single([], ["logistics", "pathfinding"], easy(gold(GOLD.easy))),
  drillRecruits: single(["marshal"], ["leadership"], easy(recruits(1, 2))),
  clearRoad: single([], ["scouting", "offense"], easy(resource(COMMON_AMOUNT, "wood", "ore"))),
  tendVillage: single(["chaplain"], ["firstAid"], easy(gold(GOLD.easy))),
  trackBeast: single(["hunter"], ["archery"], medium(3, recruits(3))),
  oldArchive: single(["seer"], ["scholar", "wisdom"], medium(3, { kind: "artifact", class: "treasure" })),
  borderTalks: single([], ["diplomacy", "estates"], medium(4, resource(RARE_AMOUNT, ...RARE))),
  sunkenShrine: single([], ["waterMagic", "mysticism"], hard(primary("power", "knowledge"))),
  veteransOath: single(["marshal", "hunter"], ["tactics"], hard(recruits(4, 5))),
  wanderingSword: single([], ["leadership", "diplomacy"], hard({ kind: "hero" })),

  // The dark lighthouse: tracks on the shore, the keeper, the fire.
  darkLighthouse: chainOf(["airMagic", "scouting"], { kind: "artifact", class: "minor" }, primary("knowledge")),
  // The debtor of the crown: the receipt, the witness, the court.
  crownDebtor: chainOf(["estates", "diplomacy"], gold(CROWN_DEBT), ...RARE.map((r) => resource(CROWN_DEBT_RARE, r))),
} satisfies Record<string, ErrandDef>;

export type ErrandId = keyof typeof ERRANDS;

/** The definition of an errand id (the table is open: tests add their own), or undefined for an unknown id. */
export function errandDef(id: string): ErrandDef | undefined {
  const table = ERRANDS as Record<string, ErrandDef>;
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;
}

/** What the offer asks for: the step of a chain, or the only step of a single errand (`step` null). Undefined for neither. */
export function errandStep(id: string, step: number | null): ErrandStep | undefined {
  const def = errandDef(id);
  return def && def.chain === (step !== null) ? def.steps[step ?? 0] : undefined;
}
