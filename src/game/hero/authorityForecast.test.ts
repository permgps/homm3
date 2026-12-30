// What a transfer or a swap would mean for Authority. Oracle: docs/mechanics/creature-growth-paths.md#formula; on the
// test faction a creature of level 1 weighs 1 at stage I.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DIRECTIONS } from "../content";
import { addHero, addTown, flatWorld, installStageFaction, STAGE_FACTION, stageCreature } from "../testing";
import { swapAuthority, transferAuthority } from "./army";

let cleanup: () => void = () => {};
beforeEach(() => void (cleanup = installStageFaction()));
afterEach(() => cleanup());

const [A] = DIRECTIONS;

function scene() {
  const state = flatWorld(12, 12);
  const town = addTown(state, STAGE_FACTION, ["villageHall"], { x: 5, y: 5, owner: 0 });
  // Both heroes of level 1: Authority 107.
  const visitor = addHero(state, { x: 5, y: 5, army: [{ creature: stageCreature(1, 1, A), count: 90 }, { creature: stageCreature(1), count: 5 }] });
  const guard = addHero(state, { x: 5, y: 5, army: [{ creature: stageCreature(6, 1, A), count: 6 }, { creature: stageCreature(2), count: 1 }] });
  town.visitingHeroId = visitor.id;
  town.garrisonHeroId = guard.id;
  return { state, town, visitor, guard, first: { kind: "hero" as const, heroId: visitor.id }, second: { kind: "hero" as const, heroId: guard.id } };
}

describe("Authority before a move is confirmed", () => {
  it("of a plain transfer: the weight of both heroes after it, and whether it fits", () => {
    const { state, visitor, guard, first, second } = scene();
    expect(transferAuthority(state, first, 0, second)).toEqual([
      { heroId: visitor.id, weight: 90, after: 0, limit: 107, fits: true },
      { heroId: guard.id, weight: 102, after: 192, limit: 107, fits: false },
    ]);
    expect(transferAuthority(state, first, 0, first)).toEqual([]);
  });

  it("of the last stack of a hero, which never goes whole: only that it would not fit, never a transfer that cannot be", () => {
    const { state, visitor, guard, town, first, second } = scene();
    visitor.army = [visitor.army[0]];
    expect(transferAuthority(state, first, 0, second)).toEqual([{ heroId: guard.id, weight: 102, after: 192, limit: 107, fits: false }]);
    guard.army = [guard.army[1]];
    expect(transferAuthority(state, first, 0, second)).toEqual([]);
    // Out of a garrison the last stack may go.
    town.garrisonHeroId = null;
    town.garrison = [{ creature: stageCreature(1, 1, A), count: 10 }] as typeof town.garrison;
    expect(transferAuthority(state, { kind: "garrison", townId: town.id }, 0, first)).toEqual([{ heroId: visitor.id, weight: 90, after: 100, limit: 107, fits: true }]);
  });

  it("of a swap: the weight of both after the stacks change places; nothing for a place that is no swap", () => {
    const { state, visitor, guard, first, second } = scene();
    expect(swapAuthority(state, first, 0, second, 1)).toEqual([
      { heroId: visitor.id, weight: 90, after: 0, limit: 107, fits: true },
      { heroId: guard.id, weight: 102, after: 192, limit: 107, fits: false },
    ]);
    expect(swapAuthority(state, first, 0, second, 0)).toMatchObject([{ after: 102 }, { after: 90 }]);
    // An empty place, the same army.
    expect(swapAuthority(state, first, 0, second, 5)).toBeNull();
    expect(swapAuthority(state, first, 0, first, 1)).toBeNull();
    // A garrison without a hero has no Authority to show.
    const alone = scene();
    alone.town.garrisonHeroId = null;
    alone.town.garrison = [{ creature: stageCreature(2), count: 1 }];
    expect(swapAuthority(alone.state, alone.first, 0, { kind: "garrison", townId: alone.town.id }, 0)).toEqual([{ heroId: alone.visitor.id, weight: 90, after: 0, limit: 107, fits: true }]);
  });
});
