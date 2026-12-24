// A game of regions lives in GameState alone: the same seed and commands end alike whether they are played straight on or
// with a save and a load after every command, and a save that loses anything is found out.
import { describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import { aiStep, chooseAction, createWorld, deserializeGame, dispatch, hasPendingChoice, newLandsGame, pendingRank, regionMoveRefusal, regionOf, runAiTurn, serializeGame, sideController, type Command, type GameEvent, type GameState, type TownObject, type World } from "../game";
import { landsSetup, misplacedHeroes, openLands, regionTown } from "./testing";

const start = (seed: number): GameState => newLandsGame(landsSetup({ seed, goal: "crownLands", cheats: true }));
const reload = (state: GameState): GameState => deserializeGame(serializeGame(state));

interface Played {
  state: string;
  events: GameEvent[][];
}

/** Plays the log; `between` stands between two commands and returns the state to go on with. Throws at the first refused command. */
function play(state: GameState, log: Command[], between: (state: GameState) => GameState): Played {
  let world: World = createWorld(state);
  const events: GameEvent[][] = [];
  for (const cmd of log) {
    const r = dispatch(world, cmd);
    if (!r.ok) throw new Error(`${JSON.stringify(cmd)} was refused: ${r.reason}`);
    events.push(r.events);
    world = createWorld(between(world.state));
  }
  return { state: JSON.stringify(world.state), events };
}

/** The commands of `turns` turns of both seats, chosen as the game goes: choices made, a building, a hire, creatures, moves there and back, an errand, titles, the campaign. */
function writeLog(state: GameState, turns: number): Command[] {
  const world = createWorld(state);
  const log: Command[] = [];
  const give = (cmd: Command): boolean => {
    const { ok } = dispatch(world, cmd);
    if (ok) log.push(cmd);
    return ok;
  };
  const choose = () => {
    for (const hero of state.heroes.filter((h) => h.owner === state.currentPlayer)) {
      while (hasPendingChoice(state, hero.id)) {
        const rank = pendingRank(hero);
        const done = give(rank ? { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
        if (!done) throw new Error("a choice was refused");
      }
    }
  };
  for (let i = 0; i < turns * 2; i++) {
    const me = state.currentPlayer;
    const towns = () => state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === me);
    const heroes = () => state.heroes.filter((h) => h.owner === me);
    choose();
    for (const town of towns()) {
      for (const building of ["marketplace", "townHall", "mageGuild1", "dwelling2", "blacksmith"]) if (give({ type: "build", townId: town.id, building })) break;
      give({ type: "recruit", townId: town.id, creature: town.faction === "order" ? "slinger" : "hornetSwarm", count: 3, to: "garrison" });
    }
    const [first] = heroes();
    if (first) give({ type: "cheatGrantExperience", heroId: first.id, amount: 1500 });
    choose();
    for (const hero of heroes()) {
      for (const town of towns()) if (regionMoveRefusal(state, hero.id, town.id) === null) give({ type: "moveHeroToRegion", heroId: hero.id, regionId: town.id });
    }
    for (const town of towns()) {
      give({ type: "hireHero", townId: town.id, slot: 0 });
      if (town.visitingHeroId !== null) give({ type: "sendOnErrand", heroId: town.visitingHeroId, townId: town.id, slot: (i % 3) as 0 | 1 | 2 });
      give({ type: "swapTownHeroes", townId: town.id });
    }
    if (i % 3 !== 2) give({ type: "beginCampaign" });
    choose();
    if (!give({ type: "endTurn" })) throw new Error("the end of a turn was refused");
  }
  return log;
}

describe("a game of regions through saves", () => {
  for (const seed of [3, 11]) {
    it(`the twin run: straight on and with a save after every command end alike, with the same events (seed ${seed})`, () => {
      const log = writeLog(start(seed), 8);
      const types = new Set(log.map((c) => c.type));
      for (const type of ["build", "recruit", "hireHero", "sendOnErrand", "chooseRank", "chooseLevelUpSkill", "moveHeroToRegion", "beginCampaign", "endTurn"]) expect(types, type).toContain(type);
      const straight = play(start(seed), log, (state) => state);
      const saved = play(start(seed), log, reload);
      expect(saved.events).toEqual(straight.events);
      expect(saved.state).toBe(straight.state);
      expect(JSON.parse(saved.state)).toMatchObject({ day: 56, lands: { turn: 9, phase: "gathering" } });
    });
  }

  it("a save that loses one field is found out by the twin run", () => {
    const log = writeLog(start(3), 3);
    const straight = play(start(3), log, (state) => state);
    const losing = (drop: (raw: { lands: Record<string, unknown> | null; absences: { returnDay?: number }[] }) => void) => () =>
      play(start(3), log, (state) => {
        const raw = JSON.parse(serializeGame(state));
        drop(raw);
        return deserializeGame(JSON.stringify(raw));
      });
    const same = (played: () => Played): boolean => {
      try {
        const { state, events } = played();
        return state === straight.state && JSON.stringify(events) === JSON.stringify(straight.events);
      } catch {
        // A command refused or a rule that fails without the field.
        return false;
      }
    };
    expect(same(losing(() => {}))).toBe(true);
    for (const field of ["phase", "turn", "regions", "attacked"]) expect(same(losing((raw) => delete raw.lands![field])), field).toBe(false);
    expect(same(losing((raw) => (raw.lands = null))), "lands").toBe(false);
    expect(same(losing((raw) => raw.absences.forEach((a) => delete a.returnDay))), "returnDay").toBe(false);
  });

  /** The commands of `turns` turns: the human arms its hero and attacks, by hand and quick; the computer plays whole turns of its own, and the human's side of its attacks is played too. */
  function writeWarLog(state: GameState, turns: number): { log: Command[]; defended: number } {
    const world = createWorld(state);
    const log: Command[] = [];
    let defended = 0;
    const give = (cmd: Command): boolean => {
      const { ok } = dispatch(world, cmd);
      if (ok) log.push(cmd);
      return ok;
    };
    for (let i = 0; i < turns && state.session.phase === "playing"; i++) {
      for (const hero of state.heroes.filter((h) => h.owner === 0)) {
        for (const o of state.objects) if (o.kind === "town" && o.owner === 0) give({ type: "recruit", townId: o.id, creature: "slinger", count: 5, to: "visiting" });
        while (hasPendingChoice(state, hero.id)) {
          const rank = pendingRank(hero);
          give(rank ? { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
        }
      }
      give({ type: "beginCampaign" });
      for (const hero of state.heroes.filter((h) => h.owner === 0)) {
        const town = state.objects.find((o): o is TownObject => o.kind === "town" && (o.visitingHeroId === hero.id || o.garrisonHeroId === hero.id))!;
        for (const regionId of regionOf(state, town.id)!.neighbours) if (give({ type: "attackRegion", heroId: hero.id, regionId, quick: i % 2 === 1 })) break;
        for (let k = 0; k < 5000 && state.battle; k++) give({ type: "battleAction", action: chooseAction(state, state.battle) });
      }
      for (const hero of state.heroes.filter((h) => h.owner === 0)) {
        while (hasPendingChoice(state, hero.id)) {
          const rank = pendingRank(hero);
          give(rank ? { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
        }
      }
      if (state.session.phase !== "playing" || !give({ type: "endTurn" })) break;
      const { commands } = runAiTurn(world, 1, { stopAtHumanBattle: false });
      log.push(...commands);
      defended += commands.filter((c) => c.type === "battleAction").length;
    }
    return { log, defended };
  }

  for (const seed of [2, 6]) {
    it(`the twin run of a war: attacks by hand and quick, whole turns of the computer and its attacks on the human (seed ${seed})`, { timeout: 60_000 }, () => {
      const war = () => {
        const state = openLands({ seed });
        // Strong enough to attack from the first turn on; the computer is stronger still and stands two regions away.
        state.heroes.find((h) => h.owner === 0)!.army = [{ creature: "paladin", count: 12 }];
        state.heroes.find((h) => h.owner === 1)!.army = [{ creature: "werewolf", count: 90 }];
        return state;
      };
      const { log, defended } = writeWarLog(war(), 5);
      const attacks = log.filter((c) => c.type === "attackRegion");
      expect(new Set(attacks.map((c) => c.type === "attackRegion" && c.quick))).toEqual(new Set([true, false]));
      expect(defended, "the human defended itself by hand").toBeGreaterThan(0);
      const straight = play(war(), log, (state) => state);
      const saved = play(war(), log, reload);
      expect(saved.events).toEqual(straight.events);
      expect(saved.state).toBe(straight.state);
      expect(straight.events.flat().filter((e) => e.type === "regionTaken").length).toBeGreaterThan(3);
    });
  }

  it("a computer's attack on the human saved in the middle of the battle: the battle and the rest of its turn go on alike", () => {
    /** To the end of the computer's turn; `reloadAt`: the battle action before which the game is saved and loaded, -1 for none. */
    const run = (reloadAt: number): { commands: string[]; events: string; state: string; actions: number } => {
      let world = createWorld(openLands());
      world.state.currentPlayer = 1;
      const hero = world.state.heroes.find((h) => h.owner === 1)!;
      hero.army = [{ creature: "werewolf", count: 30 }];
      // The human holds the region beside the computer's; every neutral one is too strong for it.
      for (const o of world.state.objects) if (o.kind === "town" && o.owner === null) o.garrison = [{ creature: "paladin", count: 500 }];
      const mine = regionTown(world.state, 2, 2);
      mine.owner = 0;
      mine.garrison = [{ creature: "paladin", count: 6 }, { creature: "crossbowman", count: 6 }];
      const commands: string[] = [];
      const events: GameEvent[][] = [];
      let actions = 0;
      for (let i = 0; i < 2000; i++) {
        const { state } = world;
        if (state.battle) {
          expect([sideController(state, state.battle, 0), sideController(state, state.battle, 1)]).toEqual(["ai", "human"]);
          if (actions++ === reloadAt) {
            world = createWorld(reload(state));
            expect(world.state.battle).not.toBeNull();
            expect(aiStep(world, 1), "the computer waits for the battle").toBeNull();
          }
          const cmd: Command = { type: "battleAction", action: chooseAction(world.state, world.state.battle!) };
          const r = dispatch(world, cmd);
          if (!r.ok) throw new Error(`${JSON.stringify(cmd)}: ${r.reason}`);
          commands.push(JSON.stringify(cmd));
          events.push(r.events);
          continue;
        }
        const step = aiStep(world, 1)!;
        if (!step.result.ok) throw new Error(JSON.stringify(step));
        commands.push(JSON.stringify(step.command));
        events.push(step.result.events);
        if (step.stop === "endTurn") return { commands, events: JSON.stringify(events), state: JSON.stringify(world.state), actions };
      }
      throw new Error("the turn did not end");
    };
    const straight = run(-1);
    expect(straight.actions).toBeGreaterThan(4);
    expect(straight.commands.filter((c) => c.includes("attackRegion"))).toHaveLength(1);
    for (const at of [0, 1, Math.floor(straight.actions / 2), straight.actions - 1]) expect(run(at), `saved before action ${at}`).toEqual(straight);
  });

  it("two idle players: ten turns through dispatch with a save round trip after each", () => {
    let state = start(7);
    for (let turn = 1; turn <= 10; turn++) {
      expect([state.lands!.turn, state.lands!.phase, state.day, state.currentPlayer]).toEqual([turn, "gathering", 7 * (turn - 1), 0]);
      for (let seat = 0; seat < 2; seat++) {
        const world = createWorld(state);
        expect(dispatch(world, { type: "endTurn" })).toMatchObject({ ok: true });
        state = reload(world.state);
        expect(JSON.stringify(state)).toBe(JSON.stringify(world.state));
      }
      expect(misplacedHeroes(state)).toEqual([]);
      expect(state.session.phase).toBe("playing");
    }
  });
});
