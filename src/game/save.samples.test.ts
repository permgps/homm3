// Recorded saves of version 10 (testing/saves/v10-*.json) are loaded, upgraded and played on: every new field has
// its default, a battle in progress is fought to its end, a week passes, and the game saves as the present version.
// Those of version 11 (v11-*.json, recorded by testing/recordV11.mjs) are loaded and played on for a day.
// No stack of any of them is lost, and each has the experience of its stage: docs/mechanics/creature-growth-paths.md#edge-cases.
import { describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  CREATURES,
  HEROES,
  SAVE_VERSION,
  breathOf,
  breathsLeft,
  canReadSave,
  challengeProgress,
  chooseAction,
  createWorld,
  deserializeGame,
  dispatch,
  pendingRank,
  runAiTurn,
  serializeGame,
  stackLevel,
  tavernCandidates,
  visitObject,
  type GameState,
  type Hero,
  type VisitableObject,
  type World,
} from "../game";
import { heroPlaces, misplacedHeroes } from "./testing";

const texts = import.meta.glob("./testing/saves/v10-*.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const SAMPLES = Object.entries(texts).map(([path, text]) => ({ name: path.replace(/^.*\/v10-(.*)\.json$/, "$1"), text }));
const sample = (name: string): string => SAMPLES.find((s) => s.name === name)!.text;

type Raw = Record<string, unknown> & { heroPool: { defId: string; saved?: unknown }[]; players: { tavern: (string | null)[] }[]; objects: { id: number; prisonHero?: string }[]; heroes: { defId: string }[] };

/** A stack as an old save holds it: of an army, a garrison or a battle. */
type OldStack = Record<string, unknown> & { creature: string; exp?: number; machine?: string | null; summoned?: boolean; cloneOf?: number };

/**
 * The stack as the present version must hold it: everything as it was but the experience. A creature that was upgraded
 * is of stage I and has 30 to 80, any other at most 30; none is not written.
 */
function settled(stack: OldStack): OldStack {
  const { exp: old = 0, ...rest } = stack;
  if (stack.machine || (stack.summoned && stack.cloneOf === undefined)) return stack;
  const exp = CREATURES[stack.creature].stage === 1 ? Math.min(80, Math.max(30, old)) : Math.min(30, old);
  return exp > 0 ? { ...rest, creature: stack.creature, exp } : (rest as OldStack);
}

interface OldGame {
  heroes: { id: number; army: OldStack[] }[];
  captives?: { hero: { id: number; army: OldStack[] } }[];
  absences?: { hero: { id: number; army: OldStack[] } }[];
  heroPool: { defId: string; saved?: { army: OldStack[] } | null }[];
  objects: { id: number; kind: string; built?: string[]; garrison?: OldStack[]; guards?: OldStack[]; creature?: string; count?: number }[];
  battle: { units: OldStack[] } | null;
}

/** Every stack of the game by its place, in its order there: "hero 5", "captive 5", "town 3", "battle". */
function places(game: OldGame): Record<string, OldStack[]> {
  return Object.fromEntries([
    ...game.heroes.map((h) => [`hero ${h.id}`, h.army]),
    ...(game.captives ?? []).map((c) => [`captive ${c.hero.id}`, c.hero.army]),
    ...(game.absences ?? []).map((a) => [`absent ${a.hero.id}`, a.hero.army]),
    ...game.heroPool.flatMap((e) => (e.saved ? [[`pool ${e.defId}`, e.saved.army]] : [])),
    ...game.objects.flatMap((o) => (o.garrison ? [[`town ${o.id}`, o.garrison]] : [])),
    ["battle", game.battle?.units ?? []],
  ]) as Record<string, OldStack[]>;
}
/** The stacks on the map and the guards, which keep their shape. */
const onMap = (game: OldGame) => game.objects.flatMap((o) => (o.kind === "monster" || o.guards ? [o] : []));

/** Finishes the battle in progress by the battle AI, then makes every waiting choice of a skill or a title. */
function finishPending(world: World): void {
  for (let i = 0; world.state.battle && i < 20_000; i++) {
    expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, world.state.battle) }).ok).toBe(true);
  }
  expect(world.state.battle).toBeNull();
  for (const hero of world.state.heroes) {
    for (let rank = pendingRank(hero); rank || hero.levelUps.length > 0; rank = pendingRank(hero)) {
      if (rank) expect(dispatch(world, { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] }).ok).toBe(true);
      else expect(dispatch(world, { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null }).ok).toBe(true);
    }
  }
}

/** The hero as version 10 recorded it: without the titles, of which it has none. */
function untitled({ ranks, ...hero }: Hero): Omit<Hero, "ranks"> {
  expect(ranks).toEqual([]);
  return hero;
}

describe("the upgrades of old armies", () => {
  it("a save from before the variants keeps every stack, its upgraded ones are what they were, and its basic ones take any variant", () => {
    const raw = JSON.parse(sample("late-game")) as OldGame;
    const world = createWorld(deserializeGame(sample("late-game")));
    const { state } = world;
    expect(state.heroes.map((h) => h.army)).toEqual(raw.heroes.map((h) => h.army.map(settled)));
    expect(state.objects.map((o) => (o.kind === "town" ? o.garrison : null))).toEqual(raw.objects.map((o) => o.garrison?.map(settled) ?? null));

    const town = state.objects.find((o) => o.kind === "town" && o.owner === state.currentPlayer)!;
    if (town.kind !== "town") throw new Error("no town");
    for (const { faction, base, first, second } of [
      { faction: "order", base: "crossbowman", first: "heavyCrossbowman", second: "siegeCrossbowman" },
      { faction: "forest", base: "brownBear", first: "rogueBear", second: "stoneBear" },
    ]) {
      state.players[state.currentPlayer].resources.gold = 100_000;
      Object.assign(town, { faction, garrisonHeroId: null, built: ["villageHall", "fort", "dwelling4", "dwelling4Upgrade1"], garrison: [{ creature: base, count: 6, exp: 30 }, { creature: first, count: 6, exp: 30 }, { creature: base, count: 6, exp: 30 }] });
      const ref = { kind: "garrison" as const, townId: town.id };
      const advance = (slot: number, to: string) => dispatch(world, { type: "advanceStack", townId: town.id, ref, slot, to });
      // What an old save calls upgraded is one of the variants for good: the other one is no stage after it.
      expect(advance(1, second)).toEqual({ ok: false, reason: "rule" });
      expect([advance(0, first).ok, advance(2, second).ok]).toEqual([true, true]);
      expect(town.garrison).toEqual([first, first, second].map((creature) => ({ creature, count: 6, exp: 30 })));
      expect(deserializeGame(serializeGame(state))).toEqual(state);
    }
  });
});

describe("version 10 samples", () => {
  it("there are five: a new game, a late game, a field battle, a siege and a pending level-up", () => {
    expect(SAMPLES.map((s) => s.name).sort()).toEqual(["field-battle", "late-game", "level-up", "new-game", "siege"]);
    for (const s of SAMPLES) expect((JSON.parse(s.text) as { version: number }).version).toBe(10);
  });

  for (const { name, text } of SAMPLES) {
    it(`${name}: loads with the default of every new field, everything else as it was`, () => {
      const state = deserializeGame(text);
      expect(state.version).toBe(SAVE_VERSION);
      expect(state.captives).toEqual([]);
      expect(state.absences).toEqual([]);
      expect(state.bondsMet).toEqual([]);
      expect(state.scenesShown).toEqual([]);
      for (const player of state.players) {
        expect(player.tavernMarks).toEqual([null, null]);
        expect(player.mercyWeek).toBeNull();
        // The board fills at the next week start.
        expect([player.errands, player.errandChain, player.errandChainsDone]).toEqual([[], null, []]);
      }
      const raw = JSON.parse(text) as Raw;
      const { challenge, outcome, ...session } = state.session;
      expect([challenge, outcome]).toEqual([{ id: "lastRuler", dayLimit: null, daysHeld: 0, hunts: [] }, null]);
      const { captives: _captives, absences: _absences, bondsMet: _met, scenesShown: _shown, version: _version, session: _session, players, heroes, heroPool, objects: _objects, ...rest } = state;
      expect("lands" in state).toBe(false);
      const { version: _v, players: rawPlayers, heroes: rawHeroes, heroPool: rawPool, objects: _rawObjects, ...rawRest } = raw;
      // A battle in progress has no relief.
      const { battle, ...world } = rest;
      expect(battle?.relief ?? []).toEqual([]);
      // Nor a banner on either side, though the heroes fight in it.
      const sides = battle && battle.sides.map(({ banner, ...side }) => {
        expect(banner).toBeNull();
        return side;
      });
      const old = JSON.parse(text) as OldGame;
      expect({ ...world, session, battle: battle && { ...battle, relief: undefined, sides } }).toEqual({ ...rawRest, battle: old.battle && { ...old.battle, units: old.battle.units.map(settled) } });
      const settledArmy = <T,>(hero: T): T => ({ ...hero, army: (hero as { army: OldStack[] }).army.map(settled) });
      expect(heroes.map(untitled)).toEqual(rawHeroes.map(settledArmy));
      const saved = heroPool.flatMap((e) => (e.saved ? [untitled(e.saved)] : []));
      expect(saved).toEqual(rawPool.flatMap((e) => (e.saved ? [settledArmy(e.saved)] : [])));
      expect(
        players.map(({ tavernMarks: _marks, mercyWeek: _week, errands: _errands, errandChain: _chain, errandChainsDone: _done, ...player }) => player),
      ).toEqual(rawPlayers);
      expect(misplacedHeroes(state)).toEqual([]);
    });

    if (name === "field-battle" || name === "siege") {
      it(`${name}: the battle goes on without relief and banners`, () => {
        // Rounds, winner and stacks left by the present rules (steps, zones, the distance of a full shot), read off a run.
        const ends = {
          "field-battle": { winner: 0, round: 5, left: ["slinger 44", "cultist 2"] },
          siege: { winner: 1, round: 4, left: ["slinger 1", "shieldbearer 6", "archer 8", "catapult 1"] },
        };
        const world = createWorld(deserializeGame(text));
        const battle = world.state.battle!;
        while (world.state.battle) expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, battle) }).ok).toBe(true);
        expect(battle.relief).toEqual([]);
        expect(battle.sides.map((s) => s.banner)).toEqual([null, null]);
        expect({ winner: battle.winner, round: battle.round, left: battle.units.filter((u) => u.count > 0).map((u) => `${u.creature} ${u.count}`) }).toEqual(ends[name]);
      });
    }

    it(`${name}: has the goal of the last ruler without a limit, whatever the day`, () => {
      const world = createWorld(deserializeGame(text));
      const human = world.state.players.find((p) => p.isHuman)!;
      world.state.day = 200;
      human.resources.gold = 200_000;
      finishPending(world);
      expect(challengeProgress(world.state)).toEqual({ id: "lastRuler", done: 0, goal: world.state.players.length - 1, daysLeft: null, towns: null, targets: [] });
      expect(world.state.session).toMatchObject({ phase: "playing", outcome: null });
    });

    it(`${name}: every stack is one of recruits or, once upgraded, at the first level of its stage, and a won battle writes the first experience`, () => {
      const world = createWorld(deserializeGame(text));
      const { state } = world;
      const stacks = () => [...state.heroes.map((h) => h.army), ...state.heroPool.map((e) => e.saved?.army ?? []), ...state.objects.map((o) => (o.kind === "town" ? o.garrison : []))].flat();
      expect(stacks().length).toBeGreaterThan(0);
      for (const s of [...stacks(), ...(state.battle?.units.filter((u) => !u.machine) ?? [])]) {
        const { stage } = CREATURES[s.creature];
        expect([s.exp, stackLevel(s.exp)], s.creature).toEqual(stage === 1 ? [30, 10] : [undefined, 1]);
        expect("exp" in s || "path" in s).toBe(stage === 1);
      }
      finishPending(world);
      const [hero] = state.heroes;
      hero.army = [{ creature: "militia", count: 500 }];
      const id = state.nextId++;
      state.objects.push({ id, kind: "monster", x: hero.x, y: hero.y, creature: "militia", count: 400, disposition: "hostile", pendingReaction: null });
      expect(dispatch(world, { type: "quickBattle", heroId: hero.id, target: { kind: "monster", id } }).ok).toBe(true);
      expect(hero.army.find((s) => s.creature === "militia")).toMatchObject({ exp: 20 });
      expect(deserializeGame(serializeGame(state))).toEqual(state);
    });

    it(`${name}: plays a week and saves as the present version`, { timeout: 120_000 }, () => {
      let world = createWorld(deserializeGame(text));
      const start = world.state.day;
      finishPending(world);
      let day = start;
      while (world.state.day < start + 7 && world.state.session.phase === "playing") {
        runAiTurn(world, world.state.currentPlayer, { stopAtHumanBattle: false });
        if (world.state.day === day) continue;
        day = world.state.day;
        expect(misplacedHeroes(world.state)).toEqual([]);
        const again = deserializeGame(serializeGame(world.state));
        expect(again).toEqual(world.state);
        world = createWorld(again);
      }
      if (world.state.session.phase === "playing") {
        expect(world.state.day).toBe(start + 7);
        // A week start has passed: every player in the game has its errand board.
        for (const player of world.state.players) expect(player.errands).toHaveLength(player.eliminated ? 0 : 3);
      }
      expect((JSON.parse(serializeGame(world.state)) as { version: number }).version).toBe(SAVE_VERSION);
      expect(SAVE_VERSION).toBe(13);
    });
  }
});

describe("version 11 samples", () => {
  const recorded = import.meta.glob("./testing/saves/v11-*.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  /** A slot's record (`unread-news`) holds the game's text beside the messages not read yet. */
  const games = Object.entries(recorded).map(([path, file]) => {
    const parsed = JSON.parse(file) as { text?: string; unread?: { captivity: { lines: string[] } } };
    return { name: path.replace(/^.*\/v11-(.*)\.json$/, "$1"), text: parsed.text ?? file, unread: parsed.unread };
  });
  /** The two games of the regions mode, which is gone: they are refused, the others load. */
  const GONE = ["lands", "lands-battle"];
  const playable = games.filter((g) => !GONE.includes(g.name));
  const load = (name: string): GameState => deserializeGame(games.find((g) => g.name === name)!.text);
  const upgraded = <T extends { creature: string }>(stacks: T[]) => stacks.filter((s) => CREATURES[s.creature].stage === 1);

  it("there are eight, each of version 11", () => {
    expect(games.map((g) => g.name).sort()).toEqual(["field-battle", "heroes-away", "lands", "lands-battle", "late-game", "new-game", "siege", "unread-news"]);
    for (const g of games) expect((JSON.parse(g.text) as { version: number }).version, g.name).toBe(11);
  });

  it("each holds what it was recorded for", () => {
    const raw = (name: string) => JSON.parse(games.find((g) => g.name === name)!.text) as OldGame;
    const late = raw("late-game");
    const exps = upgraded(late.heroes.flatMap((h) => h.army)).map((s) => s.exp ?? 0);
    expect([exps.some((e) => e > 0 && e < 30), exps.some((e) => e > 80)]).toEqual([true, true]);
    const towns = late.objects.filter((o) => o.kind === "town");
    expect(towns.some((t) => t.garrison!.length > 0) && towns.some((t) => t.built!.some((id) => id.startsWith("upgradedDwelling")))).toBe(true);

    const away = load("heroes-away");
    const saved = away.heroPool.flatMap((e) => (e.saved ? [e.saved.army] : []));
    for (const armies of [away.captives.map((c) => c.hero.army), away.absences.map((a) => a.hero.army), saved]) expect(armies.some((army) => upgraded(army).length > 0)).toBe(true);

    expect(games.find((g) => g.name === "unread-news")!.unread?.captivity.lines.some((line) => line.includes("★"))).toBe(true);

    const field = load("field-battle").battle!;
    expect(field.siege).toBeNull();
    expect(field.units.filter((u) => u.creature === "ancientSerpent")).toHaveLength(1);
    expect(raw("field-battle").battle!.units.some((u) => (u.exp ?? 0) >= 30)).toBe(true);
    expect(load("siege").battle?.siege).toBeTruthy();
  });

  it("a game of the regions mode is refused as incompatible, and no other game keeps its field", () => {
    for (const name of GONE) expect(() => load(name), name).toThrow(expect.objectContaining({ reason: "version" }));
    for (const { name } of playable) expect("lands" in load(name), name).toBe(false);
  });

  it("the upgrades of dwellings are there under their new ids, in every town and in their order", () => {
    let renamed = 0;
    for (const { name, text } of playable) {
      const built = (game: unknown) => (game as { objects: { built?: string[] }[] }).objects.map((o) => o.built ?? null);
      const old = built(JSON.parse(text));
      renamed += old.flatMap((ids) => ids ?? []).filter((id) => /^upgradedDwelling\d$/.test(id)).length;
      expect(built(deserializeGame(text)), name).toEqual(old.map((ids) => ids && ids.map((id) => id.replace(/^upgradedDwelling(\d)$/, "dwelling$1Upgrade1"))));
    }
    expect(renamed).toBeGreaterThan(0);
  });

  /** The recorded field battle: the serpent (unit 5) at (13, 4) is to act, four werewolves (unit 8) stand at (12, 3), in its direction 2. */
  const breathing = () => {
    const world = createWorld(load("field-battle"));
    const battle = world.state.battle!;
    const [serpent, wolves] = [5, 8].map((id) => battle.units.find((u) => u.id === id)!);
    const breathe = () => {
      const done = dispatch(world, { type: "battleAction", action: { type: "breathe", direction: 2 } });
      if (!done.ok) return expect.fail(`the breath is refused: ${done.reason}`);
      return done.events;
    };
    return { world, battle, serpent, wolves, breathe };
  };
  /** The computer plays on until `stop`, or to the end of the battle. */
  const playOn = (world: World, stop: () => boolean = () => false) => {
    for (let i = 0; world.state.battle && !stop() && i < 2_000; i++) expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, world.state.battle) }).ok).toBe(true);
  };

  it("field-battle: every breather has its full supply, and the battle is played to its end", () => {
    const { world, battle, serpent, wolves, breathe } = breathing();
    const breathers = battle.units.filter((u) => breathOf(u.creature));
    // The save says nothing of a supply, which is the full one: two breaths.
    expect(breathers.map((u) => [u.id, u.creature, "breathsLeft" in u, breathsLeft(u)])).toEqual([[5, "ancientSerpent", false, 2]]);
    expect([battle.activeId, wolves.creature, wolves.count]).toEqual([5, "werewolf", 4]);

    // Both are breathed by command, each hits the werewolves and takes one of the supply.
    for (const left of [1, 0]) {
      playOn(world, () => battle.activeId === 5);
      expect(battle.activeId, `the serpent is to act with ${left + 1} left`).toBe(5);
      const health = (wolves.count - 1) * CREATURES.werewolf.hp + wolves.hp;
      const events = breathe();
      const hits = events.flatMap((e) => (e.type === "breathHit" ? [e] : []));
      expect(hits.map((e) => [e.attackerId, e.targetId, e.element, e.immune])).toEqual([[5, 8, "acid", false]]);
      expect(hits[0].damage).toBeGreaterThan(0);
      // The second may kill them all, with more damage than they have health.
      if (left === 1) expect(health - ((wolves.count - 1) * CREATURES.werewolf.hp + wolves.hp)).toBe(hits[0].damage);
      expect([serpent.breathsLeft, breathsLeft(serpent)]).toEqual([left, left]);
    }
    playOn(world);
    expect(world.state.battle).toBeNull();
    expect(battle.winner).not.toBeNull();
    expect(breathsLeft(serpent)).toBe(0);
  });

  it("a battle of version 11 with acid, cold and fire in it is saved and loaded as it is", () => {
    const { world, serpent, wolves, breathe } = breathing();
    // The acid of a real breath; the cold and the fire of other breathers are put beside it.
    breathe();
    wolves.burnt = true;
    wolves.effects.push({ type: "speed", value: -25, mode: "percent", source: { kind: "breath", id: "ice" }, duration: { kind: "untilOwnTurnEnd" } });
    world.state.battle!.spellObstacles.push({ hex: 20, obstacle: "breathFire", side: 0, roundsLeft: 2, element: "fire", unitId: serpent.id, damage: 40, revealed: true });

    const again = createWorld(deserializeGame(serializeGame(world.state)));
    const loaded = again.state.battle!;
    // By what it must hold, field by field, and not only by the likeness of the two.
    const [snake, pack] = [5, 8].map((id) => loaded.units.find((u) => u.id === id)!);
    expect([snake.breathsLeft, pack.burnt]).toEqual([1, true]);
    expect(pack.effects.filter((e) => e.source.kind === "breath")).toEqual([
      { type: "defense", value: -3, mode: "add", source: { kind: "breath", id: "acid" }, duration: { kind: "rounds", rounds: 2 } },
      { type: "speed", value: -25, mode: "percent", source: { kind: "breath", id: "ice" }, duration: { kind: "untilOwnTurnEnd" } },
    ]);
    expect(loaded.spellObstacles).toEqual([{ hex: 20, obstacle: "breathFire", side: 0, roundsLeft: 2, element: "fire", unitId: 5, damage: 40, revealed: true }]);
    expect(again.state).toEqual(world.state);
    // And the loaded battle goes on as the one that was never saved.
    playOn(world);
    playOn(again);
    expect(again.state).toEqual(world.state);
  });

  for (const { name, text } of playable) {
    it(`${name}: loads, plays its battle and a day, saves and loads again`, { timeout: 120_000 }, () => {
      const world = createWorld(deserializeGame(text));
      const { day } = world.state;
      finishPending(world);
      expect(deserializeGame(serializeGame(world.state))).toEqual(world.state);
      for (let turn = 0; world.state.day === day && world.state.session.phase === "playing" && turn < 10; turn++) {
        runAiTurn(world, world.state.currentPlayer, { stopAtHumanBattle: false });
      }
      if (world.state.session.phase === "playing") expect(world.state.day).toBeGreaterThan(day);
      expect(misplacedHeroes(world.state)).toEqual([]);
      expect(deserializeGame(serializeGame(world.state))).toEqual(world.state);
    });
  }
});

describe("the stacks of every sample", () => {
  const all = import.meta.glob("./testing/saves/v1[01]-*.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  // Without the two games of the regions mode, which no longer load.
  const games = Object.entries(all).flatMap(([path, file]) => (path.includes("-lands") ? [] : [{ name: path.replace(/^.*\/(.*)\.json$/, "$1"), text: (JSON.parse(file) as { text?: string }).text ?? file }]));
  const now = (text: string) => JSON.parse(JSON.stringify(deserializeGame(text))) as OldGame;

  it("there are eleven samples, with stacks in every kind of place", () => {
    expect(games).toHaveLength(11);
    const kinds = new Set(games.flatMap(({ text }) => Object.entries(places(JSON.parse(text) as OldGame)).flatMap(([place, stacks]) => (stacks.length > 0 ? [place.split(" ")[0]] : []))));
    expect([...kinds].sort()).toEqual(["absent", "battle", "captive", "hero", "pool", "town"]);
  });

  it.each(games)("$name: every stack is where it was, of the same creature and number, with the experience of its stage", ({ text }) => {
    const old = JSON.parse(text) as OldGame;
    const present = now(text);
    const expected = Object.fromEntries(Object.entries(places(old)).map(([place, stacks]) => [place, stacks.map(settled)]));
    expect(places(present)).toEqual(expected);
    expect(onMap(present).map(({ id, creature, count, guards }) => ({ id, creature, count, guards }))).toEqual(onMap(old).map(({ id, creature, count, guards }) => ({ id, creature, count, guards })));
    // By the limits of the table, whatever the rule of the carrying over is written like.
    for (const stack of Object.values(places(present)).flat()) {
      if (stack.machine || stack.summoned) continue;
      const [least, most] = CREATURES[stack.creature].stage === 1 ? [30, 80] : [0, 30];
      expect(stack.exp ?? 0, stack.creature).toBeGreaterThanOrEqual(least);
      expect(stack.exp ?? 0, stack.creature).toBeLessThanOrEqual(most);
    }
  });

  it("the samples hold experience above the limit of either stage and below the first level of stage I", () => {
    const stacks = games.flatMap(({ text }) => Object.values(places(JSON.parse(text) as OldGame)).flat()).filter((s) => !s.machine);
    const of = (stage: number) => stacks.filter((s) => CREATURES[s.creature].stage === stage).map((s) => s.exp ?? 0);
    expect([of(0).some((exp) => exp > 30), of(1).some((exp) => exp > 80), of(1).some((exp) => exp < 30)]).toEqual([true, true, true]);
  });
});

describe("a map prison whose hero is also elsewhere", () => {
  const order = Object.keys(HEROES);
  const prisonOf = (state: GameState): VisitableObject => state.objects.find((o): o is VisitableObject => o.kind === "visitable" && o.type === "prison")!;
  /** The new-game sample, changed before it is loaded; its prison holds the first unused hero that no tavern offers. */
  const changed = (change: (raw: Raw, prison: { prisonHero?: string }) => void): GameState => {
    const raw = JSON.parse(sample("new-game")) as Raw;
    change(raw, raw.objects.find((o) => o.prisonHero !== undefined)!);
    return deserializeGame(JSON.stringify(raw));
  };
  /** The first in the order of HEROES with an unused entry that no tavern offers. */
  const FIRST_FREE = "orderChaplainCrane";

  it("the recorded one: the hero stays on offer and the prison gets the first unused hero", () => {
    const raw = JSON.parse(sample("level-up")) as Raw;
    expect(raw.players[0].tavern).toContain("orderMarshalVane");
    expect(raw.objects.find((o) => o.prisonHero !== undefined)?.prisonHero).toBe("orderMarshalVane");
    const state = deserializeGame(sample("level-up"));
    expect(prisonOf(state).prisonHero).toBe(FIRST_FREE);
    expect(state.players[0].tavern).toEqual(raw.players[0].tavern);
    expect(state.heroPool.map((e) => (e.saved ? { ...e, saved: untitled(e.saved) } : e))).toEqual(raw.heroPool.filter((e) => e.defId !== FIRST_FREE));
  });

  it("in play or saved in the pool: the other place is not touched, an offered or saved hero is not taken", () => {
    const inPlay = changed((raw, prison) => {
      prison.prisonHero = raw.heroes[0].defId;
    });
    expect(prisonOf(inPlay).prisonHero).toBe(FIRST_FREE);
    expect(inPlay.heroes).toHaveLength(2);
    expect(heroPlaces(inPlay, FIRST_FREE)).toEqual([`prison:${prisonOf(inPlay).id}`]);

    const inPool = changed((raw, prison) => {
      const hero = { ...(raw.heroes[0] as Record<string, unknown>), id: 900, defId: prison.prisonHero };
      raw.heroPool.push({ defId: prison.prisonHero!, saved: hero });
      // The first two unused heroes are taken: one is saved, one is on offer.
      raw.heroPool.find((e) => e.defId === FIRST_FREE)!.saved = { ...hero, id: 901, defId: FIRST_FREE };
      raw.players[0].tavern = ["orderMarshalBrand", null];
      raw.players[1].tavern = ["orderMarshalHolt", null];
    });
    expect(prisonOf(inPool).prisonHero).toBe("orderMarshalCole");
    expect(heroPlaces(inPool, "orderChaplainLark")).toEqual(["pool"]);
    expect(misplacedHeroes(inPool)).toEqual([]);
  });

  it("a prisoner that merely has an unused entry in the pool stays, and the entry leaves the pool", () => {
    const state = changed((raw, prison) => raw.heroPool.push({ defId: prison.prisonHero! }));
    expect(prisonOf(state).prisonHero).toBe("orderChaplainLark");
    expect(heroPlaces(state, "orderChaplainLark")).toEqual([`prison:${prisonOf(state).id}`]);
  });

  it("with no unused hero left the prison holds nobody and a visit has no effect", () => {
    const state = changed((raw, prison) => {
      prison.prisonHero = raw.heroes[0].defId;
      raw.heroPool = [];
    });
    const prison = prisonOf(state);
    expect(prison.prisonHero).toBeUndefined();
    expect("prisonHero" in prison).toBe(false);
    const heroes = state.heroes.length;
    const visitor = state.heroes[0];
    expect(visitObject(state, visitor, prison).map((e) => e.type)).toEqual(["objectVisited"]);
    expect(state.heroes).toHaveLength(heroes);
  });

  it("two such prisons get two different heroes, and no hero of a third prison", () => {
    const state = changed((raw, prison) => {
      const inPlay = raw.heroes.map((h) => h.defId);
      const second = { ...prison, id: 9001, prisonHero: inPlay[1] };
      const third = { ...prison, id: 9002, prisonHero: FIRST_FREE };
      prison.prisonHero = inPlay[0];
      raw.objects.push(second as Raw["objects"][number], third as Raw["objects"][number]);
    });
    const held = state.objects.flatMap((o) => (o.kind === "visitable" && o.prisonHero ? [o.prisonHero] : []));
    expect(held).toEqual(["orderMarshalBrand", "orderMarshalCole", FIRST_FREE]);
    expect(held.map((id) => order.includes(id))).toEqual([true, true, true]);
    expect(misplacedHeroes(state)).toEqual([]);
  });
});

describe("a player already out of the game", () => {
  type RawPlayer = Record<string, unknown> & { id: number; tavern: (string | null)[]; tavernRefill: boolean[]; eliminated: boolean };
  /** The new-game sample as a game of three, whose third player is out of the game with two heroes on offer, one of them saved. */
  function threePlayers(): { raw: Raw; saved: string; offered: string } {
    const raw = JSON.parse(sample("new-game")) as Raw;
    const players = raw.players as unknown as RawPlayer[];
    const taken = new Set([...raw.heroes.map((h) => h.defId), ...players.flatMap((p) => p.tavern), ...raw.objects.map((o) => o.prisonHero)]);
    const [saved, offered] = raw.heroPool.map((e) => e.defId).filter((id) => !taken.has(id));
    players.push({ ...structuredClone(players[1]), id: 2, color: "green", eliminated: true, tavern: [saved, offered], tavernRefill: [false, true] });
    raw.heroPool.find((e) => e.defId === saved)!.saved = { ...structuredClone(raw.heroes[0] as object), id: 900, defId: saved, owner: 2, level: 7 };
    (raw.session as { turnOrder: number[] }).turnOrder = [0, 1, 2];
    return { raw, saved, offered };
  }

  it("its tavern is emptied and its saved heroes are novices of the pool, which the living players' taverns can offer", () => {
    const { raw, saved, offered } = threePlayers();
    const state = deserializeGame(JSON.stringify(raw));
    expect(state.players[2]).toMatchObject({ eliminated: true, tavern: [null, null], tavernRefill: [false, false], tavernMarks: [null, null], errands: [] });
    expect(state.heroPool.filter((e) => e.defId === saved || e.defId === offered)).toEqual(expect.arrayContaining([{ defId: saved }, { defId: offered }]));
    expect(state.heroPool.filter((e) => e.saved !== undefined)).toEqual([]);
    for (const id of [0, 1]) {
      const candidates = tavernCandidates(state, id).map((c) => c.defId);
      expect(candidates).toContain(saved);
      expect(candidates).toContain(offered);
    }
    // The others keep what they had.
    expect(state.players.slice(0, 2).map((p) => p.tavern)).toEqual(raw.players.slice(0, 2).map((p) => p.tavern));
    expect(misplacedHeroes(state)).toEqual([]);
  });

  it("a saved hero of a living player keeps its skills", () => {
    const { raw, saved } = threePlayers();
    (raw.heroPool.find((e) => e.defId === saved)!.saved as { owner: number }).owner = 1;
    (raw.players as unknown as RawPlayer[])[2].tavern = [null, null];
    const state = deserializeGame(JSON.stringify(raw));
    expect(state.heroPool.find((e) => e.defId === saved)?.saved).toMatchObject({ owner: 1, level: 7 });
  });

  it("a prison whose hero was only on offer to it keeps the hero", () => {
    const { raw } = threePlayers();
    const prison = raw.objects.find((o) => o.prisonHero !== undefined)!;
    (raw.players as unknown as RawPlayer[])[2].tavern = [prison.prisonHero!, null];
    const state = deserializeGame(JSON.stringify(raw));
    expect(heroPlaces(state, prison.prisonHero!)).toEqual([`prison:${prison.id}`]);
  });
});

describe("canReadSave", () => {
  it("is true for the present version and for the versions whose migrations reach it", () => {
    expect([13, 12, 11, 10].map(canReadSave)).toEqual([true, true, true, true]);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 10.5, Number.NaN].map(canReadSave)).toEqual(new Array(13).fill(false));
  });
});
