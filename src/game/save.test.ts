import { describe, expect, it } from "vitest";
import { SAVE_VERSION } from "./core";
import { createBattle } from "./battle";
import { visitObject } from "./adventure";
import { generateGame } from "./mapgen";
import { newGame } from "./session";
import { gameOptions, versusMonster } from "./testing";
import { MIGRATIONS, SaveFormatError, deserializeGame, serializeGame } from "./save";

/** The error deserializeGame throws for a text, or null when it loads. */
function failure(text: string): SaveFormatError | null {
  try {
    deserializeGame(text);
    return null;
  } catch (e) {
    if (e instanceof SaveFormatError) return e;
    throw e;
  }
}

describe("save format", () => {
  it("round-trips the current version", () => {
    const state = generateGame(gameOptions(11));
    expect(deserializeGame(serializeGame(state))).toEqual(state);
  });

  it("refuses a version 1 save as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const { battle: _battle, ...rest } = state;
    const v1 = {
      ...rest,
      version: 1,
      players: state.players.map(({ color: _color, ...p }) => ({ ...p, name: "Синий лорд", color: 0x3b7bd8, colorName: "Синие" })),
    };
    expect(failure(JSON.stringify(v1))?.reason).toBe("version");
  });

  it("refuses a version 2 save (the shape before stage 0) as incompatible", () => {
    const v2 = { ...generateGame(gameOptions(11)), version: 2 };
    expect(failure(JSON.stringify(v2))?.reason).toBe("version");
  });

  it("refuses a version 3 save (the shape before stage 1) as incompatible", () => {
    const { rngState: _rngState, cheats: _cheats, ...rest } = generateGame(gameOptions(11));
    const v3 = { ...rest, version: 3 };
    expect(failure(JSON.stringify(v3))?.reason).toBe("version");
  });

  it("refuses a version 4 save (the shape before stage 2) as incompatible", () => {
    const v4 = { ...generateGame(gameOptions(11)), version: 4 };
    expect(failure(JSON.stringify(v4))?.reason).toBe("version");
  });

  it("refuses a version 5 save (the shape before stage 3) as incompatible", () => {
    const { heroPool: _heroPool, ...rest } = generateGame(gameOptions(11));
    const v5 = { ...rest, version: 5 };
    expect(failure(JSON.stringify(v5))?.reason).toBe("version");
  });

  it("refuses a version 6 save (the shape before stage 4) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const v6 = { ...state, heroes: state.heroes.map(({ spells: _spells, spellUsesToday: _uses, ...h }) => h), version: 6 };
    expect(failure(JSON.stringify(v6))?.reason).toBe("version");
  });

  it("refuses a version 7 save (the shape before stage 5) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const hero = state.heroes[0];
    // A stage-4 battle in progress: one hero id and one stack id on the battle itself, no sides or phase.
    const battle = { width: 15, height: 11, round: 1, units: [], queue: [], winner: null, rngState: 1, heroId: hero.id, monsterId: 99000, spellObstacles: [] };
    const v7 = { ...state, battle, version: 7 };
    expect(SAVE_VERSION).toBe(10);
    expect(failure(JSON.stringify(v7))?.reason).toBe("version");
  });

  it("refuses a version 8 save (the shape before stage 7) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    // A stage-5 save: no visitable objects and no pending visit on its heroes.
    const v8 = {
      ...state,
      objects: state.objects.filter((o) => o.kind !== ("visitable" as string)),
      heroes: state.heroes.map(({ pendingVisit: _pending, ...h }) => h),
      version: 8,
    };
    expect(failure(JSON.stringify(v8))?.reason).toBe("version");
  });

  it("refuses a version 9 save (SAVE_VERSION − 1, the shape before stage 8) as incompatible", () => {
    // A stage-7 save: no session, no command count, players without the defeat fields.
    const { session: _session, commandCount: _count, ...state } = generateGame(gameOptions(11));
    const v9 = {
      ...state,
      players: state.players.map(({ eliminated: _eliminated, daysWithoutTown: _days, ...p }) => p),
      version: SAVE_VERSION - 1,
    };
    expect(SAVE_VERSION - 1).toBe(9);
    expect(failure(JSON.stringify(v9))?.reason).toBe("version");
  });

  it("round-trips a fresh newGame state with its session and command count", () => {
    const state = newGame({
      size: "S",
      players: gameOptions(12).players,
      difficulty: 3,
      seed: 12,
      cheats: false,
    });
    state.commandCount = 17;
    state.players[1].daysWithoutTown = 2;
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
    expect(copy.session).toEqual({ difficulty: 3, size: "S", phase: "playing", winner: null, turnOrder: [0, 1] });
    expect(copy.commandCount).toBe(17);
  });

  it("keeps the full state with visitable objects and a pending visit through a save", () => {
    const state = generateGame(gameOptions(11));
    const [hero, other] = state.heroes;
    // A treasure chest's choice waits as the hero's pending visit (PD-4).
    const chest = { id: state.nextId++, kind: "chest" as const, x: hero.x, y: hero.y, gold: 1000, exp: 500 };
    state.objects.push(chest);
    visitObject(state, hero, chest);
    expect(hero.pendingVisit).toEqual({ objectId: chest.id, options: 2, declinable: false });
    // A visitable object visited by the other hero, with its stored data.
    const shrine = { id: state.nextId++, kind: "visitable" as const, x: 1, y: 1, type: "spellShrine", visitedBy: [other.id], visitedWeek: 0, ownerPlayer: 0, level: 2 as const, spell: "haste" };
    state.objects.push(shrine);
    other.pendingVisit = { objectId: shrine.id, options: 1, declinable: true };
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
    expect(copy.heroes[0].pendingVisit).toEqual({ objectId: chest.id, options: 2, declinable: false });
  });

  it("keeps the stage-5 battle sides, phase and unit origin through a save", () => {
    const state = generateGame(gameOptions(11));
    const hero = state.heroes[0];
    const m = state.objects.find((o) => o.kind === "monster");
    expect(m).toBeDefined();
    if (!m) return;
    state.battle = createBattle(state, versusMonster(hero.id, m.id));
    state.battle.sides[0].castThisRound = true;
    state.battle.sides[0].spellsCast.push("bless");
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
    expect(copy.battle?.sides[0].heroId).toBe(hero.id);
    expect(copy.battle?.units.find((u) => u.side === 0)?.ownerHeroId).toBe(hero.id);
  });

  it("keeps the stage-4 hero spells, daily uses and guild spell lists through a save", () => {
    const state = generateGame(gameOptions(11));
    const hero = state.heroes[0];
    hero.spells = ["haste", "bless"];
    hero.spellUsesToday = { dimensionDoor: 1 };
    const town = state.objects.find((o) => o.kind === "town");
    if (town?.kind === "town") town.guild = [["haste", "bless"], []];
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
  });

  it("keeps the stage-3 town, player and hero-pool fields through a save", () => {
    const state = generateGame(gameOptions(11));
    const town = state.objects.find((o) => o.kind === "town" && o.owner === 0);
    expect(town?.kind).toBe("town");
    if (town?.kind !== "town") return;
    town.garrison = [{ creature: "militia", count: 4 }];
    town.available[0] = 9;
    town.visitedBy = [1];
    state.players[0].tavern = ["x", null];
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
  });

  it("keeps rngState and cheats through a save", () => {
    for (const cheats of [true, false]) {
      const state = generateGame(gameOptions(11, { cheats }));
      state.rngState = 123456789;
      const copy = deserializeGame(serializeGame(state));
      expect(copy.rngState).toBe(123456789);
      expect(copy.cheats).toBe(cheats);
      expect(copy).toEqual(state);
    }
  });

  it("refuses a save from a newer version", () => {
    expect(failure(JSON.stringify({ ...generateGame(gameOptions(11)), version: SAVE_VERSION + 1 }))?.reason).toBe("version");
  });

  it("refuses text that is not a save", () => {
    expect(failure("{oops")?.reason).toBe("format");
  });

  it("migrations", () => {
    expect(Object.keys(MIGRATIONS)).toEqual(["1"]);
  });
});
