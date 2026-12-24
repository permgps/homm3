// Which variant of an upgrade the computer player hires: strength, and what its army lacks.
// brief: docs/mechanics/upgrade-variants.md#tests
import { describe, expect, it } from "vitest";
import { CREATURES } from "../content";
import { AI_GOLD_RESERVE, AI_LACKING_ROLE_FACTOR, AI_ROLE_MIN_SHARE, HERO_HIRE_COST } from "../config";
import type { ArmySlot, Command, GameState, Hero, Tier, TownObject } from "../core";
import { FOREST_HEROES, captivityWorld, placeHero } from "../testing";
import { createWorld } from "../world";
import { nextAiCommand } from ".";

const ME = 1;
const stack = (creature: string, count: number): ArmySlot => ({ creature, count });
const value = (id: string): number => CREATURES[id].aiValue;

interface Scene {
  faction?: string;
  tier: Tier;
  garrison?: ArmySlot[];
  /** The stacks of the hero visiting the town (none: no hero there). */
  visitor?: ArmySlot[];
  upgraded?: boolean;
}

/** The computer player to move, with one town that has the tier's dwelling and its upgrade and 5 creatures of it for hire. */
function scene({ faction = "forest", tier, garrison = [], visitor, upgraded = true }: Scene): { state: GameState; town: TownObject; hero: Hero | null } {
  const { state, towns } = captivityWorld();
  state.currentPlayer = ME;
  const town = towns[ME];
  town.faction = faction;
  town.built.push(`dwelling${tier}`, ...(upgraded ? [`upgradedDwelling${tier}`] : []));
  town.builtToday = true;
  town.available = [0, 0, 0, 0, 0, 0, 0];
  town.available[tier - 1] = 5;
  town.garrison = garrison;
  const hero = visitor ? placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: town.x, y: town.y, army: visitor }) : null;
  town.visitingHeroId = hero?.id ?? null;
  return { state, town, hero };
}
const decide = (state: GameState): Command | null => nextAiCommand(createWorld(state), ME);
/** What the computer player hires in the scene. */
function hires(s: Scene): string | null {
  const cmd = decide(scene(s).state);
  return cmd?.type === "recruit" ? cmd.creature : null;
}

describe("the computer player's choice of a variant", () => {
  it("an empty army lacks nothing: the variant of the greater AI value", () => {
    expect([hires({ tier: 4 }), hires({ tier: 5 }), hires({ faction: "order", tier: 4 }), hires({ faction: "order", tier: 6 })]).toEqual([
      "rogueBear",
      "thornDruid",
      "heavyCrossbowman",
      "paladin",
    ]);
  });

  it("a variant that brings a lacking role counts 1.15 of its value", () => {
    expect(AI_LACKING_ROLE_FACTOR).toBe(1.15);
    // Militia neither shoots nor helps nor holds.
    const militia = [stack("militia", 100)];
    expect(value("stoneBear")).toBeLessThan(value("rogueBear"));
    expect(value("stoneBear") * 1.15).toBeGreaterThan(value("rogueBear"));
    expect(hires({ tier: 4, garrison: militia })).toBe("stoneBear");
    expect(hires({ faction: "order", tier: 6, garrison: militia })).toBe("oathkeeper");
  });

  it("support alone lacking: the druid that blesses", () => {
    // Shooters are there: both druids shoot, one of them also helps its side.
    expect(hires({ tier: 5, garrison: [stack("falconer", 100)] })).toBe("archdruid");
    // With support there as well nothing is lacking of what a druid brings.
    expect(hires({ tier: 5, garrison: [stack("falconer", 100), stack("standardBearer", 40)] })).toBe("thornDruid");
  });

  it("the factor counts once however many roles are lacking", () => {
    // Shooting and support lack: one druid brings one of them, the other both. Counted twice the second would win.
    expect(value("archdruid") * 1.15 * 1.15).toBeGreaterThan(value("thornDruid") * 1.15);
    expect(hires({ tier: 5, garrison: [stack("militia", 100)] })).toBe("thornDruid");
  });

  it("too little is less than a quarter of the army's AI value", () => {
    expect(AI_ROLE_MIN_SHARE).toBe(0.25);
    // Exactly a quarter by value: holders ⋅ h = a third of militia ⋅ m.
    const [h, m] = [value("shieldbearer"), value("militia")];
    const army = (holders: number) => [stack("militia", 3 * h), stack("shieldbearer", holders)];
    expect(hires({ tier: 4, garrison: army(m) })).toBe("rogueBear");
    expect(hires({ tier: 4, garrison: army(m - 1) })).toBe("stoneBear");
  });

  it("the garrison and the visiting hero's stacks count together", () => {
    const [militia, holders] = [[stack("militia", 100)], [stack("ironclad", 100)]];
    expect(hires({ tier: 4, garrison: militia, visitor: [stack("militia", 1)] })).toBe("stoneBear");
    expect(hires({ tier: 4, garrison: militia, visitor: holders })).toBe("rogueBear");
    expect(hires({ tier: 4, garrison: holders, visitor: militia })).toBe("rogueBear");
  });

  it("the basic dwelling alone gives the basic creature, whatever is lacking", () => {
    expect(hires({ tier: 4, garrison: [stack("militia", 100)], upgraded: false })).toBe("brownBear");
  });

  it("without gold for the better variant, or room for it, it hires the other", () => {
    const { state, town } = scene({ tier: 4, garrison: [stack("ironclad", 100)] });
    const [dear, cheap] = [CREATURES.rogueBear.cost.gold!, CREATURES.stoneBear.cost.gold!];
    expect(cheap).toBeLessThan(dear);
    state.players[ME].resources.gold = AI_GOLD_RESERVE + HERO_HIRE_COST + cheap;
    expect(decide(state)).toEqual({ type: "recruit", townId: town.id, creature: "stoneBear", count: 1, to: "garrison" });

    const kinds = ["militia", "archer", "bandit", "cultist", "swordsman", "falconer"];
    const full = [...kinds.map((id) => stack(id, 50)), stack("rogueBear", 1)];
    expect(hires({ tier: 4, garrison: [...kinds.map((id) => stack(id, 50)), stack("stoneBear", 1)] })).toBe("stoneBear");
    expect(hires({ tier: 4, garrison: full })).toBe("rogueBear");
  });

  it("a hero goes to a town for the variant it has room for", () => {
    const { state, town } = scene({ tier: 4 });
    const kinds = ["militia", "archer", "bandit", "cultist", "swordsman", "falconer"];
    placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: town.x, y: town.y + 4, army: [...kinds.map((id) => stack(id, 50)), stack("rogueBear", 1)] });
    // The garrison takes the stock at once unless it is full too.
    town.garrison = ["ironclad", "warden", "marauder", "sentinel", "slinger", "hurler", "boar"].map((id) => stack(id, 1));
    state.players[ME].explored.fill(1);
    state.objects = [town];
    expect(decide(state)).toMatchObject({ type: "planRoute", target: { x: town.x, y: town.y } });
  });

  it("does not upgrade stacks", () => {
    const { state, town } = scene({ tier: 4, garrison: [stack("brownBear", 10)] });
    town.available[3] = 0;
    expect(decide(state)?.type).not.toBe("upgradeStack");
  });
});
