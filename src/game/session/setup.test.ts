// A new game from its setup: difficulty, seats, random choices made before the call, determinism and refusals.
import { describe, expect, it } from "vitest";
import { createRng, pick, PLAYER_COLOR_IDS, type Difficulty, type GameState, type Resources } from "../core";
import { FACTIONS, HEROES } from "../content";
import { generateGame, type PlayerSetup } from "../mapgen";
import { gameOptions } from "../testing";
import { newGame, type GameSetup } from ".";

const [FIRST, SECOND] = Object.keys(FACTIONS);

/** A small two-seat setup: the human of the first faction, a computer of the second. */
function setup(extra: Partial<GameSetup> = {}): GameSetup {
  return {
    size: "S",
    players: [
      { color: "blue", faction: FIRST, isHuman: true },
      { color: "red", faction: SECOND, isHuman: false },
    ],
    difficulty: 1,
    seed: 5,
    cheats: false,
    ...extra,
  };
}

/** gold, wood and ore each, and each rare resource. */
const row = (gold: number, common: number, rare: number): Resources => ({
  gold,
  wood: common,
  ore: common,
  crystal: rare,
  gems: rare,
  sulfur: rare,
  mercury: rare,
});

// brief: docs/mechanics/difficulty.md#content-tables — the human's and a computer's starting resources by level.
const STARTING: Record<Difficulty, { human: Resources; ai: Resources }> = {
  0: { human: row(30000, 30, 15), ai: row(5000, 5, 2) },
  1: { human: row(20000, 20, 10), ai: row(7500, 10, 4) },
  2: { human: row(15000, 15, 7), ai: row(10000, 15, 7) },
  3: { human: row(10000, 10, 4), ai: row(10000, 15, 7) },
  4: { human: row(0, 0, 0), ai: row(10000, 15, 7) },
};

/** The town each player owns (exactly one at the start). */
function ownTowns(state: GameState, playerId: number) {
  return state.objects.filter((o) => o.kind === "town" && o.owner === playerId);
}

describe("newGame", () => {
  it("hands the density of the map on and refuses an unknown one", () => {
    const things = (density?: GameSetup["density"]) => newGame(setup({ density })).objects.filter((o) => o.kind !== "obstacle" && o.kind !== "decor").length;
    expect(things("veryRare")).toBeLessThan(things("rare"));
    expect(things("rare")).toBeLessThan(things());
    expect(things()).toBe(things("normal"));
    expect(things("normal")).toBeLessThan(things("veryOften"));
    expect(newGame(setup({ density: "veryOften" })).session.density).toBe("veryOften");
    for (const bad of ["", "all", "toString"]) expect(() => newGame(setup({ density: bad as GameSetup["density"] })), bad).toThrow(/density/);
  });

  for (const level of [0, 1, 2, 3, 4] as Difficulty[]) {
    it(`difficulty ${level} gives the human and the computer the brief's starting resources`, () => {
      const state = newGame(setup({ difficulty: level }));
      expect(state.players[0].resources).toEqual(STARTING[level].human);
      expect(state.players[1].resources).toEqual(STARTING[level].ai);
      expect(state.session.difficulty).toBe(level);
    });
  }

  for (const count of [2, 3, 4]) {
    it(`${count} players get towns of their chosen factions and colours`, () => {
      const factions = [FIRST, SECOND, SECOND, FIRST];
      const players: PlayerSetup[] = Array.from({ length: count }, (_, i) => ({ color: PLAYER_COLOR_IDS[i], faction: factions[i], isHuman: i === 0 }));
      const state = newGame(setup({ players, size: "M" }));
      expect(state.players.map((p) => p.color)).toEqual(players.map((p) => p.color));
      expect(state.players.map((p) => p.faction)).toEqual(players.map((p) => p.faction));
      for (const p of state.players) {
        const towns = ownTowns(state, p.id);
        expect(towns).toHaveLength(1);
        expect(towns[0]).toMatchObject({ faction: players[p.id].faction });
        expect(state.heroes.filter((h) => h.owner === p.id)).toHaveLength(1);
      }
      expect(state.session).toEqual({ difficulty: 1, size: "M", phase: "playing", winner: null, turnOrder: players.map((_, i) => i), challenge: { id: "lastRuler", dayLimit: null, daysHeld: 0, hunts: [] }, outcome: null });
      expect(state.currentPlayer).toBe(0);
      expect(state.commandCount).toBe(0);
      expect(state.players.every((p) => p.eliminated === false && p.daysWithoutTown === null)).toBe(true);
    });
  }

  it("respects a faction and a hero chosen at random before the call", () => {
    // The shell's role: random choices are resolved before newGame (here by a test RNG).
    const rng = createRng(31);
    const faction = pick(rng, Object.keys(FACTIONS));
    const heroDefId = pick(
      rng,
      Object.keys(HEROES).filter((id) => HEROES[id].faction === faction),
    );
    const other = faction === FIRST ? SECOND : FIRST;
    const state = newGame(
      setup({
        players: [
          { color: "green", faction, isHuman: true, heroDefId },
          { color: "tan", faction: other, isHuman: false },
        ],
      }),
    );
    expect(ownTowns(state, 0)[0]).toMatchObject({ faction });
    expect(state.heroes.find((h) => h.owner === 0)?.defId).toBe(heroDefId);
  });

  it("the same setup gives a byte-identical state", () => {
    const players: PlayerSetup[] = [
      { color: "blue", faction: FIRST, isHuman: true },
      { color: "red", faction: SECOND, isHuman: false },
      { color: "green", faction: FIRST, isHuman: false },
    ];
    expect(JSON.stringify(newGame(setup({ players, seed: 77, difficulty: 3 })))).toBe(JSON.stringify(newGame(setup({ players, seed: 77, difficulty: 3 }))));
  });

  it("throws for a duplicate colour, 1 or 5 players, two humans, an unknown faction and a hero of another faction", () => {
    const base = setup().players;
    const five: PlayerSetup[] = PLAYER_COLOR_IDS.slice(0, 5).map((color, i) => ({ color, faction: FIRST, isHuman: i === 0 }));
    const foreignHero = Object.keys(HEROES).find((id) => HEROES[id].faction === SECOND)!;
    const bad: PlayerSetup[][] = [
      [base[0], { ...base[1], color: "blue" }],
      [base[0]],
      five,
      [base[0], { ...base[1], isHuman: true }],
      [base[0], { ...base[1], faction: "noSuchFaction" }],
      [{ ...base[0], heroDefId: foreignHero }, base[1]],
      [{ ...base[0], heroDefId: "noSuchHero" }, base[1]],
    ];
    for (const players of bad) expect(() => newGame(setup({ players }))).toThrow(Error);
  });

  it("zero humans gives a computer-only game over every seat", () => {
    const players: PlayerSetup[] = [
      { color: "blue", faction: FIRST, isHuman: false },
      { color: "red", faction: SECOND, isHuman: false },
      { color: "green", faction: FIRST, isHuman: false },
    ];
    const state = newGame(setup({ players }));
    expect(state.players.every((p) => !p.isHuman)).toBe(true);
    expect(state.session.turnOrder).toEqual([0, 1, 2]);
    // brief: docs/mechanics/difficulty.md#content-tables — every seat gets the computer row of normal.
    for (const p of state.players) expect(p.resources).toEqual(row(7500, 10, 4));
  });

  it("generateGame applies the same human-count contract", () => {
    const options = gameOptions(3);
    expect(() => generateGame({ ...options, players: options.players.map((p) => ({ ...p, isHuman: true })) })).toThrow(Error);
    expect(generateGame({ ...options, players: options.players.map((p) => ({ ...p, isHuman: false })) }).players.every((p) => !p.isHuman)).toBe(true);
  });

  it("every hero can be the starting hero of a new game", () => {
    const missing: string[] = [];
    for (const heroDefId of Object.keys(HEROES)) {
      const faction = HEROES[heroDefId].faction;
      const other = faction === FIRST ? SECOND : FIRST;
      const state = newGame(
        setup({
          players: [
            { color: "blue", faction, isHuman: true, heroDefId },
            { color: "red", faction: other, isHuman: false },
          ],
        }),
      );
      const hero = state.heroes.find((h) => h.owner === 0);
      if (hero?.defId !== heroDefId) missing.push(heroDefId);
    }
    expect(Object.keys(HEROES).length).toBeGreaterThanOrEqual(16);
    expect(missing).toEqual([]);
  });
});
