// The tactic of a battle fought at once is data of its command: it is checked, it moves the human's side alone and leaves
// nothing in the state. Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { describe, expect, it } from "vitest";
import { createWorld, dispatch, type Command, type GameState } from "../game";
import { addHero, addMonster, addRegionHero, flatWorld, openLands, regionTown } from "./testing";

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

describe("the tactic of a quick attack on a region", () => {
  function attack(tactic?: unknown) {
    const state = openLands();
    const from = regionTown(state, 0, 0);
    const target = regionTown(state, 1, 0);
    Object.assign(from, { owner: 0, visitingHeroId: null });
    for (const h of [...state.heroes]) if (h.owner === 0) state.heroes.splice(state.heroes.indexOf(h), 1);
    const hero = addRegionHero(state, from, "visiting", { army: [{ creature: "archer", count: 40 }, { creature: "swordsman", count: 6 }] });
    Object.assign(target, { owner: null, visitingHeroId: null, garrisonHeroId: null, garrison: [{ creature: "swordsman", count: 40 }] });
    state.lands!.phase = "campaign";
    const cmd = { type: "attackRegion", heroId: hero.id, regionId: target.id, quick: true, ...(tactic === undefined ? {} : { tactic }) } as Command;
    const before = JSON.stringify(state);
    const r = dispatch(createWorld(state), cmd);
    return { r, same: JSON.stringify(state) === before };
  }

  it("moves the attacker's stacks, and one that does not exist is refused", () => {
    const plain = attack();
    expect(plain.r).toMatchObject({ ok: true });
    expect(attack("rush")).toEqual(plain);
    expect(attack("guard").r).not.toEqual(plain.r);
    expect(attack("none")).toEqual({ r: { ok: false, reason: "invalid" }, same: true });
  });
});
