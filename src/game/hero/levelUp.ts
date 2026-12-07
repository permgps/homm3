// Level-up rolls and the skill choice. docs/mechanics/primary-skills.md#level-up-primary-roll,
// docs/mechanics/secondary-skills.md#level-up-offers
import { rollState, type CommandOutcome, type GameState, type Hero, type PrimarySkills, type SkillOffer } from "../core";
import { HERO_CLASSES, SKILLS, isSkillId, type SkillId } from "../content";
import {
  MAGIC_SCHOOL_GUARANTEE_LEVELS,
  MAX_SECONDARY_SKILLS,
  PRIMARY_CHANCE_HIGH_FROM_LEVEL,
  SKILL_LEVEL_MAX,
  WISDOM_GUARANTEE_LEVELS,
} from "../config";
import type { HeroEvent } from "./events";
import { learnSkill } from "./skills";

/** The order the roll walks the cumulative chances in. */
const ROLL_ORDER: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];

/**
 * The primary skill a level-up raises, drawn once from the game RNG with the
 * class's chances for the hero's new level (hero.level, already raised by the
 * caller): the low band below PRIMARY_CHANCE_HIGH_FROM_LEVEL, the high band
 * from it on. Neither reads nor changes the hero's primary skills.
 */
export function rollPrimary(state: GameState, hero: Hero): keyof PrimarySkills {
  const { low, high } = HERO_CLASSES[hero.classId].primaryChances;
  const band = hero.level >= PRIMARY_CHANCE_HIGH_FROM_LEVEL ? high : low;
  const r = Math.floor(rollState(state) * 100);
  let acc = 0;
  for (const skill of ROLL_ORDER) {
    acc += band[skill];
    if (r < acc) return skill;
  }
  return ROLL_ORDER[ROLL_ORDER.length - 1];
}

/** The skill the Wisdom guarantee forces. */
const WISDOM: SkillId = "wisdom";
/** The four schools of magic, for the school guarantee. */
const SCHOOLS: readonly SkillId[] = ["fireMagic", "airMagic", "waterMagic", "earthMagic"];

/**
 * The skill offers of a level-up to `level` (default: hero.level, the new
 * level), 0–2 of them: the left one upgrades an owned skill below expert, the
 * right one is new, each a draw weighted by the class's skill weights; with one
 * pool empty both come from the other; Wisdom and a school are forced when
 * their guarantee is due. Each draw takes one value of the game RNG. Updates
 * hero.lastWisdomOffer / lastSchoolOffer when Wisdom / a school is offered.
 * Never offers a skill with offeredOnLevelUp false.
 */
export function rollSkillOffers(state: GameState, hero: Hero, level: number = hero.level): SkillOffer[] {
  const cls = HERO_CLASSES[hero.classId];
  const owned = new Map(hero.skills.map((s) => [s.id, s.level] as const));
  const lvl = (s: SkillId) => owned.get(s) ?? 0;
  const ids = Object.keys(SKILLS) as SkillId[];
  const open = (s: SkillId) => SKILLS[s].offeredOnLevelUp;
  // An owned skill of class weight 0 counts with weight 1 (docs/mechanics/primary-skills.md#secondary-skill-weight).
  const weight = (s: SkillId) => (cls.skillWeights[s] === 0 && lvl(s) > 0 ? 1 : cls.skillWeights[s]);

  const up = ids.filter((s) => open(s) && lvl(s) >= 1 && lvl(s) < SKILL_LEVEL_MAX);
  const fresh = hero.skills.length < MAX_SECONDARY_SKILLS ? ids.filter((s) => open(s) && lvl(s) === 0 && cls.skillWeights[s] > 0) : [];
  let wisdomDue = level - hero.lastWisdomOffer >= WISDOM_GUARANTEE_LEVELS[cls.kind];
  let schoolDue = level - hero.lastSchoolOffer >= MAGIC_SCHOOL_GUARANTEE_LEVELS[cls.kind];
  const slots = up.length && fresh.length ? [up, fresh] : up.length ? [up, up] : [fresh, fresh];

  const draw = (options: SkillId[]): SkillId => {
    const sum = options.reduce((acc, s) => acc + weight(s), 0);
    const r = Math.floor(rollState(state) * sum);
    let acc = 0;
    for (const s of options) {
      acc += weight(s);
      if (r < acc) return s;
    }
    return options[options.length - 1];
  };

  const offers: SkillOffer[] = [];
  for (const pool of slots) {
    const options = pool.filter((s) => !offers.some((o) => o.skill === s));
    if (options.length === 0) continue;
    const schools = options.filter((s) => SCHOOLS.includes(s));
    const skill = wisdomDue && options.includes(WISDOM) ? WISDOM : schoolDue && schools.length ? draw(schools) : draw(options);
    if (skill === WISDOM) wisdomDue = false;
    if (SCHOOLS.includes(skill)) schoolDue = false;
    offers.push({ skill, level: (lvl(skill) + 1) as 1 | 2 | 3 });
  }
  if (offers.some((o) => o.skill === WISDOM)) hero.lastWisdomOffer = level;
  if (offers.some((o) => SCHOOLS.includes(o.skill as SkillId))) hero.lastSchoolOffer = level;
  return offers;
}

/** Whether the hero waits for a decision: a pending level-up or a pending visit choice (PD-1, PD-3, PD-4). Pure. */
export function hasPendingChoice(state: GameState, heroId: number): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  return !!hero && (hero.levelUps.length > 0 || (hero.pendingVisit ?? null) !== null);
}

/**
 * Resolves the hero's oldest pending level-up with the skill offer at index
 * `choice` (null only for a level-up without offers). Refused with "invalid",
 * before any change, for an unknown hero, no pending level-up, a null choice
 * while offers exist or an index that names no offer. The next pending
 * level-up, if any, gets its offers drawn again against the hero's skills as
 * they now are (docs/mechanics/mana-and-experience.md#edge-cases). Mutates.
 */
export function resolveLevelUp(state: GameState, heroId: number, choice: 0 | 1 | null): CommandOutcome<HeroEvent> {
  const hero = state.heroes.find((h) => h.id === heroId);
  const offer = hero?.levelUps[0];
  if (!hero || !offer) return { ok: false, reason: "invalid" };
  if (choice === null ? offer.skills.length > 0 : !Number.isInteger(choice) || choice < 0 || choice >= offer.skills.length) {
    return { ok: false, reason: "invalid" };
  }
  const picked = choice === null ? null : offer.skills[choice];
  if (picked && !isSkillId(picked.skill)) return { ok: false, reason: "invalid" };

  hero.levelUps.shift();
  const events = picked ? learnSkill(state, heroId, picked.skill as SkillId, picked.level) : [];
  const next = hero.levelUps[0];
  if (next) next.skills = rollSkillOffers(state, hero, next.level);
  return { ok: true, events };
}
