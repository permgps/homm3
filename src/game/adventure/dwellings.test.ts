// Map dwellings: the weekly stock, recruiting, capture, the guard of the strong tiers and the growth an owned
// dwelling adds to a town. Oracle: docs/mechanics/creature-dwellings.md (What we adopt, Edge cases, Formula,
// Tests). Expected values are literals; inputs marked `example` are ours (the test faction's creatures).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { autoResolve } from "../battle";
import type { ArtifactObject, DwellingObject, GameState, Hero } from "../core";
import { ARTIFACTS, CREATURES, FACTIONS, NEUTRAL_CREATURES, stageForms } from "../content";
import { generateGame } from "../mapgen";
import { weeklyGrowth } from "../town";
import { TEST_FACTION, addHero, addTown, flatWorld, gameOptions, installTestFaction, testCreature } from "../testing";
import { createWorld, refreshWorld } from "../world";
import { dwellingGuard, startNewDay, finishBattle, planRoute, recruitAtDwelling, startBattle, stepHero } from ".";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installTestFaction();
});
afterEach(() => cleanup());

const RICH = { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 };

/** A 12×12 grass world with hero A (player 0) at (2, 2) and plenty of resources. */
function world(): { state: GameState; hero: Hero } {
  const state = flatWorld(12, 12);
  state.players[0].resources = { ...RICH };
  const hero = addHero(state, { x: 2, y: 2, mp: 1500, maxMp: 1500, army: [{ creature: testCreature(1), count: 5 }] });
  hero.effects = [];
  return { state, hero };
}

/** Puts a dwelling of `creature` at (3, 2): this week's stock, no owner, `guard` as given. */
function place(state: GameState, creature: string, data: Partial<DwellingObject> = {}): DwellingObject {
  const dwelling: DwellingObject = { id: state.nextId++, kind: "dwelling", x: 3, y: 2, creature, owner: null, available: CREATURES[creature].growth, ...data };
  state.objects.push(dwelling);
  return dwelling;
}

/** The hero steps onto (3, 2) through the movement step. */
function stepOnto(state: GameState, hero: Hero) {
  const w = createWorld(state);
  expect(planRoute(w, hero.id, { x: 3, y: 2 })).toBe(true);
  const r = stepHero(w, hero.id);
  refreshWorld(w);
  return r;
}

/** The hero stands on the dwelling's tile. */
function standAt(hero: Hero, d: DwellingObject): void {
  hero.x = d.x;
  hero.y = d.y;
}

describe("weekly stock", () => {
  it("is set to the creature's weekly growth at a week start, not accumulated", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — a tier-4 dwelling (example: growth 4) holds 4 after the week start, whether 4 or 1 were left
    for (const left of [4, 1]) {
      const { state } = world();
      const d = place(state, testCreature(4), { available: left });
      while (state.day < 7) startNewDay(state);
      expect(d.available).toBe(4);
    }
  });

  it("does not change before the week start", () => {
    // brief: docs/mechanics/creature-dwellings.md#formula — the stock changes only at the week start (example: 2 left, growth 4)
    const { state } = world();
    const d = place(state, testCreature(4), { available: 2 });
    while (state.day < 6) startNewDay(state);
    expect(d.available).toBe(2);
    // The next day starts the week: only then is the stock set again.
    startNewDay(state);
    expect(d.available).toBe(4);
  });

  it("restores the guard of a strong tier in full and gives a weak tier none", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — at the week start the guard is full again
    const { state } = world();
    const d = place(state, testCreature(7), { guard: [{ creature: testCreature(7), count: 1 }] });
    const weak = place(state, testCreature(4));
    while (state.day < 7) startNewDay(state);
    expect(d.guard).toEqual([{ creature: testCreature(7), count: 3 }]);
    expect(weak.guard).toBeUndefined();
  });
});

describe("guard rule", () => {
  it("is 3 times the growth for tiers 5, 6 and 7 and none below", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — tier 7 growth 1 → 3; tier 5 growth 3 → 9; tier 4 → none
    expect(dwellingGuard(testCreature(7))).toEqual([{ creature: testCreature(7), count: 3 }]);
    expect(dwellingGuard(testCreature(6))).toEqual([{ creature: testCreature(6), count: 6 }]);
    expect(dwellingGuard(testCreature(5))).toEqual([{ creature: testCreature(5), count: 9 }]);
    expect(dwellingGuard(testCreature(4))).toEqual([]);
  });
});

describe("recruiting", () => {
  it("reduces the stock, charges the price and adds the creatures to the hero's army", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — hiring 3 of a tier-2 creature (example price 60) costs 180; hiring 2 of 4 leaves 2
    const { state, hero } = world();
    const d = place(state, testCreature(2), { owner: 0 });
    standAt(hero, d);
    const gold = state.players[0].resources.gold;
    const r = recruitAtDwelling(state, hero.id, d.id, 3);
    expect(r).toEqual({ ok: true, events: [{ type: "dwellingRecruited", heroId: hero.id, objectId: d.id, creature: testCreature(2), count: 3, cost: { gold: 180 } }] });
    expect(state.players[0].resources.gold).toBe(gold - 180);
    expect(d.available).toBe(5);
    expect(hero.army).toContainEqual({ creature: testCreature(2), count: 3 });
    const tier4 = place(state, testCreature(4), { owner: 0 });
    standAt(hero, tier4);
    expect(recruitAtDwelling(state, hero.id, tier4.id, 2).ok).toBe(true);
    expect(tier4.available).toBe(2);
  });

  it("merges into a stack of the same creature", () => {
    const { state, hero } = world();
    const d = place(state, testCreature(1), { owner: 0 });
    standAt(hero, d);
    expect(recruitAtDwelling(state, hero.id, d.id, 4).ok).toBe(true);
    expect(hero.army).toEqual([{ creature: testCreature(1), count: 9 }]);
  });

  it("tier 1 costs nothing", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — hiring 10 tier-1 creatures costs nothing
    const { state, hero } = world();
    state.players[0].resources.gold = 0;
    const d = place(state, testCreature(1), { owner: 0 });
    standAt(hero, d);
    const r = recruitAtDwelling(state, hero.id, d.id, 10);
    expect(r).toEqual({ ok: true, events: [{ type: "dwellingRecruited", heroId: hero.id, objectId: d.id, creature: testCreature(1), count: 10, cost: {} }] });
    expect(state.players[0].resources.gold).toBe(0);
  });

  /** A refused hire leaves the whole state unchanged. */
  function refused(state: GameState, hero: Hero, d: DwellingObject, count: number, reason: string): void {
    const before = JSON.stringify(state);
    expect(recruitAtDwelling(state, hero.id, d.id, count)).toEqual({ ok: false, reason });
    expect(JSON.stringify(state)).toBe(before);
  }

  it("is refused over the stock", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — more than `available` is refused
    const { state, hero } = world();
    const d = place(state, testCreature(4), { owner: 0 });
    standAt(hero, d);
    refused(state, hero, d, 5, "rule");
    refused(state, hero, d, 0, "rule");
  });

  it("is refused without the resources", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — too little gold: refused
    const { state, hero } = world();
    state.players[0].resources.gold = 399;
    const d = place(state, testCreature(4), { owner: 0 });
    standAt(hero, d);
    refused(state, hero, d, 2, "resources");
  });

  it("is refused when the army has no room for the creature", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — seven other creatures and no matching stack: nothing can be hired
    const { state, hero } = world();
    hero.army = ([1, 3, 4, 5, 6, 7] as const).map((tier) => ({ creature: testCreature(tier), count: 1 }));
    hero.army.push({ creature: testCreature(1, true), count: 1 });
    const d = place(state, testCreature(2), { owner: 0 });
    expect(hero.army.length).toBe(7);
    standAt(hero, d);
    refused(state, hero, d, 1, "rule");
    // With a matching stack it can.
    hero.army[0] = { creature: testCreature(2), count: 1 };
    expect(recruitAtDwelling(state, hero.id, d.id, 1).ok).toBe(true);
  });

  it("a named place gives a stack of their own beside the first of their kind, or joins the stack of the kind there", () => {
    // brief: docs/mechanics/creature-dwellings.md#formula — the hired stand in the place the command names
    const { state, hero } = world();
    const base = testCreature(1);
    hero.army = [{ creature: base, count: 5, exp: 20 }];
    const d = place(state, base, { owner: 0 });
    standAt(hero, d);
    expect(recruitAtDwelling(state, hero.id, d.id, 2, 1).ok).toBe(true);
    expect(hero.army).toEqual([{ creature: base, count: 5, exp: 20 }, { creature: base, count: 2 }]);
    expect(recruitAtDwelling(state, hero.id, d.id, 3, 1).ok).toBe(true);
    expect(hero.army).toEqual([{ creature: base, count: 5, exp: 20 }, { creature: base, count: 5 }]);
  });

  it("refuses the place of another creature, a free place of a full army and what is no place, and changes nothing", () => {
    // brief: docs/mechanics/creature-dwellings.md#formula — a place outside 0…6 is "invalid", one of another creature "rule"
    const other = { creature: testCreature(2), count: 1 };
    const full = Array.from({ length: 7 }, () => ({ ...other }));
    for (const [army, toSlot, reason] of [[[other], 0, "rule"], [full, 6, "rule"], [[other], 7, "invalid"], [[other], -1, "invalid"], [[other], 0.5, "invalid"]] as const) {
      const { state, hero } = world();
      hero.army = army.map((s) => ({ ...s }));
      const d = place(state, testCreature(1), { owner: 0 });
      standAt(hero, d);
      const before = JSON.stringify(state);
      expect(recruitAtDwelling(state, hero.id, d.id, 1, toSlot), `place ${toSlot}`).toEqual({ ok: false, reason });
      expect(JSON.stringify(state)).toBe(before);
    }
  });

  it("is refused for a hero not standing at it, a missing dwelling, and a dwelling of another player", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — only at the dwelling, only the owner
    const { state, hero } = world();
    const d = place(state, testCreature(4), { owner: 0 });
    refused(state, hero, d, 1, "invalid");
    standAt(hero, d);
    d.owner = null;
    refused(state, hero, d, 1, "rule");
    d.owner = 1;
    refused(state, hero, d, 1, "rule");
    expect(recruitAtDwelling(state, hero.id, 424242, 1)).toEqual({ ok: false, reason: "invalid" });
    expect(recruitAtDwelling(state, 424242, d.id, 1)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("capture", () => {
  it("an unguarded dwelling visited by a hero becomes its player's, with dwellingCaptured", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — an unguarded dwelling visited by player 0 becomes player 0's
    const { state, hero } = world();
    const d = place(state, testCreature(4));
    const r = stepOnto(state, hero);
    expect(r.ok && r.events).toContainEqual({ type: "dwellingCaptured", heroId: hero.id, objectId: d.id });
    expect(d.owner).toBe(0);
  });

  it("a later visit by another player flags it for that player; the owner's own visit changes nothing", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — visited by player 2 later, player 2's
    const { state, hero } = world();
    state.players.push({ ...structuredClone(state.players[0]), id: 1, explored: new Array(144).fill(0) });
    const d = place(state, testCreature(4), { owner: 0 });
    const own = stepOnto(state, hero);
    expect(own.ok && own.events.some((e) => e.type === "dwellingCaptured")).toBe(false);
    expect(d.owner).toBe(0);
    hero.x = 1;
    hero.y = 1;
    const other = addHero(state, { x: 4, y: 2, owner: 1, mp: 1500, maxMp: 1500 });
    const w = createWorld(state);
    expect(planRoute(w, other.id, { x: 3, y: 2 })).toBe(true);
    const r = stepHero(w, other.id);
    expect(r.ok && r.events.some((e) => e.type === "dwellingCaptured")).toBe(true);
    expect(d.owner).toBe(1);
  });

  it("adds the weekly growth of its creature to an own town of that faction, not to another player's", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — a town whose tier-1 growth is 14 (example) gets 15 with one owned dwelling
    const { state, hero } = world();
    const town = addTown(state, TEST_FACTION, ["villageHall", "fort", "dwelling1"], { x: 8, y: 8, owner: 0 });
    const foreign = addTown(state, TEST_FACTION, ["villageHall", "fort", "dwelling1"], { x: 8, y: 4, owner: 1 });
    expect(weeklyGrowth(state, town.id, 1)).toBe(14);
    place(state, testCreature(1));
    stepOnto(state, hero);
    expect(weeklyGrowth(state, town.id, 1)).toBe(15);
    expect(weeklyGrowth(state, foreign.id, 1)).toBe(14);
  });
});

describe("guarded dwelling", () => {
  it("starts a guard battle first: the hero spends the step, stays on its tile and the dwelling is not taken", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — a dwelling with a guard is fought before it can be flagged
    const { state, hero } = world();
    const d = place(state, testCreature(7), { guard: dwellingGuard(testCreature(7)) });
    const mp = hero.mp;
    const r = stepOnto(state, hero);
    expect(r.ok && r.events).toEqual([{ type: "encounter", heroId: hero.id, target: { kind: "guard", id: d.id }, reaction: null }]);
    expect({ x: hero.x, y: hero.y }).toEqual({ x: 2, y: 2 });
    expect(hero.mp).toBeLessThan(mp);
    expect(d.owner).toBeNull();
  });

  it("does not stop the owner's hero", () => {
    // brief: docs/mechanics/creature-dwellings.md#edge-cases — the owner's own heroes are not stopped by the guards
    const { state, hero } = world();
    const d = place(state, testCreature(7), { owner: 0, guard: dwellingGuard(testCreature(7)) });
    const r = stepOnto(state, hero);
    expect(r.ok && r.events.some((e) => e.type === "encounter")).toBe(false);
    expect({ x: hero.x, y: hero.y }).toEqual({ x: d.x, y: d.y });
    // The same guard stops a hero of another player: the guard is there, only the owner passes.
    const other = world();
    const foreign = place(other.state, testCreature(7), { owner: 1, guard: dwellingGuard(testCreature(7)) });
    const stopped = stepOnto(other.state, other.hero);
    expect(stopped.ok && stopped.events).toEqual([{ type: "encounter", heroId: other.hero.id, target: { kind: "guard", id: foreign.id }, reaction: null }]);
  });
});

describe("every creature", () => {
  it("of every faction and of the neutrals has a dwelling that is captured and hired from", () => {
    cleanup();
    cleanup = () => {};
    const ids = [
      ...Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((line) => [line.base, ...stageForms(line, 1)])),
      ...NEUTRAL_CREATURES,
    ];
    expect(ids.length).toBeGreaterThan(30);
    for (const id of ids) {
      const { state, hero } = world();
      hero.army = [];
      const d = place(state, id);
      const r = stepOnto(state, hero);
      expect(r.ok && r.events.some((e) => e.type === "dwellingCaptured"), `capture ${id}`).toBe(true);
      expect(d.owner, `owner ${id}`).toBe(0);
      const hired = recruitAtDwelling(state, hero.id, d.id, 1);
      expect(hired.ok, `hire ${id}`).toBe(true);
      expect(hero.army, `army ${id}`).toEqual([{ creature: id, count: 1, ...(CREATURES[id].stage === 1 && { exp: 30 }) }]);
    }
  });
});

describe("guard battles", () => {
  /** A guarded tier-5 dwelling next to hero A; the battle is started through the module function. */
  function fight(heroCount: number): { state: GameState; hero: Hero; d: DwellingObject } {
    const { state, hero } = world();
    hero.army = [{ creature: testCreature(1), count: heroCount }];
    const d = place(state, testCreature(5), { guard: [{ creature: testCreature(5), count: 9 }] });
    const started = startBattle(state, hero.id, { kind: "guard", id: d.id });
    expect(started.ok).toBe(true);
    return { state, hero, d };
  }

  it("the defending side holds the object's id, every other side none", () => {
    // A guard battle names its object on the defending side
    const { state, d } = fight(10);
    const b = state.battle!;
    expect(b.sides[1].guardObjectId).toBe(d.id);
    expect(b.sides[0].guardObjectId).toBeNull();
    expect([b.sides[1].owner, b.sides[1].heroId, b.sides[1].monsterId, b.sides[1].townId]).toEqual([null, null, null, null]);
    expect(b.units.filter((u) => u.side === 1).map((u) => [u.creature, u.count])).toEqual([[testCreature(5), 9]]);
  });

  it("a wandering-stack battle leaves guardObjectId null on both sides", () => {
    const { state, hero } = world();
    const monster = { id: state.nextId++, kind: "monster" as const, x: 3, y: 2, creature: testCreature(1), count: 3, disposition: "aggressive" as const, pendingReaction: null };
    state.objects.push(monster);
    expect(startBattle(state, hero.id, { kind: "monster", id: monster.id }).ok).toBe(true);
    expect(state.battle!.sides.map((s) => s.guardObjectId)).toEqual([null, null]);
    // Only a guard battle names an object: the same hero against a guarded dwelling does.
    const { state: guarded, d } = fight(10);
    expect(guarded.battle!.sides.map((s) => s.guardObjectId)).toEqual([null, d.id]);
  });

  it("a battle in progress survives a JSON round trip; on the copy an attacker win clears the guard and flags the dwelling", () => {
    const { state, d } = fight(10);
    const copy = JSON.parse(JSON.stringify(state)) as GameState;
    expect(copy).toEqual(state);
    const b = copy.battle!;
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const events = finishBattle(copy, b);
    const order = events.map((e) => e.type).filter((t) => t === "battleFinished" || t === "dwellingCaptured");
    expect(order).toEqual(["battleFinished", "dwellingCaptured"]);
    const dwelling = copy.objects.find((o) => o.id === d.id) as DwellingObject;
    expect(dwelling.guard).toEqual([]);
    expect(dwelling.owner).toBe(0);
    expect(copy.battle).toBeNull();
  });

  it("an attacker loss keeps the surviving guards and the owner unchanged", () => {
    // brief: docs/mechanics/creature-dwellings.md#tests — after a lost fight the survivors stay (example: 2 of 9 killed leaves 7)
    const { state, d } = fight(10);
    const copy = JSON.parse(JSON.stringify(state)) as GameState;
    const b = copy.battle!;
    for (const u of b.units) {
      if (u.side === 1) u.count = 7;
      else u.count = 0;
    }
    b.winner = 1;
    const events = finishBattle(copy, b);
    expect(events.some((e) => e.type === "dwellingCaptured")).toBe(false);
    const dwelling = copy.objects.find((o) => o.id === d.id) as DwellingObject;
    expect(dwelling.guard).toEqual([{ creature: testCreature(5), count: 7 }]);
    expect(dwelling.owner).toBeNull();
  });

  it("a fought-out battle with a strong attacker captures the dwelling", () => {
    const { state, d } = fight(500);
    autoResolve(state, state.battle!);
    const events = finishBattle(state, state.battle!);
    expect(events.map((e) => e.type)).toContain("dwellingCaptured");
    expect((state.objects.find((o) => o.id === d.id) as DwellingObject).owner).toBe(0);
  });

  it("is refused for an object without a guard", () => {
    const { state, hero } = world();
    const d = place(state, testCreature(4));
    const before = JSON.stringify(state);
    expect(startBattle(state, hero.id, { kind: "guard", id: d.id })).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("generator placement", () => {
  it("places, deterministically by seed, a free and a guarded artifact, a chest holding an artifact, an unguarded and a guarded dwelling", () => {
    for (const seed of [1, 2, 3]) {
      const a = generateGame(gameOptions(seed));
      const b = generateGame(gameOptions(seed));
      expect(JSON.stringify(a.objects)).toBe(JSON.stringify(b.objects));
      const artifacts = a.objects.filter((o): o is ArtifactObject => o.kind === "artifact");
      expect(artifacts.some((o) => !o.guard?.length), `free artifact, seed ${seed}`).toBe(true);
      expect(artifacts.some((o) => (o.guard?.length ?? 0) > 0), `guarded artifact, seed ${seed}`).toBe(true);
      expect(a.objects.some((o) => o.kind === "chest" && o.artifact !== undefined), `chest, seed ${seed}`).toBe(true);
      const dwellings = a.objects.filter((o): o is DwellingObject => o.kind === "dwelling");
      const faction = a.players[0].faction;
      const open = dwellings.find((o) => !o.guard?.length);
      expect(open && FACTIONS[faction].creatures[1].base === open.creature, `unguarded tier-1 dwelling, seed ${seed}`).toBe(true);
      expect(dwellings.some((o) => (o.guard?.length ?? 0) > 0), `guarded dwelling, seed ${seed}`).toBe(true);
      for (const o of artifacts) expect(o.artifact in ARTIFACTS && o.artifact !== "spellbook" && !ARTIFACTS[o.artifact as keyof typeof ARTIFACTS].hasOwnProperty("parts")).toBe(true);
    }
  });
});
