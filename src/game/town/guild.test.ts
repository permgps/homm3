// The mage guild, stage-3 part: guild levels per faction, one empty spell list
// per built level, and the full mana restore in a guild town.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, TownObject } from "../core";
import { FACTIONS, TOWN_BUILDINGS } from "../content";
import { endTurn, planRoute, stepHero } from "../adventure";
import { maxMana } from "../hero";
import { generateGame } from "../mapgen";
import { addHero, addTown, flatWorld } from "../testing";
import { createWorld } from "../world";
import { build, canBuild } from "./buildings";

const RICH = { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 };

describe("guild levels", () => {
  it("each faction's tree has guild levels exactly 1 … mageGuildMax (order 4, forest 5)", () => {
    // brief: docs/mechanics/mage-guild.md#configts-keys (guild maxima fixed by the user, CL-211, CL-214)
    expect(FACTIONS.order.mageGuildMax).toBe(4);
    expect(FACTIONS.forest.mageGuildMax).toBe(5);
    for (const [faction, def] of Object.entries(FACTIONS)) {
      const levels = Object.values(TOWN_BUILDINGS[faction])
        .flatMap((b) => b.effects)
        .flatMap((e) => (e.kind === "guildLevel" ? [e.level] : []))
        .sort();
      expect(levels, faction).toEqual(Array.from({ length: def.mageGuildMax }, (_, i) => i + 1));
    }
  });

  it("an order town cannot build a fifth level", () => {
    // brief: docs/mechanics/mage-guild.md#tests (an order town has no fifth level)
    const state = flatWorld(12, 12);
    state.players[0].resources = { ...RICH };
    const town = addTown(state, "order", ["villageHall", "mageGuild1", "mageGuild2", "mageGuild3", "mageGuild4"], { x: 5, y: 5, owner: 0 });
    expect(canBuild(state, town.id, "mageGuild5")).toBe("notInFaction");
    const before = JSON.stringify(state);
    expect(build(state, town.id, "mageGuild5")).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("building a guild level gives the town one empty spell list per built level, lower lists kept", () => {
    const state = flatWorld(12, 12);
    state.players[0].resources = { ...RICH };
    const town = addTown(state, "forest", ["villageHall"], { x: 5, y: 5, owner: 0 });
    expect(town.guild).toEqual([]);
    for (let level = 1; level <= 5; level++) {
      town.builtToday = false;
      expect(build(state, town.id, `mageGuild${level}`).ok, `level ${level}`).toBe(true);
      // One list per built level; a list already on a lower shelf stays (spells arrive with stage 4).
      expect(town.guild).toEqual(Array.from({ length: level }, (_, i) => (i === 0 && level > 1 ? ["kept"] : [])));
      if (level === 1) town.guild[0] = ["kept"];
    }
    expect(town.guild[0]).toEqual(["kept"]);
    // Another building leaves the shelves alone.
    town.builtToday = false;
    expect(build(state, town.id, "tavern").ok).toBe(true);
    expect(town.guild).toHaveLength(5);
  });

  it("the generator gives each town one empty list per guild level among its starting buildings", () => {
    for (const seed of [1, 7]) {
      for (const town of generateGame({ seed }).objects) {
        if (town.kind !== "town") continue;
        const levels = town.built.filter((id) => TOWN_BUILDINGS[town.faction][id]?.effects.some((e) => e.kind === "guildLevel")).length;
        expect(town.guild).toEqual(Array.from({ length: levels }, () => []));
      }
    }
  });
});

describe("mana", () => {
  /** An own town at (6, 6) with `built`; a hero of player 0 two tiles below its entrance with `mana`. */
  function scene(built: string[], mana: number): { state: GameState; town: TownObject; hero: Hero } {
    const state = flatWorld(16, 16);
    const town = addTown(state, "order", built, { x: 6, y: 6, owner: 0 });
    const hero = addHero(state, { x: 6, y: 8 });
    hero.mana = mana;
    return { state, town, hero };
  }

  /** Walks the hero onto the town's entrance through the adventure movement step; returns the events. */
  function enter(state: GameState, town: TownObject, hero: Hero) {
    const world = createWorld(state);
    expect(planRoute(world, hero.id, { x: town.x, y: town.y })).toBe(true);
    const events = [];
    for (let i = 0; i < 5 && hero.path.length > 0; i++) {
      const r = stepHero(world, hero.id);
      expect(r.ok).toBe(true);
      if (r.ok) events.push(...r.events);
    }
    expect(hero).toMatchObject({ x: town.x, y: town.y });
    return events;
  }

  /** Steps the hero off the entrance (one tile down). */
  function leave(state: GameState, hero: Hero): void {
    const world = createWorld(state);
    expect(planRoute(world, hero.id, { x: hero.x, y: hero.y + 1 })).toBe(true);
    expect(stepHero(world, hero.id).ok).toBe(true);
  }

  it("a hero with 0 mana and a hero with part of it end at the maximum on entering a guild town, one event each", () => {
    // fixed by the user (CL-112): mana restored in full on a visit; brief: docs/mechanics/mage-guild.md#what-we-adopt
    for (const start of [0, 3]) {
      const { state, town, hero } = scene(["villageHall", "mageGuild1"], start);
      const max = maxMana(state, hero);
      expect(max).toBeGreaterThan(start);
      const restored = enter(state, town, hero).filter((e) => e.type === "manaRestored");
      expect(hero.mana).toBe(max);
      expect(restored).toEqual([{ type: "manaRestored", heroId: hero.id, amount: max - start, full: true }]);
    }
  });

  it("a hero already at the maximum gets no event, and mana above it is kept", () => {
    // brief: docs/mechanics/mage-guild.md#what-we-adopt (the restore never lowers mana above the maximum)
    const full = scene(["villageHall", "mageGuild1"], 0);
    full.hero.mana = maxMana(full.state, full.hero);
    expect(enter(full.state, full.town, full.hero).filter((e) => e.type === "manaRestored")).toEqual([]);
    const above = scene(["villageHall", "mageGuild1"], 0);
    above.hero.mana = maxMana(above.state, above.hero) + 15;
    const kept = above.hero.mana;
    expect(enter(above.state, above.town, above.hero).filter((e) => e.type === "manaRestored")).toEqual([]);
    expect(above.hero.mana).toBe(kept);
  });

  it("a town without a guild restores nothing", () => {
    // brief: docs/mechanics/mage-guild.md#what-we-adopt (a town without a guild restores nothing)
    const { state, town, hero } = scene(["villageHall"], 3);
    expect(enter(state, town, hero).filter((e) => e.type === "manaRestored")).toEqual([]);
    expect(hero.mana).toBe(3);
  });

  it("restores on every visit, with no daily limit", () => {
    // brief: docs/mechanics/mage-guild.md#what-we-adopt (on every visit; no limit per day, our value)
    const { state, town, hero } = scene(["villageHall", "mageGuild1"], 0);
    const max = maxMana(state, hero);
    enter(state, town, hero);
    leave(state, hero);
    hero.mana = 1;
    const again = enter(state, town, hero).filter((e) => e.type === "manaRestored");
    expect(again).toEqual([{ type: "manaRestored", heroId: hero.id, amount: max - 1, full: true }]);
    expect(hero.mana).toBe(max);
  });

  it("restores at day start for the visiting and the garrison hero, not for a hero next to the town", () => {
    // brief: docs/mechanics/mage-guild.md#tests (mana at day start)
    const { state, town, hero } = scene(["villageHall", "mageGuild1"], 0);
    const inside = addHero(state, { x: town.x, y: town.y });
    const visitor = addHero(state, { x: town.x, y: town.y });
    town.garrisonHeroId = inside.id;
    town.visitingHeroId = visitor.id;
    inside.mana = 0;
    visitor.mana = 2;
    hero.mana = 0;
    const events = endTurn(state).filter((e) => e.type === "manaRestored");
    expect(inside.mana).toBe(maxMana(state, inside));
    expect(visitor.mana).toBe(maxMana(state, visitor));
    expect(events.map((e) => e.type === "manaRestored" && e.heroId).sort()).toEqual([inside.id, visitor.id].sort());
    expect(events.every((e) => e.type === "manaRestored" && e.full)).toBe(true);
    // Only the normal daily regeneration (1 point) for the hero outside.
    expect(hero.mana).toBe(1);
  });

  it("restores on capturing a guild town and standing there", () => {
    // brief: docs/mechanics/mage-guild.md#what-we-adopt (capturing it and standing there)
    const { state, town, hero } = scene(["villageHall", "mageGuild1"], 0);
    town.owner = null;
    const restored = enter(state, town, hero).filter((e) => e.type === "manaRestored");
    expect(town.owner).toBe(0);
    expect(restored).toHaveLength(1);
    expect(hero.mana).toBe(maxMana(state, hero));
  });
});
