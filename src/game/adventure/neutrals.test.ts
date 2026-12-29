// Neutral stacks: reactions to a hero, their resolution, growth and threat.
// Expected numbers are transcribed from the brief, not recomputed.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, MonsterObject, NeutralDisposition, NeutralReaction } from "../core";
import { addHero, addMonster, flatWorld, installStageFaction, stageCreature } from "../testing";
import { createWorld, refreshWorld } from "../world";
import {
  acceptJoin,
  canEngage,
  declineJoin,
  startNewDay,
  letFlee,
  planRoute,
  predictNeutralReaction,
  quickBattle,
  rollNeutralReaction,
  startBattle,
  stepHero,
  threatLevel,
} from ".";

/**
 * A hero with attack 0, defense 0 and no skills (hero factor 1) leading
 * `militia` militia (aiValue 85) at (3, 3), and 10 bandits (aiValue 123,
 * strength 1230, gold cost 95) next to it at (4, 3).
 */
function scene(militia: number, disposition: NeutralDisposition = "aggressive"): { state: GameState; hero: Hero; monster: MonsterObject } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 3, y: 3, army: [{ creature: "militia", count: militia }] });
  hero.primary.attack = 0;
  hero.primary.defense = 0;
  hero.skills = [];
  const monster = addMonster(state, { x: 4, y: 3, creature: "bandit", count: 10 });
  monster.disposition = disposition;
  return { state, hero, monster };
}

/** A prediction as { kind: chance }. */
function chances(list: { reaction: NeutralReaction; chance: number }[]): Record<string, number> {
  return Object.fromEntries(list.map((o) => [o.reaction.kind, o.chance]));
}

function expectChances(got: Record<string, number>, want: Record<string, number>): void {
  expect(Object.keys(got).sort()).toEqual(Object.keys(want).sort());
  for (const [kind, chance] of Object.entries(want)) expect(got[kind], kind).toBeCloseTo(chance, 9);
}

function expectRefused(state: GameState, run: () => { ok: boolean }, reason: string): void {
  const before = JSON.stringify(state);
  expect(run()).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

// brief: docs/mechanics/neutral-creatures.md#tests — no diplomacy, no sympathy.
const REACTION_TABLE: { disposition: NeutralDisposition; militia: number; neverFlees?: boolean; want: Record<string, number> }[] = [
  { disposition: "aggressive", militia: 102, want: { join: 0.1, joinForGold: 0.2, flee: 0.7 } },
  { disposition: "aggressive", militia: 29, want: { join: 0.1, joinForGold: 0.2, fight: 0.7 } },
  { disposition: "aggressive", militia: 10, want: { fight: 1 } },
  { disposition: "aggressive", militia: 5, want: { fight: 1 } },
  { disposition: "aggressive", militia: 4, want: { fight: 1 } },
  { disposition: "hostile", militia: 102, want: { flee: 1 } },
  { disposition: "hostile", militia: 44, want: { flee: 2 / 7, fight: 5 / 7 } },
  { disposition: "friendly", militia: 102, want: { join: 1 / 7, joinForGold: 2 / 7, flee: 4 / 7 } },
  { disposition: "compliant", militia: 4, want: { join: 1 } },
  { disposition: "savage", militia: 102, want: { flee: 1 } },
  { disposition: "savage", militia: 29, want: { fight: 1 } },
  { disposition: "hostile", militia: 102, neverFlees: true, want: { fight: 1 } },
];

describe("neutral reactions", () => {
  it("reaction table", () => {
    for (const row of REACTION_TABLE) {
      const { state, hero, monster } = scene(row.militia, row.disposition);
      if (row.neverFlees) monster.neverFlees = true;
      const got = predictNeutralReaction(state, hero.id, monster.id);
      expectChances(chances(got), row.want);
      expect(got.reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1, 9);
      // brief: docs/mechanics/neutral-creatures.md#tests — 10 bandits × 95 gold.
      const gold = got.find((o) => o.reaction.kind === "joinForGold")?.reaction;
      if (gold?.kind === "joinForGold") expect(gold.cost).toBe(950);
    }
  });

  it("diplomacy", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests — aggressive, 102 militia; basic, advanced, expert.
    const want: Record<number, Record<string, number>> = {
      0: { join: 0.1, joinForGold: 0.2, flee: 0.7 },
      1: { join: 0.2, joinForGold: 0.2, flee: 0.6 },
      2: { join: 0.3, joinForGold: 0.2, flee: 0.5 },
      3: { join: 0.4, joinForGold: 0.2, flee: 0.4 },
    };
    for (const level of [0, 1, 2, 3] as const) {
      const { state, hero, monster } = scene(102);
      if (level > 0) hero.skills = [{ id: "diplomacy", level: level as 1 | 2 | 3 }];
      const got = predictNeutralReaction(state, hero.id, monster.id);
      expectChances(chances(got), want[level]);
      const gold = got.find((o) => o.reaction.kind === "joinForGold")!.reaction;
      expect(gold).toEqual({ kind: "joinForGold", cost: 950 });
    }
  });

  it("sympathy", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests — 60 bandits against 10 bandits.
    const { state, hero, monster } = scene(1);
    hero.army = [{ creature: "bandit", count: 60 }];
    expectChances(chances(predictNeutralReaction(state, hero.id, monster.id)), { join: 0.3, joinForGold: 0.2, flee: 0.5 });
  });

  it("sympathy counts every variant of an upgrade as the stack's own kind", () => {
    for (const [kind, creature] of [["stoneBear", "rogueBear"], ["stoneBear", "brownBear"], ["rogueBear", "stoneBear"]]) {
      const { state, hero, monster } = scene(1);
      // Authority for sixty bears of stage I and the pack.
      hero.level = 20;
      monster.creature = creature;
      hero.army = [{ creature: "militia", count: 10 }];
      const strangers = predictNeutralReaction(state, hero.id, monster.id);
      hero.army = [{ creature: kind, count: 60 }];
      expect(predictNeutralReaction(state, hero.id, monster.id), `${kind} before ${creature}`).not.toEqual(strangers);
      expect(chances(predictNeutralReaction(state, hero.id, monster.id)), `${kind} before ${creature}`).toHaveProperty("join");
    }
  });

  it("a stack of a later stage joins with the least experience of its stage and its path, beside one of another path", () => {
    const remove = installStageFaction();
    try {
      const { state, hero, monster } = scene(1);
      const creature = stageCreature(1, 2, "onslaught");
      const [walked, other] = [[stageCreature(1, 1, "fortitude")], [stageCreature(1, 1, "onslaught")]];
      Object.assign(monster, { creature, count: 10, path: walked, pendingReaction: { heroId: hero.id, day: state.day, reaction: { kind: "join" } } });
      hero.army = [{ creature, count: 10, exp: 150, path: other }, { creature, count: 10, exp: 100, path: walked }];
      expect(acceptJoin(state, hero.id, monster.id, false)).toMatchObject({ ok: true });
      expect(hero.army).toEqual([{ creature, count: 10, exp: 150, path: other }, { creature, count: 20, exp: 90, path: walked }]);
    } finally {
      remove();
    }
  });

  it("join adds creatures", () => {
    // Merge into a stack of the same creature.
    const a = scene(102);
    a.hero.army.push({ creature: "bandit", count: 3 });
    a.monster.pendingReaction = { heroId: a.hero.id, day: a.state.day, reaction: { kind: "join" } };
    const ra = acceptJoin(a.state, a.hero.id, a.monster.id, false);
    expect(ra).toEqual({
      ok: true,
      events: [
        { type: "neutralJoined", heroId: a.hero.id, monsterId: a.monster.id, creature: "bandit", count: 10, cost: 0 },
        { type: "objectsChanged" },
      ],
    });
    expect(a.hero.army).toEqual([
      { creature: "militia", count: 102 },
      { creature: "bandit", count: 13 },
    ]);
    expect(a.state.objects.some((o) => o.id === a.monster.id)).toBe(false);

    // A paid join takes the next empty cell and charges the price.
    const b = scene(102);
    b.state.players[0].resources.gold = 2000;
    b.monster.pendingReaction = { heroId: b.hero.id, day: b.state.day, reaction: { kind: "joinForGold", cost: 950 } };
    const rb = acceptJoin(b.state, b.hero.id, b.monster.id, true);
    expect(rb.ok && rb.events[0]).toEqual({ type: "neutralJoined", heroId: b.hero.id, monsterId: b.monster.id, creature: "bandit", count: 10, cost: 950 });
    expect(b.hero.army).toEqual([
      { creature: "militia", count: 102 },
      { creature: "bandit", count: 10 },
    ]);
    expect(b.state.players[0].resources.gold).toBe(1050);
  });

  it("flee removes the object without a battle", () => {
    const { state, hero, monster } = scene(102, "hostile");
    expect(rollNeutralReaction(state, hero.id, monster.id)).toEqual({ kind: "flee" });
    const army = JSON.stringify(hero.army);
    const r = letFlee(state, hero.id, monster.id);
    expect(r).toEqual({ ok: true, events: [{ type: "neutralFled", heroId: hero.id, monsterId: monster.id }, { type: "objectsChanged" }] });
    expect(state.objects.some((o) => o.id === monster.id)).toBe(false);
    expect(state.battle).toBeNull();
    expect(JSON.stringify(hero.army)).toBe(army);
    expect(hero.exp).toBe(0);
  });

  it("weekly growth", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests — 20 → 22, 5 → 5, noGrowth 20 → 20.
    const state = flatWorld(12, 12);
    const big = addMonster(state, { x: 2, y: 2, creature: "bandit", count: 20 });
    const small = addMonster(state, { x: 6, y: 2, creature: "bandit", count: 5 });
    const fixed = addMonster(state, { x: 9, y: 2, creature: "bandit", count: 20 });
    fixed.noGrowth = true;
    state.day = 5;
    startNewDay(state); // day 6: not a new week
    expect([big.count, small.count, fixed.count]).toEqual([20, 5, 20]);
    startNewDay(state); // day 7: the first day of week 2
    expect([big.count, small.count, fixed.count]).toEqual([22, 5, 20]);
  });

  it("acceptJoin without gold refused", () => {
    const { state, hero, monster } = scene(102);
    state.players[0].resources.gold = 949;
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "joinForGold", cost: 950 } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, true), "resources");
  });

  it("no free slot refused", () => {
    const { state, hero, monster } = scene(102);
    hero.army = ["militia", "archer", "swordsman", "cultist", "sentinel", "marauder", "warden"].map((creature) => ({ creature, count: 20 }));
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, false), "rule");
  });

  it("same hero same day reuses", () => {
    // Walk next to the stack, away and back: the second encounter draws nothing.
    const { state, hero, monster } = scene(102);
    hero.x = 1;
    const world = createWorld(state);
    const goTo = (x: number) => {
      expect(planRoute(world, hero.id, { x, y: 3 })).toBe(true);
      const r = stepHero(world, hero.id);
      refreshWorld(world);
      return r.ok ? r.events.find((e) => e.type === "encounter") : undefined;
    };
    goTo(2);
    const first = goTo(3);
    expect(first?.type === "encounter" && first.target).toEqual({ kind: "monster", id: monster.id });
    const rng = state.rngState;
    const stored = monster.pendingReaction;
    expect(stored?.heroId).toBe(hero.id);
    goTo(2);
    const second = goTo(3);
    expect(second).toEqual(first);
    expect(state.rngState).toBe(rng);
    expect(monster.pendingReaction).toEqual(stored);
  });

  it("another hero or day draws anew", () => {
    const { state, hero, monster } = scene(102);
    const other = addHero(state, { x: 5, y: 3, army: [{ creature: "militia", count: 102 }] });
    other.primary.attack = 0;
    other.primary.defense = 0;
    other.skills = [];
    rollNeutralReaction(state, hero.id, monster.id);
    const afterFirst = state.rngState;

    rollNeutralReaction(state, other.id, monster.id);
    expect(state.rngState).not.toBe(afterFirst);
    expect(monster.pendingReaction?.heroId).toBe(other.id);

    const afterOther = state.rngState;
    state.day += 1;
    rollNeutralReaction(state, other.id, monster.id);
    expect(state.rngState).not.toBe(afterOther);
    expect(monster.pendingReaction?.day).toBe(state.day);
  });

  it("mismatched commands refused", () => {
    const { state, hero, monster } = scene(102);
    const other = addHero(state, { x: 4, y: 4 });
    // Today's reaction for this hero is a flight: no offer to take up or turn down.
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "flee" } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, false), "invalid");
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, true), "invalid");
    expectRefused(state, () => declineJoin(state, hero.id, monster.id), "invalid");
    expectRefused(state, () => letFlee(state, other.id, monster.id), "invalid");
    // A free offer cannot be paid for, and a paid one cannot be taken for free.
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, true), "invalid");
    expectRefused(state, () => letFlee(state, hero.id, monster.id), "invalid");
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "joinForGold", cost: 950 } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, false), "invalid");
    // Another hero, an earlier day, or a hero out of reach.
    expectRefused(state, () => declineJoin(state, other.id, monster.id), "invalid");
    monster.pendingReaction = { heroId: hero.id, day: state.day - 1, reaction: { kind: "join" } };
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, false), "invalid");
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    hero.x = 1;
    expectRefused(state, () => acceptJoin(state, hero.id, monster.id, false), "invalid");
  });

  it("battles and the stored reaction", () => {
    // No stored reaction: the battle runs as before.
    const a = scene(102);
    expect(canEngage(a.state, a.hero.id, a.monster.id)).toBe(true);
    // Today's reaction of another hero blocks it; a stale one does not.
    a.monster.pendingReaction = { heroId: a.hero.id + 100, day: a.state.day, reaction: { kind: "fight" } };
    expect(canEngage(a.state, a.hero.id, a.monster.id)).toBe(false);
    a.monster.pendingReaction = { heroId: a.hero.id + 100, day: a.state.day - 1, reaction: { kind: "fight" } };
    expect(canEngage(a.state, a.hero.id, a.monster.id)).toBe(true);
    // The same hero's reaction allows it, and starting the battle clears it.
    a.monster.pendingReaction = { heroId: a.hero.id, day: a.state.day, reaction: { kind: "flee" } };
    expect(canEngage(a.state, a.hero.id, a.monster.id)).toBe(true);
    startBattle(a.state, a.hero.id, { kind: "monster", id: a.monster.id });
    expect(a.monster.pendingReaction).toBeNull();

    // A stack that survives a lost battle keeps no reaction.
    const b = scene(1);
    b.monster.pendingReaction = { heroId: b.hero.id, day: b.state.day, reaction: { kind: "fight" } };
    quickBattle(b.state, b.hero.id, { kind: "monster", id: b.monster.id });
    const left = b.state.objects.find((o) => o.id === b.monster.id);
    expect(left?.kind === "monster" && left.pendingReaction).toBeNull();
  });

  it("leaving blocks nothing", () => {
    const { state, hero, monster } = scene(102, "hostile");
    hero.x = 1;
    const world = createWorld(state);
    expect(planRoute(world, hero.id, { x: 3, y: 3 })).toBe(true);
    let r = stepHero(world, hero.id);
    refreshWorld(world);
    r = stepHero(world, hero.id);
    refreshWorld(world);
    expect(r.ok && r.events.some((e) => e.type === "encounter")).toBe(true);
    expect(monster.pendingReaction?.reaction).toEqual({ kind: "flee" });
    // The player leaves without a decision: the hero walks away and acts on.
    expect(planRoute(world, hero.id, { x: 1, y: 6 })).toBe(true);
    for (let i = 0; i < 5 && hero.path.length > 0; i++) {
      expect(stepHero(world, hero.id).ok).toBe(true);
      refreshWorld(world);
    }
    expect({ x: hero.x, y: hero.y }).toEqual({ x: 1, y: 6 });
    expect(startNewDay(state).length).toBeGreaterThan(0);
  });

  it("threat bands", () => {
    // brief: docs/mechanics/neutral-creatures.md#tests
    const weak = scene(102);
    weak.monster.count = 1;
    weak.monster.creature = "militia";
    expect(threatLevel(weak.state, weak.hero.id, weak.monster.id)).toBe(0);
    const even = scene(10);
    even.monster.creature = "militia";
    expect(threatLevel(even.state, even.hero.id, even.monster.id)).toBe(3);
    const deadly = scene(1);
    expect(threatLevel(deadly.state, deadly.hero.id, deadly.monster.id)).toBe(5);
  });
});

describe("predict", () => {
  it("prediction pure", () => {
    const { state, hero, monster } = scene(102);
    monster.pendingReaction = { heroId: hero.id + 100, day: state.day, reaction: { kind: "fight" } };
    const before = JSON.stringify(state);
    predictNeutralReaction(state, hero.id, monster.id);
    threatLevel(state, hero.id, monster.id);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("stored comes back", () => {
    const { state, hero, monster } = scene(102);
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "joinForGold", cost: 950 } };
    expect(predictNeutralReaction(state, hero.id, monster.id)).toEqual([{ reaction: { kind: "joinForGold", cost: 950 }, chance: 1 }]);
  });

  it("draws are predicted", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { state, hero, monster } = scene(102);
      state.rngState = seed;
      const predicted = predictNeutralReaction(state, hero.id, monster.id).map((o) => JSON.stringify(o.reaction));
      const drawn = JSON.stringify(rollNeutralReaction(state, hero.id, monster.id));
      expect(predicted).toContain(drawn);
      seen.add(drawn);
    }
    // Over the sample every outcome of the three-way prediction was drawn.
    expect(seen.size).toBe(3);
  });
});
