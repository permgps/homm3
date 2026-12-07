import { describe, expect, it } from "vitest";
import type { GameState, TownObject } from "../core";
import { addHero, addTown, flatWorld } from "../testing";
import { townDefenders } from "./defense";

/** A town of player 0 with two garrison stacks (example). */
function scene(): { state: GameState; town: TownObject } {
  const state = flatWorld(12, 12);
  const town = addTown(state, "order", ["villageHall", "fort"], { x: 5, y: 5, owner: 0 });
  town.garrison = [
    { creature: "militia", count: 12 },
    { creature: "archer", count: 4 },
  ];
  return { state, town };
}

describe("defenders", () => {
  it("garrison only: no hero, the garrison stacks in garrison order", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: garrison only)
    const { state, town } = scene();
    const d = townDefenders(state, town.id);
    expect(d).toEqual({ heroId: null, army: town.garrison });
    expect(d.army).not.toBe(town.garrison);
  });

  it("garrison hero only: that hero, whose army already holds the garrison, and []", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: garrison hero only)
    const { state, town } = scene();
    const hero = addHero(state, { x: town.x, y: town.y, army: town.garrison });
    town.garrison = [];
    town.garrisonHeroId = hero.id;
    expect(townDefenders(state, town.id)).toEqual({ heroId: hero.id, army: [] });
  });

  it("visiting hero only: that hero and a copy of the garrison", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: visiting hero only)
    const { state, town } = scene();
    const hero = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = hero.id;
    const d = townDefenders(state, town.id);
    expect(d).toEqual({ heroId: hero.id, army: town.garrison });
    expect(d.army[0]).not.toBe(town.garrison[0]);
  });

  it("both heroes: the visiting hero first, then the garrison hero once the visitor is gone", () => {
    // brief: docs/mechanics/garrison.md#tests (defenders: both)
    const { state, town } = scene();
    const inside = addHero(state, { x: town.x, y: town.y, army: town.garrison });
    town.garrison = [];
    town.garrisonHeroId = inside.id;
    const visitor = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = visitor.id;
    expect(townDefenders(state, town.id)).toEqual({ heroId: visitor.id, army: [] });
    // The visitor lost its battle (example): it leaves the map.
    state.heroes = state.heroes.filter((h) => h.id !== visitor.id);
    expect(townDefenders(state, town.id)).toEqual({ heroId: inside.id, army: [] });
  });

  it("an unknown town has no defenders", () => {
    const { state } = scene();
    expect(townDefenders(state, 999)).toEqual({ heroId: null, army: [] });
  });
});
