import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BonusSpec, GameState, Hero, TownObject } from "../core";
import { TOWN_BUILDINGS } from "../content";
import { visitObject } from "../adventure";
import { TEST_FACTION, addHero, addTown, flatWorld, installTestFaction } from "../testing";
import { applyVisitBonuses } from "./visit";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installTestFaction();
  // Two injected example buildings: a once-per-hero bonus and a bonus on every visit.
  TOWN_BUILDINGS[TEST_FACTION].onceShrine = { kind: "special", cost: {}, requires: [], effects: [{ kind: "visitBonus", bonus: ONCE, once: true }] };
  TOWN_BUILDINGS[TEST_FACTION].everyShrine = { kind: "special", cost: {}, requires: [], effects: [{ kind: "visitBonus", bonus: EVERY, once: false }] };
});
afterEach(() => cleanup());

const ONCE: BonusSpec = { type: "morale", value: 1, mode: "add", duration: { kind: "permanent" } };
const EVERY: BonusSpec = { type: "luck", value: 1, mode: "add", duration: { kind: "untilNextBattle" } };

function scene(built: string[]): { state: GameState; town: TownObject; hero: Hero } {
  const state = flatWorld(12, 12);
  const town = addTown(state, TEST_FACTION, ["villageHall", "fort", ...built], { x: 5, y: 5, owner: 0 });
  const hero = addHero(state, { x: town.x, y: town.y });
  return { state, town, hero };
}

describe("visit bonuses", () => {
  it("a once-only bonus goes to each hero once; another bonus on every visit", () => {
    const { state, town, hero } = scene(["onceShrine", "everyShrine"]);
    const first = applyVisitBonuses(state, town.id, hero.id);
    expect(first.map((e) => e.type)).toEqual(["heroEffectAdded", "heroEffectAdded"]);
    expect(town.visitedBy).toEqual([hero.id]);
    expect(hero.effects.map((e) => [e.type, e.source])).toEqual([
      ["morale", { kind: "building", id: "onceShrine" }],
      ["luck", { kind: "building", id: "everyShrine" }],
    ]);
    const second = applyVisitBonuses(state, town.id, hero.id);
    expect(second).toEqual([{ type: "heroEffectAdded", heroId: hero.id, bonusType: "luck", duration: EVERY.duration }]);
    expect(town.visitedBy).toEqual([hero.id]);
  });

  it("a building that is not built gives nothing", () => {
    const { state, town, hero } = scene([]);
    expect(applyVisitBonuses(state, town.id, hero.id)).toEqual([]);
    expect(town.visitedBy).toEqual([]);
  });

  it("entering an own town makes the hero its visiting hero and applies the bonuses", () => {
    const { state, town, hero } = scene(["onceShrine"]);
    const events = visitObject(state, hero, town);
    expect(events.map((e) => e.type)).toEqual(["townVisited", "heroEffectAdded"]);
    expect(town.visitingHeroId).toBe(hero.id);
  });
});
