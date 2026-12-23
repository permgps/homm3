// How the computer player rates and takes a title: one case per condition of the table, read as weights.
// brief: docs/mechanics/rank-titles.md#formula — base + the additions whose condition holds
import { describe, expect, it } from "vitest";
import type { GameState, Hero } from "../core";
import { RANK_TITLES, rankTitlesOf, type RankTitleDef, type RankTitleId } from "../content";
import { createWorld } from "../world";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, holdHero, placeHero } from "../testing";
import { bestRank, nextAiCommand, rankWeight } from ".";

const ME = 1;
const MELEE = [{ creature: "militia", count: 40 }];
const SHOOTERS = [{ creature: "archer", count: 40 }];
/** Shooters of three quarters of the army's AI value: militia are worth 85, archers 135 each. */
const MIXED = [{ creature: "militia", count: 27 }, { creature: "archer", count: 51 }];

/** A hero of a class for the computer player, with no skill, no spell and an army of ten militia, and a stronger one beside it on demand. */
function hero(classId: string, change: Partial<Hero> = {}, other: "stronger" | "weaker" | null = null): { state: GameState; h: Hero } {
  const { state } = captivityWorld();
  state.currentPlayer = ME;
  const h = placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: 10, y: 10 });
  Object.assign(h, { classId, skills: [], spells: [], primary: { attack: 1, defense: 1, power: 1, knowledge: 1 }, ...change });
  if (other) placeHero(state, { defId: FOREST_HEROES[1], owner: ME, x: 12, y: 10, army: [{ creature: "militia", count: other === "stronger" ? 500 : 1 }] });
  return { state, h };
}

const weight = ({ state, h }: { state: GameState; h: Hero }, title: RankTitleId) => rankWeight(state, h, title);

describe("the weight of a title grows by its condition", () => {
  it("wallCommander: 10, +8 with armorer or tactics at any level", () => {
    expect(weight(hero("marshal"), "wallCommander")).toBe(10);
    expect(weight(hero("marshal", { skills: [{ id: "offense", level: 3 }] }), "wallCommander")).toBe(10);
    expect(weight(hero("marshal", { skills: [{ id: "armorer", level: 1 }] }), "wallCommander")).toBe(18);
    expect(weight(hero("marshal", { skills: [{ id: "tactics", level: 3 }] }), "wallCommander")).toBe(18);
    expect(weight(hero("marshal", { skills: [{ id: "tactics", level: 1 }, { id: "armorer", level: 1 }] }), "wallCommander")).toBe(18);
  });

  it("breachCommander, abbot, houndmaster: the share of melee troops by AI value", () => {
    for (const [title, base, add] of [["breachCommander", 10, 8], ["abbot", 10, 5], ["houndmaster", 6, 4]] as const) {
      expect(weight(hero("marshal", { army: MELEE }), title), title).toBe(base + add);
      expect(weight(hero("marshal", { army: SHOOTERS }), title), title).toBe(base);
      expect(weight(hero("marshal", { army: MIXED }), title), title).toBeCloseTo(base + add / 4, 9);
      // An army without a creature has no share of anything.
      expect(weight(hero("marshal", { army: [] }), title), title).toBe(base);
    }
  });

  it("archerSergeant, thicketMaster: the share of shooters by AI value", () => {
    for (const [title, base, add] of [["archerSergeant", 8, 12], ["thicketMaster", 11, 4]] as const) {
      expect(weight(hero("hunter", { army: SHOOTERS }), title), title).toBe(base + add);
      expect(weight(hero("hunter", { army: MELEE }), title), title).toBe(base);
      expect(weight(hero("hunter", { army: MIXED }), title), title).toBeCloseTo(base + (add * 3) / 4, 9);
      expect(weight(hero("hunter", { army: [] }), title), title).toBe(base);
    }
  });

  it("warlord: 12, +4 for the player's strongest hero", () => {
    expect(weight(hero("marshal"), "warlord")).toBe(16);
    expect(weight(hero("marshal", {}, "weaker"), "warlord")).toBe(16);
    expect(weight(hero("marshal", {}, "stronger"), "warlord")).toBe(12);
  });

  it("quartermaster, pathguide, diviner: more for a hero that is not the strongest", () => {
    for (const [title, base, add] of [["quartermaster", 10, 7], ["pathguide", 10, 6], ["diviner", 9, 6]] as const) {
      expect(weight(hero("hunter"), title), title).toBe(base);
      expect(weight(hero("hunter", {}, "weaker"), title), title).toBe(base);
      expect(weight(hero("hunter", {}, "stronger"), title), title).toBe(base + add);
    }
  });

  it("the strongest is told among the player's own heroes: an equal one, a rival's and a captive do not count, one away on a task does", () => {
    const equal = hero("marshal");
    placeHero(equal.state, { defId: FOREST_HEROES[1], owner: ME, x: 12, y: 10 }).primary = { ...equal.h.primary };
    expect(weight(equal, "warlord")).toBe(16);

    const rival = hero("marshal");
    placeHero(rival.state, { defId: ORDER_HEROES[0], owner: 0, x: 12, y: 10, army: [{ creature: "militia", count: 500 }] });
    const town = rival.state.objects[0];
    if (town.kind !== "town") throw new Error("no town");
    holdHero(rival.state, { defId: FOREST_HEROES[2], owner: ME, town, level: 20 });
    expect(weight(rival, "warlord")).toBe(16);

    const away = hero("marshal", {}, "stronger");
    const other = away.state.heroes.pop()!;
    away.state.absences = [{ hero: other, owner: ME, errand: "trackBeast", step: null, townId: town.id, returnDay: 9 }];
    expect(weight(away, "warlord")).toBe(12);
  });

  it("protector: 10, +6 with fewer than three spells; bookman and herbalist: more with three or more", () => {
    const spells = (n: number) => hero("chaplain", { spells: ["bless", "haste", "slow", "curse"].slice(0, n) });
    expect([0, 2, 3, 4].map((n) => weight(spells(n), "protector"))).toEqual([16, 16, 10, 10]);
    expect([0, 2, 3, 4].map((n) => weight(spells(n), "bookman"))).toEqual([10, 10, 16, 16]);
    expect([0, 2, 3, 4].map((n) => weight(spells(n), "herbalist"))).toEqual([10, 10, 14, 14]);
  });

  it("luminary, stormcaller, circleKeeper: more with a battle spell that deals damage", () => {
    for (const [title, base, add] of [["luminary", 10, 6], ["stormcaller", 10, 6], ["circleKeeper", 11, 4]] as const) {
      expect(weight(hero("seer"), title), title).toBe(base);
      expect(weight(hero("seer", { spells: ["bless", "haste", "visions"] }), title), title).toBe(base);
      expect(weight(hero("seer", { spells: ["bless", "magicArrow"] }), title), title).toBe(base + add);
    }
  });

  it("every title of the table is covered by a case above, and an unknown title weighs nothing", () => {
    const covered = ["wallCommander", "breachCommander", "warlord", "quartermaster", "protector", "bookman", "abbot", "luminary", "pathguide", "archerSergeant", "houndmaster", "thicketMaster", "herbalist", "stormcaller", "diviner", "circleKeeper"];
    expect(Object.keys(RANK_TITLES)).toEqual(covered);
    expect(rankWeight(hero("marshal").state, hero("marshal").h, "noSuchTitle")).toBe(0);
  });
});

describe("the computer player's choice", () => {
  const choice = (w: { state: GameState; h: Hero }, level: number) => bestRank(w.state, w.h, rankTitlesOf(w.h.classId, level));

  it("takes the title with the higher weight, by the hero's army, skills, spells and place among the heroes", () => {
    expect(choice(hero("marshal", { army: MELEE }), 5)).toBe("breachCommander");
    expect(choice(hero("marshal", { army: SHOOTERS, skills: [{ id: "armorer", level: 1 }] }), 5)).toBe("wallCommander");
    expect(choice(hero("marshal"), 10)).toBe("warlord");
    expect(choice(hero("marshal", {}, "stronger"), 10)).toBe("quartermaster");
    expect(choice(hero("chaplain"), 5)).toBe("protector");
    expect(choice(hero("chaplain", { spells: ["bless", "haste", "slow"] }), 5)).toBe("bookman");
    expect(choice(hero("chaplain", { army: MELEE }), 10)).toBe("abbot");
    expect(choice(hero("chaplain", { army: MELEE, spells: ["magicArrow"] }), 10)).toBe("luminary");
    expect(choice(hero("hunter", { army: SHOOTERS }), 5)).toBe("archerSergeant");
    expect(choice(hero("hunter", { army: MELEE }), 5)).toBe("pathguide");
    // On the bench speed makes the computer's army lose more, whatever it is made of, so it takes no «Ловчий».
    for (const army of [MELEE, MIXED, SHOOTERS]) expect(choice(hero("hunter", { army }), 10)).toBe("thicketMaster");
    expect(choice(hero("seer", { spells: ["magicArrow"] }), 5)).toBe("stormcaller");
    expect(choice(hero("seer", { spells: ["bless", "haste", "slow"] }), 5)).toBe("herbalist");
    expect(choice(hero("seer"), 10)).toBe("circleKeeper");
    expect(choice(hero("seer", {}, "stronger"), 10)).toBe("diviner");
  });

  it("a tie goes to the first of the table", () => {
    expect(choice(hero("marshal", { army: [] }), 5)).toBe("wallCommander");
    expect(choice(hero("seer"), 5)).toBe("herbalist");
  });

  it("weights are read from the table: a changed weight changes the choice", () => {
    const table = RANK_TITLES as Record<string, RankTitleDef>;
    const old = table.stormcaller;
    try {
      table.stormcaller = { ...old, weight: { base: 11, more: [] } };
      expect(choice(hero("seer"), 5)).toBe("stormcaller");
    } finally {
      table.stormcaller = old;
    }
  });

  it("answers the waiting title before anything else, and the waiting skill before the title", () => {
    const w = hero("hunter", { level: 10, army: SHOOTERS, levelUps: [{ level: 5, primary: "attack", skills: [{ skill: "offense", level: 1 }] }, { level: 6, primary: "attack", skills: [{ skill: "armorer", level: 1 }] }] });
    const next = () => nextAiCommand(createWorld(w.state), ME);
    expect(next()).toEqual({ type: "chooseLevelUpSkill", heroId: w.h.id, choice: 0 });
    w.h.levelUps.shift();
    const before = JSON.stringify(w.state);
    expect(next()).toEqual({ type: "chooseRank", heroId: w.h.id, rank: "archerSergeant" });
    expect(JSON.stringify(w.state)).toBe(before);
    w.h.ranks = ["archerSergeant"];
    expect(next()).toEqual({ type: "chooseLevelUpSkill", heroId: w.h.id, choice: 0 });
    w.h.levelUps.shift();
    expect(next()).toEqual({ type: "chooseRank", heroId: w.h.id, rank: "thicketMaster" });
    w.h.ranks.push("thicketMaster");
    expect(next()?.type).not.toBe("chooseRank");
  });
});
