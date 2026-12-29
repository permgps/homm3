// The computer player and the levels of stacks: what it hires beside a stack of the highest level, and how it rates armies.
// brief: docs/mechanics/creature-growth-paths.md, docs/mechanics/adventure-ai.md#growth-of-stacks
import { describe, expect, it } from "vitest";
import type { ArmySlot, GameState, Hero } from "../core";
import { chooseAction, createBattle } from "../battle";
import { battleSetup } from "../adventure";
import { createWorld } from "../world";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testing";
import { aiContext, aiSeenStrength, nextAiCommand } from ".";

const ME = 1;
const militia = (count: number, exp?: number): ArmySlot => ({ creature: "militia", count, ...(exp === undefined ? {} : { exp }) });

function plain(state: GameState, defId: string, owner: number, x: number, army: ArmySlot[]): Hero {
  const hero = placeHero(state, { defId, owner, x, y: 10, army });
  hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
  hero.skills = [];
  return hero;
}

describe("the computer player", () => {
  it("hires no recruits into its stack of the highest level: they go to the garrison first", () => {
    const { state, towns } = captivityWorld();
    state.currentPlayer = ME;
    const town = towns[ME];
    town.faction = "order";
    town.built.push("dwelling1");
    town.builtToday = true;
    town.available[0] = 10;
    const hero = placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: town.x, y: town.y, army: [{ creature: "slinger", count: 5, exp: 30 }] });
    town.visitingHeroId = hero.id;
    expect(nextAiCommand(createWorld(state), ME)).toEqual({ type: "recruit", townId: town.id, creature: "slinger", count: 10, to: "garrison" });
  });

  it("rates a rival's army with the levels it sees", () => {
    const { state } = captivityWorld();
    state.currentPlayer = ME;
    state.session.difficulty = 1;
    state.players[ME].explored.fill(1);
    const rival = plain(state, ORDER_HEROES[0], 0, 10, [militia(10)]);
    const seen = () => aiSeenStrength(aiContext(createWorld(state), ME), rival.id);
    // The normal difficulty counts three quarters of 850, and of 935 at level 20.
    expect(seen()).toBe(637);
    rival.army = [militia(10, 80)];
    expect(seen()).toBe(701);
  });

  it("leaves a battle by the strength with the levels: a quarter of the recruits is worth a fight, of veterans not", () => {
    for (const [exp, type] of [[undefined, "stays"], [30, "leaves"]] as const) {
      const { state } = captivityWorld();
      const own = plain(state, FOREST_HEROES[0], ME, 10, [militia(10)]);
      const enemy = plain(state, ORDER_HEROES[0], 0, 11, [militia(40, exp)]);
      const b = createBattle(state, battleSetup(state, own.id, { kind: "hero", id: enemy.id }));
      const action = chooseAction(state, b);
      expect(["retreat", "surrender"].includes(action.type) ? "leaves" : "stays", type).toBe(type);
    }
  });
});
