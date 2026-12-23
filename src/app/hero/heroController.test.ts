// The hero list: a first tap on a hero selects it and centres the map on it, a second tap on the same
// hero opens its screen, like the town list. The hero that is already the selected one (the turn's
// active hero) is no exception: its first tap centres, it does not open the screen.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateGame, type GameState } from "../../game";
import { useUI } from "../store";
import { HeroController, useHeroUI } from "./heroController";

function game(): GameState {
  return generateGame({
    seed: 7,
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
}

/** A hero controller over a host that always lets a hero be selected, as while no hero is walking. */
function setup(selectHero = vi.fn(() => true)) {
  const state = game();
  const hero = state.heroes.find((h) => h.owner === 0)!;
  return { state, hero, selectHero, heroes: new HeroController({ state, run: () => Promise.resolve(), selectHero, closeKingdom: () => {}, closeDrawer: () => {} }) };
}

describe("hero list taps", () => {
  beforeEach(() => {
    useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
    useUI.setState({ listTap: null });
  });

  it("the first tap on a hero centres the map on it, the second opens its screen", () => {
    const { heroes, hero, selectHero } = setup();
    expect(heroes.tapListHero(hero.id)).toBe(false);
    expect(selectHero).toHaveBeenCalledWith(hero.id, true);
    expect(useHeroUI.getState().heroScreenId).toBeNull();

    expect(heroes.tapListHero(hero.id)).toBe(true);
    expect(useHeroUI.getState().heroScreenId).toBe(hero.id);
  });

  it("a tap on another hero in between makes the next tap a first one", () => {
    const { heroes, hero, state, selectHero } = setup();
    const other = { ...structuredClone(hero), id: hero.id + 1000 };
    state.heroes.push(other);
    heroes.tapListHero(hero.id);
    heroes.tapListHero(other.id);
    expect(heroes.tapListHero(hero.id)).toBe(false);
    expect(selectHero).toHaveBeenCalledTimes(3);
    expect(useHeroUI.getState().heroScreenId).toBeNull();
  });

  it("a tap that could not select the hero (a hero is walking) is not a first tap", () => {
    const { heroes, hero } = setup(vi.fn(() => false));
    heroes.tapListHero(hero.id);
    expect(heroes.tapListHero(hero.id)).toBe(false);
    expect(useHeroUI.getState().heroScreenId).toBeNull();
  });
});
