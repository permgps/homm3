// The tactic of a battle fought at once is data of its command: it is checked, it moves the human's side alone and leaves
// nothing in the state. Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { describe, expect, it } from "vitest";
import { createWorld, dispatch, type Command, type GameState } from "../game";
import { addHero, addMonster, flatWorld } from "./testing";

/** A hero with shooters and guards beside a pack; with `computer` the hero is a computer player's. */
function meeting(computer = false): { state: GameState; cmd: Extract<Command, { type: "quickBattle" }> } {
  const state = flatWorld(12, 12);
  state.players[0].isHuman = !computer;
  const hero = addHero(state, { x: 5, y: 5, army: [{ creature: "archer", count: 40 }, { creature: "swordsman", count: 6 }, { creature: "warden", count: 6 }] });
  hero.skills = [];
  const pack = addMonster(state, { x: 6, y: 5, creature: "swordsman", count: 45 });
  return { state, cmd: { type: "quickBattle", heroId: hero.id, target: { kind: "monster", id: pack.id } } };
}
const after = (m: ReturnType<typeof meeting>, tactic?: unknown) => {
  const r = dispatch(createWorld(m.state), { ...m.cmd, ...(tactic === undefined ? {} : { tactic }) } as Command);
  return { r, state: JSON.stringify(m.state) };
};

describe("the tactic of a quick battle", () => {
  it("moves the human's stacks; all forward is the battle without a tactic", () => {
    const plain = after(meeting());
    expect(plain.r.ok).toBe(true);
    expect(after(meeting(), "rush")).toEqual(plain);
    expect(after(meeting(), "guard").r).not.toEqual(plain.r);
  });

  it("does not move a computer player's side", () => {
    expect(after(meeting(true), "guard")).toEqual(after(meeting(true)));
  });

  it.each(["", "retreat", 1, null, {}])("a tactic that does not exist is refused before anything changes: %j", (tactic) => {
    const m = meeting();
    const before = JSON.stringify(m.state);
    expect(after(m, tactic)).toEqual({ r: { ok: false, reason: "invalid" }, state: before });
  });
});
