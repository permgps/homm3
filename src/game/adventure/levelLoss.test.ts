// What the player is asked about before a merge costs an increase or the readiness: levelLosses foretells what each command really does.
// brief: docs/mechanics/creature-growth-paths.md
import { beforeEach, describe, expect, it } from "vitest";
import { stackLevel, type ArmySlot, type Command, type GameState, type Hero, type TownObject } from "../core";
import { moveStack } from "../hero";
import { ORDER_HEROES, addMonster, captivityWorld, placeHero } from "../testing";
import { recruit, swapTownHeroes } from "../town";
import { acceptJoin, levelLosses, recruitAtDwelling } from ".";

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
  town.built.push("dwelling1", "dwelling1Upgrade1");
  town.built.push("dwelling2");
  town.available = [100, 100, 0, 0, 0, 0, 0];
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army: [slingers(10, 30), bearers(5)] });
  town.visitingHeroId = hero.id;
});

const run = (cmd: Command): boolean => {
  switch (cmd.type) {
    case "recruit":
      return recruit(state, cmd).ok;
    case "recruitAtDwelling":
      return recruitAtDwelling(state, cmd.heroId, cmd.objectId, cmd.count).ok;
    case "moveStack":
      return moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot, cmd.count).ok;
    case "swapTownHeroes":
      return swapTownHeroes(state, cmd).ok;
    case "acceptJoin":
      return acceptJoin(state, cmd.heroId, cmd.monsterId, cmd.pay).ok;
    default:
      throw new Error(cmd.type);
  }
};
/** The loss told beforehand, with the level the army's slingers really have after the command; asking changes nothing. */
function foretold(cmd: Command, army: () => ArmySlot[] = () => hero.army) {
  const before = JSON.stringify(state);
  const losses = levelLosses(state, cmd);
  expect(JSON.stringify(state)).toBe(before);
  expect(run(cmd)).toBe(true);
  return { losses, now: stackLevel(army().find((s) => s.creature === "slinger")?.exp) };
}
const loss = (from: number, to: number, readiness = true) => ({ creature: "slinger", from, to, readiness });
const here = () => ({ kind: "hero" as const, heroId: hero.id });

describe("levelLosses", () => {
  it("a hire in the town, for the hero and for the garrison", () => {
    expect(foretold({ type: "recruit", townId: town.id, creature: "slinger", count: 10, to: "visiting" })).toEqual({ losses: [loss(10, 5)], now: 5 });
    town.garrison = [slingers(1, 14)];
    expect(foretold({ type: "recruit", townId: town.id, creature: "slinger", count: 1, to: "garrison" }, () => town.garrison)).toEqual({ losses: [loss(5, 3, false)], now: 3 });
  });

  it("a hire that keeps the increase, or of another creature costs nothing", () => {
    hero.army = [slingers(10, 29), bearers(5)];
    expect(foretold({ type: "recruit", townId: town.id, creature: "slinger", count: 2, to: "visiting" })).toEqual({ losses: [], now: 8 });
    expect(foretold({ type: "recruit", townId: town.id, creature: "shieldbearer", count: 20, to: "visiting" })).toEqual({ losses: [], now: 8 });
  });

  it("a hire at a map dwelling", () => {
    state.objects.push({ id: 900, kind: "dwelling", x: hero.x, y: hero.y, creature: "slinger", owner: 0, available: 50 });
    expect(foretold({ type: "recruitAtDwelling", heroId: hero.id, objectId: 900, count: 40 })).toEqual({ losses: [loss(10, 2)], now: 2 });
  });

  it("a move onto a stack of the same creature, also into the garrison; the exact stack counts, not the first one", () => {
    hero.army = [slingers(10), slingers(10, 30), slingers(10, 14), bearers(5)];
    const move = (fromSlot: number, toSlot: number): Command => ({ type: "moveStack", from: here(), fromSlot, to: here(), toSlot });
    expect(levelLosses(state, move(2, 1))).toEqual([loss(10, 7)]);
    expect(levelLosses(state, move(1, 0))).toEqual([loss(10, 5)]);
    town.garrison = [slingers(10)];
    expect(foretold({ type: "moveStack", from: here(), fromSlot: 2, to: { kind: "garrison", townId: town.id }, toSlot: 0 }, () => town.garrison)).toEqual({ losses: [loss(5, 3, false)], now: 3 });
  });

  it("a swap, a move to a free slot and a refused move cost nothing", () => {
    const garrison = { kind: "garrison" as const, townId: town.id };
    expect(levelLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: here(), toSlot: 1 })).toEqual([]);
    expect(levelLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: garrison, toSlot: 0 })).toEqual([]);
    expect(levelLosses(state, { type: "moveStack", from: here(), fromSlot: 0, to: here(), toSlot: 0 })).toEqual([]);
    // A hero never gives its last stack away.
    hero.army = [slingers(10, 30)];
    town.garrison = [slingers(10)];
    const last: Command = { type: "moveStack", from: here(), fromSlot: 0, to: garrison, toSlot: 0 };
    expect(levelLosses(state, last)).toEqual([]);
    expect(run(last)).toBe(false);
  });

  it("a hero's entry into the garrison: every stack that falls; two heroes that change places merge nothing", () => {
    town.garrison = [slingers(10), bearers(5, 16)];
    const swap: Command = { type: "swapTownHeroes", townId: town.id };
    expect(foretold(swap)).toEqual({ losses: [loss(10, 5), { creature: "shieldbearer", from: 5, to: 3, readiness: false }], now: 5 });
    // Now the hero is inside: stepping out merges nothing, and neither does a change of places.
    expect(levelLosses(state, swap)).toEqual([]);
    town.visitingHeroId = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: town.x, y: town.y, army: [slingers(50)] }).id;
    expect(levelLosses(state, swap)).toEqual([]);
  });

  it("a stack that joins", () => {
    const monster = addMonster(state, { x: hero.x + 1, y: hero.y, creature: "slinger", count: 10 });
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expect(foretold({ type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: false })).toEqual({ losses: [loss(10, 5)], now: 5 });
  });

  it("what Authority keeps out costs nothing, and only the part that comes in counts", () => {
    // Level 1: Authority 107, a creature of the first level and stage I weighs 1.
    const grown = (count: number, exp: number): ArmySlot => ({ creature: "hurler", count, exp });
    hero.army = [grown(100, 80)];
    town.garrison = [grown(50, 30)];
    const garrison = { kind: "garrison" as const, townId: town.id };
    expect(levelLosses(state, { type: "moveStack", from: garrison, fromSlot: 0, to: here(), toSlot: 0 })).toEqual([]);
    // Seven come in: (100 × 80 + 7 × 30) ÷ 107 = 76
    expect(levelLosses(state, { type: "swapTownHeroes", townId: town.id })).toEqual([{ creature: "hurler", from: 20, to: stackLevel(76), readiness: true }]);
    hero.army = [grown(10, 80)];
    const before = levelLosses(state, { type: "moveStack", from: garrison, fromSlot: 0, to: here(), toSlot: 0, count: 10 });
    expect(before[0]).toMatchObject({ creature: "hurler", from: stackLevel(80), to: stackLevel(55) });
  });

  it("commands that merge nothing, and references to nothing", () => {
    expect(levelLosses(state, { type: "endTurn" })).toEqual([]);
    expect(levelLosses(state, { type: "swapTownHeroes", townId: 9999 })).toEqual([]);
    expect(levelLosses(state, { type: "recruit", townId: 9999, creature: "slinger", count: 1, to: "garrison" })).toEqual([]);
    expect(levelLosses(state, { type: "recruitAtDwelling", heroId: 9999, objectId: 9999, count: 1 })).toEqual([]);
    expect(levelLosses(state, { type: "acceptJoin", heroId: hero.id, monsterId: 9999, pay: false })).toEqual([]);
  });
});
