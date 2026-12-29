// Adventure spells: one case per spell and school level at spell power 2 (the
// brief's `example`). Oracle: docs/mechanics/adventure-spells.md (Tests, What we
// adopt, Content tables); every expected number is a literal from it.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, MapObject, Point } from "../core";
import { FACTIONS } from "../content";
import { buildOccupancy, createWorld } from "../world";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { adventureSpellCheck, castAdventureSpell, startNewDay, findPath, movementModes, stepCost, stepHero, townPortalChoice, visibleArmy, visibleObjects } from ".";

type Level = 0 | 1 | 2 | 3;
const LEVELS: Level[] = [0, 1, 2, 3];
const NAMES = ["none", "basic", "advanced", "expert"] as const;

/**
 * A hero of player 0 at (x, y) with the book, `spells`, spell power 2, no
 * artifacts, effects or skills but `school` magic at `level`, 100 mana and
 * 1500 movement points; the whole map explored.
 */
function mage(state: GameState, at: Point, spells: string[], school: string, level: Level): Hero {
  const hero = addHero(state, { x: at.x, y: at.y, book: true, spells });
  hero.skills = level > 0 ? [{ id: `${school}Magic`, level: level as 1 | 2 | 3 }] : [];
  hero.primary = { attack: 0, defense: 0, power: 2, knowledge: 0 };
  hero.artifacts = { equipped: { spellbook: "spellbook" }, locked: [], backpack: [] };
  hero.effects = [];
  hero.mana = 100;
  hero.mp = 1500;
  state.players[0].explored.fill(1);
  return hero;
}

/** Casts and expects success; returns the events. */
function cast(state: GameState, hero: Hero, spell: string, target: Point | null = null, townId?: number) {
  const r = castAdventureSpell(state, hero.id, spell, target, townId);
  if (!r.ok) throw new Error(`${spell} refused: ${r.reason}`);
  return r.events;
}

/** A refused cast: the same reason from adventureSpellCheck, and the state unchanged. */
function refused(state: GameState, hero: Hero, spell: string, target: Point | null = null, townId?: number): string {
  const before = JSON.stringify(state);
  const check = adventureSpellCheck(state, hero.id, spell, target);
  expect(JSON.stringify(state)).toBe(before);
  const r = castAdventureSpell(state, hero.id, spell, target, townId);
  expect(r.ok).toBe(false);
  expect(JSON.stringify(state)).toBe(before);
  if (r.ok) return "ok";
  if (townId === undefined) expect(check).toEqual({ ok: false, reason: r.reason });
  return r.reason;
}

/** A second player who looks at player 0's heroes. */
function addViewer(state: GameState): void {
  state.players.push({ ...state.players[0], id: 1, explored: new Array(state.map.width * state.map.height).fill(1), revealed: [] });
}

const setWater = (state: GameState, x: number, y: number) => {
  state.map.tiles[y * state.map.width + x].terrain = "water";
};

describe("visions", () => {
  for (const level of LEVELS) {
    it(`reveals stack sizes around the hero for the day (${NAMES[level]})`, () => {
      const state = flatWorld(16, 16);
      const hero = mage(state, { x: 2, y: 2 }, ["visions"], "earth", level);
      const monster = addMonster(state, { x: 6, y: 2, creature: "bandit", count: 7 });
      const events = cast(state, hero, "visions");
      expect(events[0]).toEqual({ type: "adventureSpellCast", heroId: hero.id, spell: "visions" });
      // brief: docs/mechanics/adventure-spells.md#tests — radius 3, 3, 4, 6 at power 2
      const radius = [3, 3, 4, 6][level];
      expect(state.players[0].revealed).toEqual([{ kind: "stackCounts", until: state.day, heroId: hero.id, radius }]);
      // brief: docs/mechanics/adventure-spells.md#tests — a stack 4 tiles away is exact at advanced and expert only
      expect(visibleArmy(state, 0, { kind: "monster", monsterId: monster.id })).toEqual([{ creature: "bandit", count: 7, exact: level >= 2 }]);
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 4 at none, 2 from basic
      expect(hero.mana).toBe(100 - [4, 2, 2, 2][level]);
      // brief: docs/mechanics/adventure-spells.md#tests — gone the next day
      startNewDay(state);
      expect(state.players[0].revealed).toEqual([]);
      expect(visibleArmy(state, 0, { kind: "monster", monsterId: monster.id })[0].exact).toBe(false);
    });
  }
});

describe("disguise", () => {
  for (const level of LEVELS) {
    it(`an enemy sees the disguised army (${NAMES[level]})`, () => {
      const state = flatWorld(12, 12);
      state.players[0].faction = "forest";
      addViewer(state);
      const hero = mage(state, { x: 2, y: 2 }, ["disguise"], "air", level);
      hero.army = [
        { creature: "falconer", count: 10 },
        { creature: "archdruid", count: 3 },
      ];
      cast(state, hero, "disguise");
      const view = visibleArmy(state, 1, { kind: "hero", heroId: hero.id });
      // brief: docs/mechanics/adventure-spells.md#tests — none/basic: the army's strongest, true sizes; advanced: sizes 0; expert: the faction's strongest, sizes 0
      const expected = [
        [
          { creature: "archdruid", count: 10, exp: 30, exact: true },
          { creature: "archdruid", count: 3, exp: 30, exact: true },
        ],
        [
          { creature: "archdruid", count: 10, exp: 30, exact: true },
          { creature: "archdruid", count: 3, exp: 30, exact: true },
        ],
        [
          { creature: "archdruid", count: 0, exp: 30, exact: true },
          { creature: "archdruid", count: 0, exp: 30, exact: true },
        ],
        [
          { creature: "eternitySerpent", count: 0, exp: 150, exact: true },
          { creature: "eternitySerpent", count: 0, exp: 150, exact: true },
        ],
      ][level];
      expect(view).toEqual(expected);
      // The owner still sees the true army.
      expect(visibleArmy(state, 0, { kind: "hero", heroId: hero.id })).toEqual([
        { creature: "falconer", count: 10, exact: true },
        { creature: "archdruid", count: 3, exact: true },
      ]);
      // brief: docs/mechanics/adventure-spells.md#tests — exact view again the next day
      startNewDay(state);
      expect(visibleArmy(state, 1, { kind: "hero", heroId: hero.id })).toEqual([
        { creature: "falconer", count: 10, exact: true },
        { creature: "archdruid", count: 3, exact: true },
      ]);
    });
  }
});

/** A pile, a mine and a town in the far corner of a fogged 20×20 map, the hero's corner explored. */
function fogged(spell: string, school: string, level: Level) {
  const state = flatWorld(20, 20);
  const hero = mage(state, { x: 2, y: 2 }, [spell], school, level);
  state.players[0].explored.fill(0);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) state.players[0].explored[y * 20 + x] = 1;
  const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall"], { x: 16, y: 16, owner: null });
  const pile: MapObject = { id: state.nextId++, kind: "pile", x: 12, y: 18, resource: "wood", amount: 5 };
  const mine: MapObject = { id: state.nextId++, kind: "mine", x: 18, y: 12, resource: "ore", owner: null };
  state.objects.push(pile, mine);
  return { state, hero, town, pile, mine };
}

describe("view air", () => {
  for (const level of LEVELS) {
    it(`reveals its kinds beyond the fog until the day ends (${NAMES[level]})`, () => {
      const { state, hero, town } = fogged("viewAir", "air", level);
      expect(visibleObjects(state, 0)).not.toContain(town.id);
      cast(state, hero, "viewAir");
      // brief: docs/mechanics/adventure-spells.md#tests — artifacts / + heroes / + towns
      const kinds = [["artifacts"], ["artifacts"], ["artifacts", "heroes"], ["artifacts", "heroes", "towns"]][level];
      expect(state.players[0].revealed.map((r) => r.kind)).toEqual(kinds);
      expect(state.players[0].revealed.every((r) => r.until === state.day)).toBe(true);
      // brief: docs/mechanics/adventure-spells.md#tests — a town beyond the fog is shown at expert only
      expect(visibleObjects(state, 0).includes(town.id)).toBe(level === 3);
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 2 at none, 1 from basic
      expect(hero.mana).toBe(100 - [2, 1, 1, 1][level]);
      startNewDay(state);
      expect(visibleObjects(state, 0)).not.toContain(town.id);
    });
  }
});

describe("view earth", () => {
  for (const level of LEVELS) {
    it(`reveals piles at every level and mines from advanced (${NAMES[level]})`, () => {
      const { state, hero, pile, mine } = fogged("viewEarth", "earth", level);
      cast(state, hero, "viewEarth");
      // brief: docs/mechanics/adventure-spells.md#tests — resources / + mines / + terrain
      const kinds = [["resources"], ["resources"], ["resources", "mines"], ["resources", "mines", "terrain"]][level];
      expect(state.players[0].revealed.map((r) => r.kind)).toEqual(kinds);
      // brief: docs/mechanics/adventure-spells.md#tests — a beyond-fog pile at every level, a mine from advanced
      expect(visibleObjects(state, 0)).toContain(pile.id);
      expect(visibleObjects(state, 0).includes(mine.id)).toBe(level >= 2);
      startNewDay(state);
      expect(visibleObjects(state, 0)).not.toContain(pile.id);
    });
  }
});

/** A 12×6 map split by a column of water at x = 5 (or of rocks with `rocks`). */
function split(rocks = false) {
  const state = flatWorld(12, 6);
  for (let y = 0; y < 6; y++) {
    if (rocks) state.objects.push({ id: state.nextId++, kind: "obstacle", x: 5, y, sprites: [] });
    else setWater(state, 5, y);
  }
  return state;
}

describe("fly", () => {
  for (const level of LEVELS) {
    it(`crosses water and obstacles at its step price (${NAMES[level]})`, () => {
      const state = split();
      const hero = mage(state, { x: 2, y: 2 }, ["fly"], "air", level);
      const occ = buildOccupancy(state);
      expect(findPath(state.map, occ, hero, { x: 8, y: 2 })).toBeNull();
      cast(state, hero, "fly");
      const modes = movementModes(state, hero.id);
      expect(modes.fly).toBe(true);
      // brief: docs/mechanics/adventure-spells.md#tests — a straight step off water costs 140 / 120 / 100
      const price = [140, 140, 120, 100][level];
      expect(stepCost(state.map, { x: 5, y: 2 }, { x: 6, y: 2 }, 0, [], modes, occ)).toBe(price);
      // brief: docs/mechanics/adventure-spells.md#how-the-reference-game-does-it — diagonally 197 / 169 / 141
      expect(stepCost(state.map, { x: 5, y: 2 }, { x: 6, y: 3 }, 0, [], modes, occ)).toBe([197, 197, 169, 141][level]);
      // brief: docs/mechanics/adventure-spells.md#tests — findPath crosses water; never ends on it
      expect(findPath(state.map, occ, hero, { x: 8, y: 2 }, 0, [], modes)).not.toBeNull();
      expect(findPath(state.map, occ, hero, { x: 5, y: 2 }, 0, [], modes)).toBeNull();
      const rocks = split(true);
      const flier = mage(rocks, { x: 2, y: 2 }, ["fly"], "air", level);
      cast(rocks, flier, "fly");
      expect(findPath(rocks.map, buildOccupancy(rocks), flier, { x: 8, y: 2 }, 0, [], movementModes(rocks, flier.id))).not.toBeNull();
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 20 at none, 15 from basic
      expect(hero.mana).toBe(100 - [20, 15, 15, 15][level]);
    });
  }

  it("over swamp the lower price applies; the hero never stops over water", () => {
    const state = split();
    state.map.tiles[2 * 12 + 3].terrain = "swamp";
    const hero = mage(state, { x: 3, y: 2 }, ["fly"], "air", 1);
    cast(state, hero, "fly");
    const world = createWorld(state);
    const modes = movementModes(state, hero.id);
    // brief: docs/mechanics/adventure-spells.md#how-the-reference-game-does-it — swamp 175 becomes 140 at basic
    expect(stepCost(state.map, { x: 3, y: 2 }, { x: 4, y: 2 }, 0, [], modes, world.occ)).toBe(140);
    // brief: docs/mechanics/adventure-spells.md#what-we-change-and-why — a step onto water only when the landing fits today
    hero.path = [
      { x: 4, y: 2 },
      { x: 5, y: 2 },
      { x: 6, y: 2 },
    ];
    expect(stepHero(world, hero.id).ok).toBe(true);
    // brief: docs/mechanics/adventure-spells.md#formula — onto the water 100 (grass under flight), off it 140: 240 needed
    hero.mp = 200;
    expect(stepHero(world, hero.id)).toEqual({ ok: false, reason: "noMp" });
    hero.mp = 240;
    expect(stepHero(world, hero.id).ok).toBe(true);
    expect({ x: hero.x, y: hero.y }).toEqual({ x: 5, y: 2 });
  });
});

describe("water walk", () => {
  for (const level of LEVELS) {
    it(`crosses water at its step price, not obstacles (${NAMES[level]})`, () => {
      const state = split();
      const hero = mage(state, { x: 2, y: 2 }, ["waterWalk"], "water", level);
      const occ = buildOccupancy(state);
      // brief: docs/mechanics/adventure-spells.md#tests — no path without the spell
      expect(findPath(state.map, occ, hero, { x: 8, y: 2 }, 0, [], movementModes(state, hero.id))).toBeNull();
      cast(state, hero, "waterWalk");
      const modes = movementModes(state, hero.id);
      expect(modes).toMatchObject({ fly: false, waterWalk: true });
      // brief: docs/mechanics/adventure-spells.md#tests — a straight step off water costs 140 / 120 / 100
      expect(stepCost(state.map, { x: 5, y: 2 }, { x: 6, y: 2 }, 0, [], modes, occ)).toBe([140, 140, 120, 100][level]);
      expect(findPath(state.map, occ, hero, { x: 8, y: 2 }, 0, [], modes)).not.toBeNull();
      const rocks = split(true);
      const walker = mage(rocks, { x: 2, y: 2 }, ["waterWalk"], "water", level);
      cast(rocks, walker, "waterWalk");
      expect(findPath(rocks.map, buildOccupancy(rocks), walker, { x: 8, y: 2 }, 0, [], movementModes(rocks, walker.id))).toBeNull();
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 12 at none, 8 from basic
      expect(hero.mana).toBe(100 - [12, 8, 8, 8][level]);
      // The effect ends with the day.
      startNewDay(state);
      expect(movementModes(state, hero.id).waterWalk).toBe(false);
    });
  }
});

describe("dimension door", () => {
  for (const level of LEVELS) {
    it(`moves the hero within range for its movement points (${NAMES[level]})`, () => {
      const state = flatWorld(20, 20);
      const hero = mage(state, { x: 10, y: 10 }, ["dimensionDoor"], "air", level);
      addMonster(state, { x: 14, y: 3, creature: "bandit", count: 5 });
      const events = cast(state, hero, "dimensionDoor", { x: 13, y: 2 });
      // brief: docs/mechanics/adventure-spells.md#tests — moves within range (8 up), costs 300 / 300 / 200 points, no battle next to a stack
      expect({ x: hero.x, y: hero.y }).toEqual({ x: 13, y: 2 });
      expect(hero.mp).toBe(1500 - [300, 300, 300, 200][level]);
      expect(events.some((e) => e.type === "heroMoved")).toBe(true);
      expect(events.some((e) => e.type === "encounter")).toBe(false);
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 25 at none, 20 from basic
      expect(hero.mana).toBe(100 - [25, 20, 20, 20][level]);
    });

    it(`refuses out of range, taken, unexplored tiles and spent casts (${NAMES[level]})`, () => {
      const state = flatWorld(20, 20);
      const hero = mage(state, { x: 10, y: 10 }, ["dimensionDoor"], "air", level);
      hero.mana = 500;
      addMonster(state, { x: 12, y: 10, creature: "bandit", count: 5 });
      addHero(state, { x: 11, y: 10 });
      setWater(state, 13, 10);
      state.players[0].explored[15 * 20 + 10] = 0;
      // brief: docs/mechanics/adventure-spells.md#tests — refused beyond 8 up or 9 sideways, onto a taken or unexplored tile
      expect(refused(state, hero, "dimensionDoor", { x: 10, y: 1 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", { x: 0, y: 10 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", { x: 12, y: 10 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", { x: 11, y: 10 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", { x: 13, y: 10 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", { x: 10, y: 15 })).toBe("rule");
      expect(refused(state, hero, "dimensionDoor", null)).toBe("rule");
      // Range edges: 8 up, 9 down and sideways.
      expect(adventureSpellCheck(state, hero.id, "dimensionDoor", { x: 10, y: 2 })).toEqual({ ok: true });
      expect(adventureSpellCheck(state, hero.id, "dimensionDoor", { x: 19, y: 19 })).toEqual({ ok: true });
      // brief: docs/mechanics/adventure-spells.md#tests — after 2 / 3 / 4 casts
      const casts = [2, 2, 3, 4][level];
      hero.mp = 5000;
      for (let i = 0; i < casts; i++) cast(state, hero, "dimensionDoor", { x: i % 2 === 0 ? 4 : 10, y: 4 });
      expect(hero.spellUsesToday.dimensionDoor).toBe(casts);
      expect(refused(state, hero, "dimensionDoor", { x: 6, y: 6 })).toBe("rule");
    });

    it(`needs more movement points than it spends (${NAMES[level]})`, () => {
      const state = flatWorld(20, 20);
      const hero = mage(state, { x: 10, y: 10 }, ["dimensionDoor"], "air", level);
      const cost = [300, 300, 300, 200][level];
      // brief: docs/mechanics/adventure-spells.md#tests — refused with movement left ≤ the cost
      hero.mp = cost;
      expect(refused(state, hero, "dimensionDoor", { x: 12, y: 12 })).toBe("resources");
      hero.mp = cost + 1;
      expect(adventureSpellCheck(state, hero.id, "dimensionDoor", { x: 12, y: 12 })).toEqual({ ok: true });
      // Too little mana.
      hero.mana = 10;
      expect(refused(state, hero, "dimensionDoor", { x: 12, y: 12 })).toBe("resources");
    });
  }
});

describe("town portal", () => {
  /** Two own towns (near at (5, 6), far at (15, 16)) and an enemy-free neutral one, the hero at (2, 2). */
  function towns(level: Level) {
    const state = flatWorld(20, 20);
    const hero = mage(state, { x: 2, y: 2 }, ["townPortal"], "earth", level);
    const faction = Object.keys(FACTIONS)[0];
    const near = addTown(state, faction, ["villageHall"], { x: 5, y: 6, owner: 0 });
    const far = addTown(state, faction, ["villageHall"], { x: 15, y: 16, owner: 0 });
    addTown(state, faction, ["villageHall"], { x: 9, y: 4, owner: null });
    return { state, hero, near, far };
  }

  for (const level of [0, 1] as Level[]) {
    it(`goes to the nearest own town with a free entrance (${NAMES[level]})`, () => {
      const { state, hero, near, far } = towns(level);
      // brief: docs/mechanics/adventure-spells.md#tests — the nearest own town with a free entrance; choose: false
      expect(townPortalChoice(state, hero.id)).toEqual({ choose: false, towns: [near.id] });
      cast(state, hero, "townPortal");
      expect({ x: hero.x, y: hero.y }).toEqual({ x: near.x, y: near.y });
      expect(near.visitingHeroId).toBe(hero.id);
      expect(hero.mp).toBe(1200);
      // brief: docs/mechanics/adventure-spells.md#content-tables — mana 16 at none, 12 from basic
      expect(hero.mana).toBe(100 - [16, 12][level]);
      // Another hero at the near entrance: the far one is the nearest free.
      const { state: s2, hero: h2, near: n2, far: f2 } = towns(level);
      n2.visitingHeroId = addHero(s2, { x: n2.x, y: n2.y }).id;
      expect(townPortalChoice(s2, h2.id)).toEqual({ choose: false, towns: [f2.id] });
      expect(refused(s2, h2, "townPortal", null, n2.id)).toBe("rule");
      expect(far.visitingHeroId).toBeNull();
    });
  }

  for (const level of [2, 3] as Level[]) {
    it(`goes to the chosen own town (${NAMES[level]})`, () => {
      const { state, hero, near, far } = towns(level);
      // brief: docs/mechanics/adventure-spells.md#tests — choose: true lists every own town with a free entrance; 300 / 200 points
      expect(townPortalChoice(state, hero.id)).toEqual({ choose: true, towns: [near.id, far.id] });
      // The shell must name the town: adventureSpellCheck passes (towns exist), the command refuses.
      expect(adventureSpellCheck(state, hero.id, "townPortal", null)).toEqual({ ok: true });
      const before = JSON.stringify(state);
      expect(castAdventureSpell(state, hero.id, "townPortal", null)).toEqual({ ok: false, reason: "rule" });
      expect(JSON.stringify(state)).toBe(before);
      cast(state, hero, "townPortal", null, far.id);
      expect({ x: hero.x, y: hero.y }).toEqual({ x: far.x, y: far.y });
      expect(far.visitingHeroId).toBe(hero.id);
      expect(hero.mp).toBe(1500 - [300, 300, 300, 200][level]);
    });
  }

  it("is refused without an own town to go to and without the movement points", () => {
    const state = flatWorld(20, 20);
    const hero = mage(state, { x: 2, y: 2 }, ["townPortal"], "earth", 1);
    // brief: docs/mechanics/adventure-spells.md#what-we-adopt — no own town with a free entrance
    expect(townPortalChoice(state, hero.id)).toEqual({ choose: false, towns: [] });
    expect(refused(state, hero, "townPortal")).toBe("rule");
    addTown(state, Object.keys(FACTIONS)[0], ["villageHall"], { x: 8, y: 8, owner: 0 });
    hero.mp = 299;
    expect(refused(state, hero, "townPortal")).toBe("resources");
    hero.mp = 300;
    expect(adventureSpellCheck(state, hero.id, "townPortal", null)).toEqual({ ok: true });
  });
});

describe("every spell", () => {
  it("is refused without a book, unknown, not known, with a stray target, or as a battle spell, leaving the state unchanged", () => {
    const state = flatWorld(12, 12);
    const hero = mage(state, { x: 2, y: 2 }, ["visions", "magicArrow"], "air", 1);
    // brief: docs/mechanics/adventure-spells.md#formula — refusal order: invalid, rule, resources
    expect(refused(state, hero, "noSuchSpell")).toBe("invalid");
    expect(refused(state, hero, "fly")).toBe("rule");
    expect(refused(state, hero, "magicArrow")).toBe("rule");
    expect(refused(state, hero, "visions", { x: 3, y: 3 })).toBe("rule");
    hero.mana = 1;
    expect(refused(state, hero, "visions")).toBe("resources");
    hero.mana = 100;
    delete hero.artifacts.equipped.spellbook;
    expect(refused(state, hero, "visions")).toBe("rule");
  });
});
