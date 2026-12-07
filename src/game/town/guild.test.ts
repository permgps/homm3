// The mage guild: guild levels per faction, one rolled spell list per built
// level (stage 4), learning the guild's spells, and the full mana restore in a
// guild town.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, TownObject } from "../core";
import { FACTION_SPELL_WEIGHTS, FACTIONS, SPELLS, TOWN_BUILDINGS, type SpellId } from "../content";
import { startNewDay, planRoute, stepHero } from "../adventure";
import { maxMana } from "../hero";
import { hasSpellBook, learnGuildSpells } from "../magic";
import { generateGame } from "../mapgen";
import { addHero, addTown, flatWorld, gameOptions } from "../testing";
import { createWorld } from "../world";
import { build, canBuild } from "./buildings";
import { buySpellBook, rollGuildLevel } from "./guild";

/** The level of a spell id. */
const levelOf = (id: string): number => SPELLS[id as SpellId].level;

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

  it("building a guild level gives the town one rolled spell list per built level, lower lists kept", () => {
    const state = flatWorld(12, 12);
    state.players[0].resources = { ...RICH };
    const town = addTown(state, "forest", ["villageHall"], { x: 5, y: 5, owner: 0 });
    expect(town.guild).toEqual([]);
    for (let level = 1; level <= 5; level++) {
      town.builtToday = false;
      const lower = JSON.stringify(town.guild);
      const r = build(state, town.id, `mageGuild${level}`);
      expect(r.ok, `level ${level}`).toBe(true);
      // One list per built level, rolled at once; the lower shelves stay as they were.
      expect(town.guild, `level ${level}`).toHaveLength(level);
      expect(JSON.stringify(town.guild.slice(0, level - 1))).toBe(lower);
      expect(town.guild[level - 1].length, `level ${level}`).toBeGreaterThan(0);
      if (r.ok) expect(r.events).toContainEqual({ type: "guildSpellsRolled", townId: town.id, level, spells: town.guild[level - 1] });
    }
    // Another building leaves the shelves alone.
    const shelves = JSON.stringify(town.guild);
    town.builtToday = false;
    expect(build(state, town.id, "tavern").ok).toBe(true);
    expect(JSON.stringify(town.guild)).toBe(shelves);
  });

  it("the generator rolls one list per guild level among each town's starting buildings", () => {
    for (const seed of [1, 7]) {
      for (const town of generateGame(gameOptions(seed)).objects) {
        if (town.kind !== "town") continue;
        const levels = town.built.filter((id) => TOWN_BUILDINGS[town.faction][id]?.effects.some((e) => e.kind === "guildLevel")).length;
        expect(town.guild).toHaveLength(levels);
        // brief: docs/mechanics/mage-guild.md#tests (5, 4, 3, 2, 1 spells per level)
        town.guild.forEach((shelf, i) => expect(shelf).toHaveLength([5, 4, 3, 2, 1][i]));
      }
    }
  });
});

/** An own forest town (guild levels 1 … 5 built) at (6, 6) on a fresh world with stored RNG `rngState`. */
function guildTown(faction: string, rngState: number): { state: GameState; town: TownObject } {
  const state = flatWorld(16, 16);
  state.rngState = rngState;
  const levels = FACTIONS[faction].mageGuildMax;
  const town = addTown(state, faction, ["villageHall", ...Array.from({ length: levels }, (_, i) => `mageGuild${i + 1}`)], { x: 6, y: 6, owner: 0 });
  return { state, town };
}

describe("roll", () => {
  it("a level holds 5, 4, 3, 2, 1 distinct spells of that level, each of weight above 0 in the faction's column", () => {
    for (const faction of ["forest", "order"]) {
      for (const seed of [1, 2, 3]) {
        const { state, town } = guildTown(faction, seed);
        for (let level = 1; level <= FACTIONS[faction].mageGuildMax; level++) {
          const events = rollGuildLevel(state, town.id, level);
          const shelf = town.guild[level - 1] ?? [];
          // brief: docs/mechanics/mage-guild.md#tests (Spells per level: 5, 4, 3, 2, 1)
          expect(shelf.length, `count per level: ${faction} level ${level}`).toBe([5, 4, 3, 2, 1][level - 1]);
          expect(new Set(shelf).size, `no repeat: ${faction} level ${level}`).toBe(shelf.length);
          for (const id of shelf) {
            expect(levelOf(id), `${faction} level ${level}: ${id}`).toBe(level);
            expect(FACTION_SPELL_WEIGHTS[faction][id as SpellId] ?? 0, `${faction}: ${id}`).toBeGreaterThan(0);
          }
          expect(events).toEqual([{ type: "guildSpellsRolled", townId: town.id, level, spells: shelf }]);
        }
      }
    }
  });

  it("the same seed gives the same lists; another seed gives another list for some level over 20 seeds", () => {
    const roll = (seed: number) => {
      const { state, town } = guildTown("forest", seed);
      for (let level = 1; level <= 5; level++) rollGuildLevel(state, town.id, level);
      return JSON.stringify(town.guild);
    };
    expect(roll(42)).toBe(roll(42));
    // brief: docs/mechanics/mage-guild.md#tests (a different list over 20 seeds, example)
    const others = Array.from({ length: 20 }, (_, i) => roll(1000 + i));
    expect(new Set(others).size).toBeGreaterThan(1);
    expect(others.some((g) => g !== roll(42))).toBe(true);
  });

  it("a spell of weight 0 is never drawn over many rolls; no boat spell is ever drawn", () => {
    // brief: docs/mechanics/mage-guild.md#tests (Weights respected: order never holds bloodlust, curse, armageddon; forest never summonFireSpirit)
    const never: Record<string, string[]> = { order: ["bloodlust", "curse", "armageddon"], forest: ["summonFireSpirit"] };
    for (const [faction, ids] of Object.entries(never)) {
      for (const id of ids) expect(FACTION_SPELL_WEIGHTS[faction][id as SpellId], `${faction}: ${id}`).toBe(0);
      const { state, town } = guildTown(faction, 7);
      const seen = new Set<string>();
      for (let i = 0; i < 300; i++) {
        for (let level = 1; level <= FACTIONS[faction].mageGuildMax; level++) {
          rollGuildLevel(state, town.id, level);
          for (const id of town.guild[level - 1]) seen.add(id);
        }
      }
      for (const id of [...ids, "summonBoat", "scuttleBoat"]) expect(seen.has(id), `${faction}: ${id}`).toBe(false);
      for (const [id, w] of Object.entries(FACTION_SPELL_WEIGHTS[faction])) if (w === 0) expect(seen.has(id), `${faction}: ${id}`).toBe(false);
    }
  });

  it("at level 2 the heaviest spell appears in most guilds (smoke check, 2000 rolls)", () => {
    // brief: docs/mechanics/mage-guild.md#tests (Distribution: iceBolt, weight 50 of 94 / 96)
    for (const faction of ["order", "forest"]) {
      const { state, town } = guildTown(faction, 99);
      let hits = 0;
      for (let i = 0; i < 2000; i++) {
        rollGuildLevel(state, town.id, 2);
        if (town.guild[1].includes("iceBolt")) hits++;
      }
      expect(hits, faction).toBeGreaterThan(1000);
    }
  });
});

describe("learn", () => {
  /** Shelves of a forest town with all five guild levels (two spells per shelf, levels 1 … 5). */
  const SHELVES = [["haste", "bless"], ["fortune", "iceBolt"], ["fireball", "airShield"], ["chainLightning", "prayer"], ["implosion"]];

  /** A forest town with five built guild levels and SHELVES at (6, 6); a hero of player 0 on its entrance. */
  function inTown(opts: { book: boolean; wisdom?: 1 | 2 | 3 }): { state: GameState; town: TownObject; hero: Hero } {
    const state = flatWorld(16, 16);
    const built = ["villageHall", "mageGuild1", "mageGuild2", "mageGuild3", "mageGuild4", "mageGuild5"];
    const town = addTown(state, "forest", built, { x: 6, y: 6, owner: 0, guild: SHELVES });
    const hero = addHero(state, { x: 6, y: 6, book: opts.book, spells: [] });
    hero.skills = opts.wisdom ? [{ id: "wisdom", level: opts.wisdom }] : [];
    town.visitingHeroId = hero.id;
    return { state, town, hero };
  }

  it("a hero without Wisdom learns levels 1–2; each Wisdom level adds the next spell level", () => {
    // brief: docs/mechanics/mage-guild.md#tests (Learning); docs/mechanics/secondary-skills.md (Wisdom: levels 3, 4, 5)
    const expected: [0 | 1 | 2 | 3, number][] = [
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
    ];
    for (const [wisdom, maxLevel] of expected) {
      const { state, town, hero } = inTown({ book: true, wisdom: wisdom || undefined });
      const events = learnGuildSpells(state, hero.id, town.id);
      const want = SHELVES.flat().filter((id) => levelOf(id) <= maxLevel);
      expect(hero.spells, `Wisdom ${wisdom}`).toEqual(want);
      expect(events).toEqual([{ type: "spellsLearned", heroId: hero.id, spells: want }]);
    }
  });

  it("a hero without a spell book learns nothing", () => {
    // brief: docs/mechanics/mage-guild.md#tests (a hero without a book learns nothing)
    const { state, town, hero } = inTown({ book: false, wisdom: 3 });
    expect(hasSpellBook(hero)).toBe(false);
    expect(learnGuildSpells(state, hero.id, town.id)).toEqual([]);
    expect(hero.spells).toEqual([]);
  });

  it("buying the book in a guild town learns the allowed spells at once", () => {
    // brief: docs/mechanics/mage-guild.md#tests (learns at once after buying the book for 500 gold)
    const { state, town, hero } = inTown({ book: false });
    state.players[0].resources.gold = 600;
    const r = buySpellBook(state, { townId: town.id, heroId: hero.id });
    expect(r.ok).toBe(true);
    expect(state.players[0].resources.gold).toBe(100);
    expect(hasSpellBook(hero)).toBe(true);
    const want = SHELVES.flat().filter((id) => levelOf(id) <= 2);
    expect(hero.spells).toEqual(want);
    if (r.ok) expect(r.events).toEqual([
      { type: "spellBookBought", townId: town.id, heroId: hero.id },
      { type: "spellsLearned", heroId: hero.id, spells: want },
    ]);
  });

  it("visiting a guild town learns its new spells and emits spellsLearned; a known spell is not added twice", () => {
    // brief: docs/mechanics/mage-guild.md#what-we-adopt (a hero visiting a guild town learns its spells)
    const state = flatWorld(16, 16);
    const town = addTown(state, "order", ["villageHall", "mageGuild1", "mageGuild2"], { x: 6, y: 6, owner: 0, guild: [["haste", "bless"], ["fortune"]] });
    const hero = addHero(state, { x: 6, y: 8, book: true, spells: ["bless"] });
    hero.skills = [];
    const walk = (to: { x: number; y: number }) => {
      const world = createWorld(state);
      expect(planRoute(world, hero.id, to)).toBe(true);
      const events = [];
      for (let i = 0; i < 5 && hero.path.length > 0; i++) {
        const r = stepHero(world, hero.id);
        expect(r.ok).toBe(true);
        if (r.ok) events.push(...r.events);
      }
      return events;
    };
    const first = walk({ x: town.x, y: town.y }).filter((e) => e.type === "spellsLearned");
    expect(first).toEqual([{ type: "spellsLearned", heroId: hero.id, spells: ["haste", "fortune"] }]);
    expect(hero.spells).toEqual(["bless", "haste", "fortune"]);
    walk({ x: town.x, y: town.y + 1 });
    expect(walk({ x: town.x, y: town.y }).filter((e) => e.type === "spellsLearned")).toEqual([]);
    expect(hero.spells).toEqual(["bless", "haste", "fortune"]);
  });

  it("building a new guild level teaches the hero in the town its new spells", () => {
    const { state, town, hero } = inTown({ book: true, wisdom: 3 });
    town.built = ["villageHall"];
    town.guild = [];
    state.players[0].resources = { ...RICH };
    const r = build(state, town.id, "mageGuild1");
    expect(r.ok).toBe(true);
    expect(hero.spells).toEqual(town.guild[0]);
    if (r.ok) expect(r.events.filter((e) => e.type === "spellsLearned")).toEqual([{ type: "spellsLearned", heroId: hero.id, spells: town.guild[0] }]);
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
    const events = startNewDay(state).filter((e) => e.type === "manaRestored");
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
