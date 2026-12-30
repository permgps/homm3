// The adventure AI's decisions on small hand-made worlds, each on the deciding player's turn. Expected
// priorities come from the brief. brief: docs/mechanics/adventure-ai.md
import { describe, expect, it } from "vitest";
import type { Command, GameState, Resources } from "../core";
import { CREATURES, FACTIONS, HEROES, SPELLS, spellDef } from "../content";
import { AI_BUILD_ORDER, AI_GOLD_RESERVE, AI_SKILL_PRIORITY } from "../config";
import { createWorld, type World } from "../world";
import { planRoute } from "../adventure";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { nextAiCommand } from ".";

const FACTION = Object.keys(FACTIONS)[0];
const byValue = Object.keys(CREATURES).sort((a, b) => CREATURES[b].aiValue - CREATURES[a].aiValue);
const STRONG = byValue[0];
const WEAK = byValue[byValue.length - 1];

const resources = (gold: number, other = 0): Resources => ({ gold, wood: other, ore: other, crystal: other, gems: other, sulfur: other, mercury: other });

/**
 * A 20 × 20 grass map with two computer players (0 and 1, both seeing the whole map) and player 0 to move on
 * day 0 at normal difficulty; no resources.
 */
function aiState(): GameState {
  const state = flatWorld(20, 20);
  const me = state.players[0];
  me.isHuman = false;
  me.explored.fill(1);
  me.resources = resources(0);
  state.players.push({ ...structuredClone(me), id: 1, color: "red" });
  state.session.turnOrder = [0, 1];
  state.session.difficulty = 1;
  state.currentPlayer = 0;
  state.day = 0;
  return state;
}

function pile(state: GameState, x: number, y: number): { id: number; x: number; y: number } {
  const obj = { id: state.nextId++, kind: "pile" as const, x, y, resource: "wood" as const, amount: 5 };
  state.objects.push(obj);
  return obj;
}

const route = (heroId: number, x: number, y: number): Command => ({ type: "planRoute", heroId, target: { x, y } });

/** The AI's next command for player 0 on the state, checking that the call changed nothing. */
function decide(state: GameState, playerId = 0): Command | null {
  const world = createWorld(state);
  const before = JSON.stringify(state);
  const cmd = nextAiCommand(world, playerId);
  expect(JSON.stringify(state)).toBe(before);
  return cmd;
}

describe("adventure AI", () => {
  it("walks to a nearby resource pile, then steps along the route", () => {
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5 });
    pile(state, 8, 5);
    expect(decide(state)).toEqual(route(hero.id, 8, 5));
    const world: World = createWorld(state);
    expect(planRoute(world, hero.id, { x: 8, y: 5 })).toBe(true);
    expect(nextAiCommand(world, 0)).toEqual({ type: "moveStep", heroId: hero.id });
  });

  it("captures a nearby mine before an equally near pile (a lasting gain first)", () => {
    // brief: docs/mechanics/adventure-ai.md#goals-of-a-hero (capture a mine 400, collect a pile 100)
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5 });
    pile(state, 2, 5);
    state.objects.push({ id: state.nextId++, kind: "mine", x: 8, y: 5, resource: "ore", owner: null });
    expect(decide(state)).toEqual(route(hero.id, 8, 5));
  });

  describe("battles for experience", () => {
    // brief: docs/mechanics/adventure-ai.md#goals-of-a-hero (a stack that teaches 80, another 50, a pile 100, the last capture 350 ÷ 4)
    /** A hero of twenty militia, plain, and a stack of `count` militia four tiles to its west: 2 are below a quarter of 1700, 6 are above. */
    function arena(count: number) {
      const state = aiState();
      const hero = addHero(state, { x: 9, y: 9, army: [{ creature: "militia", count: 20 }] });
      hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
      hero.skills = [];
      hero.maxMp = 1000;
      hero.mp = 1000;
      const pack = addMonster(state, { x: 5, y: 9, creature: "militia", count });
      pack.disposition = "savage";
      pack.neverFlees = true;
      return { state, hero, pack };
    }

    it("goes for the stack that teaches, not for an equally near one that does not", () => {
      const { state, hero, pack } = arena(2);
      addMonster(state, { x: 13, y: 9, creature: "militia", count: 6 });
      expect(decide(state)).toEqual(route(hero.id, 13, 9));
      state.objects.find((o) => o.id === pack.id)!.x = 6;
      expect(decide(state)).toEqual(route(hero.id, 13, 9));
    });

    /** The arena on a map 40 tiles wide, the stack beside the hero and the hero nearly tired: 25 tiles east is the fourth day. */
    function wideArena() {
      const { state, hero, pack } = arena(6);
      const wide = flatWorld(40, 20);
      state.map = wide.map;
      for (const p of state.players) p.explored = wide.players[0].explored.map(() => 1);
      state.objects.find((o) => o.id === pack.id)!.x = 8;
      // 1000 points a day, 100 a step.
      hero.mp = 200;
      return { state, hero, stack: route(hero.id, 8, 9) };
    }

    it("leaves the stack for a capture three days away: a mine, a dwelling, a town", () => {
      // 400, 350 and 800 ÷ 4 are 100, 87.5 and 200, the stack that teaches is 80 today.
      const far = { x: 34, y: 9 };
      const captures: Record<string, (state: GameState) => unknown> = {
        mine: (state) => state.objects.push({ id: state.nextId++, kind: "mine", ...far, resource: "ore", owner: null }),
        dwelling: (state) => state.objects.push({ id: state.nextId++, kind: "dwelling", ...far, creature: "militia", owner: null, available: 0 }),
        town: (state) => addTown(state, FACTION, [], { ...far, owner: 1 }),
      };
      for (const [name, put] of Object.entries(captures)) {
        const { state, hero, stack } = wideArena();
        expect(decide(state), name).toEqual(stack);
        put(state);
        expect(decide(state), name).toEqual(route(hero.id, far.x, far.y));
      }
    });

    it("leaves the stack for a threatened town three days away, and stays with it while the town can hold", () => {
      // Defending is 1000 ÷ 4 = 250. The rival, 60 militia, is 7 tiles from the gate and a day's walk from nothing else.
      const { state, hero, stack } = wideArena();
      const town = addTown(state, FACTION, [], { x: 34, y: 9, owner: 0 });
      town.builtToday = true;
      const rival = addHero(state, { x: 34, y: 16, owner: 1, army: [{ creature: "militia", count: 60 }] });
      Object.assign(rival, { primary: { attack: 0, defense: 0, power: 1, knowledge: 1 }, skills: [], maxMp: 1000, mp: 1000 });
      town.garrison = [{ creature: "militia", count: 200 }];
      expect(decide(state)).toEqual(stack);
      town.garrison = [{ creature: "militia", count: 5 }];
      expect(decide(state)).toEqual(route(hero.id, 34, 9));
      // The threat is the rival's walk: from beyond a day of the gate it is none.
      rival.maxMp = 300;
      expect(decide(state)).toEqual(stack);
    });
  });

  it("builds the first building of the order its town may build, and not on the next day at normal difficulty", () => {
    // brief: docs/mechanics/adventure-ai.md#building (village hall first; buildEveryDays 2 on normal)
    const state = aiState();
    state.players[0].resources = resources(20000, 50);
    const town = addTown(state, FACTION, [], { x: 10, y: 10, owner: 0 });
    expect(AI_BUILD_ORDER[0]).toEqual({ kind: "hall", level: 1 });
    expect(decide(state)).toEqual({ type: "build", townId: town.id, building: "villageHall" });

    // With the starting buildings the town hall is next (village hall and tavern stand).
    town.built = [...FACTIONS[FACTION].startingBuildings];
    expect(decide(state)).toEqual({ type: "build", townId: town.id, building: "townHall" });

    state.day = 1;
    expect(decide(state)?.type).not.toBe("build");
  });

  it("recruits the available creatures into the garrison, or into the visiting hero", () => {
    // brief: docs/mechanics/adventure-ai.md#recruiting (highest tier first, keeping AI_GOLD_RESERVE gold)
    const state = aiState();
    state.players[0].resources = resources(100000, 100);
    const town = addTown(state, FACTION, ["villageHall", "fort", "dwelling1"], { x: 10, y: 10, owner: 0 });
    town.builtToday = true;
    const stock = town.available[0];
    expect(stock).toBeGreaterThan(0);
    expect(decide(state)).toEqual({ type: "recruit", townId: town.id, creature: FACTIONS[FACTION].creatures[1].base, count: stock, to: "garrison" });

    const hero = addHero(state, { x: 10, y: 10 });
    town.visitingHeroId = hero.id;
    expect(decide(state)).toEqual({ type: "recruit", townId: town.id, creature: FACTIONS[FACTION].creatures[1].base, count: stock, to: "visiting" });

    // Only what keeps the reserve: gold for exactly two creatures above it.
    const price = CREATURES[FACTIONS[FACTION].creatures[1].base].cost.gold ?? 0;
    state.players[0].resources = resources(AI_GOLD_RESERVE + 2 * price, 100);
    expect(decide(state)).toEqual({ type: "recruit", townId: town.id, creature: FACTIONS[FACTION].creatures[1].base, count: 2, to: "visiting" });
  });

  it("hires the base creature alone where the upgrade of the dwelling stands", () => {
    // brief: docs/mechanics/creature-growth-paths.md
    const state = aiState();
    state.players[0].resources = resources(100000, 100);
    const town = addTown(state, FACTION, ["villageHall", "fort", "dwelling1", "dwelling1Upgrade1"], { x: 10, y: 10, owner: 0 });
    town.builtToday = true;
    const { base } = FACTIONS[FACTION].creatures[1];
    expect(CREATURES[base].stage).toBe(0);
    expect(decide(state)).toMatchObject({ type: "recruit", creature: base, count: town.available[0] });
  });

  it("chooses the level-up skill that comes first in its priority list", () => {
    // brief: docs/mechanics/adventure-ai.md#skills-and-spells
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5 });
    expect(AI_SKILL_PRIORITY.indexOf("offense")).toBeLessThan(AI_SKILL_PRIORITY.indexOf("scholar"));
    hero.levelUps = [
      {
        level: 2,
        primary: "attack",
        skills: [
          { skill: "scholar", level: 1 },
          { skill: "offense", level: 1 },
        ],
      },
    ];
    pile(state, 8, 5);
    expect(decide(state)).toEqual({ type: "chooseLevelUpSkill", heroId: hero.id, choice: 1 });
  });

  it("brings a hero with a spell book to an own guild town whose spells it does not know", () => {
    // brief: docs/mechanics/adventure-ai.md#skills-and-spells (spells are learned by visiting a guild town)
    const state = aiState();
    const spells = Object.keys(SPELLS)
      .filter((id) => spellDef(id)?.level === 1)
      .slice(0, 2);
    const town = addTown(state, FACTION, ["villageHall", "mageGuild1"], { x: 4, y: 4, owner: 0, guild: [spells] });
    town.builtToday = true;
    const hero = addHero(state, { x: 12, y: 12, book: true, spells: [] });
    expect(decide(state)).toEqual(route(hero.id, town.x, town.y));

    // A hero that knows them has no reason to go.
    hero.spells = [...spells];
    expect(decide(state)).toBeNull();
  });

  it("attacks a weaker enemy hero next to it, and walks to one further away", () => {
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5, army: [{ creature: STRONG, count: 20 }] });
    const foe = addHero(state, { x: 6, y: 5, owner: 1, army: [{ creature: WEAK, count: 1 }] });
    expect(decide(state)).toEqual({ type: "startBattle", heroId: hero.id, target: { kind: "hero", id: foe.id } });
    foe.x = 10;
    expect(decide(state)).toEqual(route(hero.id, 10, 5));
  });

  it("keeps off a much stronger enemy hero: no goal on or next to it", () => {
    // Easy difficulty walks near enemy heroes, so only the danger rule keeps the hero off.
    const state = aiState();
    state.session.difficulty = 0;
    const hero = addHero(state, { x: 5, y: 5, army: [{ creature: WEAK, count: 1 }] });
    addHero(state, { x: 10, y: 5, owner: 1, army: [{ creature: STRONG, count: 50 }] });
    pile(state, 9, 5);
    pile(state, 1, 5);
    // Both piles are four steps away; the one next to the enemy is not taken.
    expect(decide(state)).toEqual(route(hero.id, 1, 5));

    // At normal difficulty the hero also avoids what the enemy can reach today: no pile is safe here.
    state.session.difficulty = 1;
    const cmd = decide(state);
    expect(cmd === null || (cmd.type === "planRoute" && Math.max(Math.abs(cmd.target.x - 10), Math.abs(cmd.target.y - 5)) > 1)).toBe(true);
  });

  it("returns to an own town an enemy hero threatens", () => {
    // brief: docs/mechanics/adventure-ai.md#goals-of-a-hero (defend an own town 1000)
    const state = aiState();
    const town = addTown(state, FACTION, ["villageHall"], { x: 3, y: 3, owner: 0 });
    town.builtToday = true;
    const hero = addHero(state, { x: 3, y: 10, army: [{ creature: STRONG, count: 2 }] });
    // The enemy is a bit stronger than the hero (not to be attacked, not much stronger) and a day from the town.
    const foe = addHero(state, { x: 9, y: 3, owner: 1, army: [{ creature: STRONG, count: 4 }] });
    expect(foe.maxMp).toBeGreaterThanOrEqual(600);
    pile(state, 3, 12);
    expect(decide(state)).toEqual(route(hero.id, town.x, town.y));
  });

  it("hires a hero in its tavern with the gold and below its hero limit", () => {
    // brief: docs/mechanics/adventure-ai.md#hiring (normal: at most 3 heroes, HERO_HIRE_COST + AI_GOLD_RESERVE gold)
    const state = aiState();
    state.players[0].resources = resources(10000);
    const town = addTown(state, FACTION, ["villageHall", "tavern"], { x: 10, y: 10, owner: 0 });
    town.builtToday = true;
    const onMap = state.heroes.map((h) => h.defId);
    state.players[0].tavern = state.players[0].tavern.map((id) => (id !== null && !onMap.includes(id) ? id : null));
    expect(state.players[0].tavern.some((id) => id !== null)).toBe(true);
    const free = Object.keys(HEROES).filter((id) => !state.players[0].tavern.includes(id));
    addHero(state, { x: 2, y: 2, defId: free[0] });
    const cmd = decide(state);
    expect(cmd?.type).toBe("hireHero");
    expect(cmd).toMatchObject({ townId: town.id });

    // At the limit of three heroes no hero is hired.
    addHero(state, { x: 2, y: 4, defId: free[1] });
    addHero(state, { x: 2, y: 6, defId: free[2] });
    expect(decide(state)?.type).not.toBe("hireHero");
  });

  it("resolves a pending chest choice first: gold below the reserve, else experience", () => {
    // brief: docs/mechanics/adventure-ai.md#one-command-at-a-time
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5 });
    const chest = { id: state.nextId++, kind: "chest" as const, x: 5, y: 5, gold: 1000, exp: 500 };
    state.objects.push(chest);
    hero.pendingVisit = { objectId: chest.id, options: 2, declinable: false };
    pile(state, 8, 5);
    expect(decide(state)).toEqual({ type: "resolveChest", heroId: hero.id, objectId: chest.id, choice: "gold" });
    state.players[0].resources = resources(AI_GOLD_RESERVE);
    expect(decide(state)).toEqual({ type: "resolveChest", heroId: hero.id, objectId: chest.id, choice: "exp" });
  });

  it("fights a weaker wandering stack that holds its answer for the hero", () => {
    const state = aiState();
    const hero = addHero(state, { x: 5, y: 5, army: [{ creature: STRONG, count: 20 }] });
    const monster = addMonster(state, { x: 6, y: 5, creature: WEAK, count: 5 });
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "fight" } };
    expect(decide(state)).toEqual({ type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
    // Too strong a stack is left alone.
    monster.count = 100000;
    expect(decide(state)?.type).not.toBe("startBattle");
  });

  it("changes nothing and gives the same command for two equal states", () => {
    const state = aiState();
    state.players[0].resources = resources(20000, 50);
    addTown(state, FACTION, [...FACTIONS[FACTION].startingBuildings], { x: 10, y: 10, owner: 0 });
    addHero(state, { x: 5, y: 5 });
    pile(state, 8, 5);
    const copy = structuredClone(state);
    expect(decide(state)).toEqual(decide(copy));
    expect(JSON.stringify(copy)).toBe(JSON.stringify(state));
  });

  it("tie-break: two equally scored targets are both chosen across command counts", () => {
    const state = aiState();
    const hero = addHero(state, { x: 10, y: 10 });
    pile(state, 7, 10);
    pile(state, 13, 10);
    const seen = new Set<string>();
    for (let n = 0; n < 32; n++) {
      const copy = structuredClone(state);
      copy.commandCount = n;
      const cmd = decide(copy);
      expect(cmd?.type).toBe("planRoute");
      if (cmd?.type !== "planRoute") continue;
      expect(cmd.heroId).toBe(hero.id);
      seen.add(`${cmd.target.x},${cmd.target.y}`);
    }
    expect([...seen].sort()).toEqual(["13,10", "7,10"]);
  });
});
