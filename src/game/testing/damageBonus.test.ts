// The largest summed damage bonus of everything that was added on top of the reference rules, read from the constants
// and tables: surround, the increases of a stack's level, the banner, the two rank titles of one hero. These add up in one sum of
// increasers (battle/rules.ts damageRange). A point of attack counts 5 %, its value while attack is not below the
// target's defence. Relief is a factor on the damage, not a part of the sum: it only lowers a melee strike, and a shot
// from a hill is measured on its own. Bonds of heroes change luck, morale and knowledge, not damage.
//
// What the sum leaves out: under the fire spell Frenzy (docs/mechanics/battle-spells-fire.md#frenzy) the defence of the
// increases and of the banner works as attack too, four points or 20 % more at 100 % of the defence (no or basic fire magic),
// 30 % at advanced and 40 % at expert. All novelties then add 85, 95 or 105 % of the weapon's damage instead of 65 %,
// above the ceiling for the one round of the spell. The ceiling is held for strikes without that spell.
import { describe, expect, it } from "vitest";
import { ATTACK_BONUS_PER_POINT, BANNER_ATTACK, LEVEL_INCREASES, RANK_LEVELS, SURROUND_DAMAGE_STEP, SURROUND_MAX_ALLIES } from "../config";
import { BATTLE_RELIEF, HERO_CLASSES, RANK_TITLES, rankTitle, rankTitlesOf } from "../content";

/** The user's ceiling, in percent. */
const CEILING = 70;

const percent = (share: number) => Math.round(share * 100);
const ofAttack = (points: number) => percent(points * ATTACK_BONUS_PER_POINT);

/** Bonus types of titles that raise the damage of the hero's creatures, and those that do not. A new type must be sorted. */
const RAISES = { melee: ["attack", "meleeAttack", "meleeDamagePercent"], ranged: ["attack", "rangedAttack", "rangedDamagePercent"] };
const NOT_CREATURE_DAMAGE = ["damageReductionPercent", "morale", "movementLandPercent", "goldPerDay", "magicResistance", "manaMaxPercent", "spellDuration", "spellDamagePercent", "scoutingRadius", "speed", "luck", "manaRegen", "spellPower"];

/** What the title adds to a strike of the kind, in percent. */
function titleBonus(id: string, kind: keyof typeof RAISES): number {
  return rankTitle(id)!.bonuses.filter((b) => RAISES[kind].includes(b.type)).reduce((sum, b) => sum + (b.type.endsWith("Percent") ? b.value : ofAttack(b.value)), 0);
}

/** The best titles one hero can have for the kind of strike: the best of each level of the best class. */
function bestTitles(kind: keyof typeof RAISES): number[] {
  const classes = Object.keys(HERO_CLASSES).map((classId) => RANK_LEVELS.map((level) => Math.max(0, ...rankTitlesOf(classId, level).map((id) => titleBonus(id, kind)))));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return classes.sort((a, b) => sum(b) - sum(a))[0];
}

const surround = percent(SURROUND_DAMAGE_STEP * SURROUND_MAX_ALLIES);
/** All the increases add up at the highest level. */
const levels = ofAttack(LEVEL_INCREASES.reduce((sum, x) => sum + (x.attack ?? 0), 0));
const banner = ofAttack(BANNER_ATTACK);
const [meleeFirst, meleeSecond] = bestTitles("melee");
const melee = surround + levels + banner + meleeFirst + meleeSecond;

const hill = Math.max(0, ...Object.values(BATTLE_RELIEF).map((r) => r.shotFromPercent));
const shooterTitles = bestTitles("ranged").reduce((a, b) => a + b, 0);
/** (100 + levels + banner + the shooter titles) × the hill, less the 100 of the strike itself. */
const shot = ((100 + levels + banner + shooterTitles) * (100 + hill)) / 100 - 100;

describe("the largest damage bonus of all novelties at once", () => {
  it("every bonus of a title is sorted into what raises a strike and what does not", () => {
    const known = [...RAISES.melee, ...RAISES.ranged, ...NOT_CREATURE_DAMAGE];
    const unsorted = Object.values(RANK_TITLES).flatMap((title) => title.bonuses.map((b) => b.type)).filter((type) => !known.includes(type));
    expect(unsorted).toEqual([]);
  });

  it(`melee: surround ${surround} + level 30 ${levels} + banner ${banner} + titles ${meleeFirst} and ${meleeSecond} = +${melee} %, at most +${CEILING} %`, () => {
    expect(melee).toBeLessThanOrEqual(CEILING);
  });

  it(`a shot from a hill: (100 + level 30 ${levels} + banner ${banner} + shooter titles ${shooterTitles}) × hill ${100 + hill} % = +${shot} %, at most +${CEILING} %`, () => {
    expect(shot).toBeLessThanOrEqual(CEILING);
  });
});
