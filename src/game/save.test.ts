import { describe, expect, it } from "vitest";
import { SAVE_VERSION } from "./core";
import { createBattle } from "./battle";
import { startNewDay, visitObject } from "./adventure";
import { generateGame } from "./mapgen";
import { newGame } from "./session";
import { addHero, addMonster, addTown, flatWorld, gameOptions, versusMonster } from "./testing";
import type { GameState } from "./core";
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

  it("refuses a version 2 save (roads were yes or no) as incompatible", () => {
    const v2 = { ...generateGame(gameOptions(11)), version: 2 };
    expect(failure(JSON.stringify(v2))?.reason).toBe("version");
  });

  it("refuses a version 3 save (no random state of its own) as incompatible", () => {
    const { rngState: _rngState, cheats: _cheats, ...rest } = generateGame(gameOptions(11));
    const v3 = { ...rest, version: 3 };
    expect(failure(JSON.stringify(v3))?.reason).toBe("version");
  });

  it("refuses a version 4 save (before two-hex creatures) as incompatible", () => {
    const v4 = { ...generateGame(gameOptions(11)), version: 4 };
    expect(failure(JSON.stringify(v4))?.reason).toBe("version");
  });

  it("refuses a version 5 save (before towns could be built) as incompatible", () => {
    const { heroPool: _heroPool, ...rest } = generateGame(gameOptions(11));
    const v5 = { ...rest, version: 5 };
    expect(failure(JSON.stringify(v5))?.reason).toBe("version");
  });

  it("refuses a version 6 save (before spells) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const v6 = { ...state, heroes: state.heroes.map(({ spells: _spells, spellUsesToday: _uses, ...h }) => h), version: 6 };
    expect(failure(JSON.stringify(v6))?.reason).toBe("version");
  });

  it("refuses a version 7 save (before the battle had sides) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const hero = state.heroes[0];
    // A battle of that version in progress: one hero id and one stack id on the battle itself, no sides or phase.
    const battle = { width: 15, height: 11, round: 1, units: [], queue: [], winner: null, rngState: 1, heroId: hero.id, monsterId: 99000, spellObstacles: [] };
    const v7 = { ...state, battle, version: 7 };
    expect(SAVE_VERSION).toBe(13);
    expect(failure(JSON.stringify(v7))?.reason).toBe("version");
  });

  it("refuses a version 8 save (before visitable objects) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    // Such a save has no visitable objects and no pending visit on its heroes.
    const v8 = {
      ...state,
      objects: state.objects.filter((o) => o.kind !== ("visitable" as string)),
      heroes: state.heroes.map(({ pendingVisit: _pending, ...h }) => h),
      version: 8,
    };
    expect(failure(JSON.stringify(v8))?.reason).toBe("version");
  });

  it("refuses a version 9 save (before the session) as incompatible", () => {
    // Such a save has no session, no command count, players without the defeat fields.
    const { session: _session, commandCount: _count, ...state } = generateGame(gameOptions(11));
    const v9 = {
      ...state,
      players: state.players.map(({ eliminated: _eliminated, daysWithoutTown: _days, ...p }) => p),
      version: 9,
    };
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
    expect(copy.session).toEqual({ difficulty: 3, size: "S", phase: "playing", winner: null, turnOrder: [0, 1], challenge: { id: "lastRuler", dayLimit: null, daysHeld: 0, hunts: [] }, outcome: null });
    expect(copy.commandCount).toBe(17);
  });

  it("keeps the density of the map; a save without one opens and counts as the default", () => {
    for (const density of ["veryRare", "veryOften"] as const) {
      const state = generateGame(gameOptions(12, { density }));
      const copy = deserializeGame(serializeGame(state));
      expect(copy).toEqual(state);
      expect(copy.session.density).toBe(density);
    }
    // Before the setting a game named none; its weeks go on with the numbers it had: 16 new stacks on S, 80 at most.
    const old = deserializeGame(serializeGame(generateGame(gameOptions(12))));
    expect("density" in old.session).toBe(false);
    const named = structuredClone(old);
    named.session.density = "normal";
    old.day = named.day = 6;
    expect(startNewDay(old)).toEqual(startNewDay(named));
    expect(old.objects).toEqual(named.objects);
  });

  it("keeps the full state with visitable objects and a pending visit through a save", () => {
    const state = generateGame(gameOptions(11));
    const [hero, other] = state.heroes;
    // A treasure chest's choice waits as the hero's pending visit.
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

  it("keeps the battle sides, phase and unit origin through a save", () => {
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

  it("keeps the hero spells, daily uses and guild spell lists through a save", () => {
    const state = generateGame(gameOptions(11));
    const hero = state.heroes[0];
    hero.spells = ["haste", "bless"];
    hero.spellUsesToday = { dimensionDoor: 1 };
    const town = state.objects.find((o) => o.kind === "town");
    if (town?.kind === "town") town.guild = [["haste", "bless"], []];
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
  });

  it("keeps the town, player and hero-pool fields through a save", () => {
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

  it("keeps Player.tavernRefill through a save", () => {
    const state = generateGame(gameOptions(11));
    // Non-default marks: place 0 refilled after a hire, place 1 a week-start candidate.
    state.players[0].tavernRefill = [true, false];
    state.players[1].tavernRefill = [false, true];
    const copy = deserializeGame(serializeGame(state));
    expect(copy.players[0].tavernRefill).toEqual([true, false]);
    expect(copy.players[1].tavernRefill).toEqual([false, true]);
    expect(copy).toEqual(state);
  });

  it("refuses a version 5 save (before Player.tavern and tavernRefill existed) as incompatible", () => {
    const state = generateGame(gameOptions(11));
    const v5 = {
      ...state,
      players: state.players.map(({ tavern: _tavern, tavernRefill: _refill, ...p }) => p),
      version: 5,
    };
    expect(failure(JSON.stringify(v5))?.reason).toBe("version");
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
    expect(Object.keys(MIGRATIONS)).toEqual(["1", "10", "11", "12"]);
  });

  it("a mine of version 11 gets its guard total by its kind and its nearest town", () => {
    // docs/mechanics/map-generator.md#guards-of-mines: near is up to 10 tiles on S, 20 on M, 30 on L; a rare mine 2500, a gold mine 4500 wherever it is.
    for (const [size, near] of [["S", 10], ["M", 20], ["L", 30]] as const) {
      const state = flatWorld(60, 60);
      state.session.size = size;
      const town = addTown(state, "order", [], { x: 5, y: 5, owner: null });
      const put = (resource: "wood" | "ore" | "gems" | "gold", x: number) => state.objects.push({ id: state.nextId++, kind: "mine", x, y: 5, resource, owner: null });
      put("wood", town.x + near);
      put("ore", town.x + near + 1);
      put("gems", town.x + 3);
      put("gold", town.x + 5);
      const old = { ...(JSON.parse(serializeGame(state)) as object), version: 11 };
      const loaded = deserializeGame(JSON.stringify(old));
      expect(loaded.objects.flatMap((o) => (o.kind === "mine" ? [o.guardTotal] : [])), size).toEqual([900, 2000, 2500, 4500]);
      expect(loaded.objects.filter((o) => o.kind === "monster")).toEqual([]);
    }
  });
});

describe("full state", () => {
  /** A hand-made game: the human (player 0) and two computer players on a flat map, with the pending decisions of a turn in the middle of a battle. */
  function basis(): { state: GameState; human: ReturnType<typeof addHero>; ai: ReturnType<typeof addHero> } {
    const state = flatWorld(16, 16);
    state.players[0].isHuman = true;
    for (const [id, color] of [[1, "red"], [2, "green"]] as const) {
      state.players.push({ ...structuredClone(state.players[0]), id, color, isHuman: false });
    }
    state.session.turnOrder = [0, 1, 2];
    // A computer player's turn, with a human hero attacked in the middle of it.
    state.currentPlayer = 1;
    state.commandCount = 137;
    state.players[2].daysWithoutTown = 3;
    const human = addHero(state, { x: 4, y: 4, owner: 0 });
    const ai = addHero(state, { x: 5, y: 4, owner: 1 });
    // Pending decisions: level-ups (with a skill offer) and a visit choice on the human hero.
    human.levelUps = [{ level: 3, primary: "power", skills: [{ skill: "wisdom", level: 1 }, { skill: "estates", level: 1 }] }, { level: 4, primary: "attack", skills: [] }];
    const chest = { id: state.nextId++, kind: "chest" as const, x: human.x, y: human.y, gold: 1000, exp: 500 };
    state.objects.push(chest);
    human.pendingVisit = { objectId: chest.id, options: 2, declinable: false };
    // A stored neutral reaction for a hero.
    const monster = addMonster(state, { x: 10, y: 10, creature: ai.army[0].creature, count: 12 });
    monster.pendingReaction = { heroId: human.id, day: state.day, reaction: { kind: "joinForGold", cost: 250 } };
    return { state, human, ai };
  }

  /** The battle's units carry spells and the field a spell obstacle; the sides' casting records are set. */
  function decorate(state: GameState): void {
    const b = state.battle!;
    b.units[0].effects = [{ type: "attack", value: 3, mode: "add", duration: { kind: "rounds", rounds: 2 }, source: { kind: "spell", id: "bless" } }];
    b.units[1].effects = [{ type: "speed", value: -2, mode: "add", duration: { kind: "untilEndOfBattle" }, source: { kind: "spell", id: "slow" } }];
    b.spellObstacles.push({ hex: 20, obstacle: "fireWall", side: 0, roundsLeft: 2, spell: "fireWall", damage: 30, revealed: true });
    b.sides[0].spellsCast.push("bless", "slow");
    b.sides[0].castThisRound = true;
    b.sides[1].spellsCast.push("haste");
    b.round = 3;
  }

  it("round-trips a siege battle, spell effects and obstacles, pending decisions and AI players losslessly", () => {
    const { state, human, ai } = basis();
    const town = addTown(state, "order", ["villageHall", "fort", "citadel"], { x: 6, y: 4, owner: 0 });
    town.garrison = [{ creature: human.army[0].creature, count: 7 }];
    // The computer player's hero besieges the human's town, defended by the human hero.
    state.battle = createBattle(state, {
      attacker: { heroId: ai.id },
      defender: { kind: "town", townId: town.id, heroId: human.id, army: structuredClone(town.garrison), fortLevel: 2, defenderBonuses: [] },
    });
    decorate(state);
    expect(state.battle.siege).not.toBeNull();
    expect(state.battle.sides[0].owner).toBe(1);
    expect(state.battle.sides[1].owner).toBe(0);
    expect(state.players.filter((p) => !p.isHuman)).toHaveLength(2);
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
    expect(copy.commandCount).toBe(137);
    expect(copy.currentPlayer).toBe(1);
    expect(copy.battle?.siege).toEqual(state.battle.siege);
    expect(copy.battle?.units[0].effects).toEqual(state.battle.units[0].effects);
    expect(copy.battle?.spellObstacles).toEqual(state.battle.spellObstacles);
    expect(copy.battle?.sides[0].spellsCast).toEqual(["bless", "slow"]);
    expect(copy.heroes[0].levelUps).toEqual(state.heroes[0].levelUps);
    expect(copy.heroes[0].pendingVisit).toEqual(state.heroes[0].pendingVisit);
    const monster = copy.objects.find((o) => o.kind === "monster");
    expect(monster?.kind === "monster" && monster.pendingReaction).toEqual({ heroId: human.id, day: state.day, reaction: { kind: "joinForGold", cost: 250 } });
  });

  it("round-trips a guard battle losslessly", () => {
    const { state, human, ai } = basis();
    const guardId = state.nextId++;
    state.objects.push({ id: guardId, kind: "dwelling", x: 8, y: 8, creature: human.army[0].creature, owner: null, available: 5, guard: [{ creature: human.army[0].creature, count: 9 }] });
    state.battle = createBattle(state, {
      attacker: { heroId: ai.id },
      defender: { kind: "guard", objectId: guardId, army: [{ creature: human.army[0].creature, count: 9 }] },
    });
    decorate(state);
    expect(state.battle.sides[1].guardObjectId).toBe(guardId);
    const copy = deserializeGame(serializeGame(state));
    expect(copy).toEqual(state);
    expect(copy.battle?.sides[1].guardObjectId).toBe(guardId);
    expect(copy.commandCount).toBe(137);
  });
});
