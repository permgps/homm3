// A returned hero is shown in the tavern as it will be hired, not as a new one of its class.
import { describe, expect, it } from "vitest";
import { captivityWorld, ORDER_HEROES, placeHero } from "../testWorld";
import { tavernCandidate } from "./tavernModel";

const [HERO] = ORDER_HEROES;

describe("tavern candidate", () => {
  it("shows a new hero with its class's start and a returned one with its own level, characteristics and skills", () => {
    const { state } = captivityWorld();
    const player = state.players[0];
    player.tavern = [HERO, null];
    const fresh = tavernCandidate(state, player, 0)!;
    expect(fresh).toMatchObject({ level: 1, price: 2500 });
    expect(tavernCandidate(state, player, 1)).toBeNull();

    const saved = placeHero(state, { defId: HERO, owner: 0, x: 1, y: 1, level: 7 });
    state.heroes = [];
    saved.army = [];
    saved.primary = { attack: 9, defense: 8, power: 7, knowledge: 6 };
    saved.skills = [{ id: "logistics", level: 3 }];
    state.heroPool = [{ defId: HERO, saved }];
    expect(tavernCandidate(state, player, 0)).toMatchObject({ level: 7, skills: [{ id: "logistics", level: 3 }] });
    const { attack, defense, power, knowledge } = tavernCandidate(state, player, 0)!.primary;
    expect([attack, defense, power, knowledge]).toEqual([9, 8, 7, 6]);
  });

  it("costs nothing in a place kept free", () => {
    const { state } = captivityWorld();
    const player = state.players[0];
    player.tavern = [HERO, null];
    player.tavernMarks = [{ day: 0, free: true, turnOver: false }, null];
    expect(tavernCandidate(state, player, 0)!.price).toBe(0);
  });
});
