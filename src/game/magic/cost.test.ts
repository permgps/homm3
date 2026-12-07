// Spell book, school level and mana cost (docs/mechanics/spell-book.md#tests),
// and buying the book in a guild town. Hand-made worlds, fixed seeds.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, School } from "../core";
import { ARTIFACTS, type ArtifactDef } from "../content";
import { startNewDay } from "../adventure";
import { addHero, addTown, flatWorld } from "../testing";
import { buySpellBook } from "../town";
import { hasSpellBook, manaCost, schoolLevel } from ".";

const SKILL_OF: Record<School, string> = { air: "airMagic", earth: "earthMagic", fire: "fireMagic", water: "waterMagic" };

/** A hero of player 0 with a spell book and exactly these secondary skills. */
function caster(skills: { id: string; level: 1 | 2 | 3 }[] = []): { state: GameState; hero: Hero } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 2, y: 2, book: true, spells: [] });
  hero.skills = skills;
  return { state, hero };
}

/** The cost of `spell` for a hero with `school` magic at each of none, basic, advanced, expert. */
function costs(spell: string, school: School): number[] {
  return [0, 1, 2, 3].map((level) => {
    const { state, hero } = caster(level === 0 ? [] : [{ id: SKILL_OF[school], level: level as 1 | 2 | 3 }]);
    return manaCost(state, hero.id, spell);
  });
}

/** Runs `body` with a test artifact giving `spellCostReduction` (optionally of one school) equipped on the hero. */
function withCharm(hero: Hero, value: number, subtype: string | undefined, body: () => void): void {
  const table = ARTIFACTS as Record<string, ArtifactDef>;
  table.testCostCharm = {
    slot: "misc",
    class: "minor",
    value: 1,
    bonuses: [{ type: "spellCostReduction", value, mode: "add", duration: { kind: "permanent" }, ...(subtype ? { subtype } : {}) }],
  };
  hero.artifacts.equipped.misc1 = "testCostCharm";
  try {
    body();
  } finally {
    delete hero.artifacts.equipped.misc1;
    delete table.testCostCharm;
  }
}

describe("mana cost", () => {
  it("each sample spell costs the brief's value at none, basic, advanced and expert", () => {
    // brief: docs/mechanics/spell-book.md#tests (Cost at each school level)
    expect(costs("magicArrow", "air")).toEqual([5, 4, 4, 4]);
    expect(costs("haste", "air")).toEqual([6, 5, 5, 5]);
    expect(costs("fireball", "fire")).toEqual([15, 12, 12, 12]);
    expect(costs("meteorShower", "earth")).toEqual([16, 12, 12, 12]);
    expect(costs("iceBolt", "water")).toEqual([8, 6, 6, 6]);
    expect(costs("implosion", "earth")).toEqual([30, 25, 25, 25]);
    expect(costs("teleport", "water")).toEqual([15, 12, 6, 3]);
  });

  it("a cost-reducing skill: basic air lowers lightningBolt from 10 to 8", () => {
    // brief: docs/mechanics/spell-book.md#tests (A cost-reducing skill)
    expect(costs("lightningBolt", "air").slice(0, 2)).toEqual([10, 8]);
  });

  it("a cost-reducing artifact lowers the cost, by school when it has a subtype, never below 0", () => {
    // brief: docs/mechanics/spell-book.md#tests (A cost-reducing artifact, example values)
    const { state, hero } = caster([{ id: "airMagic", level: 1 }, { id: "fireMagic", level: 1 }]);
    expect(manaCost(state, hero.id, "haste")).toBe(5);
    withCharm(hero, 2, undefined, () => expect(manaCost(state, hero.id, "haste")).toBe(3));
    withCharm(hero, 2, "fire", () => {
      expect(manaCost(state, hero.id, "fireball")).toBe(10);
      expect(manaCost(state, hero.id, "haste")).toBe(5);
    });
    withCharm(hero, 50, undefined, () => expect(manaCost(state, hero.id, "haste")).toBe(0));
  });

  it("a spell of several schools uses the best school level: basic fire and expert water cast magicArrow at 3 for 4", () => {
    // brief: docs/mechanics/spell-book.md#tests (Best of several schools)
    const { state, hero } = caster([{ id: "fireMagic", level: 1 }, { id: "waterMagic", level: 3 }]);
    expect(schoolLevel(state, hero.id, "magicArrow")).toBe(3);
    expect(manaCost(state, hero.id, "magicArrow")).toBe(4);
  });
});

describe("school level", () => {
  it("basic, advanced and expert of each school skill give 1, 2, 3 for its spells and 0 for another school's", () => {
    // brief: docs/mechanics/spell-book.md#tests (School level from the skills)
    const sample: Record<School, string> = { air: "haste", earth: "slow", fire: "bloodlust", water: "bless" };
    for (const school of Object.keys(SKILL_OF) as School[]) {
      for (const level of [1, 2, 3] as const) {
        const { state, hero } = caster([{ id: SKILL_OF[school], level }]);
        for (const other of Object.keys(sample) as School[]) {
          expect(schoolLevel(state, hero.id, sample[other]), `${school} ${level} → ${other}`).toBe(other === school ? level : 0);
        }
      }
    }
  });
});

describe("spell book", () => {
  /** A town of player 0 at (6, 6) with `built`, a hero standing on it as its visitor, and `gold`. */
  function shop(built: string[], gold: number, book: boolean) {
    const state = flatWorld(16, 16);
    const town = addTown(state, "order", built, { x: 6, y: 6, owner: 0, guild: [["haste", "bless"], ["fortune"]] });
    const hero = addHero(state, { x: 6, y: 6, book, spells: [] });
    hero.skills = [];
    town.visitingHeroId = hero.id;
    state.players[0].resources.gold = gold;
    return { state, town, hero };
  }

  it("buying: 600 gold leaves 100, the book is in its slot and the guild's allowed spells are learned", () => {
    // brief: docs/mechanics/spell-book.md#tests (Buying the book: 600 → pays 500, keeps 100)
    const { state, town, hero } = shop(["villageHall", "mageGuild1", "mageGuild2"], 600, false);
    const r = buySpellBook(state, { townId: town.id, heroId: hero.id });
    expect(r.ok).toBe(true);
    expect(state.players[0].resources.gold).toBe(100);
    expect(hero.artifacts.equipped.spellbook).toBe("spellbook");
    expect(hasSpellBook(hero)).toBe(true);
    expect(hero.spells).toEqual(["haste", "bless", "fortune"]);
    if (r.ok) expect(r.events.map((e) => e.type)).toEqual(["spellBookBought", "spellsLearned"]);
  });

  it("refused with rule (has a book, outside the town, no guild) and resources (499 gold), the state unchanged", () => {
    // brief: docs/mechanics/spell-book.md#tests (Buying the book: refusals, 499 gold example)
    const refused = (state: GameState, townId: number, heroId: number, reason: string) => {
      const before = JSON.stringify(state);
      expect(buySpellBook(state, { townId, heroId })).toEqual({ ok: false, reason });
      expect(JSON.stringify(state)).toBe(before);
    };
    const withBook = shop(["villageHall", "mageGuild1"], 600, true);
    refused(withBook.state, withBook.town.id, withBook.hero.id, "rule");
    const outside = shop(["villageHall", "mageGuild1"], 600, false);
    outside.town.visitingHeroId = null;
    outside.hero.x = 2;
    refused(outside.state, outside.town.id, outside.hero.id, "rule");
    const noGuild = shop(["villageHall"], 600, false);
    refused(noGuild.state, noGuild.town.id, noGuild.hero.id, "rule");
    const poor = shop(["villageHall", "mageGuild1"], 499, false);
    refused(poor.state, poor.town.id, poor.hero.id, "resources");
    refused(poor.state, 9999, poor.hero.id, "invalid");
  });

  it("a new magic-class hero starts with the book and its starting spells; a might-class hero with neither", () => {
    // brief: docs/mechanics/spell-book.md#tests (Starting book and spells)
    const state = flatWorld(12, 12);
    const mage = addHero(state, { x: 2, y: 2, defId: "orderChaplainCrane" });
    expect(hasSpellBook(mage)).toBe(true);
    expect(mage.spells).toEqual(["bless"]);
    const seer = addHero(state, { x: 3, y: 2, defId: "forestSeerVane" });
    expect(seer.spells).toEqual(["slow"]);
    const knight = addHero(state, { x: 4, y: 2, defId: "orderMarshalVane" });
    expect(hasSpellBook(knight)).toBe(false);
    expect(knight.spells).toEqual([]);
    expect(knight.spellUsesToday).toEqual({});
  });

  it("the daily spell uses are emptied when the day starts", () => {
    // brief: docs/mechanics/spell-book.md#tests (Uses per day)
    const { state, hero } = caster();
    hero.spellUsesToday = { dimensionDoor: 2 };
    startNewDay(state);
    expect(hero.spellUsesToday).toEqual({});
  });
});
