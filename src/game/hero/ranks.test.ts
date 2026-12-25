// Titles of a hero: when the choice waits, in which order it is answered, and what each title gives.
// Oracle: docs/mechanics/rank-titles.md; the numbers of the bonuses are literals copied from its table.
import { afterEach, describe, expect, it } from "vitest";
import { RANK_LEVELS } from "../config";
import { CREATURES, HERO_CLASSES, RANK_TITLES, rankTitle, rankTitlesOf, type CreatureDef, type RankTitleId } from "../content";
import { createBattle, damageRange, luckOf, moraleOf } from "../battle";
import { breakdown, heroBonuses, total, unitBonuses } from "../bonus";
import { spellEffectValue, spellPower, spellRounds, resistChance } from "../magic";
import { dailyIncome, startNewDay } from "../adventure";
import type { BattleState, BonusType, GameState, Hero } from "../core";
import { addHero, battleOf, flatWorld } from "../testing";
import { addExperience, chooseRank, hasPendingChoice, heroMovementPoints, maxMana, pendingRank, regenerateMana, resolveLevelUp, scoutingRadius } from ".";

const EXP_LEVEL_4 = 3200;
const EXP_LEVEL_5 = 4600;
const EXP_LEVEL_10 = 14_700;

/** A hero of each class (docs/mechanics/primary-skills.md). */
const HERO_OF: Record<string, string> = { marshal: "orderMarshalVane", chaplain: "orderChaplainCrane", hunter: "forestHunterCrane", seer: "forestSeerVane" };

/** The two titles of each class at 5 and at 10, in the order of the table. */
const PAIRS: Record<string, [string[], string[]]> = {
  marshal: [["wallCommander", "breachCommander"], ["warlord", "quartermaster"]],
  chaplain: [["protector", "bookman"], ["abbot", "luminary"]],
  hunter: [["pathguide", "archerSergeant"], ["houndmaster", "thicketMaster"]],
  seer: [["herbalist", "stormcaller"], ["diviner", "circleKeeper"]],
};

function worldWith(classId = "marshal"): { state: GameState; hero: Hero } {
  const state = flatWorld(16, 16);
  const hero = addHero(state, { x: 5, y: 5, defId: HERO_OF[classId], army: [{ creature: "militia", count: 10 }] });
  return { state, hero };
}

/** Answers the waiting skills with the first offer until a title or nothing waits. */
function learnSkills(state: GameState, hero: Hero): void {
  while (hero.levelUps.length > 0 && !pendingRank(hero)) {
    expect(resolveLevelUp(state, hero.id, hero.levelUps[0].skills.length > 0 ? 0 : null).ok).toBe(true);
  }
}

describe("the table", () => {
  it("has sixteen titles: two of each class at level 5 and at level 10, in the brief's order", () => {
    expect(RANK_LEVELS).toEqual([5, 10]);
    expect(Object.keys(RANK_TITLES)).toEqual(Object.values(PAIRS).flat(2));
    for (const [classId, [five, ten]] of Object.entries(PAIRS)) {
      expect(classId in HERO_CLASSES).toBe(true);
      expect(rankTitlesOf(classId, 5)).toEqual(five);
      expect(rankTitlesOf(classId, 10)).toEqual(ten);
    }
    expect(rankTitlesOf("marshal", 6)).toEqual([]);
    expect(rankTitle("noSuchTitle")).toBeUndefined();
    expect(rankTitle("constructor")).toBeUndefined();
  });

  it("every title has one or two permanent bonuses", () => {
    for (const [id, def] of Object.entries(RANK_TITLES)) {
      expect(def.bonuses.length, id).toBeGreaterThanOrEqual(1);
      expect(def.bonuses.length, id).toBeLessThanOrEqual(2);
      for (const b of def.bonuses) expect([b.mode, b.duration], id).toEqual(["add", { kind: "permanent" }]);
    }
  });
});

describe("the waiting choice", () => {
  it("a new hero has no title, and below level 5 none waits", () => {
    const { state, hero } = worldWith();
    expect(hero.ranks).toEqual([]);
    addExperience(state, hero.id, EXP_LEVEL_4);
    learnSkills(state, hero);
    expect([hero.level, pendingRank(hero), hasPendingChoice(state, hero.id)]).toEqual([4, null, false]);
  });

  for (const [classId, [five, ten]] of Object.entries(PAIRS)) {
    it(`${classId}: at levels 5 and 10 one of two titles of the class is chosen after the skill`, () => {
      const { state, hero } = worldWith(classId);
      addExperience(state, hero.id, EXP_LEVEL_5);
      expect(hero.level).toBe(5);
      while (hero.levelUps.length > 0) {
        // A skill of level 5 or lower still waits: the title does not.
        expect(pendingRank(hero)).toBeNull();
        expect(chooseRank(state, hero.id, five[0])).toEqual({ ok: false, reason: "invalid" });
        expect(resolveLevelUp(state, hero.id, 0).ok).toBe(true);
      }
      expect(pendingRank(hero)).toEqual({ level: 5, titles: five });
      expect(hasPendingChoice(state, hero.id)).toBe(true);
      const skills = JSON.stringify(hero.skills);
      expect(chooseRank(state, hero.id, five[1])).toEqual({ ok: true, events: [{ type: "rankChosen", heroId: hero.id, rank: five[1] }] });
      expect([hero.ranks, pendingRank(hero), hasPendingChoice(state, hero.id)]).toEqual([[five[1]], null, false]);
      // No skill slot is taken.
      expect(JSON.stringify(hero.skills)).toBe(skills);

      addExperience(state, hero.id, EXP_LEVEL_10 - hero.exp, true);
      learnSkills(state, hero);
      expect([hero.level, hero.levelUps.length]).toEqual([10, 0]);
      expect(pendingRank(hero)).toEqual({ level: 10, titles: ten });
      expect(chooseRank(state, hero.id, ten[0]).ok).toBe(true);
      expect(hero.ranks).toEqual([five[1], ten[0]]);
      expect(pendingRank(hero)).toBeNull();
    });
  }

  it("the choice at 10 does not depend on the choice at 5: four pairs for a class", () => {
    for (const [classId, [five, ten]] of Object.entries(PAIRS)) {
      for (const first of five) {
        for (const second of ten) {
          const { state, hero } = worldWith(classId);
          hero.level = 10;
          expect(chooseRank(state, hero.id, first).ok).toBe(true);
          expect(pendingRank(hero)).toEqual({ level: 10, titles: ten });
          expect(chooseRank(state, hero.id, second).ok).toBe(true);
          expect(hero.ranks).toEqual([first, second]);
        }
      }
    }
  });

  it("a jump over both levels asks level by level: the skill of a level, its title, the next level's skill", () => {
    const { state, hero } = worldWith();
    addExperience(state, hero.id, EXP_LEVEL_10);
    expect(hero.levelUps.map((o) => o.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const order: string[] = [];
    for (let i = 0; hasPendingChoice(state, hero.id) && i < 20; i++) {
      const rank = pendingRank(hero);
      if (rank) {
        // The next level's skill has to wait for the title.
        if (hero.levelUps.length > 0) {
          const before = JSON.stringify(state);
          expect(resolveLevelUp(state, hero.id, 0)).toEqual({ ok: false, reason: "pendingChoice" });
          expect(JSON.stringify(state)).toBe(before);
        }
        order.push(`title ${rank.level}`);
        expect(chooseRank(state, hero.id, rank.titles[0]).ok).toBe(true);
      } else {
        order.push(`skill ${hero.levelUps[0].level}`);
        expect(resolveLevelUp(state, hero.id, hero.levelUps[0].skills.length > 0 ? 0 : null).ok).toBe(true);
      }
    }
    expect(order).toEqual(["skill 2", "skill 3", "skill 4", "skill 5", "title 5", "skill 6", "skill 7", "skill 8", "skill 9", "skill 10", "title 10"]);
    expect(hero.ranks).toEqual(["wallCommander", "warlord"]);
  });

  it("a hero far past both levels without a title gets the missed choices in turn", () => {
    const { state, hero } = worldWith("seer");
    hero.level = 23;
    expect(pendingRank(hero)?.level).toBe(5);
    expect(chooseRank(state, hero.id, "stormcaller").ok).toBe(true);
    expect(pendingRank(hero)?.level).toBe(10);
    // The title of 10 is not taken for the one of 5, nor the other way round.
    hero.ranks = ["diviner"];
    expect(pendingRank(hero)).toEqual({ level: 5, titles: ["herbalist", "stormcaller"] });
  });

  it("a class without titles waits for nothing", () => {
    expect(pendingRank({ level: 30, classId: "noSuchClass" as Hero["classId"], ranks: [], levelUps: [] })).toBeNull();
  });

  it("a wrong title, a second title of the level and an unknown hero are refused and change nothing", () => {
    const { state, hero } = worldWith();
    hero.level = 10;
    const refused = (heroId: number, rank: string) => {
      const before = JSON.stringify(state);
      expect(chooseRank(state, heroId, rank), rank).toEqual({ ok: false, reason: "invalid" });
      expect(JSON.stringify(state)).toBe(before);
    };
    // The title of 10 while the one of 5 waits, another class's, an unknown one, an unknown hero.
    refused(hero.id, "warlord");
    refused(hero.id, "protector");
    refused(hero.id, "noSuchTitle");
    refused(12345, "wallCommander");
    expect(chooseRank(state, hero.id, "wallCommander").ok).toBe(true);
    refused(hero.id, "wallCommander");
    refused(hero.id, "breachCommander");
    expect(chooseRank(state, hero.id, "quartermaster").ok).toBe(true);
    refused(hero.id, "warlord");
  });
});

// ---------------------------------------------------------------------------
// Every bonus acts where the table says

const creatureTable = CREATURES as Record<string, CreatureDef>;
const HIT = "testRankHit";
const SHOT = "testRankShot";

afterEach(() => {
  delete creatureTable[HIT];
  delete creatureTable[SHOT];
});

/** The two heroes of a fight, bare of everything but the given titles: attack and defense 0, power 1, knowledge 10. */
function fight(ranks: RankTitleId[]): { state: GameState; hero: Hero; foe: Hero; b: BattleState } {
  const plain: CreatureDef = { ...CREATURES.militia, faction: "neutral", attack: 5, defense: 5, minDamage: 100, maxDamage: 100, hp: 1000, speed: 5, shots: 0, size: 1, abilities: [] };
  creatureTable[HIT] = plain;
  creatureTable[SHOT] = { ...plain, shots: 10 };
  const state = flatWorld(16, 16);
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  const [hero, foe] = [0, 1].map((owner) => {
    // The definition's specialty names a creature that takes no part.
    const h = addHero(state, { x: 1 + owner, y: 1, owner, defId: HERO_OF[rankTitle(ranks[0] ?? "")?.classId ?? "marshal"], army: [{ creature: HIT, count: 1 }] });
    Object.assign(h, { skills: [], effects: [], spells: [], artifacts: { equipped: {}, locked: [], backpack: [] } });
    h.primary = { attack: 0, defense: 0, power: 1, knowledge: 10 };
    return h;
  });
  hero.ranks = [...ranks];
  const b = battleOf([
    { side: 0, creature: SHOT, count: 1, x: 4, y: 5 },
    { side: 1, creature: SHOT, count: 1, x: 7, y: 5 },
  ]);
  b.sides[0] = { ...b.sides[0], heroId: hero.id, owner: 0 };
  b.sides[1] = { ...b.sides[1], heroId: foe.id, owner: 1 };
  state.battle = b;
  return { state, hero, foe, b };
}

/** What the title's hero and army do in the game: every number a title may change, read from the rules that use it. */
function readings({ state, hero, foe, b }: ReturnType<typeof fight>) {
  const [own, enemy] = b.units;
  const cast = (h: Hero) => ({ kind: "hero", side: h === hero ? 0 : 1, heroId: h.id }) as const;
  hero.mana = 0;
  regenerateMana(state, 0);
  const manaDay = hero.mana;
  return {
    meleeDealt: damageRange(state, b, own, enemy, false)[0],
    shotDealt: damageRange(state, b, own, enemy, true)[0],
    meleeTaken: damageRange(state, b, enemy, own, false)[0],
    shotTaken: damageRange(state, b, enemy, own, true)[0],
    morale: moraleOf(state, b, own),
    luck: luckOf(state, b, own),
    speed: total(unitBonuses(state, b, own.id), "speed"),
    resist: resistChance(state, b, own, "magicArrow"),
    arrow: spellEffectValue(state, cast(hero), "magicArrow", 0)[0].amount,
    blessRounds: spellEffectValue(state, cast(hero), "bless", 0)[0].rounds,
    cloneRounds: spellRounds(state, cast(hero), 0, 1),
    power: spellPower(state, cast(hero)),
    maxMana: maxMana(state, hero),
    manaDay,
    movement: heroMovementPoints(state, hero),
    sight: scoutingRadius(state, hero.id),
    gold: dailyIncome(state, 0).gold,
    // The other side is touched by nothing.
    foe: [moraleOf(state, b, enemy), luckOf(state, b, enemy), total(unitBonuses(state, b, enemy.id), "speed"), spellPower(state, cast(foe)), resistChance(state, b, enemy, "magicArrow")],
  };
}

describe("every title acts", () => {
  /** A hero without a title: 100 a blow, power 1, 100 spell points, creatures of speed 5; morale +1 is the army of one faction. */
  const BARE = {
    meleeDealt: 100,
    shotDealt: 100,
    meleeTaken: 100,
    shotTaken: 100,
    morale: 1,
    luck: 0,
    speed: 5,
    resist: 0,
    arrow: 20,
    blessRounds: 1,
    cloneRounds: 1,
    power: 1,
    maxMana: 100,
    manaDay: 1,
    movement: 1630,
    sight: 5,
    gold: 0,
    foe: [1, 0, 5, 1, 0],
  };

  /** What the brief's table changes in it (docs/mechanics/rank-titles.md#content-tables). */
  const CASES: Record<RankTitleId, Partial<typeof BARE>> = {
    wallCommander: { meleeTaken: 95, shotTaken: 95 },
    breachCommander: { meleeDealt: 110 },
    // Attack +1 is 5 % more damage at equal attack and defense.
    warlord: { morale: 2, meleeDealt: 105, shotDealt: 105 },
    quartermaster: { movement: 1793, gold: 250 },
    protector: { resist: 0.1 },
    bookman: { maxMana: 125 },
    abbot: { morale: 2, blessRounds: 2, cloneRounds: 2 },
    luminary: { arrow: 23 },
    pathguide: { movement: 1793, sight: 6 },
    archerSergeant: { shotDealt: 110 },
    houndmaster: { speed: 6 },
    thicketMaster: { luck: 1, meleeTaken: 95, shotTaken: 95 },
    herbalist: { manaDay: 4 },
    stormcaller: { arrow: 22 },
    diviner: { luck: 1, sight: 7 },
    circleKeeper: { power: 3, arrow: 40, blessRounds: 3, cloneRounds: 3 },
  };

  it("without a title nothing is changed", () => {
    expect(readings(fight([]))).toEqual(BARE);
  });

  for (const [id, changes] of Object.entries(CASES) as [RankTitleId, Partial<typeof BARE>][]) {
    it(`${id}: ${rankTitle(id)!.bonuses.map((b) => `${b.type} +${b.value}`).join(", ")}`, () => {
      expect(readings(fight([id]))).toEqual({ ...BARE, ...changes });
    });
  }

  it("a title adds up with a skill and with the other title, and is told by its name", () => {
    const { state, hero } = fight(["stormcaller", "circleKeeper"]);
    hero.skills = [{ id: "sorcery", level: 1 }];
    // Sorcery 5 % and the title's 10 %.
    expect(total(heroBonuses(state, hero.id), "spellDamagePercent")).toBe(15);
    expect(breakdown(heroBonuses(state, hero.id), "spellDamagePercent")).toEqual([
      { source: { kind: "skill", id: "sorcery" }, value: 5 },
      { source: { kind: "rank", id: "stormcaller" }, value: 10 },
    ]);
    expect(total(heroBonuses(state, hero.id), "spellPower")).toBe(3);
  });

  it("an unknown title id gives nothing", () => {
    const { state, hero } = fight([]);
    const before = heroBonuses(state, hero.id);
    hero.ranks = ["noSuchTitle"];
    expect(heroBonuses(state, hero.id)).toEqual(before);
  });

  it("acts in a real battle and with a real day", () => {
    const { state, hero, foe } = fight(["breachCommander", "quartermaster"]);
    state.battle = null;
    const b = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "hero", heroId: foe.id } });
    const own = b.units.find((u) => u.side === 0)!;
    expect(total(unitBonuses(state, b, own.id), "meleeDamagePercent" satisfies BonusType)).toBe(10);
    const gold = state.players[0].resources.gold;
    startNewDay(state);
    expect(state.players[0].resources.gold - gold).toBe(250);
    expect(hero.mp).toBe(1793);
  });
});
