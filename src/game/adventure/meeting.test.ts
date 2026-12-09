// Hero meeting: two own heroes meet from adjacent tiles, trade stacks and
// artifacts, split stacks, and teach each other spells through Scholar.
// Oracle: docs/mechanics/hero-meeting.md (What we adopt, Edge cases, Tests);
// expected numbers are literals from it, inputs marked `example` are ours.
import { describe, expect, it } from "vitest";
import type { GameState, Hero } from "../core";
import { SPELLS, spellDef } from "../content";
import { moveStack, splitArmyStack, transferArtifact } from "../hero";
import { scholarExchange } from "../magic";
import { addHero, flatWorld } from "../testing";
import { createWorld, refreshWorld, type World } from "../world";
import { canMeet, meetHeroes, planRoute, stepHero } from ".";

/** A 12×12 grass world: hero A at (3, 5) and hero B at (6, 5), both of player 0, 1000 points each. */
function pair(): { world: World; a: Hero; b: Hero } {
  const state = flatWorld(12, 12);
  const a = addHero(state, { x: 3, y: 5, mp: 1000, maxMp: 1000, army: [{ creature: "militia", count: 10 }, { creature: "archer", count: 5 }] });
  const b = addHero(state, { x: 6, y: 5, mp: 1000, maxMp: 1000, army: [{ creature: "swordsman", count: 4 }] });
  return { world: createWorld(state), a, b };
}

/** Walks A's planned route to its end through stepHero; returns every event. */
function walk(world: World, heroId: number): string[] {
  const types: string[] = [];
  const hero = world.state.heroes.find((h) => h.id === heroId)!;
  for (let i = 0; i < 20 && hero.path.length > 0; i++) {
    const r = stepHero(world, heroId);
    if (!r.ok) break;
    types.push(...r.events.map((e) => e.type));
    refreshWorld(world);
  }
  return types;
}

describe("meeting", () => {
  it("a route onto an own hero ends next to it in heroesMet; B does not move", () => {
    const { world, a, b } = pair();
    // brief: docs/mechanics/hero-meeting.md#what-we-adopt — a route may end on an own hero's tile
    expect(planRoute(world, a.id, { x: b.x, y: b.y })).toBe(true);
    const types = walk(world, a.id);
    expect(types.at(-1)).toBe("heroesMet");
    expect({ x: a.x, y: a.y }).toEqual({ x: 5, y: 5 });
    expect({ x: b.x, y: b.y }).toEqual({ x: 6, y: 5 });
    expect(a.path).toEqual([]);
  });

  it("the meeting itself costs 0 points and works with 0 points left", () => {
    const { world, a, b } = pair();
    a.x = 5;
    a.mp = 0; // example
    refreshWorld(world);
    expect(planRoute(world, a.id, { x: b.x, y: b.y })).toBe(true);
    const r = stepHero(world, a.id);
    expect(r.ok && r.events).toEqual([{ type: "heroesMet", heroId: a.id, otherId: b.id }]);
    // brief: docs/mechanics/hero-meeting.md#configts-keys — MEETING_MOVEMENT_COST 0
    expect(a.mp).toBe(0);
  });

  it("is refused when the heroes are not adjacent, of another player or the same hero; state unchanged", () => {
    const { world, a, b } = pair();
    const state = world.state;
    const foe = addHero(state, { x: 4, y: 5, owner: 7 });
    const before = JSON.stringify(state);
    expect(canMeet(state, a.id, b.id)).toBe(false);
    expect(meetHeroes(state, a.id, b.id)).toEqual({ ok: false, reason: "rule" });
    expect(meetHeroes(state, a.id, foe.id)).toEqual({ ok: false, reason: "rule" });
    expect(meetHeroes(state, a.id, a.id)).toEqual({ ok: false, reason: "rule" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("exchange", () => {
  /** A and B next to each other. */
  function met(): { state: GameState; a: Hero; b: Hero } {
    const { world, a, b } = pair();
    b.x = 4;
    expect(meetHeroes(world.state, a.id, b.id).ok).toBe(true);
    return { state: world.state, a, b };
  }

  it("a stack moves to the other hero's empty slot and merges onto the same creature", () => {
    const { state, a, b } = met();
    expect(moveStack(state, { kind: "hero", heroId: a.id }, 1, { kind: "hero", heroId: b.id }, 1).ok).toBe(true);
    expect(a.army).toEqual([{ creature: "militia", count: 10 }]);
    expect(b.army).toEqual([{ creature: "swordsman", count: 4 }, { creature: "archer", count: 5 }]);
    // brief: docs/mechanics/hero-meeting.md#tests — merging adds the counts
    b.army.push({ creature: "militia", count: 3 });
    a.army.push({ creature: "militia", count: 2 });
    expect(moveStack(state, { kind: "hero", heroId: a.id }, 1, { kind: "hero", heroId: b.id }, 2).ok).toBe(true);
    expect(b.army[2]).toEqual({ creature: "militia", count: 5 });
  });

  it("refuses giving away a hero's last stack (state unchanged) but allows swapping it", () => {
    const { state, a, b } = met();
    const before = JSON.stringify(state);
    expect(moveStack(state, { kind: "hero", heroId: b.id }, 0, { kind: "hero", heroId: a.id }, 2)).toEqual({ ok: false, reason: "rule" });
    expect(JSON.stringify(state)).toBe(before);
    expect(moveStack(state, { kind: "hero", heroId: b.id }, 0, { kind: "hero", heroId: a.id }, 0).ok).toBe(true);
    expect(a.army[0]).toEqual({ creature: "swordsman", count: 4 });
    expect(b.army).toEqual([{ creature: "militia", count: 10 }]);
  });

  it("refuses the exchange when the heroes are not adjacent", () => {
    const { world, a, b } = pair();
    a.artifacts.backpack = ["oakCudgel"];
    const before = JSON.stringify(world.state);
    expect(moveStack(world.state, { kind: "hero", heroId: a.id }, 1, { kind: "hero", heroId: b.id }, 1).ok).toBe(false);
    expect(transferArtifact(world.state, a.id, b.id, { backpack: 0 }, { backpack: 0 }).ok).toBe(false);
    expect(JSON.stringify(world.state)).toBe(before);
  });

  it("split creates the requested counts", () => {
    const { state, a } = met();
    // brief: docs/mechanics/hero-meeting.md#tests — a stack of 10 (example) split 3 leaves 7; 10 or 0 refused
    expect(splitArmyStack(state, { kind: "hero", heroId: a.id }, 0, 2, 3).ok).toBe(true);
    expect(a.army).toEqual([{ creature: "militia", count: 7 }, { creature: "archer", count: 5 }, { creature: "militia", count: 3 }]);
    const before = JSON.stringify(state);
    expect(splitArmyStack(state, { kind: "hero", heroId: a.id }, 0, 3, 7).ok).toBe(false);
    expect(splitArmyStack(state, { kind: "hero", heroId: a.id }, 0, 3, 0).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("movement points stay as they were when creatures change hands", () => {
    const { state, a, b } = met();
    a.mp = 900; // example
    b.mp = 700; // example
    expect(moveStack(state, { kind: "hero", heroId: a.id }, 1, { kind: "hero", heroId: b.id }, 1).ok).toBe(true);
    // The stack did change hands (positive control: a move that changes nothing cannot pass this case).
    expect(b.army).toEqual([{ creature: "swordsman", count: 4 }, { creature: "archer", count: 5 }]);
    expect([a.mp, b.mp]).toEqual([900, 700]);
  });

  it("artifacts move to the other hero's backpack and slot; the spell book never moves", () => {
    const { state, a, b } = met();
    a.artifacts.backpack = ["oakCudgel", "apprenticeRing"];
    a.artifacts.equipped.spellbook = "spellbook";
    expect(transferArtifact(state, a.id, b.id, { backpack: 0 }, { backpack: 0 }).ok).toBe(true);
    expect(b.artifacts.backpack).toEqual(["oakCudgel"]);
    expect(transferArtifact(state, a.id, b.id, { backpack: 0 }, { slot: "ring1" }).ok).toBe(true);
    expect(b.artifacts.equipped.ring1).toBe("apprenticeRing");
    const before = JSON.stringify(state);
    expect(transferArtifact(state, a.id, b.id, { slot: "spellbook" }, { backpack: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("a ballista moves to a hero without one; refused when it has one; the catapult never moves", () => {
    const { state, a, b } = met();
    a.artifacts.equipped.ballista = "ballista";
    a.artifacts.equipped.catapult = "catapult";
    // brief: docs/mechanics/hero-meeting.md#tests — war machines
    expect(transferArtifact(state, a.id, b.id, { slot: "ballista" }, { slot: "ballista" }).ok).toBe(true);
    expect([a.artifacts.equipped.ballista, b.artifacts.equipped.ballista]).toEqual([undefined, "ballista"]);
    a.artifacts.equipped.ballista = "ballista";
    const before = JSON.stringify(state);
    expect(transferArtifact(state, a.id, b.id, { slot: "ballista" }, { slot: "ballista" }).ok).toBe(false);
    expect(transferArtifact(state, a.id, b.id, { slot: "catapult" }, { slot: "catapult" }).ok).toBe(false);
    expect(transferArtifact(state, a.id, b.id, { slot: "ballista" }, { backpack: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });
});

/** The first spell id of each level, in SPELLS order (the books of the Scholar cases). */
function spellOfLevel(level: number): string {
  return Object.keys(SPELLS).find((id) => spellDef(id)?.level === level && !spellDef(id)?.tags.includes("noGuild"))!;
}

describe("scholar", () => {
  /** A with `scholar` (0 = none) and spells of levels 1, 3, 4, 5 (example); B with a book, `wisdom` (0 = none) and no spells. */
  function scholars(scholar: number, wisdom: number, book = true): { state: GameState; a: Hero; b: Hero; s: Record<number, string> } {
    const state = flatWorld(8, 8);
    const s = { 1: spellOfLevel(1), 3: spellOfLevel(3), 4: spellOfLevel(4), 5: spellOfLevel(5) };
    const a = addHero(state, { x: 2, y: 2, book: true, spells: [s[1], s[3], s[4], s[5]] });
    const b = addHero(state, { x: 3, y: 2, book, spells: [] });
    a.skills = scholar > 0 ? [{ id: "scholar", level: scholar as 1 | 2 | 3 }, { id: "wisdom", level: 3 }] : [{ id: "wisdom", level: 3 }];
    b.skills = wisdom > 0 ? [{ id: "wisdom", level: wisdom as 1 | 2 | 3 }] : [];
    return { state, a, b, s };
  }

  it("expert Scholar teaches levels 1, 3, 4 to a learner with advanced Wisdom, not 5", () => {
    const { state, b, s } = scholars(3, 2);
    // brief: docs/mechanics/hero-meeting.md#tests — expert scholar 4, advanced wisdom 4
    expect(scholarExchange(state, state.heroes[0].id, b.id)).toEqual([{ type: "spellsLearned", heroId: b.id, spells: [s[1], s[3], s[4]] }]);
    expect(b.spells).toEqual([s[1], s[3], s[4]]);
  });

  it("a learner without Wisdom learns only levels 1 and 2", () => {
    const { state, b, s } = scholars(3, 0);
    // brief: docs/mechanics/hero-meeting.md#edge-cases — without Wisdom only levels 1 and 2
    scholarExchange(state, state.heroes[0].id, b.id);
    expect(b.spells).toEqual([s[1]]);
  });

  it("a learner without a book learns nothing", () => {
    const { state, a, b, s } = scholars(3, 3, false);
    expect(scholarExchange(state, a.id, b.id)).toEqual([]);
    expect(b.spells).toEqual([]);
    // Positive control: the same learner with a book learns the levels expert Scholar passes on.
    b.artifacts.equipped.spellbook = "spellbook";
    // brief: docs/mechanics/hero-meeting.md#tests — expert scholar 4
    expect(scholarExchange(state, a.id, b.id)).toEqual([{ type: "spellsLearned", heroId: b.id, spells: [s[1], s[3], s[4]] }]);
  });

  it("basic Scholar (level 2) does not teach a level-3 spell; advanced (3) does", () => {
    const basic = scholars(1, 3);
    scholarExchange(basic.state, basic.a.id, basic.b.id);
    // brief: docs/mechanics/hero-meeting.md#what-we-adopt — scholarSpellLevel 2, 3, 4
    expect(basic.b.spells).toEqual([basic.s[1]]);
    const advanced = scholars(2, 3);
    scholarExchange(advanced.state, advanced.a.id, advanced.b.id);
    expect(advanced.b.spells).toEqual([advanced.s[1], advanced.s[3]]);
  });

  it("teaches both ways: one skilled hero is enough, and a known spell is not added twice", () => {
    const { state, a, b, s } = scholars(3, 2);
    const own = spellOfLevel(2);
    b.spells = [own, s[1]];
    const events = scholarExchange(state, b.id, a.id);
    expect(events).toEqual([
      { type: "spellsLearned", heroId: a.id, spells: [own] },
      { type: "spellsLearned", heroId: b.id, spells: [s[3], s[4]] },
    ]);
    expect(b.spells).toEqual([own, s[1], s[3], s[4]]);
  });

  it("neither hero with Scholar: no spell moves", () => {
    const { state, a, b, s } = scholars(0, 3);
    const before = JSON.stringify(state);
    expect(scholarExchange(state, a.id, b.id)).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
    // Positive control: basic Scholar on one of the same two heroes passes on level 1 (not 3, 4, 5).
    a.skills.push({ id: "scholar", level: 1 });
    // brief: docs/mechanics/hero-meeting.md#what-we-adopt — scholarSpellLevel 2 at basic
    expect(scholarExchange(state, a.id, b.id)).toEqual([{ type: "spellsLearned", heroId: b.id, spells: [s[1]] }]);
  });

  it("the meeting forwards Scholar's spellsLearned after heroesMet", () => {
    const { state, a, b, s } = scholars(3, 2);
    const r = meetHeroes(state, a.id, b.id);
    expect(r.ok && r.events).toEqual([
      { type: "heroesMet", heroId: a.id, otherId: b.id },
      { type: "spellsLearned", heroId: b.id, spells: [s[1], s[3], s[4]] },
    ]);
  });
});
