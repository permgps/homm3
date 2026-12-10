// The hero list: a first tap on a hero selects it and centres the map on it, a second tap on the same
// hero opens its screen, like the town list. The hero that is already the selected one (the turn's
// active hero) is no exception: its first tap centres, it does not open the screen.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateGame, type GameState } from "../../game";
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

describe("hero list taps", () => {
  beforeEach(() => {
    useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null, listHero: null });
  });

  it("the first tap on a hero centres the map on it, the second opens its screen", () => {
    const state = game();
    const hero = state.heroes.find((h) => h.owner === 0)!;
    const selectHero = vi.fn();
    const heroes = new HeroController({ state, run: () => Promise.resolve(), selectHero });

    expect(heroes.tapListHero(hero.id)).toBe(false);
    expect(selectHero).toHaveBeenCalledWith(hero.id, true);
    expect(useHeroUI.getState().heroScreenId).toBeNull();

    expect(heroes.tapListHero(hero.id)).toBe(true);
    expect(useHeroUI.getState().heroScreenId).toBe(hero.id);
  });

  it("a hero selected elsewhere (on the map) still needs a first tap in the list before its screen opens", () => {
    const state = game();
    const hero = state.heroes.find((h) => h.owner === 0)!;
    const heroes = new HeroController({ state, run: () => Promise.resolve(), selectHero: () => {} });
    heroes.tapListHero(hero.id);
    heroes.forgetListHero();
    expect(heroes.tapListHero(hero.id)).toBe(false);
    expect(useHeroUI.getState().heroScreenId).toBeNull();
  });
});
