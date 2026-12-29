// The table of stages, the lines of the factions, what a stack has of its path, and growth by data alone: a fifth stage and
// a third direction are a row each. Expected values are transcribed from the brief. docs/mechanics/creature-growth-paths.md
import { afterEach, describe, expect, it } from "vitest";
import { MAX_ARMY_SLOTS, addStack, expOfLevel, mergeStacks, sameKind, stackLevel, type ArmySlot, type Tier } from "../core";
import { STAGE_FACTION, installStageFaction, stageCreature, stageTrait, stageUpgrade } from "../testing";
import {
  CREATURES,
  DIRECTIONS,
  FACTIONS,
  STAGES,
  TOWN_BUILDINGS,
  abilityParam,
  entryExp,
  expLimit,
  freshStack,
  hasAbility,
  TRAIT_VALUE_PERCENT,
  linePaths,
  stackAbilities,
  stackAiValue,
  stackDef,
  stackReady,
  stageForms,
  type AbilitySpec,
  type DirectionId,
  type StageDef,
} from ".";

const undo: (() => void)[] = [];
afterEach(() => {
  while (undo.length > 0) undo.pop()!();
});
const install = () => void undo.push(installStageFaction());

describe("the table of stages", () => {
  it("holds the numbers of the brief", () => {
    expect(STAGES.map((s) => [s.level, s.levelLimit, s.expLimit, s.pricePercent, s.weightFactor, s.dwellingCostPercent, s.requires])).toEqual([
      [1, 10, 30, 0, 0, 0, null],
      [10, 20, 80, 50, 1, 100, null],
      [20, 30, 150, 75, 2, 150, "citadel"],
      [30, 30, 230, 100, 3, 225, "castle"],
    ]);
    expect(DIRECTIONS).toEqual(["onslaught", "fortitude"]);
  });

  it("a stage begins where the one before it ends, and its experience reaches its level limit", () => {
    STAGES.forEach((stage, i) => {
      if (i > 0) expect(stage.level).toBe(STAGES[i - 1].levelLimit);
      expect(stackLevel(stage.expLimit)).toBe(stage.levelLimit);
      expect(stackLevel(expOfLevel(stage.level))).toBe(stage.level);
    });
  });
});

describe("the lines", () => {
  it("every creature of a faction stands in its line at its stage and direction, and in no other place", () => {
    const placed = Object.entries(FACTIONS).flatMap(([faction, def]) =>
      Object.entries(def.creatures).flatMap(([tier, line]) => [
        [line.base, faction, Number(tier), line.base, 0, null],
        ...line.stages.flatMap((forms, i) => Object.entries(forms).map(([direction, id]) => [id, faction, Number(tier), line.base, i + 1, direction])),
      ]),
    );
    const defs = Object.entries(CREATURES).filter(([, def]) => def.faction !== "neutral").map(([id, d]) => [id, d.faction, d.tier, d.line, d.stage, d.direction]);
    const byId = (a: unknown[], b: unknown[]) => String(a[0]).localeCompare(String(b[0]));
    expect(placed.sort(byId)).toEqual(defs.sort(byId));
  });

  it("a creature of no faction is a line of its own, stage 0 and no direction", () => {
    for (const [id, def] of Object.entries(CREATURES)) if (def.faction === "neutral") expect([def.line, def.stage, def.direction, def.trait], id).toEqual([id, 0, null, []]);
  });

  it("a trait names abilities the creature has; a base creature has none, a later one at least one", () => {
    for (const [id, def] of Object.entries(CREATURES)) {
      expect(def.trait.filter((ability) => !def.abilities.some((a) => a.id === ability)), id).toEqual([]);
      expect(def.trait.length > 0, id).toBe(def.stage > 0);
    }
  });
});

describe("a stack of a stage", () => {
  it("comes with the least experience of its stage and keeps at most its limit", () => {
    install();
    const at = STAGES.map((_, stage) => stageCreature(2, stage));
    expect(at.map(entryExp)).toEqual([0, 30, 80, 150]);
    expect(at.map(expLimit)).toEqual([30, 80, 150, 230]);
    expect(freshStack(at[0], 4)).toStrictEqual({ creature: at[0], count: 4 });
    expect(freshStack(at[2], 4, [at[1]])).toStrictEqual({ creature: at[2], count: 4, exp: 80, path: [at[1]] });
  });

  it("is ready at the limit of its stage, never at the last stage nor in no faction", () => {
    install();
    const ready = (stage: number, exp: number) => stackReady({ creature: stageCreature(1, stage), exp });
    expect([ready(0, 29), ready(0, 30), ready(1, 79), ready(1, 80), ready(2, 149), ready(2, 150), ready(3, 230)]).toEqual([false, true, false, true, false, true, false]);
    expect([stackReady({ creature: "militia", exp: 30 }), stackReady({ creature: "slinger" }), stackReady({ creature: "unknown", exp: 30 })]).toEqual([false, false, false]);
  });
});

describe("the abilities of a stack", () => {
  /** Creatures of the test faction with other abilities, all of them a trait. */
  function give(rows: [id: string, abilities: AbilitySpec[], trait?: string[]][]): void {
    for (const [id, abilities, trait] of rows) Object.assign(CREATURES[id], { abilities, trait: trait ?? abilities.map((a) => a.id) });
  }
  const [first, second] = DIRECTIONS;
  const [one, other, now] = [stageCreature(1, 1, first), stageCreature(1, 1, second), stageCreature(1, 2, first)];

  it("without a path they are the creature's own, the same list", () => {
    expect(stackAbilities("hurler")).toBe(CREATURES.hurler.abilities);
    expect(stackDef("hurler")).toBe(CREATURES.hurler);
    expect([stackAbilities("unknown"), stackDef("unknown")]).toEqual([[], undefined]);
  });

  it("the path adds the traits of its creatures in its order, not their other abilities", () => {
    install();
    give([[one, [{ id: "flying" }, { id: "fearless" }], ["fearless"]], [now, [{ id: "doubleStrike" }]]]);
    expect(stackAbilities(now, [one])).toEqual([{ id: "doubleStrike" }, { id: "fearless" }]);
    const def = stackDef(now, [one])!;
    expect([hasAbility(def, "fearless"), hasAbility(def, "flying"), hasAbility(def, "doubleStrike")]).toEqual([true, false, true]);
    expect({ ...def, abilities: [] }).toEqual({ ...CREATURES[now], abilities: [] });
  });

  it("the same trait twice does not add up: the stronger value of every parameter acts, whichever stage has it", () => {
    install();
    const joined = (own: AbilitySpec["params"], before: AbilitySpec["params"]) => {
      give([[now, [{ id: "retaliations", params: own }]], [one, [{ id: "retaliations", params: before }]]]);
      return stackAbilities(now, [one]);
    };
    expect(joined({ count: 2 }, { count: 3 })).toEqual([{ id: "retaliations", params: { count: 3 } }]);
    expect(joined({ count: 3 }, { count: 2 })).toEqual([{ id: "retaliations", params: { count: 3 } }]);
    expect(joined({ count: 3 }, { count: "unlimited" })).toEqual([{ id: "retaliations", params: { count: "unlimited" } }]);
    expect(joined({ count: "unlimited" }, { count: 3 })).toEqual([{ id: "retaliations", params: { count: "unlimited" } }]);
    // Each parameter by itself, by its size, also below zero; a list takes the entries of both.
    expect(joined({ percent: -10, uses: 3 }, { percent: -25, uses: 2 })).toEqual([{ id: "retaliations", params: { percent: -25, uses: 3 } }]);
    expect(joined({ spells: ["bless"] }, { spells: ["haste", "bless"] })).toEqual([{ id: "retaliations", params: { spells: ["bless", "haste"] } }]);
    expect(abilityParam(stackDef(now, [one])!, "retaliations", "spells")).toEqual(["bless", "haste"]);
  });

  it("two stages of the path join the same way, and an aura for the own side is another trait than one against the enemy", () => {
    install();
    const [a, b] = [stageCreature(1, 1, second), stageCreature(1, 2, second)];
    const last = stageCreature(1, 3, first);
    give([[a, [{ id: "moraleAura", params: { value: 2, side: "own" } }]], [b, [{ id: "moraleAura", params: { value: 1, side: "own" } }]], [last, [{ id: "moraleAura", params: { value: -1, side: "enemy" } }]]]);
    expect(stackAbilities(last, [a, b])).toEqual([{ id: "moraleAura", params: { value: -1, side: "enemy" } }, { id: "moraleAura", params: { value: 2, side: "own" } }]);
  });

  it("changes no table, and forgets a joined definition when the tables change", () => {
    install();
    give([[one, [{ id: "retaliations", params: { count: 3 } }]], [other, [{ id: "fearless" }]], [now, [{ id: "retaliations", params: { count: 2 } }]]]);
    const before = JSON.stringify(CREATURES);
    const def = stackDef(now, [one]);
    expect(stackDef(now, [one])).toBe(def);
    expect(stackDef(now, [other])).not.toBe(def);
    expect(JSON.stringify(CREATURES)).toBe(before);
    give([[one, [{ id: "fearless" }]]]);
    expect(stackDef(now, [one])!.abilities.map((a) => a.id)).toEqual(["retaliations", "fearless"]);
  });
});

describe("growth is data", () => {
  /** A fifth stage and a third direction, each a row of its table, and the faction made of them. */
  function extend(): DirectionId {
    const [stages, directions] = [STAGES as StageDef[], DIRECTIONS as DirectionId[]];
    const third = "swiftness" as DirectionId;
    stages.push({ level: 30, levelLimit: 30, expLimit: 320, pricePercent: 125, weightFactor: 4, dwellingCostPercent: 300, requires: "castle" });
    directions.push(third);
    undo.push(() => void (stages.pop(), directions.pop()));
    install();
    return third;
  }

  it("a fifth stage and a third direction have their creatures, limits, levels and buildings", () => {
    const third = extend();
    const line = FACTIONS[STAGE_FACTION].creatures[3 as Tier];
    expect(line.stages).toHaveLength(4);
    expect(stageForms(line, 4)).toEqual(DIRECTIONS.map((direction) => stageCreature(3, 4, direction)));
    expect(stageForms(line, 1)).toHaveLength(3);
    const last = stageCreature(3, 4, third);
    expect([CREATURES[last].stage, CREATURES[last].direction, CREATURES[last].line]).toEqual([4, "swiftness", line.base]);
    expect([entryExp(last), expLimit(last), stackLevel(expLimit(last))]).toEqual([150, 320, 30]);
    // What was the last stage has one after it now.
    expect(stackReady({ creature: stageCreature(3, 3, third), exp: 230 })).toBe(true);
    expect(stackReady({ creature: last, exp: 320 })).toBe(false);
    expect(TOWN_BUILDINGS[STAGE_FACTION][stageUpgrade(3, 4)].effects).toEqual([{ kind: "advancement", tier: 3, stage: 4 }]);
  });

  it("a stack that went through all of them has every trait, merges with its like and with no other", () => {
    const third = extend();
    const way = [third, DIRECTIONS[0], third] as const;
    const path = way.map((direction, i) => stageCreature(1, i + 1, direction));
    const stack: ArmySlot = { creature: stageCreature(1, 4, DIRECTIONS[1]), count: 5, exp: 320, path };
    const want = [stageTrait(4, DIRECTIONS[1]), ...way.map((direction, i) => stageTrait(i + 1, direction))].map((a) => a.id);
    expect(stackAbilities(stack.creature, path).map((a) => a.id)).toEqual([...new Set(want)]);
    const sibling = { ...stack, path: [...path.slice(0, 2), stageCreature(1, 3, DIRECTIONS[0])] };
    expect([sameKind(stack, { ...stack }), sameKind(stack, sibling)]).toEqual([true, false]);
    expect(mergeStacks(stack, { ...stack, exp: 150 })).toEqual({ ...stack, count: 10, exp: 235 });
    const army = [stack];
    expect(addStack(army, sibling)).toBe(true);
    expect(army.length).toBeLessThan(MAX_ARMY_SLOTS);
    expect(army.map((s) => s.path)).toEqual([path, sibling.path]);
  });
});

describe("what a stack is worth", () => {
  const worth = (id: string, ...path: string[]) => {
    // By hand: the percents of the creatures of the path one over the other, the whole number nearest.
    const more = path.reduce((x, p) => x * (1 + TRAIT_VALUE_PERCENT[p] / 100), CREATURES[id].aiValue);
    return Math.round(more);
  };

  it("its creature's AI value, more by the percent of every trait of the path that is new to it", () => {
    expect(stackAiValue("duellist")).toBe(CREATURES.duellist.aiValue);
    expect(stackAiValue("duellist", [])).toBe(CREATURES.duellist.aiValue);
    expect(stackAiValue("duellist", ["spearman", "halberdier"])).toBe(worth("duellist", "spearman", "halberdier"));
    expect(stackAiValue("noSuchCreature", ["spearman"])).toBe(0);
  });

  it("nothing for a trait the creature has as strong itself, the percent for a stronger one", () => {
    expect(stackAiValue("dawnCrossbowman", ["siegeCrossbowman", "masterCrossbowman"])).toBe(worth("dawnCrossbowman", "siegeCrossbowman", "masterCrossbowman"));
    expect(stackAiValue("indomitableBoar", ["tusker"])).toBe(worth("indomitableBoar", "tusker"));
    expect(stackAiValue("mossBear", ["stoneBear"])).toBe(worth("mossBear", "stoneBear"));
    expect(stackAbilities("hawkMaster", ["masterFalconer"]).map((a) => a.id)).toContain("noRangePenalty");
    const { abilities } = CREATURES.halberdier;
    undo.push(() => void Object.assign(CREATURES.halberdier, { abilities }));
    Object.assign(CREATURES.halberdier, { abilities: [...abilities, { id: "noRetaliation" }] });
    expect(stackAiValue("halberdier", ["spearman"])).toBe(CREATURES.halberdier.aiValue);
  });

  it("the ways of a line to a stage: one of every stage before it, all with all", () => {
    const line = FACTIONS.order.creatures[1];
    expect(linePaths(line, 0)).toEqual([{ creature: "slinger", path: [] }]);
    expect(linePaths(line, 1)).toEqual([{ creature: "hurler", path: [] }, { creature: "shieldSlinger", path: [] }]);
    expect(linePaths(line, 2)).toEqual([
      { creature: "accurateHurler", path: ["hurler"] },
      { creature: "watchSlinger", path: ["hurler"] },
      { creature: "accurateHurler", path: ["shieldSlinger"] },
      { creature: "watchSlinger", path: ["shieldSlinger"] },
    ]);
    expect(linePaths(line, 3)).toHaveLength(8);
  });
});
