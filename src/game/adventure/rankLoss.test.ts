// What the player is asked about before a merge lowers a rank: rankLosses foretells what each command really does.
// brief: docs/mechanics/stack-experience.md
import { beforeEach, describe, expect, it } from "vitest";
import { veteranRank, type ArmySlot, type Command, type GameState, type Hero, type TownObject } from "../core";
import { moveStack } from "../hero";
import { ORDER_HEROES, addMonster, captivityWorld, placeHero } from "../testing";
import { recruit, swapTownHeroes } from "../town";
import { acceptJoin, rankLosses, recruitAtDwelling } from ".";

const slingers = (count: number, exp?: number): ArmySlot => ({ creature: "slinger", count, ...(exp === undefined ? {} : { exp }) });
const bearers = (count: number, exp?: number): ArmySlot => ({ ...slingers(count, exp), creature: "shieldbearer" });

let state: GameState;
let town: TownObject;
let hero: Hero;
/** The town of player 0 with its first dwelling and a hero of its at the gates. */
beforeEach(() => {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  town.built.push("dwelling1", "upgradedDwelling1");
  town.available[0] = 100;
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army: [slingers(10, 80), bearers(5)] });
  town.visitingHeroId = hero.id;
});

const run = (cmd: Command): boolean => {
  switch (cmd.type) {
    case "recruit":
      return recruit(state, cmd).ok;
    case "recruitAtDwelling":
      return recruitAtDwelling(state, cmd.heroId, cmd.objectId, cmd.count).ok;
    case "moveStack":
      return moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot).ok;
    case "swapTownHeroes":
      return swapTownHeroes(state, cmd).ok;
    case "acceptJoin":
      return acceptJoin(state, cmd.heroId, cmd.monsterId, cmd.pay).ok;
    default:
      throw new Error(cmd.type);
  }
};
/** The loss told beforehand, with the rank the army's slingers really have after the command; asking changes nothing. */
function foretold(cmd: Command, army: () => ArmySlot[] = () => hero.army) {
  const before = JSON.stringify(state);
  const losses = rankLosses(state, cmd);
  expect(JSON.stringify(state)).toBe(before);
  expect(run(cmd)).toBe(true);
  return { losses, now: veteranRank(army().find((s) => s.creature === "slinger")?.exp) };
}
const loss = (from: number, to: number) => ({ creature: "slinger", from, to });
const here = () => ({ kind: "hero" as const, heroId: hero.id });

describe("rankLosses", () => {
  it("a hire in the town, for the hero and for the garrison", () => {
    expect(foretold({ type: "recruit", townId: town.id, tier: 1, upgraded: false, count: 10, to: "visiting" })).toEqual({ losses: [loss(2, 1)], now: 1 });
    town.garrison = [slingers(1, 30)];
    expect(foretold({ type: "recruit", townId: town.id, tier: 1, upgraded: false, count: 1, to: "garrison" }, () => town.garrison)).toEqual({ losses: [loss(1, 0)], now: 0 });
  });

  it("a hire that keeps the rank, of another creature or of the upgraded form costs nothing", () => {
    hero.army = [slingers(10, 100), bearers(5)];
    expect(foretold({ type: "recruit", townId: town.id, tier: 1, upgraded: false, count: 2, to: "visiting" })).toEqual({ losses: [], now: 2 });
    expect(foretold({ type: "recruit", townId: town.id, tier: 1, upgraded: true, count: 20, to: "visiting" })).toEqual({ losses: [], now: 2 });
  });

  it("a hire at a map dwelling", () => {
    state.objects.push({ id: 900, kind: "dwelling", x: hero.x, y: hero.y, creature: "slinger", owner: 0, available: 50 });
    expect(foretold({ type: "recruitAtDwelling", heroId: hero.id, objectId: 900, count: 40 })).toEqual({ losses: [loss(2, 0)], now: 0 });
  });

  it("a move onto a stack of the same creature, also into the garrison; the exact stack counts, not the first one", () => {
    hero.army = [slingers(10), slingers(10, 150), slingers(10, 80), bearers(5)];
    const move = (fromSlot: number, toSlot: number): Command => ({ type: "moveStack", from: here(), fromSlot, to: here(), toSlot });
    expect(rankLosses(state, move(2, 1))).toEqual([loss(3, 2)]);
    expect(rankLosses(state, move(1, 0))).toEqual([loss(3, 1)]);
    town.garrison = [slingers(10)];
    expect(foretold({ type: "moveStack", from: here(), fromSlot: 2, to: { kind: "garrison", townId: town.id }, toSlot: 0 }, () => town.garrison)).toEqual({ losses: [loss(2, 1)], now: 1 });
  });

  it("a swap, a move to a free slot and a refused move cost nothing", () => {
    const garrison = { kind: "garrison" as const, townId: town.id };
    expect(rankLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: here(), toSlot: 1 })).toEqual([]);
    expect(rankLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: garrison, toSlot: 0 })).toEqual([]);
    expect(rankLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: here(), toSlot: 0 })).toEqual([]);
    // A hero never gives its last stack away.
    hero.army = [slingers(10, 80)];
    town.garrison = [slingers(10)];
    const last: Command = { type: "moveStack", from: here(), fromSlot: 0, to: garrison, toSlot: 0 };
    expect(rankLosses(state, last)).toEqual([]);
    expect(run(last)).toBe(false);
  });

  it("a hero's entry into the garrison: every stack that falls; two heroes that change places merge nothing", () => {
    town.garrison = [slingers(10), bearers(5, 30)];
    const swap: Command = { type: "swapTownHeroes", townId: town.id };
    expect(foretold(swap)).toEqual({ losses: [loss(2, 1), { creature: "shieldbearer", from: 1, to: 0 }], now: 1 });
    // Now the hero is inside: stepping out merges nothing, and neither does a change of places.
    expect(rankLosses(state, swap)).toEqual([]);
    town.visitingHeroId = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: town.x, y: town.y, army: [slingers(50)] }).id;
    expect(rankLosses(state, swap)).toEqual([]);
  });

  it("a stack that joins", () => {
    const monster = addMonster(state, { x: hero.x + 1, y: hero.y, creature: "slinger", count: 10 });
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expect(foretold({ type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: false })).toEqual({ losses: [loss(2, 1)], now: 1 });
  });

  it("commands that merge nothing, and references to nothing", () => {
    expect(rankLosses(state, { type: "endTurn" })).toEqual([]);
    expect(rankLosses(state, { type: "swapTownHeroes", townId: 9999 })).toEqual([]);
    expect(rankLosses(state, { type: "recruit", townId: 9999, tier: 1, upgraded: false, count: 1, to: "garrison" })).toEqual([]);
    expect(rankLosses(state, { type: "recruitAtDwelling", heroId: 9999, objectId: 9999, count: 1 })).toEqual([]);
    expect(rankLosses(state, { type: "acceptJoin", heroId: hero.id, monsterId: 9999, pay: false })).toEqual([]);
  });
});
