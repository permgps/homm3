// The balance bench: one seed gives one report, whatever the number of parts the run was split into, and the
// battles are drawn as the bench promises. The bench itself (`npm run sim`) stays outside `npm test`.
import { describe, expect, it, vi } from "vitest";
import { duelArmies, duelCounts, parseDuellist, stageSides } from "./bench";
import { CREATURES, FACTIONS, HEROES, stackAiValue, type FactionId } from "./content";
import { AI_BUILD_ORDER, LANDS_NEUTRALS } from "./config";
import { hashSeed, stackLevel, type BattleState } from "./core";
import type { BattleEvent } from "./battle";
import type { GameEvent } from "./events";
import { aiStep } from "./commands";
import { createWorld } from "./world";
import { newLandsGame } from "./lands";
import { captivityWorld, placeHero } from "./testing";
import { bannerCounts, benchHeroes, captivityCounter, drawBattle, entitle, errandCounts, formatReport, mergeReports, season, simArmies, simBattles, simDuels, simGames, simLands, increaseCounters, seasonLevels, type BattlesReport, type GamesReport, type LandsReport } from "./sim";

/** Set by one test: the next command of the computer player is one the rules of the mode refuse. */
const refuse = vi.hoisted(() => ({ on: false }));
vi.mock("./commands", async (original) => {
  const real = await original<typeof import("./commands")>();
  return {
    ...real,
    aiStep: (...args: Parameters<typeof real.aiStep>) => {
      if (!refuse.on) return real.aiStep(...args);
      // The answer is the rules' own: a command of a walked map in a game of regions.
      const command = { type: "planRoute", heroId: args[0].state.heroes[0].id, target: { x: 0, y: 0 } } as const;
      return { command, result: real.dispatch(args[0], command), stop: "refused" as const };
    },
  };
});

const [FIRST, SECOND] = Object.keys(FACTIONS);

describe("bench battles", () => {
  const options = { n: 16, seed: 3, levels: false };

  it("counts every battle once, half in the field and half as sieges", () => {
    const { tally, figures } = simBattles(options);
    expect(figures.field.battles).toBe(8);
    expect(figures.siege.battles).toBe(8);
    expect(figures.total.battles).toBe(16);
    for (const kind of ["field", "siege"] as const) {
      expect(Object.keys(tally[kind].wins)).toEqual([FIRST, SECOND]);
      expect(tally[kind].wins[FIRST] + tally[kind].wins[SECOND]).toBe(8);
    }
  });

  it("one seed gives one report, another seed another", () => {
    const report = simBattles(options);
    expect(report.figures.total.battles).toBe(16);
    expect(JSON.stringify(simBattles(options))).toBe(JSON.stringify(report));
    expect(simBattles({ ...options, seed: 4 }).tally).not.toEqual(report.tally);
  });

  it("the report does not depend on the parts the run was split into, nor on their order", () => {
    const whole = simBattles(options);
    const part = (from: number, to: number) => simBattles({ ...options, from, to });
    expect(whole.figures.total.battles).toBe(16);
    expect(JSON.stringify(mergeReports([part(0, 5), part(5, 6), part(6, 16)]))).toBe(JSON.stringify(whole));
    expect(JSON.stringify(mergeReports([part(9, 16), part(0, 9)]))).toBe(JSON.stringify(whole));
  });
});

describe("bench battles with titles", () => {
  it("lift both heroes to level 10 with the titles the computer player picks, and nothing else", () => {
    const { state } = captivityWorld();
    // The Order's chaplain knows no spell and leads no shooters; the forest's seer knows no spell.
    const chaplain = placeHero(state, { defId: "orderChaplainHale", owner: 0, x: 1, y: 1 });
    const seer = placeHero(state, { defId: "forestSeerVane", owner: 1, x: 2, y: 1 });
    for (const hero of [chaplain, seer]) {
      hero.spells = [];
      const { level: _level, ranks: _ranks, ...before } = structuredClone(hero);
      entitle(state, hero);
      const { level, ranks, ...after } = hero;
      expect(after).toEqual(before);
      expect(level).toBe(10);
      expect(ranks).toEqual(hero === chaplain ? ["protector", "abbot"] : ["herbalist", "circleKeeper"]);
      // A second time changes nothing.
      entitle(state, hero);
      expect(hero.ranks).toEqual(ranks);
    }
  });

  it("only the mark and the results of the report differ: the same battles, fought with titles", { timeout: 60_000 }, () => {
    const options = { n: 16, seed: 3 };
    const [off, on] = [false, true].map((levels) => simBattles({ ...options, levels }));
    expect([off.levels, on.levels]).toEqual([false, true]);
    expect(on.figures.total.battles).toBe(off.figures.total.battles);
    expect(on.tally).not.toEqual(off.tally);
  });
});

describe("bench battles with levels", () => {
  it("give the basic stacks levels 1, 5 and 10 in turn, the same on both sides, and the turn goes on from pair to pair", () => {
    const levels = (index: number) => {
      const { sides } = drawBattle(7, index);
      const before = structuredClone(sides);
      season(sides.map((s) => s.army), index);
      expect(sides.map((s) => s.army.map(({ creature, count }) => ({ creature, count })))).toEqual(before.map((s) => s.army));
      return sides.map((s) => s.army.map((stack) => stackLevel(stack.exp)));
    };
    // Five stacks an army: pair 1 goes on with the sixth level of the row, pair 3 begins it again.
    const [first, second, third] = [[1, 5, 10, 1, 5], [10, 1, 5, 10, 1], [5, 10, 1, 5, 10]];
    expect([0, 1, 2, 3, 4, 6].map(levels)).toEqual([first, first, second, second, third, first].map((r) => [r, r]));
    expect([0, 1, 2, 3].map(seasonLevels)).toEqual([[1, 5, 10], [10, 15, 20], [20, 25, 30], [30]]);
  });

  it("the level a stack is given is its least experience; a stack at level 1 has no field", () => {
    const army = drawBattle(7, 0).sides[0].army;
    season([army], 0);
    expect(army.map((s) => s.exp)).toEqual([undefined, 14, 30, undefined, 14]);
    expect(army[0]).not.toHaveProperty("exp");
  });
});

describe("bench battles led by the classes of might", () => {
  it("a marshal leads the Order and a hunter the Forest, chosen by data; their specialty acts in no battle without its skill", () => {
    expect(benchHeroes("might").map((id) => HEROES[id].classId)).toEqual(["marshal", "hunter"]);
    for (const id of benchHeroes("might")) expect(HEROES[id].specialty.kind).toBe("skill");
    // The usual pair stays: the resource specialists.
    expect(benchHeroes().map((id) => HEROES[id].specialty.kind)).toEqual(["resource", "resource"]);
    expect([...benchHeroes("might"), ...benchHeroes()].map((id) => HEROES[id].faction)).toEqual([FIRST, SECOND, FIRST, SECOND]);
  });

  it("the same battles without titles, others with them; the usual report has no mark of the option", { timeout: 60_000 }, () => {
    const options = { n: 16, seed: 3 };
    const [plain, plainMight] = [undefined, "might" as const].map((heroes) => simBattles({ ...options, levels: false, heroes }));
    // Without titles and skills the two pairs are the same heroes to a battle.
    expect(plainMight.tally).toEqual(plain.tally);
    expect(plain).not.toHaveProperty("heroes");
    const [titled, titledMight] = [undefined, "might" as const].map((heroes) => simBattles({ ...options, levels: true, heroes }));
    expect(titledMight.tally).not.toEqual(titled.tally);
  });

  it("the first line names the option, no baseline stands beside the figures, and its parts merge with no other", () => {
    const might = { ...BATTLE_PARTS[0], heroes: "might" as const };
    const text = formatReport(mergeReports([might]), mergeReports(BATTLE_PARTS));
    expect(text.split("\n")[0]).toBe("battles: n 10, seed 1, levels off, heroes might");
    expect(text).toContain("no baseline");
    expect(cells(text, "field: a wins")).toHaveLength(1);
    expect(() => mergeReports([BATTLE_PARTS[0], might])).toThrow("different runs");
  });
});

describe("the draw of a bench battle", () => {
  const draws = Array.from({ length: 48 }, (_, i) => drawBattle(7, i));

  it("battles go in pairs of one draw with the sides swapped", () => {
    for (let i = 0; i < draws.length; i += 2) {
      const [a, b] = [draws[i], draws[i + 1]];
      expect([b.kind, b.fortLevel, b.terrain, b.budget, b.tiers]).toEqual([a.kind, a.fortLevel, a.terrain, a.budget, a.tiers]);
      expect(b.sides).toEqual([a.sides[1], a.sides[0]]);
      expect(a.sides.map((s) => s.faction)).toEqual([FIRST, SECOND]);
    }
  });

  it("pairs in the field and pairs of sieges take turns, the sieges with fort levels 1, 2, 3 in turn", () => {
    const pairs = draws.filter((_, i) => i % 2 === 0);
    expect(pairs.slice(0, 8).map((d) => `${d.kind} ${d.fortLevel}`)).toEqual([
      "field 0", "siege 1", "field 0", "siege 2", "field 0", "siege 3", "field 0", "siege 1",
    ]);
  });

  it("draws a budget of 3 000 to 30 000, five different tiers and any terrain but water", () => {
    for (const d of draws) {
      expect(d.budget).toBeGreaterThanOrEqual(3000);
      expect(d.budget).toBeLessThanOrEqual(30000);
      expect(new Set(d.tiers).size).toBe(5);
      expect(d.terrain).not.toBe("water");
    }
    expect(new Set(draws.map((d) => d.terrain)).size).toBeGreaterThan(4);
  });

  it("gives each side the basic creature of every drawn tier, as many as come nearest to a fifth of the budget, at least one", () => {
    let filled = 0;
    for (const d of draws) {
      d.sides.forEach(({ faction, army }) => {
        expect(army.map((s) => s.creature)).toEqual(d.tiers.map((t) => FACTIONS[faction].creatures[t].base));
        army.forEach((s, i) => {
          const each = CREATURES[s.creature].aiValue;
          const off = s.count * each - d.budget / 5;
          expect(s.count).toBeGreaterThanOrEqual(1);
          if (s.count > 1) expect(off).toBeGreaterThanOrEqual(-each / 2);
          // Only the cheapest tier may hold more: the creatures that evened the two strengths out.
          if (i > 0 && s.count > 1) expect(off).toBeLessThanOrEqual(each / 2);
          if (i === 0 && off > each / 2) filled++;
        });
      });
      // The two armies end no further apart than half of a cheapest creature.
      const value = (side: number) => d.sides[side].army.reduce((sum, s) => sum + CREATURES[s.creature].aiValue * s.count, 0);
      const cheapest = Math.max(...d.sides.map(({ army }) => CREATURES[army[0].creature].aiValue));
      expect(Math.abs(value(0) - value(1))).toBeLessThanOrEqual(cheapest / 2 + 1);
    }
    expect(filled).toBeGreaterThan(0);
  });
});

describe("bench games", () => {
  const options = { n: 2, seed: 2, days: 6 };

  it("one seed gives one report, whatever the parts the run was split into", { timeout: 120_000 }, () => {
    const whole = simGames(options);
    expect(whole.tally.games).toBe(2);
    expect(whole.tally.withoutWinner).toEqual({ 6: 2 });
    const parts = [simGames({ ...options, from: 1 }), simGames({ ...options, to: 1 })];
    expect(JSON.stringify(mergeReports(parts))).toBe(JSON.stringify(whole));
    // The figures of captivity, errands and income stand in every report, also in one of a few quiet days.
    expect(Object.keys(whole.counters)).toEqual([
      "captures", "errands sent", "errands succeeded", "escapes", "income from errands", "income from map objects", "income from mines", "income from towns", "level15", "level25", "level30", "level5", "ransoms", "releases", "services", "titles chosen",
    ]);
    // Two games, two towns with a village hall of 500 gold at least, five day starts.
    expect(whole.counters["income from towns"]).toBeGreaterThanOrEqual(2 * 2 * 5 * 500);
  });

  it("counts errands and the income from towns, mines, map objects and errands in gold value", () => {
    const { state } = captivityWorld();
    // Hall 500 gold a day each; one sawmill (2 wood) and one gold mine (1000 gold); normal difficulty pays 100 %.
    state.session.difficulty = 1;
    state.objects.push({ id: 900, kind: "mine", x: 10, y: 10, resource: "wood", owner: 1 }, { id: 901, kind: "mine", x: 12, y: 10, resource: "gold", owner: 0 });
    const newDay: GameEvent = { type: "newDay", day: 1 };
    expect(errandCounts([newDay], state)).toEqual({ "income from towns": 1500, "income from mines": 1500 });

    const hero = { heroId: 1, defId: "x", owner: 0, townId: 2, errand: "trackBeast", step: null };
    expect(errandCounts([{ type: "heroSentOnErrand", heroId: 1, owner: 0, townId: 2, errand: "trackBeast", step: null, returnDay: 3 }], state)).toEqual({ "errands sent": 1 });
    const [creature] = Object.keys(CREATURES);
    const price = CREATURES[creature].cost.gold!;
    const success: GameEvent = {
      type: "heroReturned",
      ...hero,
      outcome: "success",
      reward: [
        { kind: "experience", amount: 700 },
        { kind: "gold", amount: 1000 },
        { kind: "resource", resource: "ore", amount: 5 },
        { kind: "resource", resource: "gems", amount: 4 },
        { kind: "creatures", creature, count: 3, to: "army" },
        { kind: "artifact", artifact: "oakCudgel" },
        { kind: "primary", skill: "power", amount: 1 },
        { kind: "hero", heroDefId: "x" },
      ],
    };
    // The point of a primary skill that follows is the errand's, counted once.
    const counted = errandCounts([newDay, success, { type: "primaryChanged", heroId: 1, skill: "power", amount: 1 }], state);
    expect(counted).toEqual({ "errands succeeded": 1, "income from errands": 1000 + 1250 + 2000 + 3 * price + 2000 + 2000 + 2500, "income from towns": 1500, "income from mines": 1500 });
    expect(errandCounts([{ type: "heroReturned", ...hero, outcome: "wound", reward: [] }], state)).toEqual({ "income from errands": 0 });

    const found: GameEvent[] = [
      { type: "pickup", heroId: 1, resource: "wood", amount: 5 },
      { type: "campfire", heroId: 1, gold: 400, resource: "crystal", amount: 4 },
      { type: "goldGained", heroId: 1, amount: 1500 },
      { type: "neutralJoined", heroId: 1, monsterId: 5, creature, count: 10, cost: price },
      { type: "dwellingRecruited", heroId: 1, objectId: 5, creature, count: 4, cost: { gold: 4 * price } },
      { type: "primaryChanged", heroId: 1, skill: "attack", amount: 1 },
    ];
    expect(errandCounts(found, state)).toEqual({ "income from map objects": 1250 + 2400 + 1500 + 9 * price + 2000 });
  });

  it("counts a stack once for the increase its gain reaches, a jump and a regained one included, whatever joins it later", () => {
    const stack = (before: number, gained: number, now = gained) => ({ creature: "militia", before, gained, now, ready: false });
    const counters: Record<string, number> = {};
    const count = (...stacks: ReturnType<typeof stack>[]) => {
      for (const name of increaseCounters({ type: "stacksLeveled", owner: 0, stacks })) counters[name] = (counters[name] ?? 0) + 1;
    };
    count(stack(1, 5), stack(4, 7, 3), stack(14, 16));
    count(stack(1, 4), stack(5, 9), stack(10, 10), stack(1, 15), stack(24, 26, 20), stack(28, 30));
    expect(counters).toEqual({ level5: 2, level15: 2, level25: 1, level30: 1 });
    expect(increaseCounters({ type: "newDay", day: 1 })).toEqual([]);
  });

  it("counts captures from battles only and releases by the command only, besides ransoms, services and escapes", () => {
    const hero = { heroId: 1, defId: "x", owner: 0, holder: 1, townId: 2 };
    expect(captivityCounter({ type: "heroCaptured", ...hero, cause: "battle" })).toBe("captures");
    expect(captivityCounter({ type: "heroCaptured", ...hero, cause: "townTaken" })).toBeNull();
    expect(captivityCounter({ type: "heroRansomed", ...hero, price: 1400 })).toBe("ransoms");
    expect(captivityCounter({ type: "captiveJoined", ...hero, formerOwner: 1 })).toBe("services");
    expect(captivityCounter({ type: "captiveReleased", ...hero, cause: "released" })).toBe("releases");
    expect(captivityCounter({ type: "captiveReleased", ...hero, cause: "townRetaken" })).toBeNull();
    expect(captivityCounter({ type: "captiveReleased", ...hero, cause: "holderEliminated" })).toBeNull();
    expect(captivityCounter({ type: "captiveEscaped", ...hero })).toBe("escapes");
    expect(captivityCounter({ type: "captiveReady", heroId: 1 })).toBeNull();
  });
});

/** Two hand-made parts of one battles run: eight field battles, two sieges. */
const BATTLE_PARTS = [
  { field: { wins: { a: 3, b: 1 }, rounds: { 5: 2, 7: 1, 13: 1 } }, siege: { wins: { a: 0, b: 1 }, rounds: { 9: 1 } } },
  { field: { wins: { a: 2, b: 2 }, rounds: { 6: 1, 7: 1, 8: 1, 20: 1 } }, siege: { wins: { a: 0, b: 1 }, rounds: { 12: 1 } } },
].map((tally) => ({ mode: "battles", n: 10, seed: 1, levels: false, tally }) as unknown as BattlesReport);

const GAME_PART = {
  mode: "games",
  n: 4,
  seed: 1,
  days: 112,
  tally: {
    games: 4,
    withoutWinner: { 28: 4, 56: 3, 84: 2, 112: 1 },
    bestLevels: { 28: { 3: 5, 6: 3 }, 56: { 4: 1, 7: 2, 9: 3 }, 84: { 8: 2, 11: 2 } },
    defeats: 10,
    retreats: 3,
    surrenders: 0,
    firstBattleGames: 3,
    firstBattleWinnerWon: 2,
  },
  counters: { example: 6, "income from towns": 700, "income from mines": 100, "income from map objects": 150, "income from errands": 50 },
} as unknown as GamesReport;

/** The printed cells of the row that starts with `label`, without the label. */
function cells(text: string, label: string): string[] {
  const line = text.split("\n").find((l) => l.startsWith(`${label}  `));
  if (line === undefined) throw new Error(`no row "${label}" in\n${text}`);
  return line.slice(label.length).trim().split(/\s+/);
}

describe("the banners of a bench battle", () => {
  const unit = (id: number, side: 0 | 1, more: object = {}) => ({ id, side, machine: null, summoned: false, ...more });
  const begun = (banners: [boolean, boolean]) =>
    ({ sides: banners.map((has) => ({ banner: has ? { unitId: 1, fallen: false, passable: true } : null })), units: [unit(1, 0), unit(2, 0), unit(3, 0, { machine: "ballista" }), unit(4, 1), unit(5, 1)] }) as unknown as BattleState;
  const died = (unitId: number): BattleEvent => ({ type: "unitDied", unitId });
  const fell = (side: 0 | 1, unitId: number): BattleEvent => ({ type: "bannerFallen", side, unitId });

  it("a bearer is the first to die when no other stack the side began with died before it; machines and later stacks do not count", () => {
    expect(bannerCounts(begun([true, true]), [died(3), died(9), died(4), died(1), fell(0, 1), died(2), died(5), fell(1, 5)])).toEqual({ sides: 2, fallen: 2, bearerFirst: 1 });
    // The bearer is the one that carried it when it fell, not the first one.
    expect(bannerCounts(begun([true, false]), [died(2), fell(0, 2), died(1)])).toEqual({ sides: 1, fallen: 1, bearerFirst: 1 });
    expect(bannerCounts(begun([true, false]), [died(2), died(4)])).toEqual({ sides: 1, fallen: 0, bearerFirst: 0 });
    expect(bannerCounts(begun([false, false]), [died(2)])).toEqual({ sides: 0, fallen: 0, bearerFirst: 0 });
  });

  it("every side of the bench begins with a banner, and the report prints the shares", () => {
    const report = simBattles({ n: 8, seed: 3, levels: false });
    for (const kind of ["field", "siege"] as const) expect(report.tally[kind].banners.sides).toBe(8);
    const { banners } = report.tally.field;
    expect(banners.bearerFirst).toBeLessThanOrEqual(banners.fallen);
    expect(cells(formatReport(report), "field: bearer of the banner dies first")).toEqual([`${((banners.bearerFirst * 100) / 8).toFixed(2)}%`]);
  });
});

describe("the damage of shots, the round cap and the armies", () => {
  it("the report of the battles prints both, and a report from before they were counted has none", () => {
    const report = simBattles({ n: 4, seed: 3, levels: false });
    const { damage } = report.tally.field;
    expect(damage.shots).toBeGreaterThan(0);
    expect(damage.shots).toBeLessThan(damage.all);
    const text = formatReport(report);
    expect(cells(text, "field: damage done by shots")).toEqual([`${((damage.shots * 100) / damage.all).toFixed(2)}%`]);
    expect(cells(text, "total: ended by the round cap")).toEqual(["0"]);
    expect(cells(formatReport(mergeReports(BATTLE_PARTS)), "field: damage done by shots")).toEqual(["-"]);
  });

  it("the armies of one faction: the same report from any split, every battle won by one of the two", () => {
    const whole = simArmies({ n: 8, seed: 5 });
    expect(whole.tally.wins.meleeOnly + whole.tally.wins.halfShooters).toBe(8);
    expect(JSON.stringify(mergeReports([simArmies({ n: 8, seed: 5, from: 3 }), simArmies({ n: 8, seed: 5, to: 3 })]))).toBe(JSON.stringify(whole));
    const text = formatReport(whole);
    expect(text.split("\n")[0]).toBe("armies: n 8, seed 5");
    expect(cells(text, "melee only wins")).toEqual([`${((whole.tally.wins.meleeOnly * 100) / 8).toFixed(2)}%`]);
  });
});

describe("the printed report", () => {
  it("battles: win shares, median, 90th percentile and long battles per kind and in total", () => {
    const text = formatReport(mergeReports(BATTLE_PARTS));
    expect(text.split("\n")[0]).toBe("battles: n 10, seed 1, levels off");
    expect(cells(text, "field: battles")).toEqual(["8"]);
    expect(cells(text, "field: a wins")).toEqual(["62.50%"]);
    expect(cells(text, "field: b wins")).toEqual(["37.50%"]);
    expect(cells(text, "field: median of rounds")).toEqual(["7"]);
    expect(cells(text, "field: 90th percentile of rounds")).toEqual(["20"]);
    expect(cells(text, "field: longer than 12 rounds")).toEqual(["25.00%"]);
    expect(cells(text, "siege: median of rounds")).toEqual(["10.5"]);
    expect(cells(text, "siege: longer than 12 rounds")).toEqual(["0.00%"]);
    expect(cells(text, "total: battles")).toEqual(["10"]);
    expect(cells(text, "total: a wins")).toEqual(["50.00%"]);
    expect(cells(text, "total: 90th percentile of rounds")).toEqual(["13"]);
  });

  it("games: games without a winner, best heroes, defeats, the first battle of two heroes and the counters", () => {
    const text = formatReport(mergeReports([GAME_PART]));
    expect(text.split("\n")[0]).toBe("games: n 4, seed 1, days 112");
    expect(cells(text, "without a winner by day 112: games")).toEqual(["1"]);
    expect(cells(text, "without a winner by day 112: share")).toEqual(["25.00%"]);
    expect(cells(text, "without a winner by day 56: share")).toEqual(["75.00%"]);
    expect(cells(text, "best hero on day 28: median level")).toEqual(["3"]);
    expect(cells(text, "best hero on day 28: highest level")).toEqual(["6"]);
    expect(cells(text, "best hero on day 56: median level")).toEqual(["8"]);
    expect(cells(text, "best hero on day 84: median level")).toEqual(["9.5"]);
    expect(cells(text, "hero defeats per game")).toEqual(["2.50"]);
    expect(cells(text, "hero retreats per game")).toEqual(["0.75"]);
    expect(cells(text, "hero surrenders per game")).toEqual(["0.00"]);
    expect(cells(text, "first battle of two heroes: games with a winner")).toEqual(["3"]);
    expect(cells(text, "first battle of two heroes: its winner won the game")).toEqual(["66.67%"]);
    expect(cells(text, "counter: example")).toEqual(["6"]);
    expect(cells(text, "errand income: share of all income")).toEqual(["5.00%"]);
  });

  it("adds the baseline's figure and the difference", () => {
    const now = formatReport(mergeReports(BATTLE_PARTS), mergeReports([BATTLE_PARTS[1]]));
    expect(cells(now, "field: a wins")).toEqual(["62.50%", "50.00%", "+12.50"]);
    expect(cells(now, "field: median of rounds")).toEqual(["7", "7.5", "-0.5"]);
    expect(cells(now, "siege: b wins")).toEqual(["100.00%", "100.00%", "0.00"]);
  });

  it("a counter the baseline does not know has no figure to compare with", () => {
    const baseline = { ...GAME_PART, counters: {} } as GamesReport;
    expect(cells(formatReport(mergeReports([GAME_PART]), mergeReports([baseline])), "counter: example")).toEqual(["6", "-", "-"]);
  });

  it("says when the baseline was measured with another number or seed, and refuses one of another mode", () => {
    const other = { ...BATTLE_PARTS[1], seed: 2 };
    expect(formatReport(mergeReports(BATTLE_PARTS), mergeReports([other]))).toContain("not comparable");
    expect(formatReport(mergeReports(BATTLE_PARTS), mergeReports([BATTLE_PARTS[1]]))).not.toContain("not comparable");
    expect(() => formatReport(mergeReports([GAME_PART]), mergeReports([BATTLE_PARTS[1]]))).toThrow("mode");
  });

  it("refuses to merge parts of different runs", () => {
    expect(() => mergeReports([BATTLE_PARTS[0], { ...BATTLE_PARTS[1], seed: 2 }])).toThrow("different runs");
    expect(() => mergeReports([])).toThrow("no parts");
  });
});

describe("bench games of the regions mode", () => {
  it("one seed gives one report, whatever the parts the run was split into", { timeout: 120_000 }, () => {
    const options = { n: 3, seed: 5 };
    const whole = simLands(options);
    expect(whole).toMatchObject({ mode: "lands", n: 3, seed: 5, tally: { games: 3 } });
    // Every game goes on until somebody has all regions: ten more than the two at least.
    expect(whole.tally.battles).toBeGreaterThan(3 * 5);
    expect(JSON.stringify(mergeReports([simLands({ ...options, from: 2 }), simLands({ ...options, to: 2 })]))).toBe(JSON.stringify(whole));
    expect(simLands({ ...options, seed: 6 }).tally).not.toEqual(whole.tally);
  });

  it("a game is won in a turn up to the fortieth; the seats change every second game", { timeout: 120_000 }, () => {
    const { tally } = simLands({ n: 4, seed: 1 });
    const won = Object.values(tally.victoryTurns).reduce((sum, n) => sum + n, 0);
    expect(tally.wins[FIRST] + tally.wins[SECOND]).toBe(won);
    for (const turn of Object.keys(tally.victoryTurns)) expect(Number(turn)).toBeLessThanOrEqual(40);
    // Won games stop in the turn of their victory, the others after the fortieth.
    expect(tally.turns).toBe(Object.entries(tally.victoryTurns).reduce((sum, [turn, n]) => sum + Number(turn) * n, 0) + 40 * (4 - won));
  });

  it("game 3 is the game a plain loop plays: the seats changed, normal difficulty, its battles counted without the empty regions", { timeout: 120_000 }, () => {
    const world = createWorld(
      newLandsGame({
        players: [
          { color: "blue", faction: "forest", isHuman: false },
          { color: "red", faction: "order", isHuman: false },
        ],
        difficulty: 1,
        goal: "lastRuler",
        seed: hashSeed(1, 3),
        cheats: false,
      }),
    );
    let battles = 0;
    let taken = 0;
    while (world.state.session.phase === "playing") {
      const { events } = aiStep(world, world.state.currentPlayer)!.result as { events: GameEvent[] };
      battles += events.filter((e) => e.type === "battleFinished").length;
      taken += events.filter((e) => e.type === "regionTaken").length;
    }
    // Otherwise the count of battles and of regions taken could not be told apart.
    expect(battles).not.toBe(taken);
    const { tally } = simLands({ n: 4, seed: 1, from: 3 });
    expect(tally).toMatchObject({ games: 1, turns: world.state.lands!.turn, battles, victoryTurns: { [world.state.lands!.turn]: 1 } });
    expect(tally.wins).toMatchObject({ [world.state.players[world.state.session.winner!].faction]: 1 });
  });

  it("a game undecided after turn 40 counts as a game, won by nobody", { timeout: 120_000 }, () => {
    // Neutral garrisons of a thousand weeks: no player ever leaves its two regions.
    const zones = Object.values(LANDS_NEUTRALS);
    const weeks = zones.map((zone) => zone.weeks);
    zones.forEach((zone) => (zone.weeks = 1000));
    try {
      const { tally, figures } = simLands({ n: 1, seed: 1 });
      expect(tally).toEqual({ games: 1, wins: { [FIRST]: 0, [SECOND]: 0 }, victoryTurns: {}, turns: 40, battles: 0 });
      expect(figures).toMatchObject({ wonPercent: 0, medianVictoryTurn: null, turnsPerGame: 40 });
    } finally {
      zones.forEach((zone, i) => (zone.weeks = weeks[i]));
    }
  });

  it("an error of a game stops the run: it is not swallowed", () => {
    const broken = vi.spyOn(AI_BUILD_ORDER, Symbol.iterator).mockImplementation(() => {
      throw new Error("a broken rule");
    });
    try {
      expect(() => simLands({ n: 2, seed: 1 })).toThrow("a broken rule");
    } finally {
      broken.mockRestore();
    }
  });

  it("a command the rules refuse stops the run", () => {
    refuse.on = true;
    try {
      expect(() => simLands({ n: 2, seed: 1 })).toThrow(/game 0 of seed 1 stopped in turn 1: .*"reason":"rule"/);
    } finally {
      refuse.on = false;
    }
  });

  it("a victory goes to the faction of the seat that won, the first or the second", { timeout: 120_000 }, () => {
    const seats = new Set<number>();
    for (let index = 0; index < 12 && seats.size < 2; index++) {
      const factions = index % 2 === 0 ? [FIRST, SECOND] : [SECOND, FIRST];
      const [blue, red] = factions.map((faction) => ({ faction, isHuman: false }));
      const world = createWorld(newLandsGame({ players: [{ ...blue, color: "blue" }, { ...red, color: "red" }], difficulty: 1, goal: "lastRuler", seed: hashSeed(1, index), cheats: false }));
      while (world.state.session.phase === "playing" && world.state.lands!.turn <= 40) aiStep(world, world.state.currentPlayer);
      const { winner } = world.state.session;
      if (winner !== null) seats.add(winner);
      const { wins } = simLands({ n: 12, seed: 1, from: index, to: index + 1 }).tally;
      expect(wins, `game ${index}`).toEqual({ [FIRST]: 0, [SECOND]: 0, ...(winner !== null && { [factions[winner]]: 1 }) });
    }
    expect([...seats].sort()).toEqual([0, 1]);
  });

  it("prints the share won, the turn of victory and the turns and battles per game; no baseline of another mode", () => {
    const report: LandsReport = {
      mode: "lands", n: 5, seed: 1,
      tally: { games: 5, wins: { [FIRST]: 1, [SECOND]: 3 }, victoryTurns: { 9: 1, 12: 2, 31: 1 }, turns: 104, battles: 151 },
      figures: { wonPercent: null, medianVictoryTurn: null, lastVictoryTurn: null, turnsPerGame: null, battlesPerGame: null },
    };
    const text = formatReport(mergeReports([report]));
    const cells = (label: string) => text.split("\n").find((l) => l.startsWith(`${label}  `))?.slice(label.length).trim();
    expect(text.split("\n")[0]).toBe("lands: n 5, seed 1, turns 40");
    // Four of five; the median of 9, 12, 12, 31; 104 and 151 by five.
    expect(["games", "won within 40 turns: games", "won within 40 turns: share", `won by ${FIRST}: games`, `won by ${SECOND}: games`, "turn of victory: median", "turn of victory: last", "turns per game", "battles per game"].map(cells)).toEqual(
      ["5", "4", "80.00%", "1", "3", "12", "31", "20.80", "30.20"],
    );
    expect(() => formatReport(report, simGames({ n: 1, seed: 1, days: 1 }))).toThrow(/baseline of mode games/);
  });
});

// What a trait of the path is worth: docs/mechanics/creature-growth-paths.md#what-a-trait-of-the-path-is-worth
const BOTH = Object.keys(FACTIONS) as FactionId[];
const d = parseDuellist;

describe("a duel", () => {
  it("names a side by its creature and the way it went; an unknown name is refused", () => {
    expect(d("duellist:spearman,halberdier")).toEqual({ creature: "duellist", path: ["spearman", "halberdier"] });
    expect(d("duellist")).toEqual({ creature: "duellist", path: [] });
    for (const wrong of ["nobody", "duellist:nobody", ""]) expect(() => d(wrong), wrong).toThrow("no creature");
  });

  it("two sides of one value within 2 %, the smaller of 50 creatures or more; three stacks a side are a third each", () => {
    for (const [a, b] of [["duellist:spearman", "duellist"], ["slinger", "sunLion"], ["emeraldSerpent", "fireSpirit"], ["watchdog", "warhound"]]) {
      for (const stacks of [1, 3] as const) {
        const [n, m] = duelCounts(d(a), d(b), stacks);
        const worth = (who: string, count: number) => count * stackAiValue(d(who).creature, d(who).path);
        expect(Math.abs(worth(a, n) / worth(b, m) - 1), `${a} ${n} and ${b} ${m}`).toBeLessThanOrEqual(0.02);
        expect(Math.min(n, m) * stacks).toBeGreaterThanOrEqual(50);
        const armies = duelArmies(d(a), d(b), stacks);
        expect(armies.map((army) => army.map((s) => [s.creature, s.count, s.path ?? []]))).toEqual([Array(stacks).fill([d(a).creature, n, d(a).path]), Array(stacks).fill([d(b).creature, m, d(b).path])]);
      }
    }
  });

  it("is the same for the same seed, whatever the parts; every battle is won by one side", () => {
    const options = { n: 24, seed: 5, a: "duellist:spearman", b: "duellist" };
    const whole = simDuels(options);
    expect(whole.tally.wins.a + whole.tally.wins.b).toBe(24);
    expect(JSON.stringify(mergeReports([simDuels({ ...options, from: 9, to: 24 }), simDuels({ ...options, from: 0, to: 9 })]))).toBe(JSON.stringify(whole));
    expect(formatReport(whole)).toContain("duels: n 24, seed 5, a duellist:spearman, b duellist, stacks a side 1");
  });

  it("a creature against itself wins about as often on both sides", () => {
    const { a } = simDuels({ n: 200, seed: 1, a: "swordsman", b: "swordsman" }).figures.winPercent;
    expect(a).toBeGreaterThan(40);
    expect(a).toBeLessThan(60);
  });
});

describe("the battles of a stage", () => {
  it("without a direction the sides take the ways of a line independently: n mod P and floor(n ÷ P) mod P", () => {
    const of = (n: number) => stageSides(n, BOTH, { stage: 2 });
    expect([0, 1, 5, 14].map((n) => of(n).map((s) => s.way))).toEqual([[0, 0], [1, 0], [1, 1], [2, 3]]);
    expect(of(7).map((s) => s.faction)).toEqual(BOTH);
  });

  it("with a direction both armies are of one faction, each gone one way at every stage", () => {
    for (const stage of [1, 2, 3]) {
      for (const index of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const { sides } = drawBattle(3, index, undefined, { stage, direction: "onslaught" });
        expect(sides[0].faction).toBe(sides[1].faction);
        // The sides change places every battle, field and siege in turn.
        expect(sides.map((s) => s.direction)).toEqual(index % 2 === 0 ? ["onslaught", "fortitude"] : ["fortitude", "onslaught"]);
        for (const { army, direction } of sides)
          for (const { creature, path = [] } of army) {
            expect(CREATURES[creature]).toMatchObject({ stage, direction });
            expect(path.map((id) => [CREATURES[id].stage, CREATURES[id].direction])).toEqual(Array.from({ length: stage - 1 }, (_, i) => [i + 1, direction]));
          }
      }
    }
  });

  it("the report names the stage and counts the wins by direction; it has no baseline", () => {
    const report = simBattles({ n: 8, seed: 1, levels: false, stage: 1, direction: "fortitude" });
    expect(Object.keys(report.tally.field.wins).sort()).toEqual(["fortitude", "onslaught"]);
    expect(report.figures.total.battles).toBe(8);
    expect(formatReport(report, simBattles({ n: 8, seed: 1, levels: false }))).toContain("no baseline");
    expect(formatReport(report)).toContain("stage 1, direction fortitude");
    expect(() => simBattles({ n: 1, seed: 1, levels: false, stage: 0, direction: "onslaught" })).toThrow("needs a stage");
  });
});
