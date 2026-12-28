// The monsters of the map through whole commands: the battle for a guarded mine, by hand and by the computer player, the
// starting hero against the guard at home, and a game saved in the middle of its weeks.
// Oracle: docs/mechanics/map-generator.md#guards-of-mines, docs/mechanics/neutral-creatures.md#new-packs.
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, createWorld, deserializeGame, dispatch, generateGame, nextAiCommand, serializeGame, startNewDay, type GameState, type MineObject, type MonsterObject, type Point } from "../game";
import { addHero, addMonster, addTown, flatWorld, gameOptions } from "./testing";

const FACTION_IDS = Object.keys(FACTIONS);
const far = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const packs = (state: GameState): MonsterObject[] => state.objects.filter((o): o is MonsterObject => o.kind === "monster");

/** Grass 20 × 20 with an ownerless ore pit at (10, 10), a guard of `count` militia west of it and a hero of `army` militia to the east; two players keep a town each. */
function guardedMine(count: number, army: number) {
  const state = flatWorld(20, 20);
  state.players[0].explored.fill(1);
  state.players.push({ ...structuredClone(state.players[0]), id: 1, color: "red" });
  state.session.turnOrder = [0, 1];
  for (const owner of [0, 1]) addTown(state, FACTION_IDS[0], [], { x: 17, y: 3 + owner * 13, owner }).builtToday = true;
  const mine: MineObject = { id: state.nextId++, kind: "mine", x: 10, y: 10, resource: "ore", owner: null, guardTotal: 900 };
  state.objects.push(mine);
  const guard = Object.assign(addMonster(state, { x: 9, y: 10, creature: "militia", count }), { disposition: "savage" as const, neverFlees: true });
  const hero = addHero(state, { x: 12, y: 10, army: [{ creature: "militia", count: army }] });
  Object.assign(hero, { primary: { attack: 0, defense: 0, power: 1, knowledge: 1 }, skills: [], maxMp: 1000, mp: 1000 });
  return { state, mine, guard, hero };
}

describe("a guarded mine", () => {
  it("cannot be taken past its guard, from whatever side; the battle opens it", () => {
    const { state, mine, guard, hero } = guardedMine(1, 500);
    const world = createWorld(state);
    const walk = () => {
      dispatch(world, { type: "planRoute", heroId: hero.id, target: mine });
      const events = [];
      for (let i = 0; i < 5 && hero.path.length > 0; i++) {
        const step = dispatch(world, { type: "moveStep", heroId: hero.id });
        if (!step.ok) break;
        events.push(...step.events);
      }
      return events;
    };
    expect(walk().find((e) => e.type === "encounter")).toMatchObject({ target: { kind: "monster", id: guard.id }, reaction: { kind: "fight" } });
    expect([hero.x, hero.y, mine.owner]).toEqual([11, 10, null]);
    // Asked again without a battle, it is no nearer.
    walk();
    expect(mine.owner).toBeNull();
    expect(dispatch(world, { type: "quickBattle", heroId: hero.id, target: { kind: "monster", id: guard.id } }).ok).toBe(true);
    walk();
    expect(mine.owner).toBe(hero.owner);
  });

  it("a stack that would flee or join from beyond the mine can be answered from where the hero stands", () => {
    const { state, mine, guard, hero } = guardedMine(1, 500);
    const world = createWorld(state);
    Object.assign(hero, { x: 11, y: 10 });
    const answer = (reaction: MonsterObject["pendingReaction"], command: Parameters<typeof dispatch>[1]) => {
      guard.pendingReaction = reaction;
      return dispatch(world, command).ok;
    };
    const offer = { heroId: hero.id, day: state.day, reaction: { kind: "join" as const } };
    expect(answer(offer, { type: "declineJoin", heroId: hero.id, monsterId: guard.id })).toBe(true);
    // Two tiles away without a mine to hold, the hero has met nobody.
    mine.owner = hero.owner;
    expect(answer(offer, { type: "declineJoin", heroId: hero.id, monsterId: guard.id })).toBe(false);
    mine.owner = null;
    expect(answer({ ...offer, reaction: { kind: "flee" } }, { type: "letFlee", heroId: hero.id, monsterId: guard.id })).toBe(true);
    expect(state.objects.some((o) => o.id === guard.id)).toBe(false);
  });

  it("the computer player fights for it when it may, and leaves it alone when it may not", () => {
    for (const [count, goes] of [[6, true], [40, false]] as const) {
      const { state, mine, hero } = guardedMine(count, 20);
      state.players[0].isHuman = false;
      const world = createWorld(state);
      for (let i = 0; i < 30 && mine.owner === null; i++) {
        const cmd = nextAiCommand(world, 0);
        if (!cmd) break;
        expect(dispatch(world, cmd.type === "startBattle" ? { ...cmd, type: "quickBattle" } : cmd)).toMatchObject({ ok: true });
      }
      expect(mine.owner, `guard of ${count}`).toBe(goes ? 0 : null);
      expect(state.heroes.some((h) => h.id === hero.id)).toBe(true);
    }
  });
});

describe("the starting hero against the guard of its home mine", () => {
  it("wins at least 95 % of the battles and loses at most 15 % of its army's value, whatever its faction", { timeout: 120_000 }, () => {
    const tally = Object.fromEntries(FACTION_IDS.map((f) => [f, { battles: 0, won: 0, lost: 0 }]));
    const value = (army: { creature: string; count: number }[]) => army.reduce((sum, s) => sum + CREATURES[s.creature].aiValue * s.count, 0);
    for (let seed = 1; seed <= 110; seed++) {
      const start = generateGame(gameOptions(seed));
      for (const { id, owner } of start.heroes) {
        const town = start.objects.find((o) => o.kind === "town" && o.owner === owner)!;
        for (const mine of start.objects.filter((o): o is MineObject => o.kind === "mine").filter((m) => m.guardTotal === 900 && far(m, town) <= 6)) {
          const guard = packs(start).find((p) => far(p, mine) === 1);
          if (!guard) continue;
          const state = structuredClone(start);
          state.currentPlayer = owner;
          const before = value(state.heroes.find((h) => h.id === id)!.army);
          expect(dispatch(createWorld(state), { type: "quickBattle", heroId: id, target: { kind: "monster", id: guard.id } }).ok).toBe(true);
          const after = state.heroes.find((h) => h.id === id);
          const t = tally[state.players[owner].faction];
          t.battles += 1;
          if (!after) continue;
          t.won += 1;
          t.lost += (before - value(after.army)) / before;
        }
      }
    }
    const figures = Object.entries(tally).map(([faction, t]) => ({ faction, battles: t.battles, wonPercent: (100 * t.won) / t.battles, lostPercent: (100 * t.lost) / t.won }));
    console.info(JSON.stringify(figures));
    for (const f of figures) {
      expect(f.battles, f.faction).toBeGreaterThanOrEqual(200);
      expect(f.wonPercent, f.faction).toBeGreaterThanOrEqual(95);
      expect(f.lostPercent, f.faction).toBeLessThanOrEqual(15);
    }
  });
});

it("a game saved and loaded in the middle of its weeks goes the same way", () => {
  const run = (state: GameState, days: number) => {
    for (let i = 0; i < days; i++) startNewDay(state);
    return state;
  };
  const whole = run(generateGame(gameOptions(3)), 30);
  expect(packs(whole).length).toBeGreaterThan(packs(generateGame(gameOptions(3))).length);
  const half = deserializeGame(serializeGame(run(generateGame(gameOptions(3)), 16)));
  expect(serializeGame(run(half, 14))).toBe(serializeGame(whole));
});
