import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArmyRef, ArmySlot, Command, GameState, Hero, Rejection, TownObject } from "../core";
import { CREATURES, DIRECTIONS, STAGES, entryExp, freshStack } from "../content";
import { moveStack, splitArmyStack } from "../hero";
import { recruit } from "./recruit";
import { STAGE_FACTION, addHero, addTown, flatWorld, installStageFaction, stageCreature, stageUpgrade } from "../testing";
import { advanceCheck, advanceStack } from "./advance";

// Expected values: docs/mechanics/creature-growth-paths.md#formula; the prices are of the test faction, 100 gold per level.
let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installStageFaction();
});
afterEach(() => cleanup());

const [A, B] = DIRECTIONS;
/** The least experience of the levels 10, 20 and 30. */
const LEAST = [0, 30, 80, 150];

interface Scene {
  state: GameState;
  town: TownObject;
  hero: Hero;
  ref: ArmyRef;
}

/** A town with every upgrade of the dwelling of level 1 and a hero of level 20 at its gates. */
function scene(army: ArmySlot[], opts: { gold?: number; built?: string[]; level?: number; faction?: string } = {}): Scene {
  const state = flatWorld(12, 12);
  state.players[0].resources.gold = opts.gold ?? 1_000_000;
  const built = opts.built ?? ["villageHall", "fort", "dwelling1", ...STAGES.slice(1).map((_, i) => stageUpgrade(1, i + 1))];
  const town = addTown(state, opts.faction ?? STAGE_FACTION, built, { x: 5, y: 5, owner: 0 });
  const hero = addHero(state, { x: town.x, y: town.y, army });
  hero.level = opts.level ?? 20;
  town.visitingHeroId = hero.id;
  return { state, town, hero, ref: { kind: "hero", heroId: hero.id } };
}

/** One command of a log through the module functions the dispatch calls (the dispatch itself: commands.test.ts). */
function send(state: GameState, cmd: Command): { ok: boolean } {
  if (cmd.type === "advanceStack") return advanceStack(state, cmd);
  if (cmd.type === "splitArmyStack") return splitArmyStack(state, cmd.ref, cmd.fromSlot, cmd.toSlot, cmd.count);
  if (cmd.type === "moveStack") return moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot, cmd.count);
  throw new Error(cmd.type);
}

const advance = ({ state, town, ref }: Scene, to: string, slot = 0) => advanceStack(state, { type: "advanceStack", townId: town.id, ref, slot, to });

function expectRefused(s: Scene, to: string, reason: Rejection, extra: object = {}): void {
  const before = JSON.stringify(s.state);
  expect(advance(s, to)).toEqual({ ok: false, reason, ...extra });
  expect(JSON.stringify(s.state)).toBe(before);
}

describe("advance", () => {
  it("turns the whole stack into either creature of the next stage, with its level and experience", () => {
    for (const direction of DIRECTIONS) {
      const s = scene([{ creature: stageCreature(1), count: 12, exp: 37 }]);
      const to = stageCreature(1, 1, direction);
      expect(advance(s, to)).toEqual({
        ok: true,
        events: [{ type: "stackAdvanced", townId: s.town.id, ref: s.ref, slot: 0, from: stageCreature(1), to, count: 12, cost: { gold: 600 } }],
      });
      expect(s.hero.army).toEqual([{ creature: to, count: 12, exp: 37 }]);
    }
  });

  it("asks 50, 75 and 100 % of the base creature's gold for each creature, rounded up, and nothing else", () => {
    CREATURES[stageCreature(1)].cost = { gold: 101, wood: 3 };
    const prices = [51, 76, 101];
    let creature = stageCreature(1);
    let path: string[] | undefined;
    prices.forEach((price, i) => {
      const s = scene([{ creature, count: 3, exp: LEAST[i + 1], path }]);
      const { gold, wood } = s.state.players[0].resources;
      const to = stageCreature(1, i + 1, A);
      expect(advanceCheck(s.state, s.town.id, s.ref, 0)[0]).toMatchObject({ to, cost: price * 3 });
      expect(advanceCheck(s.state, s.town.id, s.ref, 0, 2)[0]).toMatchObject({ cost: price * 2 });
      expect(advance(s, to).ok).toBe(true);
      expect(s.state.players[0].resources).toMatchObject({ gold: gold - price * 3, wood });
      ({ creature, path } = s.hero.army[0]);
    });
  });

  it("goes every path of a line, the former advanced creatures on the path", () => {
    const paths = DIRECTIONS.flatMap((x) => DIRECTIONS.flatMap((y) => DIRECTIONS.map((z) => [x, y, z])));
    expect(paths).toHaveLength(8);
    const seen = new Set<string>();
    for (const directions of paths) {
      const s = scene([{ creature: stageCreature(1), count: 2, exp: 150 }]);
      const forms = directions.map((d, i) => stageCreature(1, i + 1, d));
      for (const to of forms) expect(advance(s, to).ok).toBe(true);
      expect(s.hero.army).toEqual([{ creature: forms[2], count: 2, exp: 150, path: forms.slice(0, 2) }]);
      seen.add(JSON.stringify(s.hero.army));
    }
    expect(seen.size).toBe(8);
  });

  it("names every condition that is not met, each with its own reason, and changes nothing", () => {
    const base = stageCreature(1);
    const to = stageCreature(1, 1, A);
    const ready = [{ creature: base, count: 10, exp: 30 }];
    expectRefused(scene([{ creature: base, count: 10, exp: 29 }]), to, "level");
    expectRefused(scene(ready, { built: ["fort", "dwelling1"] }), to, "building");
    expectRefused(scene(ready, { gold: 499 }), to, "gold");
    expectRefused(scene(ready, { faction: "neutral" }), to, "wrongTown");
    // 200 creatures of level 1 weigh 200, Authority of level 1 is 107.
    expectRefused(scene([{ creature: base, count: 200, exp: 30 }], { level: 1 }), to, "authority", { most: 107 });

    const elsewhere = scene(ready);
    elsewhere.town.visitingHeroId = null;
    expectRefused(elsewhere, to, "wrongTown");
    const lost = scene(ready);
    lost.town.owner = 1;
    expectRefused(lost, to, "wrongTown");

    for (const [stage, least] of [[2, 80], [3, 150]]) {
      const from = stageCreature(1, stage - 1, B);
      const next = stageCreature(1, stage, A);
      expectRefused(scene([{ creature: from, count: 1, exp: least - 1 }]), next, "level");
      expectRefused(scene([{ creature: from, count: 1, exp: least }], { built: ["dwelling1", stageUpgrade(1, stage - 1)] }), next, "building");
      expect(advance(scene([{ creature: from, count: 1, exp: least }]), next).ok).toBe(true);
    }
  });

  it("gives the reasons in one order: level, building, gold, authority", () => {
    const reason = (exp: number, built: string[] | undefined, gold: number, level: number) => {
      const s = scene([{ creature: stageCreature(1), count: 200, exp }], { built, gold, level });
      return advanceCheck(s.state, s.town.id, s.ref, 0)[0].refusal;
    };
    expect(reason(0, [], 0, 1)).toBe("level");
    expect(reason(30, [], 0, 1)).toBe("building");
    expect(reason(30, undefined, 0, 1)).toBe("gold");
    expect(reason(30, undefined, 10_000, 1)).toBe("authority");
    expect(reason(30, undefined, 10_000, 20)).toBeNull();
  });

  it("has nothing to offer after the last stage and to a creature of no faction; only the command names the reason", () => {
    const last = scene([{ creature: stageCreature(1, 3, A), count: 1, exp: 150 }]);
    expect(advanceCheck(last.state, last.town.id, last.ref, 0)).toEqual([]);
    expectRefused(last, stageCreature(1, 3, B), "lastStage");
    const wild = Object.keys(CREATURES).find((id) => CREATURES[id].faction === "neutral")!;
    const neutral = scene([{ creature: wild, count: 1, exp: 150 }]);
    expect(advanceCheck(neutral.state, neutral.town.id, neutral.ref, 0)).toEqual([]);
    expectRefused(neutral, stageCreature(1, 1, A), "lastStage");
  });

  it("refuses a creature that is not the next stage of the line and a stack that is not there", () => {
    const s = scene([{ creature: stageCreature(1), count: 1, exp: 150 }]);
    for (const to of [stageCreature(1, 2, A), stageCreature(2, 1, A), stageCreature(1)]) expectRefused(s, to, "rule");
    expectRefused(s, "noSuchCreature", "invalid");
    expect(advanceStack(s.state, { type: "advanceStack", townId: s.town.id, ref: s.ref, slot: 1, to: stageCreature(1, 1, A) })).toEqual({ ok: false, reason: "invalid" });
    expect(advanceCheck(s.state, s.town.id, s.ref, 1)).toEqual([]);
  });

  it("serves the garrison, which has no limit by Authority, the rest beside a garrison hero and the hero inside", () => {
    const s = scene([{ creature: stageCreature(1), count: 1, exp: 30 }], { level: 1 });
    const garrison: ArmyRef = { kind: "garrison", townId: s.town.id };
    s.town.garrison = [{ creature: stageCreature(1), count: 5000, exp: 30 }];
    expect(advanceCheck(s.state, s.town.id, garrison, 0)[0]).toMatchObject({ most: 5000, weight: 5000, refusal: null });
    s.town.garrisonHeroId = s.hero.id;
    s.town.visitingHeroId = null;
    expect(advance(s, stageCreature(1, 1, B)).ok).toBe(true);
    expect(advance({ ...s, ref: garrison }, stageCreature(1, 1, A)).ok).toBe(true);
    expect(s.town.garrison).toEqual([{ creature: stageCreature(1, 1, A), count: 5000, exp: 30 }]);
  });

  it("is refused outside the phase in which towns are used", () => {
    const s = scene([{ creature: stageCreature(1), count: 1, exp: 30 }]);
    s.state.lands = { phase: "campaign" } as GameState["lands"];
    expect(advanceCheck(s.state, s.town.id, s.ref, 0).map((o) => o.refusal)).toEqual(DIRECTIONS.map(() => "wrongPhase"));
    s.state.lands = { phase: "gathering" } as GameState["lands"];
    expect(advanceCheck(s.state, s.town.id, s.ref, 0)[0].refusal).toBeNull();
  });

  it("leads two stacks of one line along different paths with one hero; split keeps the path, only equal ones merge", () => {
    const { state, town, hero, ref } = scene([
      { creature: stageCreature(1), count: 4, exp: 80 },
      { creature: stageCreature(1), count: 6, exp: 80 },
    ], { level: 4 });
    const play = (cmd: Command) => expect(send(state, cmd)).toMatchObject({ ok: true });
    const to = (slot: number, creature: string) => play({ type: "advanceStack", townId: town.id, ref, slot, to: creature });
    to(0, stageCreature(1, 1, A));
    to(1, stageCreature(1, 1, B));
    to(0, stageCreature(1, 2, A));
    to(1, stageCreature(1, 2, A));
    const one = { creature: stageCreature(1, 2, A), exp: 80, path: [stageCreature(1, 1, A)] };
    const other = { creature: stageCreature(1, 2, A), exp: 80, path: [stageCreature(1, 1, B)] };
    expect(hero.army).toEqual([{ ...one, count: 4 }, { ...other, count: 6 }]);

    play({ type: "splitArmyStack", ref, fromSlot: 1, toSlot: 2, count: 2 });
    expect(hero.army).toEqual([{ ...one, count: 4 }, { ...other, count: 4 }, { ...other, count: 2 }]);
    // Onto the same creature of another path: a swap, no merge.
    play({ type: "moveStack", from: ref, fromSlot: 2, to: ref, toSlot: 0 });
    expect(hero.army).toEqual([{ ...other, count: 2 }, { ...other, count: 4 }, { ...one, count: 4 }]);
    play({ type: "moveStack", from: ref, fromSlot: 0, to: ref, toSlot: 1 });
    expect(hero.army).toEqual([{ ...other, count: 6 }, { ...one, count: 4 }]);
  });

  it("gives one state for one log of commands", () => {
    const run = () => {
      const { state, town, ref } = scene([{ creature: stageCreature(1), count: 9, exp: 80 }], { level: 4 });
      const log: Command[] = [
        { type: "splitArmyStack", ref, fromSlot: 0, toSlot: 1, count: 4 },
        { type: "advanceStack", townId: town.id, ref, slot: 1, to: stageCreature(1, 1, B) },
        { type: "advanceStack", townId: town.id, ref, slot: 1, to: stageCreature(1, 2, A) },
        { type: "advanceStack", townId: town.id, ref, slot: 0, to: stageCreature(1, 1, A) },
        { type: "advanceStack", townId: town.id, ref, slot: 0, to: stageCreature(1, 3, A) },
      ];
      const results = log.map((cmd) => send(state, cmd));
      expect(results.map((r) => r.ok)).toEqual([true, true, true, true, false]);
      return JSON.stringify([state, results]);
    };
    expect(run()).toBe(run());
  });

  it("hires only base creatures, with every upgrade of the dwelling standing", () => {
    const s = scene([{ creature: stageCreature(1), count: 1 }]);
    s.town.available = [100, 0, 0, 0, 0, 0, 0];
    const hire = (creature: string) => recruit(s.state, { type: "recruit", townId: s.town.id, creature, count: 1, to: "garrison" });
    for (let stage = 1; stage < STAGES.length; stage++) for (const d of DIRECTIONS) expect(hire(stageCreature(1, stage, d))).toEqual({ ok: false, reason: "rule" });
    expect(hire(stageCreature(1)).ok).toBe(true);
    expect(s.town.garrison).toEqual([{ creature: stageCreature(1), count: 1 }]);
  });

  it("knows no number of stages or directions: a fifth stage and a third direction work", () => {
    cleanup();
    const stages = STAGES as (typeof STAGES)[number][];
    const directions = DIRECTIONS as unknown as string[];
    stages.push({ ...stages[3], level: 30, pricePercent: 125, weightFactor: 4 });
    directions.push("third");
    try {
      cleanup = installStageFaction();
      const from = stageCreature(1, 3, A);
      const s = scene([{ creature: from, count: 2, exp: 150, path: [stageCreature(1, 1, A), stageCreature(1, 2, B)] }]);
      const options = advanceCheck(s.state, s.town.id, s.ref, 0);
      expect(options.map((o) => o.to)).toEqual((directions as (typeof A)[]).map((d) => stageCreature(1, 4, d)));
      expect(options[2]).toMatchObject({ cost: 250, weight: 8, refusal: null });
      expect(advance(s, stageCreature(1, 4, "third" as typeof A)).ok).toBe(true);
      expect(s.hero.army[0].path).toEqual([stageCreature(1, 1, A), stageCreature(1, 2, B), from]);
    } finally {
      stages.pop();
      directions.pop();
    }
  });

  it("starts a stack of a stage on the least experience of the stage", () => {
    for (let stage = 1; stage < STAGES.length; stage++) {
      expect(entryExp(stageCreature(1, stage, A))).toBe(LEAST[stage]);
      expect(freshStack(stageCreature(1, stage, A), 1, undefined).exp).toBe(LEAST[stage]);
    }
  });
});
