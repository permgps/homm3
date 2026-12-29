// The view model of the tree of a line, on the creatures of the game and on a line made here with one stage more and a
// third direction. Oracle: docs/mechanics/hero-screen.md#the-tree-of-a-line.
import { afterEach, describe, expect, it } from "vitest";
import { CREATURES, DIRECTIONS, FACTIONS, STAGES, stageForms, type CreatureDef, type DirectionId, type FactionLine } from "../game";
import { t } from "../i18n";
import { lineTree } from "./lineTree";

const states = (tree: NonNullable<ReturnType<typeof lineTree>>) => Object.fromEntries([tree.base, ...tree.roads.flatMap((r) => r.nodes)].flatMap((n) => (n.state ? [[n.id, n.state]] : [])));

describe("the tree of a line", () => {
  it("holds the seven creatures of a line, the passed way lit", () => {
    const line = FACTIONS.order.creatures[4];
    const [first] = stageForms(line, 1);
    const second = stageForms(line, 2)[1];
    const tree = lineTree({ creature: second, path: [first] })!;
    expect([tree.base, ...tree.roads.flatMap((r) => r.nodes)].map((n) => n.id)).toHaveLength(7);
    expect(states(tree)).toEqual({ [line.base]: "passed", [first]: "passed", [second]: "current" });
    expect(tree.roads.map((r) => r.name)).toEqual(DIRECTIONS.map((d) => t.directions[d]));
    expect(tree.roads[0].nodes[0].traits.length).toBeGreaterThan(0);
    // The tree opens from any stack of the line: at the base only the base is lit.
    expect(states(lineTree({ creature: line.base })!)).toEqual({ [line.base]: "current" });
  });

  it("is nothing for a creature of no line", () => {
    expect(lineTree({ creature: "militia" })).toBeNull();
    expect(lineTree({ creature: "ballista" })).toBeNull();
  });

  // A line of its own in the tables: the core's test faction is for the core's tests only.
  const stages = STAGES as (typeof STAGES)[number][];
  const directions = DIRECTIONS as unknown as string[];
  const id = (stage: number, direction = "") => (stage === 0 ? "tLine" : `tLine_${direction}${stage}`);
  let cleanup = () => {};
  afterEach(() => cleanup());

  it("knows no number of stages or directions: a fifth stage and a third direction stand in it", () => {
    const table = CREATURES as Record<string, CreatureDef>;
    const factions = FACTIONS as Record<string, (typeof FACTIONS)["order"]>;
    stages.push({ ...stages[3], weightFactor: 4 });
    directions.push("third");
    const add = (stage: number, direction = "") => {
      table[id(stage, direction)] = { ...CREATURES.militia, faction: "tFaction", tier: 1, stage, trait: [], abilities: [] } as unknown as CreatureDef;
      return id(stage, direction);
    };
    const line = { base: add(0), stages: [1, 2, 3, 4].map((s) => Object.fromEntries(directions.map((d) => [d, add(s, d)]))) } as unknown as FactionLine;
    factions.tFaction = { ...FACTIONS.order, creatures: { ...FACTIONS.order.creatures, 1: line } };
    cleanup = () => {
      for (const key of Object.keys(table)) if (key.startsWith("tLine")) delete table[key];
      delete factions.tFaction;
      stages.pop();
      directions.pop();
    };

    const [a, b] = DIRECTIONS;
    const third = "third" as DirectionId;
    const tree = lineTree({ creature: id(4, third), path: [id(1, a), id(2, third), id(3, b)] })!;
    expect(tree.roads.map((r) => r.nodes.map((n) => n.id))).toEqual(DIRECTIONS.map((d) => [1, 2, 3, 4].map((s) => id(s, d))));
    expect(tree.roads[2].name).toBe("third");
    expect(states(tree)).toEqual({ [id(0)]: "passed", [id(1, a)]: "passed", [id(2, third)]: "passed", [id(3, b)]: "passed", [id(4, third)]: "current" });
  });
});
