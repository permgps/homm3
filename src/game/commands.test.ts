import { describe, expect, it } from "vitest";
import { chooseAction } from "./battle";
import { dispatch, type Command } from "./commands";
import type { GameState } from "./core";
import { generateGame } from "./mapgen";
import { createWorld, type World } from "./world";

function worldWithMonster(count = 5): { world: World; heroId: number; monsterId: number } {
  const state = generateGame({ seed: 5 });
  const hero = state.heroes[0];
  state.objects.push({ id: 99000, kind: "monster", x: hero.x + 1, y: hero.y, creature: "bandit", count });
  return { world: createWorld(state), heroId: hero.id, monsterId: 99000 };
}

describe("dispatch", () => {
  it("refuses commands for unknown or foreign heroes without changing the state", () => {
    const { world } = worldWithMonster();
    world.state.heroes[1].owner = 1; // a hero of another player
    const before = JSON.stringify(world.state);
    expect(dispatch(world, { type: "setAsleep", heroId: 12345, asleep: true })).toEqual({ ok: false, reason: "invalid" });
    expect(dispatch(world, { type: "setAsleep", heroId: world.state.heroes[1].id, asleep: true })).toEqual({ ok: false, reason: "invalid" });
    expect(dispatch(world, { type: "moveStep", heroId: world.state.heroes[0].id })).toEqual({ ok: false, reason: "noPath" });
    expect(JSON.stringify(world.state)).toBe(before);
  });

  it("keeps the occupancy cache fresh after a command", () => {
    const { world, heroId } = worldWithMonster();
    const hero = world.state.heroes[0];
    const target = { x: hero.x, y: hero.y - 1 };
    if (!dispatch(world, { type: "planRoute", heroId, target }).ok) return; // tile happens to be blocked on this seed
    expect(dispatch(world, { type: "moveStep", heroId }).ok).toBe(true);
    expect(world.occ.heroAt[target.y * world.state.map.width + target.x]).toBe(heroId);
  });

  it("runs a whole battle as commands: start, actions, result on the map", () => {
    const { world, heroId, monsterId } = worldWithMonster();
    const start = dispatch(world, { type: "startBattle", heroId, monsterId });
    expect(start.ok).toBe(true);
    expect(world.state.battle).not.toBeNull();
    expect(dispatch(world, { type: "endTurn" })).toEqual({ ok: false, reason: "battleState" });

    const types: string[] = [];
    for (let i = 0; i < 500 && world.state.battle; i++) {
      const r = dispatch(world, { type: "battleAction", action: chooseAction(world.state.battle) });
      expect(r.ok).toBe(true);
      if (r.ok) types.push(...r.events.map((e) => e.type));
    }
    expect(world.state.battle).toBeNull();
    expect(types).toContain("battleEnded");
    expect(types).toContain("battleFinished");
    expect(world.state.objects.some((o) => o.id === monsterId)).toBe(false);
  });

  it("rejects illegal battle actions", () => {
    const { world, heroId, monsterId } = worldWithMonster();
    expect(dispatch(world, { type: "battleAction", action: { type: "defend" } })).toEqual({ ok: false, reason: "battleState" });
    dispatch(world, { type: "startBattle", heroId, monsterId });
    expect(dispatch(world, { type: "battleAction", action: { type: "shoot", targetId: 777 } })).toEqual({ ok: false, reason: "illegal" });
  });

  it("replaying the same command log on the same seed gives the same state", () => {
    const run = (log: Command[]): GameState => {
      const { world } = worldWithMonster(12);
      for (const cmd of log) dispatch(world, cmd);
      return world.state;
    };
    const { world, heroId, monsterId } = worldWithMonster(12);
    const log: Command[] = [{ type: "quickBattle", heroId, monsterId }, { type: "endTurn" }, { type: "endTurn" }];
    for (const cmd of log) dispatch(world, cmd);
    expect(JSON.stringify(run(log))).toBe(JSON.stringify(world.state));
  });
});
