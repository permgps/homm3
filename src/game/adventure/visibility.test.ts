// What a player sees: visibleArmy and visibleObjects. Oracle:
// docs/mechanics/adventure-spells.md (What we adopt, Content tables); spell
// power 2 is the brief's `example`. Every query leaves the state unchanged.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, MapObject, Point } from "../core";
import { FACTIONS } from "../content";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { castAdventureSpell, startNewDay, visibleArmy, visibleObjects, type ArmyView } from ".";

type Level = 0 | 1 | 2 | 3;

/** A hero of `owner` with the book, `spells`, spell power 2, `school` magic at `level`, plenty of mana. */
function mage(state: GameState, at: Point, spells: string[], school: string, level: Level, owner = 0): Hero {
  const hero = addHero(state, { x: at.x, y: at.y, owner, book: true, spells });
  hero.skills = level > 0 ? [{ id: `${school}Magic`, level: level as 1 | 2 | 3 }] : [];
  hero.primary = { attack: 0, defense: 0, power: 2, knowledge: 0 };
  hero.artifacts = { equipped: { spellbook: "spellbook" }, locked: [], backpack: [] };
  hero.effects = [];
  hero.mana = 100;
  return hero;
}

/** A 20×20 map of two players (0: forest), both seeing only their top-left corner. */
function twoPlayers(): GameState {
  const state = flatWorld(20, 20);
  state.players[0].faction = "forest";
  state.players.push({ ...state.players[0], id: 1, explored: new Array(400).fill(0), revealed: [] });
  for (const p of state.players) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) p.explored[y * 20 + x] = 1;
  return state;
}

/** Runs a query and checks that it left the state unchanged. */
function pure<T>(state: GameState, query: () => T): T {
  const before = JSON.stringify(state);
  const result = query();
  expect(JSON.stringify(state)).toBe(before);
  return result;
}

const army = (state: GameState, viewer: number, heroId: number): ArmyView => pure(state, () => visibleArmy(state, viewer, { kind: "hero", heroId }));

describe("visibleArmy", () => {
  it("an own hero's army and an undisguised enemy's are exact", () => {
    const state = twoPlayers();
    const hero = mage(state, { x: 2, y: 2 }, [], "air", 0);
    hero.army = [{ creature: "falconer", count: 12 }];
    const exact = [{ creature: "falconer", count: 12, exact: true }];
    expect(army(state, 0, hero.id)).toEqual(exact);
    expect(army(state, 1, hero.id)).toEqual(exact);
    expect(pure(state, () => visibleArmy(state, 1, { kind: "hero", heroId: 999 }))).toEqual([]);
  });

  for (const level of [0, 1, 2, 3] as Level[]) {
    it(`a disguised enemy hero shows the disguise of school level ${level}, exact again after the day`, () => {
      const state = twoPlayers();
      const hero = mage(state, { x: 2, y: 2 }, ["disguise"], "air", level);
      hero.army = [
        { creature: "hornetSwarm", count: 20 },
        { creature: "rogueBear", count: 4 },
      ];
      expect(castAdventureSpell(state, hero.id, "disguise", null).ok).toBe(true);
      // brief: docs/mechanics/adventure-spells.md#what-we-adopt — value 1: the army's strongest, true sizes; 2: sizes 0; 3: the faction's strongest, sizes 0
      const shown = level === 3 ? "eternitySerpent" : "rogueBear";
      const sizes = level >= 2 ? [0, 0] : [20, 4];
      expect(army(state, 1, hero.id)).toEqual(sizes.map((count) => ({ creature: shown, count, exp: level === 3 ? 150 : 30, exact: true })));
      expect(army(state, 0, hero.id)).toEqual([
        { creature: "hornetSwarm", count: 20, exact: true },
        { creature: "rogueBear", count: 4, exact: true },
      ]);
      startNewDay(state);
      expect(army(state, 1, hero.id)).toEqual([
        { creature: "hornetSwarm", count: 20, exact: true },
        { creature: "rogueBear", count: 4, exact: true },
      ]);
    });
  }

  it("a wandering stack is exact only inside the viewer's visions", () => {
    const state = twoPlayers();
    const hero = mage(state, { x: 2, y: 2 }, ["visions"], "earth", 1);
    const near = addMonster(state, { x: 5, y: 5, creature: "bandit", count: 9 });
    const far = addMonster(state, { x: 10, y: 2, creature: "bandit", count: 30 });
    const view = (viewer: number, id: number) => pure(state, () => visibleArmy(state, viewer, { kind: "monster", monsterId: id }));
    expect(view(0, near.id)).toEqual([{ creature: "bandit", count: 9, exact: false }]);
    expect(castAdventureSpell(state, hero.id, "visions", null).ok).toBe(true);
    // brief: docs/mechanics/adventure-spells.md#tests — radius 3 at basic and power 2: a stack 3 tiles away exact, 8 away not
    expect(view(0, near.id)).toEqual([{ creature: "bandit", count: 9, exact: true }]);
    expect(view(0, far.id)).toEqual([{ creature: "bandit", count: 30, exact: false }]);
    // Only for the caster's player.
    expect(view(1, near.id)[0].exact).toBe(false);
    // The reveal follows the hero.
    hero.x = 9;
    expect(view(0, far.id)[0].exact).toBe(true);
    expect(view(0, near.id)[0].exact).toBe(false);
    startNewDay(state);
    expect(view(0, far.id)[0].exact).toBe(false);
    expect(pure(state, () => visibleArmy(state, 0, { kind: "monster", monsterId: 999 }))).toEqual([]);
  });
});

describe("visibleObjects", () => {
  /** A town, a pile and a mine beyond both players' fog, and a pile in the explored corner. */
  function scene() {
    const state = twoPlayers();
    const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall"], { x: 16, y: 16, owner: null });
    const pile: MapObject = { id: state.nextId++, kind: "pile", x: 12, y: 18, resource: "wood", amount: 5 };
    const mine: MapObject = { id: state.nextId++, kind: "mine", x: 18, y: 12, resource: "ore", owner: null };
    const home: MapObject = { id: state.nextId++, kind: "pile", x: 3, y: 3, resource: "ore", amount: 2 };
    state.objects.push(pile, mine, home);
    return { state, town, pile, mine, home };
  }

  it("shows the objects on explored tiles only, without a reveal", () => {
    const { state, home } = scene();
    expect(pure(state, () => visibleObjects(state, 0))).toEqual([home.id]);
    expect(pure(state, () => visibleObjects(state, 1))).toEqual([home.id]);
  });

  it("view air at expert shows towns beyond the fog to the caster's player for the day", () => {
    const { state, town, home } = scene();
    const hero = mage(state, { x: 2, y: 2 }, ["viewAir"], "air", 3);
    expect(castAdventureSpell(state, hero.id, "viewAir", null).ok).toBe(true);
    // brief: docs/mechanics/adventure-spells.md#content-tables — towns → town objects beyond the fog
    expect(pure(state, () => visibleObjects(state, 0))).toEqual([town.id, home.id]);
    expect(pure(state, () => visibleObjects(state, 1))).toEqual([home.id]);
    startNewDay(state);
    expect(pure(state, () => visibleObjects(state, 0))).toEqual([home.id]);
  });

  it("view earth shows piles at basic and mines from advanced, for the day", () => {
    for (const level of [1, 2] as Level[]) {
      const { state, pile, mine, home } = scene();
      const hero = mage(state, { x: 2, y: 2 }, ["viewEarth"], "earth", level);
      expect(castAdventureSpell(state, hero.id, "viewEarth", null).ok).toBe(true);
      // brief: docs/mechanics/adventure-spells.md#content-tables — resources → piles; mines → mines
      const expected = level >= 2 ? [pile.id, mine.id, home.id] : [pile.id, home.id];
      expect(pure(state, () => visibleObjects(state, 0))).toEqual(expected);
      expect(pure(state, () => visibleObjects(state, 1))).toEqual([home.id]);
      startNewDay(state);
      expect(pure(state, () => visibleObjects(state, 0))).toEqual([home.id]);
    }
  });
});
