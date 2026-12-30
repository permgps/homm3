// The battle session plays the opening of a player-led battle as the startBattle command returned it: in a siege
// whose round 1 a defender opens, the towers' round-1 volley is animated and logged before the first turn (with one
// «Раунд 1» line), also when that volley ends the battle inside the command (endedSiege).
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, createWorld, dispatch, newGame, type BattleAction, type BattleState, type BattleTactic, type GameEvent, type GameState, type World } from "../../game";
import { t } from "../../i18n";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { useUI } from "../store";
import { BattleSession } from "./session";
import { endedSiege } from "./siegeParts";
import { unitLabel } from "./unitInfo";

const [FIRST, SECOND] = Object.keys(FACTIONS);

/** A scene that records every call in order; every animation ends at once. */
function recordingScene(calls: { name: string; args: unknown[] }[]): BattleScene {
  const fns = new Map<string, (...args: unknown[]) => Promise<void>>();
  return new Proxy({} as BattleScene, {
    get: (_target, name) => {
      if (typeof name !== "string" || name === "then") return undefined;
      if (!fns.has(name))
        fns.set(name, (...args: unknown[]) => {
          calls.push({ name, args });
          return Promise.resolve();
        });
      return fns.get(name);
    },
    set: () => true,
  });
}

type TowerShot = Extract<GameEvent, { type: "towerShot" }>;

/**
 * The human hero besieges a fortified town (fort and citadel: the keep shoots) held by a garrison of the fastest
 * creature, while the hero, without Tactics or war machines, leads `army` (count of one creature): a defender opens round 1.
 */
function siege(seed: number, army: (ids: string[]) => { creature: string; count: number }) {
  const world = createWorld(
    newGame({
      size: "S",
      players: [
        { color: "blue", faction: FIRST, isHuman: true },
        { color: "red", faction: SECOND ?? FIRST, isHuman: false },
      ],
      difficulty: 1,
      seed,
      cheats: true,
    }),
  );
  const state: GameState = world.state;
  const ids = Object.keys(CREATURES).filter((id) => CREATURES[id].speed > 0);
  const fastest = ids.reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));
  const hero = state.heroes.find((h) => state.players.find((p) => p.id === h.owner)?.isHuman)!;
  hero.skills = hero.skills.filter((s) => s.id !== "tactics");
  hero.army = [army(ids.filter((id) => CREATURES[id].speed < CREATURES[fastest].speed))];
  for (const machine of ["ballista", "ammoCart", "firstAidTent"] as const) delete hero.artifacts.equipped[machine];
  const town = state.objects.find((o) => o.kind === "town" && o.owner !== hero.owner)!;
  if (town.kind !== "town") throw new Error("no town");
  town.built = [...new Set([...town.built, "fort", "citadel"])];
  town.visitingHeroId = null;
  town.garrisonHeroId = null;
  town.garrison = [{ creature: fastest, count: 3 }];
  for (const h of state.heroes) if (h.owner !== hero.owner) h.x = h.y = -100;
  const target = { kind: "town" as const, id: town.id };
  // The state before the command, as the controller keeps it for endedSiege.
  const prior = structuredClone(state);
  const start = dispatch(world, { type: "startBattle", heroId: hero.id, target });
  if (!start.ok) throw new Error(String(start.reason));
  return { world, heroId: hero.id, target, prior, events: start.events };
}

/** A session on `b` that plays the AI on both sides through real battle commands, with a recording scene. */
function session(world: World, b: BattleState, calls: { name: string; args: unknown[] }[], tactic: () => BattleTactic = () => "guard"): BattleSession {
  useUI.setState({ game: world.state });
  // No sound device in the test run.
  audio.muted = true;
  const s = new BattleSession(b, recordingScene(calls), {
    act: (action: BattleAction) => {
      const r = dispatch(world, { type: "battleAction", action });
      if (!r.ok) throw new Error(`refused ${JSON.stringify(action)}: ${String(r.reason)}`);
      return r.events;
    },
    setCursor: () => {},
    changed: () => {},
    pace: () => 1000,
    tactic,
  });
  s.auto = true;
  return s;
}

describe("BattleSession opening", () => {
  it("plays the round-1 tower volley that startBattle returned before the first turn (animation and log line), «Раунд 1» once", async () => {
    const slowest = (ids: string[]) => ({ creature: ids.reduce((a, b) => (CREATURES[b].speed < CREATURES[a].speed ? b : a)), count: 40 });
    const { world, heroId, target, prior, events } = siege(27, slowest);
    // The command's own opening: the keep fires before the garrison's first turn, and the battle goes on.
    const volley = events.find((e): e is TowerShot => e.type === "towerShot");
    expect(volley).toBeDefined();
    const b = world.state.battle!;
    expect(b).not.toBeNull();
    expect(endedSiege(prior, heroId, target, events)).toBeNull();
    const unit = b.units.find((u) => u.id === volley!.targetId)!;

    const calls: { name: string; args: unknown[] }[] = [];
    const s = session(world, b, calls);
    await s.run(events);

    const shot = calls.findIndex((c) => c.name === "animateTowerShot");
    const firstTurn = calls.findIndex((c) => c.name === "showTurn");
    expect(shot).toBeGreaterThanOrEqual(0);
    expect(calls[shot].args).toEqual([volley!.tower, volley!.targetId]);
    expect(shot).toBeLessThan(firstTurn);
    const texts = s.log.map((l) => l.text);
    const line = texts.indexOf(t.battle.log.towerShot(unitLabel(unit), volley!.damage, volley!.killed));
    expect(line).toBeGreaterThanOrEqual(0);
    // Round 1's line once, then the volley of that round.
    expect(texts.filter((x) => x === t.battle.round(1))).toHaveLength(1);
    expect(texts.indexOf(t.battle.round(1))).toBeLessThan(line);
  }, 60_000);

  it("a volley that ends the siege inside startBattle is still shown: endedSiege gives the battle, the session plays its volley", async () => {
    const frailest = (ids: string[]) => ({ creature: ids.reduce((a, b) => (CREATURES[b].hp < CREATURES[a].hp ? b : a)), count: 1 });
    const { world, heroId, target, prior, events } = siege(27, frailest);
    // The keep kills the one attacker: the command finished the battle, no battle is left in the state.
    expect(world.state.battle).toBeNull();
    expect(events.map((e) => e.type)).toContain("battleFinished");
    const volley = events.find((e): e is TowerShot => e.type === "towerShot")!;
    expect(volley).toMatchObject({ killed: 1 });

    const ended = endedSiege(prior, heroId, target, events);
    expect(ended).not.toBeNull();
    expect(ended!.winner).toBe(1);
    const unit = ended!.units.find((u) => u.id === volley.targetId)!;
    const calls: { name: string; args: unknown[] }[] = [];
    const s = session(world, ended!, calls);
    // A finished battle plays its opening and no turn; nothing is sent.
    expect(await s.run(events)).toEqual([]);
    expect(calls.filter((c) => c.name === "animateTowerShot").map((c) => c.args)).toEqual([[volley.tower, volley.targetId]]);
    expect(calls.some((c) => c.name === "showTurn")).toBe(false);
    const texts = s.log.map((l) => l.text);
    expect(texts.filter((x) => x === t.battle.round(1))).toHaveLength(1);
    expect(texts.indexOf(t.battle.round(1))).toBeLessThan(texts.indexOf(t.battle.log.towerShot(unitLabel(unit), volley.damage, volley.killed)));
  }, 60_000);
});

describe("the tactic of auto-battle", () => {
  it("is asked before every decision for the player's stacks, and never moves the enemy's", async () => {
    const { world, events } = siege(27, (ids) => ({ creature: ids.reduce((a, b) => (CREATURES[b].speed < CREATURES[a].speed ? b : a)), count: 40 }));
    const b = world.state.battle!;
    let asked = 0;
    const turns: number[] = [];
    const s = session(world, b, [], () => {
      asked++;
      turns.push(b.units.find((u) => u.id === b.activeId)!.side);
      // The player changes it while the battle goes on.
      return asked % 2 ? "guard" : "rush";
    });
    await s.run(events);
    expect(b.winner).not.toBeNull();
    expect(asked).toBeGreaterThan(1);
    expect(new Set(turns)).toEqual(new Set([0]));
  }, 60_000);

  /** A battle on an empty field: the player's archers shoot worse than the enemy's, and nobody of the enemy comes. */
  function lostExchange(): { world: World; b: BattleState } {
    const { world } = siege(27, (ids) => ({ creature: ids[0], count: 40 }));
    const b = world.state.battle!;
    b.siege = null;
    b.obstacles = [];
    b.relief = [];
    for (const side of b.sides) Object.assign(side, { heroId: null, banner: null });
    const [proto] = b.units.filter((u) => u.machine === null);
    const unit = (id: number, side: 0 | 1, creature: string, count: number, x: number, y: number): BattleState["units"][number] => ({
      ...structuredClone(proto), id, side, creature, path: undefined, count, initialCount: count, size: CREATURES[creature].size, hp: CREATURES[creature].hp, shots: CREATURES[creature].shots, x, y, facing: side === 0 ? 1 : 0, effects: [], waited: false, defending: false, summoned: false,
    });
    b.units = [unit(1, 0, "swordsman", 5, 1, 0), unit(2, 0, "archer", 10, 0, 0), unit(3, 1, "archer", 40, 14, 0)];
    Object.assign(b, { phase: "fight", round: 1, activeId: 1, queue: [2, 3], waitQueue: [], winner: null });
    return { world, b };
  }
  /** Runs auto-battle and calls `at` before every action of the player's swordsmen; gives the columns they were in. */
  async function walk(at: (round: number, s: BattleSession) => void, tactic: BattleTactic = "guard"): Promise<{ round: number; x: number }[]> {
    const { world, b } = lostExchange();
    useUI.setState((st) => ({ settings: { ...st.settings, battleTactic: tactic } }));
    const seen: { round: number; x: number }[] = [];
    const s = session(world, b, [], () => {
      const u = b.units[0];
      if (b.activeId === 1 && seen.at(-1)?.round !== b.round) {
        seen.push({ round: b.round, x: u.x });
        at(b.round, s);
      }
      return useUI.getState().settings.battleTactic;
    });
    await s.run([]);
    expect(b.winner).not.toBeNull();
    return seen;
  }
  const settings = (patch: Partial<ReturnType<typeof useUI.getState>["settings"]>) => useUI.setState((st) => ({ settings: { ...st.settings, ...patch } }));
  const column = (seen: { round: number; x: number }[], round: number) => seen.find((s) => s.round === round)!.x;

  it("the end of the guard is remembered from turn to turn", async () => {
    const seen = await walk(() => {});
    expect(column(seen, 2)).toBeLessThanOrEqual(3);
    expect(column(seen, 3)).toBeGreaterThan(3);
    expect(column(seen, 4)).toBeGreaterThan(column(seen, 3));
  });

  it("the same tactic chosen again in the settings begins the guard afresh; a change of anything else does not", async () => {
    const again = await walk((round) => round === 3 && settings({ battleTactic: "guard" }));
    expect(column(again, 4)).toBeLessThan(column(again, 3));
    const pace = await walk((round) => round === 3 && settings({ battlePace: useUI.getState().settings.battlePace === "fast" ? "normal" : "fast" }));
    expect(column(pace, 4)).toBeGreaterThan(column(pace, 3));
  });

  it("changed to all forward and back within one turn it is a tactic chosen anew", async () => {
    const seen = await walk((round) => round === 3 && (settings({ battleTactic: "rush" }), settings({ battleTactic: "guard" })));
    expect(column(seen, 4)).toBeLessThan(column(seen, 3));
  });

  it("from all forward to the guard the stacks turn back at the next decision, and the other way they go", async () => {
    const back = await walk((round) => round === 2 && settings({ battleTactic: "guard" }), "rush");
    expect(column(back, 2)).toBeGreaterThan(3);
    expect(column(back, 3)).toBeLessThan(column(back, 2));
    const out = await walk((round) => round === 1 && settings({ battleTactic: "rush" }));
    expect(column(out, 2)).toBeGreaterThan(3);
  });

  it("auto-battle switched off and on again begins afresh", async () => {
    const seen = await walk((round, s) => round === 3 && (s.command("auto"), s.command("auto")));
    expect(column(seen, 4)).toBeLessThan(column(seen, 3));
  });
});
