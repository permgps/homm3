// The parts of the challenge's combination return to the map when their carrier leaves it and no hero takes them.
// docs/mechanics/challenges.md
import { beforeEach, describe, expect, it } from "vitest";
import type { ArtifactObject, GameState, Hero, MapObject, TownObject } from "../core";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, comeBack, decideBattle, placeHero, sendAway } from "../testing";
import { startNewDay } from ".";

const PARTS = ["starRobe", "sageHood", "mossCloak"];
const [ROBE, HOOD, CLOAK] = PARTS;

let state: GameState;
let towns: TownObject[];
let carrier: Hero;
let foe: Hero;

beforeEach(() => {
  const world = captivityWorld();
  ({ state } = world);
  towns = [...world.towns];
  state.session.challenge.id = "collector";
  carrier = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 12, y: 12 });
  foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 13, y: 12 });
  for (const h of [carrier, foe]) h.artifacts = { equipped: {}, backpack: [], locked: [] };
});

/** The parts lying on the map, in the order of the table. */
const lying = (): [string, number, number][] =>
  state.objects
    .filter((o): o is ArtifactObject => o.kind === "artifact")
    .sort((a, b) => PARTS.indexOf(a.artifact) - PARTS.indexOf(b.artifact))
    .map((o) => [o.artifact, o.x, o.y]);
const falls = (events: readonly { type: string }[]) => events.filter((e) => e.type === "regaliaPartFell");
const block = (x: number, y: number): MapObject => {
  const obj: MapObject = { id: state.nextId++, kind: "obstacle", x, y, sprites: ["oak"] };
  state.objects.push(obj);
  return obj;
};
const stack = (x: number, y: number) => {
  const id = state.nextId++;
  state.objects.push({ id, kind: "monster", x, y, creature: "militia", count: 50, disposition: "hostile", pendingReaction: null });
  return { kind: "monster" as const, id };
};
const heldBy = (hero: Hero) => [...Object.values(hero.artifacts.equipped), ...hero.artifacts.backpack].filter((a) => a !== undefined);
const surrender = { kind: "surrender", cost: 100 } as const;

describe("a part whose carrier left the map", () => {
  it("falls where the carrier stood when neutrals beat it, unguarded, and the rest stays with the hero", () => {
    carrier.artifacts.equipped = { torso: ROBE, feet: "courierBoots" };
    carrier.artifacts.backpack = [CLOAK];
    const events = decideBattle(state, carrier, stack(13, 13), 1);
    expect(falls(events)).toEqual([
      { type: "regaliaPartFell", artifact: ROBE, x: 12, y: 12 },
      { type: "regaliaPartFell", artifact: CLOAK, x: 11, y: 11 },
    ]);
    expect(lying()).toEqual([[ROBE, 12, 12], [CLOAK, 11, 11]]);
    expect(state.objects.filter((o) => o.kind === "artifact").every((o) => !("guard" in o))).toBe(true);
    const saved = state.heroPool.find((e) => e.defId === carrier.defId)!.saved!;
    expect(heldBy(saved)).toEqual(["courierBoots"]);
  });

  it("falls when a town without a hero beats the attacker, who is held there without it", () => {
    towns[1].garrison = [{ creature: "militia", count: 100 }];
    Object.assign(carrier, { x: towns[1].x, y: towns[1].y + 1 });
    carrier.artifacts.backpack = [HOOD];
    decideBattle(state, carrier, { kind: "town", id: towns[1].id }, 1);
    expect(lying()).toEqual([[HOOD, towns[1].x, towns[1].y + 1]]);
    expect(state.captives.map((c) => [c.hero.id, heldBy(c.hero)])).toEqual([[carrier.id, []]]);
  });

  for (const exit of [{ kind: "retreat" } as const, surrender]) {
    it(`falls after a ${exit.kind}, for a computer player's hero too`, () => {
      foe.artifacts.backpack = [HOOD, "courierBoots"];
      const events = decideBattle(state, carrier, { kind: "hero", id: foe.id }, 0, { exit });
      expect(falls(events)).toEqual([{ type: "regaliaPartFell", artifact: HOOD, x: 13, y: 12 }]);
      expect(heldBy(carrier)).toEqual([]);
      expect(heldBy(state.heroPool.find((e) => e.defId === foe.defId)!.saved!)).toEqual(["courierBoots"]);
    });
  }

  it("does not fall when a hero beat the carrier: that hero takes it, and the last part completes the combination", () => {
    carrier.artifacts.equipped = { head: HOOD, shoulders: CLOAK };
    foe.artifacts.equipped.torso = ROBE;
    const events = decideBattle(state, carrier, { kind: "hero", id: foe.id }, 0);
    expect(falls(events)).toEqual([]);
    expect(lying()).toEqual([]);
    expect(heldBy(carrier)).toEqual(["stargazerRegalia"]);
  });

  it("the combination falls as its three parts, worn or not", () => {
    for (const worn of [true, false]) {
      const world = structuredClone(state);
      const hero = state.heroes.find((h) => h.defId === ORDER_HEROES[0])!;
      hero.artifacts = worn
        ? { equipped: { torso: "stargazerRegalia" }, backpack: ["courierBoots"], locked: ["head", "shoulders"] }
        : { equipped: {}, backpack: ["courierBoots", "stargazerRegalia"], locked: [] };
      decideBattle(state, hero, stack(20, 20), 1);
      expect(lying()).toEqual([[ROBE, 12, 12], [HOOD, 11, 11], [CLOAK, 12, 11]]);
      expect(state.heroPool.find((e) => e.defId === hero.defId)!.saved!.artifacts).toEqual({ equipped: {}, backpack: ["courierBoots"], locked: [] });
      state = world;
    }
  });

  it("falls at the entrance of the town of departure when its carrier comes back from an errand to no town", () => {
    Object.assign(carrier, { x: towns[0].x, y: towns[0].y, skills: [{ id: "scouting", level: 1 }] });
    carrier.artifacts.equipped.torso = ROBE;
    towns[0].visitingHeroId = carrier.id;
    sendAway(state, carrier, towns[0], "borderTalks");
    expect(lying()).toEqual([]);
    towns[0].owner = 1;
    expect(falls(comeBack(state, carrier.id, "noTown"))).toEqual([{ type: "regaliaPartFell", artifact: ROBE, x: towns[0].x - 1, y: towns[0].y + 1 }]);
    expect(heldBy(state.heroPool.find((e) => e.defId === carrier.defId)!.saved!)).toEqual([]);
    startNewDay(state);
    expect(lying()).toHaveLength(1);
  });

  it("stays with its carrier in every other challenge", () => {
    for (const id of ["lastRuler", "crownLands", "treasury", "huntRuler"]) {
      const world = structuredClone(state);
      state.session.challenge.id = id;
      const hero = state.heroes.find((h) => h.defId === ORDER_HEROES[0])!;
      hero.artifacts.equipped.torso = ROBE;
      expect(falls(decideBattle(state, hero, stack(20, 20), 1))).toEqual([]);
      expect(lying()).toEqual([]);
      expect(heldBy(state.heroPool.find((e) => e.defId === hero.defId)!.saved!)).toEqual([ROBE]);
      state = world;
    }
  });
});

describe("the tile a part falls on", () => {
  /** The neutrals beat the carrier at its place; where its one part lies. */
  const fall = (): number[][] => {
    state.heroes = state.heroes.filter((h) => h !== foe);
    carrier.artifacts.backpack = [ROBE];
    decideBattle(state, carrier, stack(28, 28), 1);
    return lying().map(([, x, y]) => [x, y]);
  };

  it("of equally near tiles the smaller y wins, then the smaller x", () => {
    const pile = (x: number, y: number) => state.objects.push({ id: state.nextId++, kind: "pile", x, y, resource: "wood", amount: 5 });
    pile(12, 12);
    pile(11, 11);
    expect(fall()).toEqual([[12, 11]]);
  });

  it("is reached over land: a nearer one behind water or trees is passed over", () => {
    // The carrier stands on a mine in a corridor open to the south only.
    state.objects.push({ id: state.nextId++, kind: "mine", x: 12, y: 12, resource: "ore", owner: null });
    for (const [x, y] of [[11, 11], [12, 11], [13, 11]]) state.map.tiles[y * state.map.width + x].terrain = "water";
    for (const [x, y] of [[11, 12], [13, 12], [11, 13], [13, 13]]) block(x, y);
    state.objects.push({ id: state.nextId++, kind: "pile", x: 12, y: 13, resource: "wood", amount: 5 });
    // The pile closes the way, so the part is put beyond what a hero must clear first, not over the trees.
    expect(fall()).toEqual([[11, 14]]);
  });

  it("never holds a hero, a stack or another object, and explored or not does not matter", () => {
    for (let y = 11; y <= 13; y++) for (let x = 11; x <= 13; x++) if (x !== 12 || y !== 12) stack(x, y);
    state.objects.push({ id: state.nextId++, kind: "mine", x: 12, y: 12, resource: "ore", owner: null });
    placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: 10, y: 10 });
    expect(state.players[0].explored.every((e) => e === 0)).toBe(true);
    expect(fall()).toEqual([[11, 10]]);
  });
});
