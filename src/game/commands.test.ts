import { describe, expect, it } from "vitest";
import {
  stageForms,
  COMMAND_TYPES,
  CREATURES,
  FACTION_SPELL_WEIGHTS,
  DAYS_PER_WEEK,
  FACTIONS,
  HERO_CLASSES,
  HERO_DEF_NAMES,
  HEROES,
  MAP_OBJECTS,
  SPELLS,
  TOWN_BUILDINGS,
  WEEKS_PER_MONTH,
  activeUnit,
  addExperience,
  aiStep,
  attackHexes,
  battleSetup,
  chooseAction,
  createBattle,
  createWorld,
  finishBattle,
  deserializeGame,
  dispatch,
  errandRefusal,
  generateGame,
  hashSeed,
  manaCost,
  newGame,
  newLandsGame,
  pendingRank,
  serializeGame,
  spellEffectValue,
  type BattleTarget,
  type Command,
  type CommandResult,
  type CommandType,
  type GameEvent,
  type GameState,
  type Hero,
  type MapObjectDef,
  type Rejection,
  type SpellDef,
  type World,
  refreshTavern,
  refreshWorld,
  runAiTurn,
  tavernCandidates,
  weeklyGrowth,
} from "./index";
import { FOREST_HEROES, ORDER_HEROES, TEST_FACTION, addHero, addMonster, addTown, captivityWorld, flatWorld, gameOptions, holdHero, installTestFaction, landsSetup, misplacedHeroes, openLands, placeHero, addRegionHero, regionTown, testCreature, installStageFaction, stageCreature } from "./testing";

function worldWithMonster(count = 5): { world: World; heroId: number; monsterId: number } {
  const state = generateGame(gameOptions(5));
  const hero = state.heroes[0];
  state.objects.push({ id: 99000, kind: "monster", x: hero.x + 1, y: hero.y, creature: "bandit", count, disposition: "aggressive", pendingReaction: null });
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
    const start = dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } });
    expect(start.ok).toBe(true);
    expect(world.state.battle).not.toBeNull();
    expect(dispatch(world, { type: "endTurn" })).toEqual({ ok: false, reason: "battleState" });

    const types: string[] = [];
    for (let i = 0; i < 500 && world.state.battle; i++) {
      const r = dispatch(world, { type: "battleAction", action: chooseAction(world.state, world.state.battle) });
      expect(r.ok).toBe(true);
      if (r.ok) types.push(...r.events.map((e) => e.type));
    }
    expect(world.state.battle).toBeNull();
    expect(types).toContain("battleEnded");
    expect(types).toContain("battleFinished");
    expect(world.state.objects.some((o) => o.id === monsterId)).toBe(false);
  });

  it("a breath along a line is a command: refused without an enemy on the line, otherwise spent and told", () => {
    const { world, heroId, monsterId } = worldWithMonster();
    world.state.heroes[0].army = [{ creature: "fireSpirit", count: 20 }];
    dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } });
    const battle = world.state.battle!;
    toOwnTurn(world);
    const own = battle.units.find((u) => u.id === battle.activeId)!;
    const foe = battle.units.find((u) => u.side !== own.side)!;
    Object.assign(own, { x: 5, y: 5 });
    Object.assign(foe, { x: 6, y: 5 });
    expect(dispatch(world, { type: "battleAction", action: { type: "breathe", direction: 3 } })).toEqual({ ok: false, reason: "illegal" });
    const result = dispatch(world, { type: "battleAction", action: { type: "breathe", direction: 0 } });
    expect(result.ok && result.events.slice(0, 2)).toMatchObject([{ type: "breathed", unitId: own.id, element: "fire" }, { type: "breathHit", targetId: foe.id }]);
    expect(own.breathsLeft).toBe(1);
  });

  it("rejects illegal battle actions", () => {
    const { world, heroId, monsterId } = worldWithMonster();
    expect(dispatch(world, { type: "battleAction", action: { type: "defend" } })).toEqual({ ok: false, reason: "battleState" });
    dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } });
    expect(dispatch(world, { type: "battleAction", action: { type: "shoot", targetId: 777 } })).toEqual({ ok: false, reason: "illegal" });
  });

  it("replaying the same command log on the same seed gives the same state", () => {
    const run = (log: Command[]): GameState => {
      const { world } = worldWithMonster(12);
      for (const cmd of log) dispatch(world, cmd);
      return world.state;
    };
    const { world, heroId, monsterId } = worldWithMonster(12);
    const log: Command[] = [{ type: "quickBattle", heroId, target: { kind: "monster", id: monsterId } }, { type: "endTurn" }, { type: "endTurn" }];
    for (const cmd of log) dispatch(world, cmd);
    expect(JSON.stringify(run(log))).toBe(JSON.stringify(world.state));
  });
});

/** A 16×16 grass world with one hero of the current player at (3, 8). */
function small(cheats = false): { state: GameState; heroId: number } {
  const state = flatWorld(16, 16);
  state.cheats = cheats;
  const hero = addHero(state, { x: 3, y: 8 });
  return { state, heroId: hero.id };
}

/** Puts a visitable object of `type` at (x, y). */
function placeVisitable(state: GameState, type: string, x: number, y: number): { id: number } {
  const obj = { id: state.nextId++, kind: "visitable" as const, x, y, type, visitedBy: [] };
  state.objects.push(obj);
  return obj;
}

/** The hero of small() walks onto an object at (4, 8) through dispatch; its choice is pending. */
function visitWorld(type: "arena" | "chest"): { world: World; heroId: number; objectId: number } {
  const { state, heroId } = small();
  state.heroes[0].effects = [];
  let objectId: number;
  if (type === "chest") {
    objectId = state.nextId++;
    state.objects.push({ id: objectId, kind: "chest", x: 4, y: 8, gold: 1500, exp: 1000 });
  } else objectId = placeVisitable(state, "arena", 4, 8).id;
  const world = createWorld(state);
  expect(dispatch(world, { type: "planRoute", heroId, target: { x: 4, y: 8 } }).ok).toBe(true);
  expect(dispatch(world, { type: "moveStep", heroId }).ok).toBe(true);
  expect(world.state.heroes[0].pendingVisit?.objectId).toBe(objectId);
  return { world, heroId, objectId };
}

/** Dispatches a command that must be refused and checks that nothing changed. */
function expectRefused(world: World, cmd: Command, reason: Rejection): void {
  const before = JSON.stringify(world.state);
  expect(dispatch(world, cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(world.state)).toBe(before);
}

/** The command that answers the hero's next waiting skill (the offer `choice`, null without an offer) or title (the first of the two), or null. */
function answer(hero: Hero, choice: 0 | 1 = 0): Command | null {
  const rank = pendingRank(hero);
  if (rank) return { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] };
  const offer = hero.levelUps[0];
  return offer ? { type: "chooseLevelUpSkill", heroId: hero.id, choice: offer.skills.length > 0 ? ((choice % offer.skills.length) as 0 | 1) : null } : null;
}

type RefusalCase<K extends CommandType> = () => { world: World; cmd: Extract<Command, { type: K }>; reason: Rejection };

/** One refused case per command type (endTurn is never refused outside a battle). */
const REFUSALS: { [K in Exclude<CommandType, "endTurn">]: RefusalCase<K> } = {
  ransomHero: () => {
    // The holder forbids the ransom of player 0's captive.
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1] });
    captive.ransomAllowed = false;
    return { world: createWorld(state), cmd: { type: "ransomHero", heroId: captive.hero.id, townId: towns[0].id }, reason: "ransomForbidden" };
  },
  recruitCaptive: () => {
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: FOREST_HEROES[1], owner: 1, town: towns[0] });
    return { world: createWorld(state), cmd: { type: "recruitCaptive", heroId: captive.hero.id }, reason: "tooEarly" };
  },
  releaseCaptive: () => {
    // A captive of another holder.
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1] });
    return { world: createWorld(state), cmd: { type: "releaseCaptive", heroId: captive.hero.id }, reason: "invalid" };
  },
  setRansomAllowed: () => {
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1] });
    return { world: createWorld(state), cmd: { type: "setRansomAllowed", heroId: captive.hero.id, allowed: false }, reason: "invalid" };
  },
  sendOnErrand: () => {
    // The hero at the gates is wounded.
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: towns[0].x, y: towns[0].y });
    towns[0].visitingHeroId = hero.id;
    hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 2 }, source: { kind: "errand", id: "wound" } }];
    state.players[0].errands = [{ errand: "clearRoad", step: null }];
    return { world: createWorld(state), cmd: { type: "sendOnErrand", heroId: hero.id, townId: towns[0].id, slot: 0 }, reason: "wounded" };
  },
  planRoute: () => {
    const { state, heroId } = small();
    // The target is water: no land route ends there (an own hero's tile is a meeting target).
    state.map.tiles[8 * state.map.width + 9].terrain = "water";
    return { world: createWorld(state), cmd: { type: "planRoute", heroId, target: { x: 9, y: 8 } }, reason: "noPath" };
  },
  moveStep: () => {
    const { state } = small();
    const heroId = addHero(state, { x: 5, y: 5, mp: 0 }).id;
    const world = createWorld(state);
    expect(dispatch(world, { type: "planRoute", heroId, target: { x: 6, y: 5 } }).ok).toBe(true);
    return { world, cmd: { type: "moveStep", heroId }, reason: "noMp" };
  },
  setAsleep: () => {
    const { state } = small();
    return { world: createWorld(state), cmd: { type: "setAsleep", heroId: 12345, asleep: true }, reason: "invalid" };
  },
  resolveChest: () => {
    const { state, heroId } = small();
    const monster = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 3 });
    return { world: createWorld(state), cmd: { type: "resolveChest", heroId, objectId: monster.id, choice: "gold" }, reason: "invalid" };
  },
  resolveVisit: () => {
    // No visit is pending for the hero.
    const { state, heroId } = small();
    const arena = placeVisitable(state, "arena", 4, 8);
    return { world: createWorld(state), cmd: { type: "resolveVisit", heroId, objectId: arena.id, choice: 0 }, reason: "invalid" };
  },
  startBattle: () => {
    const { state, heroId } = small();
    const town = addTown(state, "any", [], { x: 6, y: 6, owner: null });
    return { world: createWorld(state), cmd: { type: "startBattle", heroId, target: { kind: "monster", id: town.id } }, reason: "invalid" };
  },
  battleAction: () => {
    const { state } = small();
    return { world: createWorld(state), cmd: { type: "battleAction", action: { type: "defend" } }, reason: "battleState" };
  },
  quickBattle: () => {
    const { state, heroId } = small();
    const town = addTown(state, "any", [], { x: 6, y: 6, owner: null });
    return { world: createWorld(state), cmd: { type: "quickBattle", heroId, target: { kind: "monster", id: town.id } }, reason: "invalid" };
  },
  recruitAtDwelling: () => {
    // The hero does not stand at the dwelling.
    const { state, heroId } = small();
    const dwelling = { id: state.nextId++, kind: "dwelling" as const, x: 10, y: 10, creature: "militia", owner: 0, available: 5 };
    state.objects.push(dwelling);
    return { world: createWorld(state), cmd: { type: "recruitAtDwelling", heroId, objectId: dwelling.id, count: 1 }, reason: "invalid" };
  },
  cheatRevealMap: () => {
    const { state } = small(false);
    return { world: createWorld(state), cmd: { type: "cheatRevealMap" }, reason: "invalid" };
  },
  cheatGrantResources: () => {
    const { state } = small(true);
    return { world: createWorld(state), cmd: { type: "cheatGrantResources", resources: { gold: -100 } }, reason: "invalid" };
  },
  chooseLevelUpSkill: () => {
    const { state, heroId } = small(true);
    const world = createWorld(state);
    expect(dispatch(world, { type: "cheatGrantExperience", heroId, amount: 1000 }).ok).toBe(true);
    return { world, cmd: { type: "chooseLevelUpSkill", heroId, choice: 2 as 0 }, reason: "invalid" };
  },
  chooseRank: () => {
    // The hero of level 1 has no title to choose.
    const { state, heroId } = small();
    return { world: createWorld(state), cmd: { type: "chooseRank", heroId, rank: "warlord" }, reason: "invalid" };
  },
  cheatGrantExperience: () => {
    const { state } = small(true);
    return { world: createWorld(state), cmd: { type: "cheatGrantExperience", heroId: 12345, amount: 1000 }, reason: "invalid" };
  },
  cheatGrantStackExperience: () => {
    const { state, heroId } = small(true);
    return { world: createWorld(state), cmd: { type: "cheatGrantStackExperience", ref: { kind: "hero", heroId }, slot: 9, amount: 10 }, reason: "invalid" };
  },
  equipArtifact: () => {
    const { state, heroId } = small();
    // The hero holds no artifact in its backpack: nothing to equip.
    return { world: createWorld(state), cmd: { type: "equipArtifact", heroId, from: { backpack: 0 }, to: "head" }, reason: "invalid" };
  },
  unequipArtifact: () => {
    const { state, heroId } = small();
    return { world: createWorld(state), cmd: { type: "unequipArtifact", heroId, slot: "head" }, reason: "invalid" };
  },
  disassembleArtifact: () => {
    const { state, heroId } = small();
    return { world: createWorld(state), cmd: { type: "disassembleArtifact", heroId, slot: "head" }, reason: "invalid" };
  },
  transferArtifact: () => {
    const { state, heroId } = small();
    const far = addHero(state, { x: 9, y: 8 }).id; // two tiles or more apart
    return {
      world: createWorld(state),
      cmd: { type: "transferArtifact", fromHeroId: heroId, toHeroId: far, from: { backpack: 0 }, to: { backpack: 0 } },
      reason: "invalid",
    };
  },
  moveStack: () => {
    const { state, heroId } = small();
    return {
      world: createWorld(state),
      cmd: { type: "moveStack", from: { kind: "hero", heroId }, fromSlot: 5, to: { kind: "hero", heroId }, toSlot: 0 },
      reason: "invalid",
    };
  },
  splitArmyStack: () => {
    const { state, heroId } = small();
    return {
      world: createWorld(state),
      cmd: { type: "splitArmyStack", ref: { kind: "hero", heroId }, fromSlot: 0, toSlot: 1, count: 0 },
      reason: "invalid",
    };
  },
  dismissHero: () => {
    const { state } = small();
    return { world: createWorld(state), cmd: { type: "dismissHero", heroId: 12345 }, reason: "invalid" };
  },
  acceptJoin: () => {
    // The stack next to the hero holds no reaction: there is no offer to take up.
    const { state, heroId } = small();
    const monster = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 3 });
    return { world: createWorld(state), cmd: { type: "acceptJoin", heroId, monsterId: monster.id, pay: false }, reason: "invalid" };
  },
  declineJoin: () => {
    // Today's reaction for this hero is a fight: there is no offer to turn down.
    const { state, heroId } = small();
    const monster = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 3 });
    monster.pendingReaction = { heroId, day: state.day, reaction: { kind: "fight" } };
    return { world: createWorld(state), cmd: { type: "declineJoin", heroId, monsterId: monster.id }, reason: "invalid" };
  },
  letFlee: () => {
    // The stored flight belongs to an earlier day.
    const { state, heroId } = small();
    const monster = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 3 });
    state.day = 3;
    monster.pendingReaction = { heroId, day: 2, reaction: { kind: "flee" } };
    return { world: createWorld(state), cmd: { type: "letFlee", heroId, monsterId: monster.id }, reason: "invalid" };
  },
  build: () => {
    // A town of another player.
    const { state } = small();
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 1 });
    return { world: createWorld(state), cmd: { type: "build", townId: town.id, building: "tavern" }, reason: "invalid" };
  },
  recruit: () => {
    // More creatures than the stock holds.
    const { state } = small();
    const town = addTown(state, FIRST_FACTION(), FACTIONS[FIRST_FACTION()].startingBuildings, { x: 10, y: 10, owner: 0 });
    return {
      world: createWorld(state),
      cmd: { type: "recruit", townId: town.id, creature: FACTIONS[FIRST_FACTION()].creatures[1].base, count: town.available[0] + 1, to: "garrison" },
      reason: "rule",
    };
  },
  advanceStack: () => {
    // Everything but the level of the stack.
    const { state } = small();
    const town = addTown(state, FIRST_FACTION(), [...FACTIONS[FIRST_FACTION()].startingBuildings, "dwelling1Upgrade1"], { x: 10, y: 10, owner: 0 });
    town.garrison = [{ creature: FACTIONS[FIRST_FACTION()].creatures[1].base, count: 6 }];
    return { world: createWorld(state), cmd: { type: "advanceStack", townId: town.id, ref: { kind: "garrison", townId: town.id }, slot: 0, to: stageForms(FACTIONS[FIRST_FACTION()].creatures[1], 1)[0] }, reason: "level" };
  },
  replenishStack: () => {
    // A stack without a reserve of experience.
    const { state } = small();
    const town = addTown(state, FIRST_FACTION(), [...FACTIONS[FIRST_FACTION()].startingBuildings, "dwelling1Upgrade1"], { x: 10, y: 10, owner: 0 });
    town.garrison = [{ creature: stageForms(FACTIONS[FIRST_FACTION()].creatures[1], 1)[0], count: 6, exp: 30 }];
    return { world: createWorld(state), cmd: { type: "replenishStack", townId: town.id, ref: { kind: "garrison", townId: town.id }, slot: 0, count: 1, source: "stock" }, reason: "noExperience" };
  },
  trade: () => {
    // An own town without a marketplace.
    const { state } = small();
    state.players[0].resources.gold = 1_000_000;
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "trade", townId: town.id, give: "gold", take: "wood", amount: 1 }, reason: "rule" };
  },
  hireHero: () => {
    // An own town without a tavern.
    const { state } = small();
    state.players[0].resources.gold = 1_000_000;
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "hireHero", townId: town.id, slot: 0 }, reason: "rule" };
  },
  buyWarMachine: () => {
    // The hero stands away from the town: it is neither its visiting nor its garrison hero.
    const { state, heroId } = small();
    state.players[0].resources.gold = 1_000_000;
    const town = addTown(state, FIRST_FACTION(), ["villageHall", "blacksmith"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "buyWarMachine", townId: town.id, heroId, machine: FACTIONS[FIRST_FACTION()].blacksmithMachines[0] }, reason: "rule" };
  },
  swapTownHeroes: () => {
    // No hero in the town.
    const { state } = small();
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "swapTownHeroes", townId: town.id }, reason: "rule" };
  },
  buySpellBook: () => {
    // The hero is not in the town.
    const { state, heroId } = small();
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "buySpellBook", townId: town.id, heroId }, reason: "rule" };
  },
  castAdventureSpell: () => {
    // The hero knows the spell but has no spell book.
    const { state, heroId } = small();
    const hero = state.heroes[0];
    delete hero.artifacts.equipped.spellbook;
    hero.spells = ["visions"];
    hero.mana = 100;
    return { world: createWorld(state), cmd: { type: "castAdventureSpell", heroId, spell: "visions" }, reason: "rule" };
  },
  cheatEliminatePlayer: () => {
    // Cheats on, but no player has this id.
    const { state } = small(true);
    return { world: createWorld(state), cmd: { type: "cheatEliminatePlayer", playerId: 99 }, reason: "invalid" };
  },
  // The commands of the regions mode, in an ordinary game (their own refusals: lands.turn.test.ts).
  moveHeroToRegion: () => {
    const { state, heroId } = small();
    const town = addTown(state, FIRST_FACTION(), [], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "moveHeroToRegion", heroId, regionId: town.id }, reason: "rule" };
  },
  beginCampaign: () => ({ world: createWorld(small().state), cmd: { type: "beginCampaign" }, reason: "rule" }),
  attackRegion: () => {
    const { state, heroId } = small();
    const town = addTown(state, FIRST_FACTION(), [], { x: 10, y: 10, owner: 1 });
    return { world: createWorld(state), cmd: { type: "attackRegion", heroId, regionId: town.id, quick: true }, reason: "rule" };
  },
};

/** The first faction of FACTIONS (the town commands' cases use its tree). */
function FIRST_FACTION(): string {
  return Object.keys(FACTIONS)[0];
}

describe("a hire at a map dwelling through dispatch", () => {
  /** A hero at its own dwelling of slingers beside a stack of them with experience. */
  const start = () => {
    const state = flatWorld(8, 8);
    const hero = addHero(state, { x: 3, y: 3, army: [{ creature: "slinger", count: 5, exp: 20 }] });
    const dwelling = { id: state.nextId++, kind: "dwelling" as const, x: 3, y: 3, creature: "slinger", owner: 0, available: 5 };
    state.objects.push(dwelling);
    const world = createWorld(state);
    return { state, hero, hire: (toSlot?: number) => dispatch(world, { type: "recruitAtDwelling", heroId: hero.id, objectId: dwelling.id, count: 5, ...(toSlot !== undefined && { toSlot }) }) };
  };

  it("puts the hired where the command says, and into the stack of their kind when it names no place", () => {
    const named = start();
    expect(named.hire(1).ok).toBe(true);
    expect(named.hero.army).toEqual([{ creature: "slinger", count: 5, exp: 20 }, { creature: "slinger", count: 5 }]);
    const plain = start();
    expect(plain.hire().ok).toBe(true);
    expect(plain.hero.army).toEqual([{ creature: "slinger", count: 10, exp: 10 }]);
  });

  it("refuses a place that is none, and changes nothing", () => {
    const { state, hire } = start();
    const before = structuredClone(state);
    expect(hire(7)).toEqual({ ok: false, reason: "invalid" });
    expect(state).toEqual(before);
  });
});

describe("refusals", () => {
  it("has a case for every command type except endTurn", () => {
    const expected = (Object.keys(COMMAND_TYPES) as CommandType[]).filter((t) => t !== "endTurn").sort();
    expect(Object.keys(REFUSALS).sort()).toEqual(expected);
  });

  for (const [type, make] of Object.entries(REFUSALS) as [string, RefusalCase<CommandType>][]) {
    it(`refuses ${type} and leaves the state unchanged`, () => {
      const { world, cmd, reason } = make();
      expectRefused(world, cmd, reason);
    });
  }

  // Battle targets: a target that does not exist, and a hero or town of the attacker's own owner.
  for (const type of ["startBattle", "quickBattle"] as const) {
    it(`refuses ${type} against a target that does not exist`, () => {
      const { world, heroId } = versus();
      expectRefused(world, { type, heroId, target: { kind: "hero", id: 12345 } }, "invalid");
      expectRefused(world, { type, heroId, target: { kind: "monster", id: 12345 } }, "invalid");
      expectRefused(world, { type, heroId, target: { kind: "town", id: 12345 } }, "invalid");
    });

    it(`refuses ${type} against a hero of the same owner`, () => {
      const { world, heroId } = versus();
      const friend = addHero(world.state, { x: 3, y: 9, owner: 0 });
      refreshWorld(world);
      expectRefused(world, { type, heroId, target: { kind: "hero", id: friend.id } }, "invalid");
    });

    it(`refuses ${type} against a town of the same owner`, () => {
      const { world, heroId } = versus();
      const town = addTown(world.state, FIRST_FACTION(), [], { x: 6, y: 6, owner: 0 });
      town.garrison = [{ creature: "militia", count: 3 }];
      refreshWorld(world);
      expectRefused(world, { type, heroId, target: { kind: "town", id: town.id } }, "invalid");
    });
  }
});

/**
 * Two players on the 16×16 world: player 0 (human, current) with a hero at
 * (3, 8), player 1 (AI) with a hero at (4, 8); both armies of 10 militia.
 */
function versus(): { world: World; heroId: number; foeId: number } {
  const { state, heroId } = small();
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  state.heroes[0].army = [{ creature: "militia", count: 10 }];
  const foe = addHero(state, { x: 4, y: 8, owner: 1, army: [{ creature: "militia", count: 10 }] });
  return { world: createWorld(state), heroId, foeId: foe.id };
}

/** Plays the battle to its end with the same AI-chosen actions on both worlds, expecting equal results and states. */
function playAlike(world: World, copy: World): void {
  for (let i = 0; i < 1000 && world.state.battle; i++) {
    const action = chooseAction(world.state, world.state.battle);
    const ra = dispatch(world, { type: "battleAction", action });
    const rb = dispatch(copy, { type: "battleAction", action });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
  }
  expect(world.state.battle).toBeNull();
  expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
}

/** A save round trip of the world: the copy deep-equals the original. */
function saved(world: World): World {
  const copy = createWorld(deserializeGame(serializeGame(world.state)));
  expect(copy.state).toEqual(world.state);
  return copy;
}

/** Commands and battle actions with a content-id field; each has a case in "unknown ids". */
const ID_FIELD_COMMANDS = ["cheatGrantResources", "build", "buyWarMachine", "battleAction", "castAdventureSpell", "creatureCast", "catapultShot"];

const UNKNOWN_IDS: Record<string, () => { world: World; cmd: Command }> = {
  cheatGrantResources: () => {
    const { state } = small(true);
    return { world: createWorld(state), cmd: { type: "cheatGrantResources", resources: { mana: 5 } as never } };
  },
  build: () => {
    const { state } = small();
    state.players[0].resources.gold = 1_000_000;
    const town = addTown(state, FIRST_FACTION(), ["villageHall"], { x: 10, y: 10, owner: 0 });
    return { world: createWorld(state), cmd: { type: "build", townId: town.id, building: "noSuchBuilding" } };
  },
  buyWarMachine: () => {
    const { state } = small();
    state.players[0].resources.gold = 1_000_000;
    const town = addTown(state, FIRST_FACTION(), ["villageHall", "blacksmith"], { x: 10, y: 10, owner: 0 });
    const heroId = addHero(state, { x: town.x, y: town.y }).id;
    town.visitingHeroId = heroId;
    return { world: createWorld(state), cmd: { type: "buyWarMachine", townId: town.id, heroId, machine: "noSuchMachine" } };
  },
  battleAction: () => {
    // A cast naming a spell id that is not a SPELLS key, on the hero's own turn with a book and mana.
    const { world } = spellBattle(["magicArrow"]);
    return { world, cmd: { type: "battleAction", action: { type: "cast", spell: "noSuchSpell", target: null } } };
  },
  castAdventureSpell: () => {
    // A hero with a book and mana names a spell id that is not a SPELLS key.
    const { state, heroId } = small();
    state.heroes[0].artifacts.equipped.spellbook = "spellbook";
    state.heroes[0].mana = 100;
    return { world: createWorld(state), cmd: { type: "castAdventureSpell", heroId, spell: "noSuchSpell" } };
  },
  creatureCast: () => {
    // A creature's cast (battle action) naming a spell id that is not a SPELLS key.
    const { world } = spellBattle([]);
    return { world, cmd: { type: "battleAction", action: { type: "creatureCast", spell: "noSuchSpell", target: enemyHex(world) } } };
  },
  catapultShot: () => {
    // The catapult's turn in a siege, aimed at a part that is no wall segment, gate or tower of the layout.
    const { world } = siegeWorld();
    toMachineTurn(world, "catapult");
    return { world, cmd: { type: "battleAction", action: { type: "catapultShot", segment: "noSuchSegment" } } };
  },
};

/**
 * A world (seed 3 of the generator) whose first hero, with basic Ballistics and
 * 30 creatures of its faction's seventh tier, besieges the fortified,
 * garrisoned neutral town; the battle has begun.
 */
function siegeWorld(): { world: World; heroId: number; townId: number } {
  const state = generateGame(gameOptions(3));
  const hero = state.heroes[0];
  const faction = HEROES[hero.defId].faction;
  hero.army = [{ creature: FACTIONS[faction].creatures[7].base, count: 30 }];
  hero.skills = [...hero.skills.filter((x) => x.id !== "ballistics"), { id: "ballistics", level: 1 }];
  const town = state.objects.find((o) => o.kind === "town" && o.owner === null)!;
  const world = createWorld(state);
  expect(dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "town", id: town.id } }).ok).toBe(true);
  expect(world.state.battle?.siege).not.toBeNull();
  return { world, heroId: hero.id, townId: town.id };
}

/** Plays the battle AI's actions until the active unit is the side-0 war machine `machine`. */
function toMachineTurn(world: World, machine: string): void {
  for (let i = 0; i < 300; i++) {
    const b = world.state.battle!;
    if (activeUnit(b)?.machine === machine && activeUnit(b)?.side === 0) return;
    expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, b) }).ok).toBe(true);
  }
  throw new Error(`no ${machine} turn`);
}

/**
 * A world in a battle of a hero with the book, `spells`, spell power 2, no
 * skills and plenty of mana against a stack of bandits, advanced (by the
 * battle AI) to the first turn of a unit of the hero's side.
 */
function spellBattle(spells: string[], count = 30): { world: World; heroId: number } {
  const { state, heroId } = small();
  const hero = state.heroes[0];
  hero.spells = [...spells];
  hero.artifacts.equipped.spellbook = "spellbook";
  hero.primary.power = 2;
  hero.skills = [];
  hero.mana = 500;
  const monsterId = addMonster(state, { x: 4, y: 8, creature: "bandit", count }).id;
  const world = createWorld(state);
  expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } }).ok).toBe(true);
  toOwnTurn(world);
  return { world, heroId };
}

/** Plays the battle AI's actions until a unit of side 0 acts and the hero has not cast this round. */
function toOwnTurn(world: World): void {
  for (let i = 0; i < 200; i++) {
    const b = world.state.battle!;
    if (activeUnit(b)?.side === 0 && !b.sides[0].castThisRound) return;
    expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, b) }).ok).toBe(true);
  }
  throw new Error("no own turn");
}

/** The hex of the first living enemy unit. */
const enemyHex = (world: World) => {
  const u = world.state.battle!.units.find((x) => x.side === 1 && x.count > 0)!;
  return { x: u.x, y: u.y };
};

describe("a hero's last stack too heavy for the hero it goes to", () => {
  // Authority of level 1 is 107, a paladin weighs 17.
  const paladins = (count: number) => [{ creature: "paladin", count, exp: 30 }];
  const militia = [{ creature: "militia", count: 5 }];

  function meeting(): { state: GameState; giver: Hero; taker: Hero } {
    const state = flatWorld(16, 16);
    return { state, giver: addHero(state, { x: 3, y: 8, army: paladins(15) }), taker: addHero(state, { x: 4, y: 8, army: militia }) };
  }
  function region(): { state: GameState; giver: Hero; taker: Hero } {
    const state = openLands();
    const town = regionTown(state, 0, 0);
    const giver = addRegionHero(state, town, "garrison", { army: paladins(15) });
    return { state, giver, taker: addRegionHero(state, town, "visiting", { army: militia }) };
  }

  for (const [place, make] of [["two heroes who meet", meeting], ["the heroes of a region", region]] as const) {
    it(`${place}: refused whole with the number that fits, which goes`, () => {
      const { state, giver, taker } = make();
      const world = createWorld(state);
      const cmd: Command = { type: "moveStack", from: { kind: "hero", heroId: giver.id }, fromSlot: 0, to: { kind: "hero", heroId: taker.id }, toSlot: 1 };
      const before = JSON.stringify(state);
      expect(dispatch(world, cmd)).toEqual({ ok: false, reason: "authority", most: 6 });
      expect(JSON.stringify(state)).toBe(before);
      expect(dispatch(world, { ...cmd, count: 6 })).toMatchObject({ ok: true });
      expect([giver.army, taker.army]).toEqual([paladins(9), [...militia, ...paladins(6)]]);
      // Nothing more fits: the giver keeps its last stack.
      expect(dispatch(world, cmd)).toEqual({ ok: false, reason: "rule" });
    });
  }
});

describe("unknown ids", () => {
  it("has a case for every command with a content-id field", () => {
    expect(Object.keys(UNKNOWN_IDS)).toEqual(ID_FIELD_COMMANDS);
  });

  for (const [type, make] of Object.entries(UNKNOWN_IDS)) {
    it(`refuses ${type} naming an unknown id`, () => {
      const { world, cmd } = make();
      expectRefused(world, cmd, "invalid");
    });
  }

  // A guard target names a dwelling or map artifact whose guard stands: another object or an unknown id is refused.
  for (const type of ["startBattle", "quickBattle"] as const) {
    it(`refuses ${type} with a guard target naming a non-guarded object`, () => {
      const { state, heroId } = small();
      const dwelling = { id: state.nextId++, kind: "dwelling" as const, x: 10, y: 10, creature: "militia", owner: null, available: 5 };
      const monster = addMonster(state, { x: 6, y: 6, creature: "bandit", count: 2 });
      state.objects.push(dwelling);
      const world = createWorld(state);
      expectRefused(world, { type, heroId, target: { kind: "guard", id: dwelling.id } }, "invalid");
      expectRefused(world, { type, heroId, target: { kind: "guard", id: monster.id } }, "invalid");
      expectRefused(world, { type, heroId, target: { kind: "guard", id: 12345 } }, "invalid");
    });
  }
});

describe("cheats", () => {
  it("refuses every cheat command when cheats are off", () => {
    const world = createWorld(small(false).state);
    expectRefused(world, { type: "cheatRevealMap" }, "invalid");
    expectRefused(world, { type: "cheatGrantResources", resources: { gold: 500 } }, "invalid");
  });

  it("reveals the map when cheats are on", () => {
    const world = createWorld(small(true).state);
    // createWorld reveals everything while FOG_OF_WAR is off: start from an unexplored map.
    world.state.players[world.state.currentPlayer].explored.fill(0);
    const r = dispatch(world, { type: "cheatRevealMap" });
    expect(r).toEqual({ ok: true, events: [{ type: "fogChanged" }] });
    expect(world.state.players[world.state.currentPlayer].explored.every((v) => v === 1)).toBe(true);
  });

  it("refuses cheatGrantExperience when cheats are off and grants experience when they are on", () => {
    const off = small(false);
    expectRefused(createWorld(off.state), { type: "cheatGrantExperience", heroId: off.heroId, amount: 500 }, "invalid");
    const on = small(true);
    const world = createWorld(on.state);
    const hero = world.state.heroes[0];
    const exp = hero.exp;
    const r = dispatch(world, { type: "cheatGrantExperience", heroId: on.heroId, amount: 500 });
    expect(r.ok && r.events.some((e) => e.type === "expGained")).toBe(true);
    expect(hero.exp).toBeGreaterThan(exp);
    expectRefused(world, { type: "cheatGrantExperience", heroId: on.heroId, amount: 0 }, "invalid");
  });

  it("grants resources when cheats are on", () => {
    const world = createWorld(small(true).state);
    const own = world.state.players[world.state.currentPlayer].resources;
    const gold = own.gold;
    const wood = own.wood;
    expect(dispatch(world, { type: "cheatGrantResources", resources: { gold: 500, wood: 7 } })).toEqual({ ok: true, events: [] });
    expect(own.gold).toBe(gold + 500);
    expect(own.wood).toBe(wood + 7);
  });

  it("refuses cheatEliminatePlayer when cheats are off and eliminates the player when they are on", () => {
    const off = createWorld(generateGame(gameOptions(3)));
    expectRefused(off, { type: "cheatEliminatePlayer", playerId: 1 }, "invalid");
    const world = createWorld(generateGame(gameOptions(3, { cheats: true })));
    const r = dispatch(world, { type: "cheatEliminatePlayer", playerId: 1 });
    expect(r.ok && r.events).toEqual([
      { type: "playerDefeated", playerId: 1 },
      { type: "gameOver", winner: 0 },
    ]);
    expect(world.state.players[1].eliminated).toBe(true);
    expect(world.state.heroes.some((h) => h.owner === 1)).toBe(false);
    expect(world.state.objects.some((o) => o.kind === "town" && o.owner === 1)).toBe(false);
  });

  it("keeps the flag through a save", () => {
    const state = generateGame(gameOptions(3, { cheats: true }));
    expect(deserializeGame(serializeGame(state)).cheats).toBe(true);
  });
});

describe("the cheat that gives a stack experience", () => {
  const scene = () => {
    const state = flatWorld(12, 12);
    state.cheats = true;
    const hero = addHero(state, { x: 5, y: 5, army: [{ creature: stageCreature(1, 1), count: 9 }, { creature: stageCreature(1), count: 5 }] });
    const world = createWorld(state);
    const give = (slot: number, amount: number) => dispatch(world, { type: "cheatGrantStackExperience", ref: { kind: "hero", heroId: hero.id }, slot, amount });
    return { state, hero, give };
  };

  it("adds as a victory does, never above the limit of the stage", () => {
    const cleanup = installStageFaction();
    try {
      const { hero, give } = scene();
      expect(give(1, 12).ok).toBe(true);
      expect(hero.army[1].exp).toBe(12);
      give(1, 1000);
      // The limit of stage 0, then of stage I.
      expect(hero.army[1].exp).toBe(30);
      give(0, 1000);
      expect(hero.army[0].exp).toBe(80);
    } finally {
      cleanup();
    }
  });

  it("serves only a game made with cheats and only a stack of the player", () => {
    const cleanup = installStageFaction();
    try {
      const { state, hero, give } = scene();
      const invalid = { ok: false, reason: "invalid" };
      expect(give(0, 0)).toEqual(invalid);
      hero.owner = 1;
      expect(give(0, 5)).toEqual(invalid);
      hero.owner = 0;
      state.cheats = false;
      expect(give(0, 5)).toEqual(invalid);
    } finally {
      cleanup();
    }
  });
});

describe("replay", () => {
  /** A hero, a stack it walks up to and fights, and a second stack next to that spot for the quick battle. */
  function build(): { world: World; heroId: number; firstId: number; secondId: number; townId: number; serviceId: number } {
    const state = flatWorld(16, 16);
    state.cheats = true;
    // A spellcaster stack (archdruid: bless on an ally) for a creature's cast in the battle.
    const hero = addHero(state, {
      x: 3,
      y: 8,
      book: true,
      spells: ["magicArrow", "visions"],
      army: [
        { creature: Object.keys(CREATURES)[0], count: 10 },
        { creature: "archdruid", count: 2 },
      ],
    });
    hero.mana = 200;
    const heroId = hero.id;
    const firstId = addMonster(state, { x: 8, y: 8, creature: "bandit", count: 4 }).id;
    const secondId = addMonster(state, { x: 8, y: 7, creature: "bandit", count: 2 }).id;
    const faction = FIRST_FACTION();
    const town = addTown(state, faction, [...FACTIONS[faction].startingBuildings, "dwelling1Upgrade1"], { x: 12, y: 12, owner: 0 });
    town.garrison = [{ creature: FACTIONS[faction].creatures[1].base, count: 5, exp: 60 }];
    const townId = town.id;
    // A second own town with a tavern and a blacksmith for the town-service commands.
    const serviceId = addTown(state, faction, [...FACTIONS[faction].startingBuildings, "blacksmith"], { x: 4, y: 13, owner: 0 }).id;
    return { world: createWorld(state), heroId, firstId, secondId, townId, serviceId };
  }

  it("one command log on two equal worlds gives byte-identical states", () => {
    const a = build();
    const b = build();
    const log: Command[] = [];
    const failures: string[] = [];
    const play = (world: World, cmd: Command, name: string): CommandResult => {
      const r = dispatch(world, cmd);
      if (!r.ok) failures.push(`${name}: ${cmd.type} refused (${r.reason})`);
      return r;
    };
    const record = (cmd: Command) => {
      log.push(cmd);
      play(a.world, cmd, "first world");
    };

    // Town: gold by cheat, a building, a hire into the garrison and the advancement of a grown stack there.
    record({ type: "cheatGrantResources", resources: { gold: 50000, wood: 50, ore: 50 } });
    record({ type: "build", townId: a.townId, building: "marketplace" });
    record({ type: "recruit", townId: a.townId, creature: FACTIONS[FIRST_FACTION()].creatures[1].base, count: 5, to: "garrison" });
    record({ type: "advanceStack", townId: a.townId, ref: { kind: "garrison", townId: a.townId }, slot: 0, to: stageForms(FACTIONS[FIRST_FACTION()].creatures[1], 1)[0] });
    // Town services: a trade at the new marketplace, a hire, a war machine for the hired hero, and the hero into the garrison.
    record({ type: "trade", townId: a.townId, give: "gold", take: "ore", amount: 2 });
    record({ type: "hireHero", townId: a.serviceId, slot: 0 });
    const service = () => a.world.state.objects.find((o) => o.id === a.serviceId);
    const svc = service();
    const hiredId = svc?.kind === "town" ? svc.visitingHeroId : null;
    record({ type: "buyWarMachine", townId: a.serviceId, heroId: hiredId ?? -1, machine: FACTIONS[FIRST_FACTION()].blacksmithMachines[0] });
    record({ type: "swapTownHeroes", townId: a.serviceId });
    // An adventure spell on the map.
    record({ type: "castAdventureSpell", heroId: a.heroId, spell: "visions" });
    record({ type: "planRoute", heroId: a.heroId, target: { x: 7, y: 8 } });
    for (let i = 0; i < 20 && (a.world.state.heroes[0]?.path.length ?? 0) > 0; i++) record({ type: "moveStep", heroId: a.heroId });
    const walkedTo = a.world.state.heroes[0] && { x: a.world.state.heroes[0].x, y: a.world.state.heroes[0].y };
    record({ type: "endTurn" });
    record({ type: "endTurn" });
    record({ type: "startBattle", heroId: a.heroId, target: { kind: "monster", id: a.firstId } });
    // The battle: on each own turn the hero casts its arrow at an enemy once per round, then the AI acts.
    for (let i = 0; i < 500 && a.world.state.battle; i++) {
      const battle = a.world.state.battle;
      if (activeUnit(battle)?.side === 0 && !battle.sides[0].castThisRound && a.world.state.heroes[0].mana >= 5) {
        record({ type: "battleAction", action: { type: "cast", spell: "magicArrow", target: enemyHex(a.world) } });
        continue;
      }
      // A spellcaster on its turn blesses itself while it has casts left.
      const active = activeUnit(battle);
      if (active?.creature === "archdruid" && active.castsLeft > 0) {
        record({ type: "battleAction", action: { type: "creatureCast", spell: "bless", target: { x: active.x, y: active.y } } });
        continue;
      }
      record({ type: "battleAction", action: chooseAction(a.world.state, battle) });
    }
    record({ type: "quickBattle", heroId: a.heroId, target: { kind: "monster", id: a.secondId } });
    // Level-ups: experience by cheat, then one choice for each pending level, in order, and the title of level 5.
    record({ type: "cheatGrantExperience", heroId: a.heroId, amount: 5000 });
    const pending = a.world.state.heroes[0]?.levelUps.length ?? 0;
    for (let i = 0; i < 10; i++) {
      const cmd = answer(a.world.state.heroes[0], (i % 2) as 0 | 1);
      if (cmd) record(cmd);
    }
    record({ type: "endTurn" });

    for (const cmd of log) play(b.world, cmd, "second world");

    expect(failures, "every-command-ok").toEqual([]);
    expect(JSON.stringify(b.world.state), "byte-identical").toBe(JSON.stringify(a.world.state));
    // The log did what it describes: the hero walked up to the first stack and fought both.
    expect(walkedTo).toEqual({ x: 7, y: 8 });
    expect(log.filter((c) => c.type === "battleAction").length).toBeGreaterThan(0);
    expect(log.filter((c) => c.type === "battleAction" && c.action.type === "cast").length).toBeGreaterThan(0);
    expect(log.filter((c) => c.type === "battleAction" && c.action.type === "creatureCast").length).toBeGreaterThan(0);
    expect(log.filter((c) => c.type === "castAdventureSpell").length).toBe(1);
    expect(a.world.state.objects.some((o) => o.id === a.firstId)).toBe(false);
    expect(pending).toBeGreaterThanOrEqual(2);
    expect(log.filter((c) => c.type === "chooseLevelUpSkill").length).toBe(pending);
    expect(log.filter((c) => c.type === "chooseRank").length).toBe(1);
    expect(a.world.state.heroes[0].ranks).toHaveLength(1);
    const town = a.world.state.objects.find((o) => o.id === a.townId);
    expect(town).toMatchObject({ garrison: [{ creature: stageForms(FACTIONS[FIRST_FACTION()].creatures[1], 1)[0], count: 10 }] });
    expect(town?.kind === "town" && town.built).toContain("marketplace");
    // The town services ran: the hired hero holds its machine and now leads the second town's garrison.
    expect(hiredId).not.toBeNull();
    expect(service()).toMatchObject({ garrisonHeroId: hiredId, visitingHeroId: null });
    const machine = FACTIONS[FIRST_FACTION()].blacksmithMachines[0];
    expect(a.world.state.heroes.find((h) => h.id === hiredId)?.artifacts.equipped[machine]).toBe(machine);
  });

  it("a log with captivity replays byte-identically, also through a save after every day", () => {
    const start = (): World => {
      const { state, towns } = captivityWorld();
      const one = [{ creature: "militia", count: 1 }];
      placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 23, y: 5, army: [{ creature: "militia", count: 12 }] });
      placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 22, y: 5, army: one });
      placeHero(state, { defId: FOREST_HEROES[1], owner: 1, x: 22, y: 6, army: one });
      towns[1].garrison = [{ creature: "militia", count: 300 }];
      return createWorld(state);
    };
    const a = start();
    const [mine, theirs, other] = a.state.heroes.map((h) => h.id);
    const [home, foreign] = a.state.objects.map((o) => o.id);
    const log: Command[] = [];
    const seen: string[] = [];
    const record = (cmd: Command) => {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) seen.push(...r.events.map((e) => e.type));
      expect(misplacedHeroes(a.state)).toEqual([]);
      log.push(cmd);
    };
    /** Fights to the end: a side that would leave the battle stays. */
    const fight = (target: BattleTarget) => {
      record({ type: "startBattle", heroId: mine, target });
      while (a.state.battle) {
        const action = chooseAction(a.state, a.state.battle);
        record({ type: "battleAction", action: action.type === "retreat" || action.type === "surrender" ? { type: "defend" } : action });
      }
      while (a.state.heroes.some((h) => h.id === mine && h.levelUps.length > 0)) record({ type: "chooseLevelUpSkill", heroId: mine, choice: 0 });
    };
    const nextDay = (days: number) => {
      const until = a.state.day + days;
      while (a.state.day < until) record({ type: "endTurn" });
    };
    // Player 0 takes two heroes of player 1, lets one go, forbids and allows the ransom of the other, then loses its own hero at the town's walls.
    fight({ kind: "hero", id: theirs });
    fight({ kind: "hero", id: other });
    record({ type: "releaseCaptive", heroId: other });
    record({ type: "setRansomAllowed", heroId: theirs, allowed: false });
    record({ type: "setRansomAllowed", heroId: theirs, allowed: true });
    fight({ kind: "town", id: foreign });
    expect(a.state.captives.map((c) => [c.hero.id, c.holder])).toEqual([
      [theirs, 0],
      [mine, 1],
    ]);
    nextDay(1);
    record({ type: "ransomHero", heroId: mine, townId: home });
    record({ type: "swapTownHeroes", townId: home });
    nextDay(13);
    record({ type: "recruitCaptive", heroId: theirs });
    expect(a.state.heroes.map((h) => [h.id, h.owner])).toEqual([
      [mine, 0],
      [theirs, 0],
    ]);
    for (const type of ["heroCaptured", "captiveReleased", "heroRansomed", "captiveReady", "captiveJoined"]) expect(seen).toContain(type);

    let b = start();
    let day = 0;
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      if (b.state.day === day) continue;
      day = b.state.day;
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a log with errands replays byte-identically, also through a save after every day", () => {
    const start = (): World => {
      const { state, towns } = captivityWorld();
      const guest = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: towns[0].x, y: towns[0].y, level: 3, army: [{ creature: "militia", count: 12 }] });
      towns[0].visitingHeroId = guest.id;
      const inside = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: towns[0].x, y: towns[0].y, army: [{ creature: "archer", count: 5 }] });
      towns[0].garrisonHeroId = inside.id;
      state.day = 6;
      state.rngState = 5;
      return createWorld(state);
    };
    const a = start();
    const [guest, inside] = a.state.heroes.map((h) => h.id);
    const home = a.state.objects[0].id;
    const me = a.state.players[0];
    const log: Command[] = [];
    const seen: string[] = [];
    const outcomes: string[] = [];
    const record = (cmd: Command) => {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) {
        seen.push(...r.events.map((e) => e.type));
        for (const e of r.events) if (e.type === "heroReturned") outcomes.push(e.outcome);
      }
      expect(misplacedHeroes(a.state)).toEqual([]);
      log.push(cmd);
    };
    // Nine weeks: whoever stands in the town goes on the first errand of the board, whoever is back makes its choices.
    for (let day = 0; day < 63; day++) {
      for (let i = 0; i < 3; i++) record({ type: "endTurn" });
      for (const id of [guest, inside]) {
        const hero = a.state.heroes.find((h) => h.id === id);
        if (!hero) continue;
        for (let cmd = answer(hero); cmd; cmd = answer(hero)) record(cmd);
        const slot = me.errands.findIndex((o) => o !== null);
        const cmd = { type: "sendOnErrand" as const, heroId: id, townId: home, slot };
        if (slot >= 0 && errandRefusal(a.state, 0, cmd) === null) record(cmd);
      }
    }
    expect(a.state.day).toBe(69);
    for (const type of ["errandsRefreshed", "heroSentOnErrand", "heroReturned", "levelUp", "rankChosen"]) expect(seen).toContain(type);
    expect(new Set(outcomes)).toEqual(new Set(["success", "nothing", "wound"]));
    expect(outcomes.length).toBeGreaterThan(20);

    let b = start();
    let day = b.state.day;
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      if (b.state.day === day) continue;
      day = b.state.day;
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a hero away on an errand comes back the same from the running game and from a save made while it was away", () => {
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: towns[0].x, y: towns[0].y, army: [{ creature: "militia", count: 12 }] });
    towns[0].visitingHeroId = hero.id;
    state.players[0].errands = [{ errand: "trackBeast", step: null }];
    state.rngState = 1;
    const live = createWorld(state);
    const nextDay = (world: World) => {
      const events: string[] = [];
      for (let i = 0; i < 3; i++) {
        const r = dispatch(world, { type: "endTurn" });
        if (r.ok) events.push(...r.events.map((e) => JSON.stringify(e)));
      }
      return events;
    };
    expect(dispatch(live, { type: "sendOnErrand", heroId: hero.id, townId: towns[0].id, slot: 0 })).toMatchObject({ ok: true });
    // Not a hero on the map: nobody may name it, and its town has no defender.
    expect(live.state.heroes).toEqual([]);
    expect(dispatch(live, { type: "setAsleep", heroId: hero.id, asleep: true })).toEqual({ ok: false, reason: "invalid" });
    const saved = createWorld(deserializeGame(serializeGame(live.state)));
    expect(saved.state).toEqual(live.state);
    const days = [1, 2, 3].map(() => [nextDay(live), nextDay(saved)]);
    for (const [here, there] of days) expect(there).toEqual(here);
    expect(days[2][0].some((e) => e.includes('"heroReturned"'))).toBe(true);
    expect(JSON.stringify(saved.state)).toBe(JSON.stringify(live.state));
    expect(live.state.heroes).toMatchObject([{ id: hero.id, x: 4, y: 4 }]);
  });

  it("a log with bonds replays byte-identically, also through a save after every command", () => {
    const start = (): World => {
      const { state, towns } = captivityWorld();
      // Two friends in the human's town, and two rivals side by side on the map.
      const guest = placeHero(state, { defId: "orderChaplainHale", owner: 0, x: towns[0].x, y: towns[0].y });
      const inside = placeHero(state, { defId: "forestHunterBriar", owner: 0, x: towns[0].x, y: towns[0].y });
      towns[0].visitingHeroId = guest.id;
      towns[0].garrisonHeroId = inside.id;
      placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: [{ creature: "militia", count: 40 }] });
      placeHero(state, { defId: "forestHunterThorn", owner: 1, x: 11, y: 10 });
      return createWorld(state);
    };
    const a = start();
    const [, , mine, theirs] = a.state.heroes.map((h) => h.id);
    const log: Command[] = [];
    const seen: string[] = [];
    const record = (cmd: Command) => {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) seen.push(...r.events.map((e) => e.type));
      log.push(cmd);
    };
    record({ type: "startBattle", heroId: mine, target: { kind: "hero", id: theirs } });
    expect(a.state.battle?.sides.map((s) => s.bonuses.map((x) => x.source))).toEqual([[{ kind: "bond", id: "holtThorn" }], [{ kind: "bond", id: "holtThorn" }]]);
    while (a.state.battle) {
      const action = chooseAction(a.state, a.state.battle);
      record({ type: "battleAction", action: action.type === "retreat" || action.type === "surrender" ? { type: "defend" } : action });
    }
    for (let hero = a.state.heroes.find((h) => h.id === mine); hero && hero.levelUps.length > 0; ) record({ type: "chooseLevelUpSkill", heroId: mine, choice: 0 });
    for (let i = 0; i < 3; i++) record({ type: "endTurn" });
    expect(seen).toContain("bondScene");
    expect(seen).toContain("bondMet");
    expect([a.state.bondsMet, a.state.scenesShown]).toEqual([["haleBriar"], ["holtThorn:battle", "haleBriar:town"]]);

    let b = start();
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a log with grown stacks replays byte-identically, also through a save after every command and in the middle of a battle", () => {
    const start = (): World => {
      const { state, towns } = captivityWorld();
      towns[0].built.push("dwelling1", "dwelling1Upgrade1", "dwelling2");
      towns[0].available = [40, 40, 0, 0, 0, 0, 0];
      const { x, y } = towns[0];
      const guest = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x, y, army: [{ creature: "slinger", count: 60, exp: 25 }, { creature: "shieldbearer", count: 20 }] });
      const inside = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x, y, army: [{ creature: "slinger", count: 5 }] });
      towns[0].visitingHeroId = guest.id;
      towns[0].garrisonHeroId = inside.id;
      for (const creature of ["militia", "slinger"]) addMonster(state, { x: x + 1, y: y + 1, creature, count: 50 });
      return createWorld(state);
    };
    const a = start();
    const [guest, inside] = a.state.heroes.map((h) => h.id);
    const home = a.state.objects[0].id;
    const monsters = a.state.objects.filter((o) => o.kind === "monster").map((o) => o.id);
    const [mine, his] = [guest, inside].map((heroId) => ({ kind: "hero" as const, heroId }));
    const log: Command[] = [];
    const leveled: GameEvent[] = [];
    const record = (cmd: Command) => {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) leveled.push(...r.events.filter((e) => e.type === "stacksLeveled"));
      log.push(cmd);
    };
    const army = (heroId: number) => a.state.heroes.find((h) => h.id === heroId)!.army;
    const pending = () => {
      for (const hero of a.state.heroes) for (let cmd = answer(hero); cmd; cmd = answer(hero)) record(cmd);
    };
    record({ type: "startBattle", heroId: guest, target: { kind: "monster", id: monsters[0] } });
    expect(a.state.battle!.units.filter((u) => u.side === 0 && u.machine === null).map((u) => u.exp)).toEqual([25, undefined]);
    while (a.state.battle) record({ type: "battleAction", action: chooseAction(a.state, a.state.battle) });
    pending();
    const [, gained] = army(guest).map((s) => s.exp!);
    expect([10, 20]).toContain(gained);
    // A base creature keeps 30 at most: level 10, ready for its next stage. 10 points are level 4, 20 are level 7.
    expect(army(guest)[0].exp).toBe(30);
    const level = gained === 10 ? 4 : 7;
    expect(leveled).toEqual([{ type: "stacksLeveled", owner: 0, stacks: [{ creature: "slinger", before: 8, gained: 10, now: 10, ready: true }, { creature: "shieldbearer", before: 1, gained: level, now: level, ready: false }] }]);
    // Split, exchange, hire, advance, a second battle and the change of the two heroes.
    record({ type: "splitArmyStack", ref: mine, fromSlot: 0, toSlot: 2, count: 10 });
    record({ type: "moveStack", from: mine, fromSlot: 2, to: his, toSlot: 0 });
    expect(army(inside)).toEqual([{ creature: "slinger", count: 15, exp: Math.floor((10 * 30) / 15) }]);
    record({ type: "recruit", townId: home, creature: "shieldbearer", count: 7, to: "visiting" });
    record({ type: "advanceStack", townId: home, ref: mine, slot: 0, to: "hurler" });
    record({ type: "quickBattle", heroId: guest, target: { kind: "monster", id: monsters[1] } });
    pending();
    record({ type: "swapTownHeroes", townId: home });
    expect(army(guest)[0].creature).toBe("hurler");
    expect(army(guest)[0].exp).toBeGreaterThan(30);

    let b = start();
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a log with both directions of a stage advanced into, and with a replenishment, replays byte-identically, also through a save after every command", () => {
    const start = (): World => {
      const { state, towns } = captivityWorld();
      towns[0].built.push("dwelling4", "dwelling4Upgrade1", "dwelling6", "dwelling6Upgrade1");
      towns[0].available = [0, 0, 0, 30, 0, 30, 0];
      towns[1].built.push("fort");
      towns[1].garrison = [{ creature: "stoneBear", count: 12 }, { creature: "thornDruid", count: 12 }];
      const { x, y } = towns[0];
      towns[0].visitingHeroId = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x, y, level: 4, army: [{ creature: "crossbowman", count: 18, exp: 30 }, { creature: "templar", count: 4, exp: 60 }] }).id;
      state.objects.filter((o) => o.kind === "town").forEach((o) => state.players[0].explored.fill(1, o.y * 30, o.y * 30 + 30));
      return createWorld(state);
    };
    const a = start();
    const hero = a.state.heroes[0];
    const [home, foe] = a.state.objects.map((o) => o.id);
    const log: Command[] = [];
    const seen: GameEvent[] = [];
    const record = (cmd: Command) => {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) seen.push(...r.events);
      log.push(cmd);
    };
    const mine = { kind: "hero" as const, heroId: hero.id };
    record({ type: "splitArmyStack", ref: mine, fromSlot: 0, toSlot: 2, count: 9 });
    record({ type: "advanceStack", townId: home, ref: mine, slot: 0, to: "siegeCrossbowman" });
    record({ type: "advanceStack", townId: home, ref: mine, slot: 2, to: "heavyCrossbowman" });
    record({ type: "advanceStack", townId: home, ref: mine, slot: 1, to: "oathkeeper" });
    record({ type: "replenishStack", townId: home, ref: mine, slot: 1, count: 4, source: "stock" });
    expect(hero.army).toEqual([["siegeCrossbowman", 9], ["oathkeeper", 8], ["heavyCrossbowman", 9]].map(([creature, count]) => ({ creature, count, exp: 30 })));
    for (const to of ["heavyCrossbowman", "siegeCrossbowman"]) expect(dispatch(a, { type: "advanceStack", townId: home, ref: mine, slot: 0, to })).toEqual({ ok: false, reason: "rule" });
    // The walls of the other player's town, from the tile beside it.
    hero.x = 24;
    hero.y = 5;
    const from = JSON.stringify(a.state);
    log.length = 0;
    record({ type: "startBattle", heroId: hero.id, target: { kind: "town", id: foe } });
    expect(a.state.battle!.siege).not.toBeNull();
    while (a.state.battle) record({ type: "battleAction", action: chooseAction(a.state, a.state.battle) });
    expect(seen.map((e) => e.type)).toEqual(expect.arrayContaining(["stackAdvanced", "stackReplenished"]));

    let b = createWorld(deserializeGame(from));
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a battle with surrounded strikes replays byte-identically, also through a save in its middle", () => {
    const build = (): World => {
      const state = flatWorld(16, 16);
      const [first] = Object.keys(CREATURES);
      const hero = addHero(state, { x: 7, y: 8, army: [40, 30, 20, 10].map((count) => ({ creature: first, count })) });
      const monster = addMonster(state, { x: 8, y: 8, creature: "bandit", count: 60 });
      const world = createWorld(state);
      const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
      if (!start.ok) throw new Error(`startBattle refused (${start.reason})`);
      return world;
    };
    const a = build();
    const log: Command[] = [];
    const surrounded: number[] = [];
    for (let i = 0; i < 500 && a.state.battle; i++) {
      const cmd: Command = { type: "battleAction", action: chooseAction(a.state, a.state.battle) };
      log.push(cmd);
      const r = dispatch(a, cmd);
      expect(r.ok).toBe(true);
      if (r.ok) for (const e of r.events) if (e.type === "strike" && e.surround > 0) surrounded.push(e.surround);
    }
    expect(a.state.battle).toBeNull();
    expect(surrounded.length, "the log holds strikes with the surround bonus").toBeGreaterThan(0);
    let b = build();
    log.forEach((cmd, i) => {
      if (i === Math.floor(log.length / 2)) b = createWorld(deserializeGame(serializeGame(b.state)));
      expect(dispatch(b, cmd).ok).toBe(true);
    });
    expect(JSON.stringify(b.state), "byte-identical").toBe(JSON.stringify(a.state));
  });

  it("a battle with relief replays byte-identically, also through a save after every command", () => {
    const build = (): World => {
      const state = flatWorld(16, 16);
      const [first] = Object.keys(CREATURES);
      const shooter = Object.keys(CREATURES).find((id) => CREATURES[id].shots > 0)!;
      const hero = addHero(state, { x: 7, y: 8, army: [{ creature: first, count: 40 }, { creature: shooter, count: 20 }, { creature: first, count: 30 }] });
      hero.skills = [{ id: "tactics", level: 3 }];
      const monster = addMonster(state, { x: 8, y: 8, creature: "bandit", count: 60 });
      const world = createWorld(state);
      const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
      if (!start.ok) throw new Error(`startBattle refused (${start.reason})`);
      return world;
    };
    const a = build();
    const relief = a.state.battle!.relief;
    expect(relief.length).toBeGreaterThanOrEqual(4);
    const log: Command[] = [];
    for (let i = 0; i < 500 && a.state.battle; i++) {
      const cmd: Command = { type: "battleAction", action: chooseAction(a.state, a.state.battle) };
      log.push(cmd);
      expect(dispatch(a, cmd).ok).toBe(true);
      // Relief is laid once for the whole battle.
      if (a.state.battle) expect(a.state.battle.relief).toEqual(relief);
    }
    expect(a.state.battle).toBeNull();
    // The computer's shooter was put on relief by a command of its own.
    const placed = log.flatMap((c) => (c.type === "battleAction" && c.action.type === "tacticsMove" ? [c.action.to] : []));
    expect(placed.length).toBeGreaterThan(0);
    for (const to of placed) expect(relief.some((r) => r.x === to.x && r.y === to.y)).toBe(true);
    let b = build();
    for (const cmd of log) {
      expect(dispatch(b, cmd).ok).toBe(true);
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state), "byte-identical").toBe(JSON.stringify(a.state));
  });

  it("a battle with a banner handed over and fallen replays byte-identically, also through a save after every command", () => {
    const build = (): World => {
      const state = flatWorld(16, 16);
      // The strongest stack shoots, so the computer hands the banner to the other one, which the enemy then kills.
      const hero = addHero(state, { x: 7, y: 8, army: [{ creature: "giantLion", count: 1 }, { creature: "heavyCrossbowman", count: 60 }] });
      const monster = addMonster(state, { x: 8, y: 8, creature: "bandit", count: 400 });
      const world = createWorld(state);
      const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
      if (!start.ok) throw new Error(`startBattle refused (${start.reason})`);
      return world;
    };
    const a = build();
    const log: Command[] = [];
    const told: string[] = [];
    for (let i = 0; i < 500 && a.state.battle; i++) {
      const cmd: Command = { type: "battleAction", action: chooseAction(a.state, a.state.battle) };
      log.push(cmd);
      const r = dispatch(a, cmd);
      expect(r.ok).toBe(true);
      if (r.ok) told.push(...r.events.map((e) => e.type).filter((type) => type === "bannerPassed" || type === "bannerFallen"));
    }
    expect(a.state.battle).toBeNull();
    expect(told).toEqual(["bannerPassed", "bannerFallen"]);
    let b = build();
    for (const cmd of log) {
      expect(dispatch(b, cmd).ok).toBe(true);
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state), "byte-identical").toBe(JSON.stringify(a.state));
  });

  it("a log with a challenge replays byte-identically, also through a save after every command", () => {
    const start = (): World => {
      const { state } = captivityWorld();
      state.session.challenge = { id: "collector", dayLimit: 5, daysHeld: 0, hunts: [] };
      const loser = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 10, y: 10 });
      loser.artifacts.backpack = ["mossCloak", "starRobe"];
      const spare = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: 15, y: 15 });
      spare.artifacts.backpack = ["sageHood"];
      addMonster(state, { x: 11, y: 10, creature: "militia", count: 900 });
      return createWorld(state);
    };
    const a = start();
    const [loser, spare] = a.state.heroes.map((h) => h.id);
    const monster = a.state.objects.find((o) => o.kind === "monster")!.id;
    const log: Command[] = [
      { type: "quickBattle", heroId: loser, target: { kind: "monster", id: monster } },
      { type: "dismissHero", heroId: spare },
      ...Array.from({ length: 15 }, (): Command => ({ type: "endTurn" })),
    ];
    const falls: unknown[] = [];
    for (const cmd of log) {
      const r = dispatch(a, cmd);
      expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
      if (r.ok) falls.push(...r.events.filter((e) => e.type === "regaliaPartFell"));
    }
    expect(falls).toEqual([
      { type: "regaliaPartFell", artifact: "starRobe", x: 10, y: 10 },
      { type: "regaliaPartFell", artifact: "mossCloak", x: 9, y: 9 },
      { type: "regaliaPartFell", artifact: "sageHood", x: 15, y: 15 },
    ]);
    expect(a.state.day).toBe(5);
    expect(a.state.session.outcome).toEqual({ reason: "timeLimit", winner: null });

    let b = start();
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a log of the regions mode replays byte-identically, also through a save after every command", () => {
    const start = (): World => createWorld(newLandsGame(landsSetup({ seed: 9 })));
    const a = start();
    const log: Command[] = [];
    for (let i = 0; i < 6; i++) {
      const me = a.state.currentPlayer;
      const towns = a.state.objects.filter((o) => o.kind === "town" && o.owner === me);
      const hero = a.state.heroes.find((h) => h.owner === me)!;
      const goal = towns.find((o) => o.kind === "town" && o.visitingHeroId !== hero.id)!;
      const turn: Command[] = [
        { type: "build", townId: goal.id, building: ["marketplace", "blacksmith", "dwelling2"][Math.floor(i / 2)] },
        { type: "moveHeroToRegion", heroId: hero.id, regionId: goal.id },
        { type: "beginCampaign" },
        { type: "endTurn" },
      ];
      for (const cmd of turn) expect(dispatch(a, cmd), JSON.stringify(cmd)).toMatchObject({ ok: true });
      log.push(...turn);
    }
    expect([a.state.day, a.state.lands?.turn]).toEqual([21, 4]);
    let b = start();
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
  });

  it("a log of attacks on regions replays byte-identically, also through a save after every command", () => {
    const start = (): World => {
      const state = newLandsGame(landsSetup({ seed: 9 }));
      for (const hero of state.heroes) hero.army = [{ creature: "paladin", count: 30 }];
      return createWorld(state);
    };
    const a = start();
    const { state } = a;
    const log: Command[] = [];
    const give = (cmd: Command) => {
      const { ok } = dispatch(a, cmd);
      if (ok) log.push(cmd);
      return ok;
    };
    // Four turns: by hand on odd ones, quick on even ones, the first neighbour that may be attacked.
    for (let i = 0; i < 8; i++) {
      const hero = state.heroes.find((h) => h.owner === state.currentPlayer)!;
      give({ type: "beginCampaign" });
      while (hero.levelUps.length > 0 || pendingRank(hero)) {
        const rank = pendingRank(hero);
        expect(give(rank ? { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null })).toBe(true);
      }
      const from = state.objects.find((o) => o.kind === "town" && o.visitingHeroId === hero.id)!;
      expect(state.lands!.regions.find((r) => r.townId === from.id)!.neighbours.some((regionId) => give({ type: "attackRegion", heroId: hero.id, regionId, quick: i % 4 > 1 }))).toBe(true);
      for (let k = 0; k < 2000 && state.battle; k++) give({ type: "battleAction", action: chooseAction(state, state.battle) });
      while (hero.levelUps.length > 0 || pendingRank(hero)) {
        const rank = pendingRank(hero);
        expect(give(rank ? { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null })).toBe(true);
      }
      expect(give({ type: "endTurn" })).toBe(true);
    }
    expect(state.objects.filter((o) => o.kind === "town" && o.owner !== null).length).toBeGreaterThan(8);
    expect(log.some((c) => c.type === "battleAction")).toBe(true);
    let b = start();
    for (const cmd of log) {
      expect(dispatch(b, cmd)).toMatchObject({ ok: true });
      b = createWorld(deserializeGame(serializeGame(b.state)));
    }
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(state));
  });

  it("a siege of the fortified neutral town, with catapult shots and the capture, replays byte-identically", () => {
    const a = siegeWorld();
    const b = siegeWorld();
    expect(JSON.stringify(b.world.state)).toBe(JSON.stringify(a.world.state));
    const log: Command[] = [];
    for (let i = 0; i < 500 && a.world.state.battle; i++) {
      // The battle AI's choice for every unit, the controlled catapult's aim included.
      const cmd: Command = { type: "battleAction", action: chooseAction(a.world.state, a.world.state.battle) };
      log.push(cmd);
      expect(dispatch(a.world, cmd).ok).toBe(true);
    }
    for (const cmd of log) expect(dispatch(b.world, cmd).ok).toBe(true);
    expect(JSON.stringify(b.world.state), "byte-identical").toBe(JSON.stringify(a.world.state));
    // The log did what it describes: catapult shots, then the town taken by the besieging hero's player.
    expect(log.filter((c) => c.type === "battleAction" && c.action.type === "catapultShot").length).toBeGreaterThan(0);
    expect(a.world.state.battle).toBeNull();
    const town = a.world.state.objects.find((o) => o.id === a.townId);
    expect(town?.kind === "town" && town.owner).toBe(a.world.state.heroes.find((h) => h.id === a.heroId)?.owner);
  });
});

describe("challenges through dispatch", () => {
  /** The human's strong hero beside the weak ruler of player 1, whose second hero stands far away; the ruler of player 2 elsewhere. */
  function hunt(): { world: World; mine: Hero; ruler: Hero; second: Hero; third: Hero } {
    const { state } = captivityWorld();
    const army = (count: number) => [{ creature: "militia", count }];
    // Nobody of player 1 has a tavern to retreat to: the ruler fights to the end.
    for (const o of state.objects) if (o.kind === "town" && o.owner === 1) o.built = o.built.filter((id) => id !== "tavern");
    const fastest = Object.keys(CREATURES).reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));
    const swift = () => [{ creature: fastest, count: 500 }];
    const mine = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 10, y: 10, army: swift() });
    const ruler = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 11, y: 10, army: army(5) });
    const second = placeHero(state, { defId: FOREST_HEROES[1], owner: 1, x: 20, y: 20, army: army(5) });
    const third = placeHero(state, { defId: FOREST_HEROES[2], owner: 2, x: 12, y: 10, army: swift() });
    state.session.challenge = { id: "huntRuler", dayLimit: null, daysHeld: 0, hunts: [ruler, third].map((h) => ({ playerId: h.owner, heroDefId: h.defId, daysOff: 0 })) };
    return { world: createWorld(state), mine, ruler, second, third };
  }
  const fight = (world: World, hero: Hero, foe: Hero) => dispatch(world, { type: "quickBattle", heroId: hero.id, target: { kind: "hero", id: foe.id } });

  it("the ruler taken captive wins the hunt in that command; so it does with no town to hold it", () => {
    for (const homeless of [false, true]) {
      const { world, mine, ruler } = hunt();
      for (const o of world.state.objects) if (homeless && o.kind === "town" && o.owner === 0) o.owner = null;
      const r = fight(world, mine, ruler);
      expect(r.ok && r.events.at(-1)).toEqual({ type: "gameOver", winner: 0 });
      expect(world.state.session.outcome).toEqual({ reason: "challenge", winner: 0 });
      expect(world.state.captives.map((c) => c.hero.id)).toEqual(homeless ? [] : [ruler.id]);
    }
  });

  it("the ruler beaten by another opponent: its player's strongest hero is hunted, told in that command", () => {
    const { world, ruler, second, third } = hunt();
    world.state.currentPlayer = 2;
    const r = fight(world, third, ruler);
    expect(r.ok && r.events.at(-1)).toEqual({ type: "huntTargetChanged", playerId: 1, heroDefId: second.defId });
    expect(world.state.session.phase).toBe("playing");
  });

  it("the ruler that loses its own attack on neutrals is replaced too", () => {
    const { world, ruler, second } = hunt();
    const stack = addMonster(world.state, { x: 11, y: 11, creature: "militia", count: 900 });
    refreshWorld(world);
    world.state.currentPlayer = 1;
    const r = dispatch(world, { type: "quickBattle", heroId: ruler.id, target: { kind: "monster", id: stack.id } });
    expect(r.ok && r.events.at(-1)).toEqual({ type: "huntTargetChanged", playerId: 1, heroDefId: second.defId });
  });

  it("the battle's end names its beaten hero and how it left, and no hero when a stack lost", () => {
    const left = (exit: "retreat" | "surrender" | null, winner: 0 | 2) => {
      const { world, mine, ruler, third } = hunt();
      const b = createBattle(world.state, battleSetup(world.state, (winner === 0 ? mine : third).id, { kind: "hero", id: ruler.id }));
      b.winner = 0;
      if (exit) b.sides[1].exit = exit === "retreat" ? { kind: exit } : { kind: exit, cost: 10 };
      return finishBattle(world.state, b).flatMap((e) => (e.type === "battleFinished" ? [e.beaten] : []));
    };
    const { ruler } = hunt();
    expect(left(null, 0)).toEqual([{ defId: ruler.defId, owner: 1, winner: 0, left: "captured" }]);
    expect(left("retreat", 2)).toEqual([{ defId: ruler.defId, owner: 1, winner: 2, left: "retreat" }]);
    expect(left("surrender", 0)).toEqual([{ defId: ruler.defId, owner: 1, winner: 0, left: "surrender" }]);
    const { world, mine } = hunt();
    const stack = addMonster(world.state, { x: 9, y: 9, creature: "militia", count: 5 });
    refreshWorld(world);
    const r = dispatch(world, { type: "quickBattle", heroId: mine.id, target: { kind: "monster", id: stack.id } });
    expect(r.ok && r.events.filter((e) => e.type === "battleFinished" && "beaten" in e)).toEqual([]);
  });

  it("a dismissed carrier leaves its part where it stood, a refused dismissal leaves everything", () => {
    const { world, mine } = hunt();
    world.state.session.challenge.id = "collector";
    mine.artifacts.backpack = ["sageHood", "courierBoots"];
    const parts = () => world.state.objects.filter((o) => o.kind === "artifact").map((o) => [o.artifact, o.x, o.y]);
    const town = world.state.objects.find((o) => o.kind === "town" && o.owner === 0);
    if (town?.kind !== "town") throw new Error("no town");
    town.owner = null;
    expect(dispatch(world, { type: "dismissHero", heroId: mine.id })).toEqual({ ok: false, reason: "rule" });
    expect(parts()).toEqual([]);
    town.owner = 0;
    const r = dispatch(world, { type: "dismissHero", heroId: mine.id });
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["heroDismissed", "regaliaPartFell", "objectsChanged"]);
    expect(parts()).toEqual([["sageHood", 10, 10]]);
  });
});

describe("pending decisions", () => {
  it("pending level-up offers survive a save and resolve identically", () => {
    const { world, heroId } = pendingWorld();
    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Blocking: a move of that hero is refused on both with the same reason.
    expectRefused(world, { type: "moveStep", heroId }, "pendingChoice");
    expectRefused(copy, { type: "moveStep", heroId }, "pendingChoice");

    // Resolving: the same choice gives the same result and the same state, down to the next offer's draw.
    const ra = dispatch(world, { type: "chooseLevelUpSkill", heroId, choice: 1 });
    const rb = dispatch(copy, { type: "chooseLevelUpSkill", heroId, choice: 1 });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("an arena choice survives a save and resolves identically", () => {
    const { world, heroId, objectId } = visitWorld("arena");
    expect(world.state.heroes[0].pendingVisit).toEqual({ objectId, options: 2, declinable: false });
    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Blocking: a move of that hero and a decline of the non-declinable choice are refused on both alike.
    expectRefused(world, { type: "moveStep", heroId }, "pendingChoice");
    expectRefused(copy, { type: "moveStep", heroId }, "pendingChoice");
    expectRefused(world, { type: "resolveVisit", heroId, objectId, choice: null }, "invalid");
    expectRefused(copy, { type: "resolveVisit", heroId, objectId, choice: null }, "invalid");

    // Resolving: the same choice gives the same result and the same state.
    const ra = dispatch(world, { type: "resolveVisit", heroId, objectId, choice: 0 });
    const rb = dispatch(copy, { type: "resolveVisit", heroId, objectId, choice: 0 });
    expect(ra).toEqual({ ok: true, events: [{ type: "primaryChanged", heroId, skill: "attack", amount: 2 }] });
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
    expect(world.state.heroes[0].pendingVisit).toBeNull();
  });

  it("a chest choice survives a save and resolves identically", () => {
    const { world, heroId, objectId } = visitWorld("chest");
    expect(world.state.heroes[0].pendingVisit).toEqual({ objectId, options: 2, declinable: false });
    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Blocking: the end of turn, and a resolveVisit on the chest, are refused on both alike.
    expectRefused(world, { type: "endTurn" }, "pendingChoice");
    expectRefused(copy, { type: "endTurn" }, "pendingChoice");
    expectRefused(world, { type: "resolveVisit", heroId, objectId, choice: 0 }, "invalid");
    expectRefused(copy, { type: "resolveVisit", heroId, objectId, choice: 0 }, "invalid");

    const gold = world.state.players[0].resources.gold;
    const ra = dispatch(world, { type: "resolveChest", heroId, objectId, choice: "gold" });
    const rb = dispatch(copy, { type: "resolveChest", heroId, objectId, choice: "gold" });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
    expect(world.state.players[0].resources.gold).toBe(gold + 1500);
    expect(world.state.heroes[0].pendingVisit).toBeNull();
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
  });

  it("a battle in progress survives a save and resumes identically", () => {
    const { state, heroId } = small();
    const monsterId = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 4 }).id;
    const world = createWorld(state);
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } }).ok).toBe(true);

    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Blocking: a map command is refused on both while the battle waits for its next action.
    expectRefused(world, { type: "moveStep", heroId }, "battleState");
    expectRefused(copy, { type: "moveStep", heroId }, "battleState");

    // Resolving: the same battle action gives the same result and the same state.
    expect(world.state.battle).not.toBeNull();
    const action = chooseAction(world.state, world.state.battle!);
    const ra = dispatch(world, { type: "battleAction", action });
    const rb = dispatch(copy, { type: "battleAction", action });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("the hero's cast of the round survives a save; a second cast is refused alike on both", () => {
    const { world } = spellBattle(["magicArrow"]);
    expect(dispatch(world, { type: "battleAction", action: { type: "cast", spell: "magicArrow", target: enemyHex(world) } }).ok).toBe(true);
    expect(world.state.battle?.sides.map((x) => x.castThisRound)).toEqual([true, false]);
    expect(world.state.battle?.sides[0].spellsCast).toEqual(["magicArrow"]);

    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Blocking: the second cast of the round is refused on both with the same reason.
    const again: Command = { type: "battleAction", action: { type: "cast", spell: "magicArrow", target: enemyHex(world) } };
    expectRefused(world, again, "illegal");
    expectRefused(copy, again, "illegal");

    // Resolving: the same battle action gives the same result and the same state.
    const action = chooseAction(world.state, world.state.battle!);
    const ra = dispatch(world, { type: "battleAction", action });
    const rb = dispatch(copy, { type: "battleAction", action });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("a spell obstacle and a timed spell effect survive a save; the next round start gives equal states", () => {
    const { world } = spellBattle(["haste", "forceField"]);
    const own = activeUnit(world.state.battle!)!;
    expect(dispatch(world, { type: "battleAction", action: { type: "cast", spell: "haste", target: { x: own.x, y: own.y } } }).ok).toBe(true);
    // The next round (every unit defends, so nothing dies): the force field on the first free spot of the middle column.
    const round = world.state.battle!.round;
    for (let i = 0; i < 200 && world.state.battle && world.state.battle.round === round; i++) {
      expect(dispatch(world, { type: "battleAction", action: { type: "defend" } }).ok).toBe(true);
    }
    toOwnTurn(world);
    let placed = false;
    for (let y = 0; y < 10 && !placed; y++) placed = dispatch(world, { type: "battleAction", action: { type: "cast", spell: "forceField", target: { x: 7, y } } }).ok;
    expect(placed).toBe(true);
    const b = world.state.battle!;
    expect(b.spellObstacles.length).toBeGreaterThan(0);
    expect(b.units.some((u) => u.effects.some((e) => e.source.kind === "spell" && e.duration.kind === "rounds"))).toBe(true);

    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // Resolving: the same actions up to the next round start give the same results and states.
    const next = b.round + 1;
    for (let i = 0; i < 200 && world.state.battle && world.state.battle.round < next; i++) {
      const action = { type: "defend" } as const;
      const ra = dispatch(world, { type: "battleAction", action });
      const rb = dispatch(copy, { type: "battleAction", action });
      expect(ra.ok).toBe(true);
      expect(rb).toEqual(ra);
    }
    expect(world.state.battle?.round).toBe(next);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("cast obstacles keep their spell, damage and revealed flag through a save; the next round start gives equal states", () => {
    // SpellObstacle.spell, .damage and .revealed are part of the persisted shape.
    const { world } = spellBattle(["fireWall", "landMine"]);
    let placed = false;
    for (let y = 0; y < 10 && !placed; y++) placed = dispatch(world, { type: "battleAction", action: { type: "cast", spell: "fireWall", target: { x: 7, y } } }).ok;
    expect(placed).toBe(true);
    // The next round (every unit defends, so nothing walks into the fire): hidden mines on random free hexes.
    const round = world.state.battle!.round;
    for (let i = 0; i < 200 && world.state.battle && world.state.battle.round === round; i++) {
      expect(dispatch(world, { type: "battleAction", action: { type: "defend" } }).ok).toBe(true);
    }
    toOwnTurn(world);
    expect(dispatch(world, { type: "battleAction", action: { type: "cast", spell: "landMine", target: null } }).ok).toBe(true);
    const b = world.state.battle!;
    const wall = b.spellObstacles.filter((o) => o.spell === "fireWall");
    const mines = b.spellObstacles.filter((o) => o.spell === "landMine");
    expect(wall.length).toBeGreaterThan(0);
    expect(mines.length).toBeGreaterThan(0);
    expect(wall.length + mines.length).toBe(b.spellObstacles.length);
    // A wall of fire burns and is seen by both sides; a mine burns and is hidden from the enemy until touched.
    expect(wall.every((o) => o.obstacle === "fire" && o.damage > 0 && o.revealed)).toBe(true);
    expect(mines.every((o) => o.obstacle === "mine" && o.damage > 0 && !o.revealed)).toBe(true);

    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);
    const stored = copy.state.battle!.spellObstacles;
    expect(stored).toEqual(b.spellObstacles);
    for (const o of stored) expect(Object.keys(o).sort()).toEqual(["damage", "hex", "obstacle", "revealed", "roundsLeft", "side", "spell"]);
    expect(stored.map((o) => [o.spell, o.damage, o.revealed])).toEqual(b.spellObstacles.map((o) => [o.spell, o.damage, o.revealed]));

    // Resolving: the same actions up to the next round start give the same results and states.
    const next = b.round + 1;
    for (let i = 0; i < 200 && world.state.battle && world.state.battle.round < next; i++) {
      const action = { type: "defend" } as const;
      const ra = dispatch(world, { type: "battleAction", action });
      const rb = dispatch(copy, { type: "battleAction", action });
      expect(ra.ok).toBe(true);
      expect(rb).toEqual(ra);
    }
    expect(world.state.battle?.round).toBe(next);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("a siege in progress survives a save; the next action gives equal results and states", () => {
    const { world } = siegeWorld();
    // A catapult shot first, so a wall part may already be damaged.
    toMachineTurn(world, "catapult");
    expect(dispatch(world, { type: "battleAction", action: chooseAction(world.state, world.state.battle!) }).ok).toBe(true);
    expect(world.state.battle?.siege).not.toBeNull();
    const copy = saved(world);
    expect(copy.state.battle!.siege).toEqual(world.state.battle!.siege);
    // Resolving: the same actions give the same results and states, to the end of the siege.
    playAlike(world, copy);
  });

  it("a recorded exit survives a save and finishes alike; surrender against neutrals is refused on both", () => {
    const { world, heroId, foeId } = versus();
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "hero", id: foeId } }).ok).toBe(true);
    // A hand-built end: side 0 retreated, side 1 won.
    const b = world.state.battle!;
    b.sides[0].exit = { kind: "retreat" };
    b.winner = 1;
    b.activeId = -1;
    const copy = saved(world);
    expect(copy.state.battle!.sides[0].exit).toEqual({ kind: "retreat" });
    const ra = finishBattle(world.state, world.state.battle!);
    const rb = finishBattle(copy.state, copy.state.battle!);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
    expect(world.state.heroPool.some((e) => e.saved?.id === heroId)).toBe(true);

    // Against a wandering stack a surrender is refused alike, on the hero side's own turn, gold or not.
    const { world: w2 } = spellBattle([]);
    w2.state.players[0].resources.gold = 1_000_000;
    const c2 = saved(w2);
    expectRefused(w2, { type: "battleAction", action: { type: "surrender" } }, "illegal");
    expectRefused(c2, { type: "battleAction", action: { type: "surrender" } }, "illegal");
  });

  it("the battle sides' owner, hero, stack and town survive a save; the battle resolves alike", () => {
    const { world, heroId, foeId } = versus();
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "hero", id: foeId } }).ok).toBe(true);
    const sides = world.state.battle!.sides.map((x) => [x.owner, x.heroId, x.monsterId, x.townId]);
    expect(sides).toEqual([
      [0, heroId, null, null],
      [1, foeId, null, null],
    ]);
    const copy = saved(world);
    expect(copy.state.battle!.sides.map((x) => [x.owner, x.heroId, x.monsterId, x.townId])).toEqual(sides);
    // Blocking: a map command is refused alike while the battle waits.
    expectRefused(world, { type: "moveStep", heroId }, "battleState");
    expectRefused(copy, { type: "moveStep", heroId }, "battleState");
    playAlike(world, copy);
  });

  it("each unit's army of origin survives a save; survivors go back alike", () => {
    const { world, heroId, foeId } = versus();
    world.state.heroes[0].army = [
      { creature: "militia", count: 30 },
      { creature: "bandit", count: 5 },
    ];
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "hero", id: foeId } }).ok).toBe(true);
    const origin = world.state.battle!.units.map((u) => [u.side, u.ownerHeroId, u.slot]);
    expect(origin).toContainEqual([0, heroId, 1]);
    expect(origin).toContainEqual([1, foeId, 0]);
    const copy = saved(world);
    expect(copy.state.battle!.units.map((u) => [u.side, u.ownerHeroId, u.slot])).toEqual(origin);
    playAlike(world, copy);
  });

  it("the tactics phase and its columns survive a save; endTactics resolves alike, other actions are refused alike", () => {
    const { world, heroId, foeId } = versus();
    world.state.heroes[0].skills = [{ id: "tactics", level: 2 }];
    world.state.heroes.find((h) => h.id === foeId)!.skills = [];
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "hero", id: foeId } }).ok).toBe(true);
    const b = world.state.battle!;
    expect([b.phase, b.sides[0].tacticsColumns, b.sides[1].tacticsColumns]).toEqual(["tactics", 5, 0]);
    const copy = saved(world);
    // Blocking: any other battle action waits for the end of the phase.
    expectRefused(world, { type: "battleAction", action: { type: "defend" } }, "illegal");
    expectRefused(copy, { type: "battleAction", action: { type: "defend" } }, "illegal");
    const ra = dispatch(world, { type: "battleAction", action: { type: "endTactics" } });
    const rb = dispatch(copy, { type: "battleAction", action: { type: "endTactics" } });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(world.state.battle?.phase).toBe("fight");
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("a town's defending side and its building bonuses survive a save; the siege resolves alike", () => {
    const { world, heroId } = versus();
    const faction = FIRST_FACTION();
    TOWN_BUILDINGS[faction].testRampart = {
      kind: "special",
      cost: {},
      requires: [],
      effects: [{ kind: "defenderBonus", bonus: { type: "defense", value: 2, mode: "add", duration: { kind: "permanent" } } }],
    };
    try {
      const town = addTown(world.state, faction, ["testRampart"], { x: 6, y: 6, owner: 1 });
      town.garrison = [{ creature: "militia", count: 4 }];
      refreshWorld(world);
      expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "town", id: town.id } }).ok).toBe(true);
      const defender = world.state.battle!.sides[1];
      expect(defender.townId).toBe(town.id);
      expect(defender.bonuses.map((x) => [x.type, x.value, x.source.kind, x.source.id])).toEqual([["defense", 2, "building", "testRampart"]]);
      const copy = saved(world);
      expect(copy.state.battle!.sides[1]).toEqual(defender);
      playAlike(world, copy);
    } finally {
      delete TOWN_BUILDINGS[faction].testRampart;
    }
  });

  it("a town defended by its garrison and a hero survives a save; the battle resolves alike", () => {
    const { world, heroId, foeId } = versus();
    const town = addTown(world.state, FIRST_FACTION(), [], { x: 4, y: 8, owner: 1 });
    town.garrison = [{ creature: "bandit", count: 3 }];
    town.visitingHeroId = foeId;
    refreshWorld(world);
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "town", id: town.id } }).ok).toBe(true);
    const b = world.state.battle!;
    expect([b.sides[1].townId, b.sides[1].heroId]).toEqual([town.id, foeId]);
    expect(b.units.filter((u) => u.side === 1).map((u) => u.ownerHeroId)).toEqual([null, foeId]);
    const copy = saved(world);
    expectRefused(world, { type: "endTurn" }, "battleState");
    expectRefused(copy, { type: "endTurn" }, "battleState");
    playAlike(world, copy);
  });

  it("a guard battle survives a save; the same battle actions give equal results and states", () => {
    const { state, heroId } = small();
    state.heroes[0].army = [{ creature: "militia", count: 40 }];
    const dwelling = { id: state.nextId++, kind: "dwelling" as const, x: 4, y: 8, creature: "militia", owner: null, available: 5, guard: [{ creature: "militia", count: 6 }] };
    state.objects.push(dwelling);
    const world = createWorld(state);
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "guard", id: dwelling.id } }).ok).toBe(true);
    expect(world.state.battle!.sides.map((x) => x.guardObjectId)).toEqual([null, dwelling.id]);
    const copy = saved(world);
    expect(copy.state.battle!.sides.map((x) => x.guardObjectId)).toEqual([null, dwelling.id]);
    // Blocking: a map command is refused alike while the battle waits.
    expectRefused(world, { type: "moveStep", heroId }, "battleState");
    expectRefused(copy, { type: "moveStep", heroId }, "battleState");
    playAlike(world, copy);
    // The result reached the object on both: a won battle cleared the guard and flagged the dwelling.
    expect(copy.state.objects.find((o) => o.id === dwelling.id)).toEqual(world.state.objects.find((o) => o.id === dwelling.id));
    expect((world.state.objects.find((o) => o.id === dwelling.id) as { owner: number | null }).owner).toBe(0);
  });

  it("a stack's stored reaction survives a save and resolves identically", () => {
    const { state, heroId } = small();
    const monster = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 3 });
    monster.pendingReaction = { heroId, day: state.day, reaction: { kind: "joinForGold", cost: 285 } };
    state.players[0].resources.gold = 1000;
    const world = createWorld(state);

    const copy = createWorld(deserializeGame(serializeGame(world.state)));
    expect(copy.state).toEqual(world.state);

    // A command the stored reaction does not allow is refused on both with the same reason.
    expectRefused(world, { type: "letFlee", heroId, monsterId: monster.id }, "invalid");
    expectRefused(copy, { type: "letFlee", heroId, monsterId: monster.id }, "invalid");

    // Resolving: paying the price gives the same result and the same state on both.
    const ra = dispatch(world, { type: "acceptJoin", heroId, monsterId: monster.id, pay: true });
    const rb = dispatch(copy, { type: "acceptJoin", heroId, monsterId: monster.id, pay: true });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("an AI player's turn with a battle against a human hero and a pending level-up survives a save and resumes alike", () => {
    const { world, heroId, foeId } = sessionVersus();
    // The human ends the turn: the computer player's turn starts.
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
    expect(world.state.currentPlayer).toBe(1);
    // The human hero waits on a level-up offer (gained before, not chosen yet).
    addExperience(world.state, heroId, 3000);
    expect(world.state.heroes.find((h) => h.id === heroId)!.levelUps.length).toBeGreaterThan(0);
    // The computer's hero attacks the human hero: a battle the human plays.
    expect(dispatch(world, { type: "startBattle", heroId: foeId, target: { kind: "hero", id: heroId } }).ok).toBe(true);
    expect(world.state.battle).not.toBeNull();
    expect(world.state.commandCount).toBeGreaterThan(0);

    const copy = saved(world);

    // A non-battle command is refused alike on both.
    expectRefused(world, { type: "endTurn" }, "battleState");
    expectRefused(copy, { type: "endTurn" }, "battleState");

    // The same battle action gives the same result and the same state.
    const action = chooseAction(world.state, world.state.battle!);
    const ra = dispatch(world, { type: "battleAction", action });
    const rb = dispatch(copy, { type: "battleAction", action });
    expect(ra.ok).toBe(true);
    expect(rb).toEqual(ra);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(world.state));
  });

  it("a finished game survives a save and refuses commands with gameOver alike", () => {
    const { world, heroId } = sessionVersus(true);
    const r = dispatch(world, { type: "cheatEliminatePlayer", playerId: 1 });
    expect(r.ok && r.events.at(-1)).toEqual({ type: "gameOver", winner: 0 });
    expect(world.state.session.phase).toBe("over");
    const copy = saved(world);
    expect(copy.state.session).toEqual(world.state.session);
    for (const w of [world, copy]) {
      expectRefused(w, { type: "setAsleep", heroId, asleep: true }, "gameOver");
      expectRefused(w, { type: "endTurn" }, "gameOver");
    }
  });
});

/**
 * versus() as a two-player session: players 0 (human) and 1 (computer) in the turn order, each holding a
 * town, so the session rules run after every command.
 */
function sessionVersus(cheats = false): { world: World; heroId: number; foeId: number } {
  const { world, heroId, foeId } = versus();
  const { state } = world;
  state.cheats = cheats;
  state.session.turnOrder = [0, 1];
  addTown(state, FIRST_FACTION(), [...FACTIONS[FIRST_FACTION()].startingBuildings], { x: 12, y: 2, owner: 0 });
  addTown(state, FIRST_FACTION(), [...FACTIONS[FIRST_FACTION()].startingBuildings], { x: 12, y: 12, owner: 1 });
  refreshWorld(world);
  return { world, heroId, foeId };
}

describe("content extensibility", () => {
  it("a creature added as data alone fights with its abilities through dispatch", () => {
    // Test-only creature: table data with library abilities, no rule code and no text.
    CREATURES.testCreature = {
      ...CREATURES.swordsman,
      speed: 20,
      abilities: [{ id: "doubleStrike" }, { id: "noRetaliation" }, { id: "flying" }],
    };
    try {
      const { state, heroId } = small();
      state.heroes[0].army = [{ creature: "testCreature", count: 5 }];
      const monsterId = addMonster(state, { x: 4, y: 8, creature: "bandit", count: 30 }).id;
      const world = createWorld(state);
      expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } }).ok).toBe(true);

      const b = world.state.battle!;
      const unit = activeUnit(b);
      expect(unit?.creature).toBe("testCreature");
      const target = b.units.find((u) => u.side === 1 && u.count > 0)!;
      // Within the seven steps of the fastest.
      Object.assign(target, { x: unit!.x + 5, y: unit!.y });
      const from = attackHexes(world.state, b, unit!, target)[0];
      expect(from).toBeDefined();
      const r = dispatch(world, { type: "battleAction", action: { type: "attack", targetId: target.id, from } });
      expect(r.ok).toBe(true);
      const events: GameEvent[] = r.ok ? r.events : [];
      const strikes = events.filter((e) => e.type === "strike");
      expect(strikes.filter((e) => e.attackerId === unit!.id && !e.retaliation)).toHaveLength(2);
      expect(strikes.filter((e) => e.attackerId === target.id)).toEqual([]);
    } finally {
      delete CREATURES.testCreature;
    }
    expect("testCreature" in CREATURES).toBe(false);
  });

  it("a map object added as data alone gives its bonus to the visiting hero through dispatch", () => {
    // Test-only map object: a bonus until the next battle, no rule code and no text.
    const table = MAP_OBJECTS as Record<string, MapObjectDef>;
    table.testShrine = {
      visitRule: "always",
      effects: [{ kind: "bonus", bonus: { type: "luck", value: 2, mode: "add", duration: { kind: "untilNextBattle" } } }],
      blocksTile: false,
      value: 1500,
      frequency: 100,
    };
    try {
      const { state, heroId } = small();
      state.heroes[0].effects = [];
      const obj = placeVisitable(state, "testShrine", 4, 8);
      // FOG_OF_WAR is on: the hero's player sees the whole map, so the step reveals nothing.
      state.players[state.heroes[0].owner].explored.fill(1);
      const world = createWorld(state);
      expect(dispatch(world, { type: "planRoute", heroId, target: { x: 4, y: 8 } }).ok).toBe(true);
      const r = dispatch(world, { type: "moveStep", heroId });
      expect(r.ok && r.events.map((e) => e.type)).toEqual(["heroMoved", "objectVisited", "heroEffectAdded"]);
      expect(r.ok && r.events[1]).toEqual({ type: "objectVisited", heroId, objectId: obj.id, objectType: "testShrine" });
      expect(world.state.heroes[0].effects).toEqual([
        { type: "luck", value: 2, mode: "add", duration: { kind: "untilNextBattle" }, source: { kind: "object", id: "testShrine" } },
      ]);
    } finally {
      delete table.testShrine;
    }
    expect("testShrine" in MAP_OBJECTS).toBe(false);
  });

  it("a growth building added as data alone adds to its tier's weekly growth", () => {
    // Test-only building injected into the first faction's tree: a growthFlat row, no rule code and no text.
    const faction = FIRST_FACTION();
    TOWN_BUILDINGS[faction].testGrowth = { kind: "growth", tier: 3, cost: { gold: 100 }, requires: ["dwelling1"], effects: [{ kind: "growthFlat", tier: 3, amount: 5 }] };
    try {
      const { state } = small();
      state.players[0].resources.gold = 1_000_000;
      const town = addTown(state, faction, [...FACTIONS[faction].startingBuildings, "dwelling3"], { x: 10, y: 10, owner: 0 });
      const base = weeklyGrowth(state, town.id, 3);
      const world = createWorld(state);
      expect(dispatch(world, { type: "build", townId: town.id, building: "testGrowth" }).ok).toBe(true);
      expect(weeklyGrowth(world.state, town.id, 3)).toBe(base + 5);
      expect(weeklyGrowth(world.state, town.id, 1)).toBe(CREATURES[FACTIONS[faction].creatures[1].base].growth);
    } finally {
      delete TOWN_BUILDINGS[faction].testGrowth;
    }
    expect("testGrowth" in TOWN_BUILDINGS[FIRST_FACTION()]).toBe(false);
  });

  it("a faction added as data alone builds its first dwelling and hires its tier-1 creature through dispatch", () => {
    const cleanup = installTestFaction();
    try {
      const { state } = small();
      state.players[0].resources.gold = 1_000_000;
      state.players[0].resources.wood = 100;
      state.players[0].resources.ore = 100;
      const town = addTown(state, TEST_FACTION, ["villageHall", "fort"], { x: 10, y: 10, owner: 0 });
      const world = createWorld(state);
      expect(dispatch(world, { type: "build", townId: town.id, building: "dwelling1" }).ok).toBe(true);
      const r = dispatch(world, { type: "recruit", townId: town.id, creature: testCreature(1), count: 3, to: "garrison" });
      expect(r.ok && r.events.map((e) => e.type)).toEqual(["creaturesRecruited"]);
      expect(world.state.objects.find((o) => o.id === town.id)).toMatchObject({ garrison: [{ creature: testCreature(1), count: 3 }] });
    } finally {
      cleanup();
    }
    expect(TEST_FACTION in FACTIONS).toBe(false);
  });

  it("a faction added as data alone is generated: its player's town with its starting buildings, a hero of its classes and a neutral town of it", () => {
    const cleanup = installTestFaction();
    // Test-only hero definition of the injected faction: table data, no rule code and no text.
    const heroes = HEROES as Record<string, (typeof HEROES)[keyof typeof HEROES]>;
    const names = HERO_DEF_NAMES as Record<string, string>;
    const proto = heroes[Object.keys(HEROES)[0]];
    const classId = FACTIONS[TEST_FACTION].heroClasses.might;
    const startingArmy = ([1, 2, 3] as const).map((tier, i) => ({ creature: testCreature(tier), ...[{ min: 10, max: 20 }, { min: 4, max: 7 }, { min: 2, max: 3 }][i] }));
    heroes.testHero = { ...proto, faction: TEST_FACTION as typeof proto.faction, classId, startingArmy };
    names.testHero = "testHero";
    try {
      const options = gameOptions(4);
      const state = generateGame({ ...options, size: "M", players: [options.players[0], { color: "green", faction: TEST_FACTION, isHuman: false }] });
      const town = state.objects.find((o) => o.kind === "town" && o.owner === 1);
      expect(town).toMatchObject({ faction: TEST_FACTION });
      if (town?.kind !== "town") throw new Error("no town");
      expect(FACTIONS[TEST_FACTION].startingBuildings.every((b) => town.built.includes(b))).toBe(true);
      const hero = state.heroes.find((h) => h.owner === 1)!;
      expect(hero.defId).toBe("testHero");
      expect(Object.values(FACTIONS[TEST_FACTION].heroClasses)).toContain(hero.classId);
      expect(state.objects.some((o) => o.kind === "town" && o.owner === null && o.faction === TEST_FACTION)).toBe(true);
    } finally {
      delete heroes.testHero;
      delete names.testHero;
      cleanup();
    }
    expect(TEST_FACTION in FACTIONS).toBe(false);
    expect("testHero" in HEROES).toBe(false);
  });

  it("a spell added as data alone is rolled by its faction weight into a new guild level and learned there through dispatch", () => {
    const cleanup = installTestFaction();
    // Test-only spell (a damage and a timed bonus effect) and a weight row for the test faction: table data, no rule code and no text.
    const spells = SPELLS as Record<string, SpellDef>;
    spells.testSpell = {
      schools: ["water"],
      level: 1,
      kind: "battle",
      cost: [7, 6, 6, 6],
      target: { side: "enemy", area: ["single", "single", "single", "single"] },
      effects: [0, 1, 2, 3].map((l) => [
        { kind: "damage", base: 10 * (l + 1), perPower: 3 },
        { kind: "bonus", bonus: { type: "attack", value: -1, mode: "add", duration: { kind: "rounds", rounds: 0 } }, durationBase: 1, durationPerPower: 1 },
      ]) as SpellDef["effects"],
      mind: false,
      tags: ["damage", "negative"],
    };
    FACTION_SPELL_WEIGHTS[TEST_FACTION] = { testSpell: 10 } as (typeof FACTION_SPELL_WEIGHTS)[string];
    try {
      const { state } = small();
      state.players[0].resources = { gold: 1_000_000, wood: 100, ore: 100, mercury: 100, sulfur: 100, crystal: 100, gems: 100 };
      const town = addTown(state, TEST_FACTION, ["villageHall", "fort"], { x: 10, y: 10, owner: 0 });
      const hero = addHero(state, { x: 10, y: 10, book: true, spells: [] });
      town.visitingHeroId = hero.id;
      const world = createWorld(state);
      const r = dispatch(world, { type: "build", townId: town.id, building: "mageGuild1" });
      expect(r.ok && r.events.map((e) => e.type)).toEqual(["buildingBuilt", "guildSpellsRolled", "spellsLearned"]);
      const after = world.state.objects.find((o) => o.id === town.id);
      expect(after?.kind === "town" && after.guild).toEqual([["testSpell"]]);
      const learned = world.state.heroes.find((h) => h.id === hero.id)!;
      expect(learned.spells).toEqual(["testSpell"]);
      learned.primary.power = 2;
      learned.skills = [];
      expect(manaCost(world.state, hero.id, "testSpell")).toBe(7);
      expect(spellEffectValue(world.state, { kind: "hero", side: 0, heroId: hero.id }, "testSpell", 0)).toEqual([
        { kind: "damage", amount: 16, rounds: null },
        { kind: "bonus", amount: -1, rounds: 3 },
      ]);

      // Cast through dispatch in a battle: its damage and its timed bonus apply per its spec, no rule code added.
      const monsterId = addMonster(world.state, { x: 11, y: 10, creature: "bandit", count: 30 }).id;
      world.state.heroes.find((h) => h.id === hero.id)!.mana = 100;
      const battleWorld = createWorld(world.state);
      expect(dispatch(battleWorld, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monsterId } }).ok).toBe(true);
      toOwnTurn(battleWorld);
      const b = battleWorld.state.battle!;
      const target = b.units.find((u) => u.side === 1 && u.count > 0)!;
      const hp = CREATURES[target.creature].hp;
      const before = (target.count - 1) * hp + target.hp;
      const cast = dispatch(battleWorld, { type: "battleAction", action: { type: "cast", spell: "testSpell", target: { x: target.x, y: target.y } } });
      expect(cast.ok && cast.events.map((e) => e.type)).toEqual(["spellCast", "effectApplied"]);
      expect(before - ((target.count - 1) * hp + target.hp)).toBe(16);
      expect(target.effects.filter((e) => e.source.kind === "spell" && e.source.id === "testSpell")).toEqual([
        { type: "attack", value: -1, mode: "add", source: { kind: "spell", id: "testSpell" }, duration: { kind: "rounds", rounds: 3 } },
      ]);
    } finally {
      delete spells.testSpell;
      delete FACTION_SPELL_WEIGHTS[TEST_FACTION];
      cleanup();
    }
    expect("testSpell" in SPELLS).toBe(false);
  });

  it("a hero of the test faction added as data alone is offered by the tavern and hired with its class through dispatch", () => {
    const cleanup = installTestFaction();
    // Test-only class and hero: table rows and a generated-name entry, no rule code and no text.
    HERO_CLASSES.testClass = { ...HERO_CLASSES[FACTIONS[TEST_FACTION].heroClasses.might], faction: TEST_FACTION };
    // Its default army rows are of its own faction's tiers 1–3, like every hero's (docs/mechanics/tavern.md#content-tables).
    const army = ([1, 2, 3] as const).map((tier, i) => ({ creature: testCreature(tier), ...[{ min: 10, max: 20 }, { min: 4, max: 7 }, { min: 2, max: 3 }][i] }));
    HEROES.testHero = { ...HEROES[Object.keys(HEROES)[0]], faction: TEST_FACTION, classId: "testClass", specialty: { kind: "speed", value: 1 }, startingArmy: army };
    HERO_DEF_NAMES.testHero = HERO_DEF_NAMES[Object.keys(HEROES)[0]];
    try {
      const { state } = small();
      state.players[0].faction = TEST_FACTION;
      state.players[0].resources.gold = 1_000_000;
      const town = addTown(state, TEST_FACTION, ["villageHall", "fort", "tavern"], { x: 10, y: 10, owner: 0 });
      expect(tavernCandidates(state, 0).map((c) => c.defId)).toContain("testHero");
      refreshTavern(state, 0);
      // The faction place offers the only hero of the player's faction.
      expect(state.players[0].tavern[0]).toBe("testHero");
      const world = createWorld(state);
      const r = dispatch(world, { type: "hireHero", townId: town.id, slot: 0 });
      expect(r.ok && r.events.map((e) => e.type)).toEqual(["heroHired", "tavernRefreshed"]);
      const hired = world.state.heroes.find((h) => h.defId === "testHero");
      expect(hired).toMatchObject({ classId: "testClass", owner: 0, x: town.x, y: town.y });
      expect(hired?.army[0]).toMatchObject({ creature: testCreature(1) });
    } finally {
      delete HEROES.testHero;
      delete HERO_CLASSES.testClass;
      delete HERO_DEF_NAMES.testHero;
      cleanup();
    }
    expect("testHero" in HEROES).toBe(false);
  });

  it("newGame with a player of a faction added as data alone gives it a town with its starting buildings and a hero of its classes", () => {
    const cleanup = installTestFaction();
    // Test-only hero definition of the injected faction: table data, no rule code and no text.
    const heroes = HEROES as Record<string, (typeof HEROES)[keyof typeof HEROES]>;
    const names = HERO_DEF_NAMES as Record<string, string>;
    const proto = heroes[Object.keys(HEROES)[0]];
    const classId = FACTIONS[TEST_FACTION].heroClasses.magic;
    const startingArmy = ([1, 2, 3] as const).map((tier, i) => ({ creature: testCreature(tier), ...[{ min: 10, max: 20 }, { min: 4, max: 7 }, { min: 2, max: 3 }][i] }));
    heroes.testHero = { ...proto, faction: TEST_FACTION as typeof proto.faction, classId, startingArmy };
    names.testHero = "testHero";
    try {
      const human = gameOptions(6).players[0];
      const state = newGame({
        size: "S",
        players: [human, { color: "purple", faction: TEST_FACTION, isHuman: false }],
        difficulty: 2,
        seed: 6,
        cheats: false,
      });
      const town = state.objects.find((o) => o.kind === "town" && o.owner === 1);
      expect(town).toMatchObject({ faction: TEST_FACTION });
      if (town?.kind !== "town") throw new Error("no town");
      expect(FACTIONS[TEST_FACTION].startingBuildings.every((b) => town.built.includes(b))).toBe(true);
      const hero = state.heroes.find((h) => h.owner === 1)!;
      expect(hero.defId).toBe("testHero");
      expect(Object.values(FACTIONS[TEST_FACTION].heroClasses)).toContain(hero.classId);
      // The starting hero leads its definition's own army (docs/mechanics/map-generator.md#what-we-adopt, Start zone).
      expect(hero.army[0]).toMatchObject({ creature: testCreature(1) });
    } finally {
      delete heroes.testHero;
      delete names.testHero;
      cleanup();
    }
    expect(TEST_FACTION in FACTIONS).toBe(false);
  });
});

/** A cheats-on world whose current player's hero holds pending level-ups (by the experience cheat). */
function pendingWorld(): { world: World; heroId: number; monsterId: number } {
  const { state, heroId } = small(true);
  const monsterId = addMonster(state, { x: 6, y: 8, creature: "bandit", count: 3 }).id;
  const world = createWorld(state);
  expect(dispatch(world, { type: "cheatGrantExperience", heroId, amount: 3200 }).ok).toBe(true);
  expect(world.state.heroes[0].levelUps.length).toBeGreaterThanOrEqual(2);
  return { world, heroId, monsterId };
}

/** Resolves every pending level-up of the hero through dispatch, taking the first offer. */
function resolveAll(world: World, heroId: number): void {
  const hero = world.state.heroes.find((h) => h.id === heroId)!;
  for (let i = 0; i < 80 && hero.levelUps.length > 0; i++) {
    const r = dispatch(world, { type: "chooseLevelUpSkill", heroId, choice: hero.levelUps[0].skills.length ? 0 : null });
    expect(r.ok).toBe(true);
  }
  expect(hero.levelUps).toEqual([]);
}

describe("visit pending", () => {
  it("refuses a move of the hero and its owner's end of turn until resolveVisit, then accepts them", () => {
    const { world, heroId, objectId } = visitWorld("arena");
    const blocked: Command[] = [
      { type: "planRoute", heroId, target: { x: 6, y: 9 } },
      { type: "moveStep", heroId },
      { type: "setAsleep", heroId, asleep: true },
      { type: "endTurn" },
    ];
    for (const cmd of blocked) expectRefused(world, cmd, "pendingChoice");
    expect(dispatch(world, { type: "resolveVisit", heroId, objectId, choice: 1 }).ok).toBe(true);
    expect(world.state.heroes[0].pendingVisit).toBeNull();
    expect(dispatch(world, { type: "planRoute", heroId, target: { x: 6, y: 9 } }).ok).toBe(true);
    expect(dispatch(world, { type: "moveStep", heroId }).ok).toBe(true);
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
  });

  it("refuses resolveVisit with a wrong object or choice, the state unchanged", () => {
    const { world, heroId, objectId } = visitWorld("arena");
    expectRefused(world, { type: "resolveVisit", heroId, objectId: objectId + 1, choice: 0 }, "invalid");
    expectRefused(world, { type: "resolveVisit", heroId, objectId, choice: 2 }, "invalid");
    // Positive control: the valid choice for the same pending visit is accepted and clears it.
    expect(dispatch(world, { type: "resolveVisit", heroId, objectId, choice: 0 }).ok).toBe(true);
    expect(world.state.heroes[0].pendingVisit).toBeNull();
  });
});

describe("level-up pending", () => {
  it("refuses the hero's commands and its owner's end of turn until the last offer is resolved", () => {
    const { world, heroId, monsterId } = pendingWorld();
    const blocked: Command[] = [
      { type: "planRoute", heroId, target: { x: 4, y: 9 } },
      { type: "moveStep", heroId },
      { type: "setAsleep", heroId, asleep: true },
      { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } },
      { type: "equipArtifact", heroId, from: { backpack: 0 }, to: "head" },
      { type: "splitArmyStack", ref: { kind: "hero", heroId }, fromSlot: 0, toSlot: 1, count: 1 },
      { type: "endTurn" },
    ];
    for (const cmd of blocked) expectRefused(world, cmd, "pendingChoice");

    // One choice left pending still blocks.
    const hero = world.state.heroes[0];
    expect(dispatch(world, { type: "chooseLevelUpSkill", heroId, choice: hero.levelUps[0].skills.length ? 0 : null }).ok).toBe(true);
    expect(hero.levelUps.length).toBeGreaterThan(0);
    expectRefused(world, { type: "moveStep", heroId }, "pendingChoice");

    resolveAll(world, heroId);
    expect(dispatch(world, { type: "planRoute", heroId, target: { x: 4, y: 9 } }).ok).toBe(true);
    expect(dispatch(world, { type: "moveStep", heroId }).ok).toBe(true);
    expect(dispatch(world, { type: "setAsleep", heroId, asleep: true }).ok).toBe(true);
    expect(dispatch(world, { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } }).ok).toBe(true);
  });

  it("accepts the owner's end of turn again once every offer is resolved", () => {
    const { world, heroId } = pendingWorld();
    expectRefused(world, { type: "endTurn" }, "pendingChoice");
    resolveAll(world, heroId);
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
  });

  it("a hero of a player who is not current resolves its own offers", () => {
    const { state } = small(true);
    state.players.push({ ...state.players[0], id: 1, color: "red", isHuman: false, explored: [...state.players[0].explored] });
    const other = addHero(state, { x: 10, y: 10, owner: 1 });
    other.skills = [];
    const world = createWorld(state);
    // The experience cheat acts for the current player's heroes only.
    expectRefused(world, { type: "cheatGrantExperience", heroId: other.id, amount: 1000 }, "invalid");
    addExperience(world.state, other.id, 2000);
    expect(other.levelUps.length).toBe(2);
    const r = dispatch(world, { type: "chooseLevelUpSkill", heroId: other.id, choice: 0 });
    expect(r.ok).toBe(true);
    expect(other.levelUps.length).toBe(1);
  });
});

/** A two-player generated game with a wandering stack next to the human hero, ended by the debug elimination of player 1. */
function finishedGame(): { world: World; heroId: number; townId: number; monsterId: number } {
  const state = generateGame(gameOptions(5, { cheats: true }));
  const hero = state.heroes.find((h) => h.owner === 0)!;
  const town = state.objects.find((o) => o.kind === "town" && o.owner === 0)!;
  state.objects.push({ id: 99000, kind: "monster", x: hero.x + 1, y: hero.y, creature: "bandit", count: 3, disposition: "aggressive", pendingReaction: null });
  state.players[0].resources.gold = 1_000_000;
  const world = createWorld(state);
  const r = dispatch(world, { type: "cheatEliminatePlayer", playerId: 1 });
  expect(r.ok && r.events).toEqual([
    { type: "playerDefeated", playerId: 1 },
    { type: "gameOver", winner: 0 },
  ]);
  expect(world.state.session).toMatchObject({ phase: "over", winner: 0 });
  return { world, heroId: hero.id, townId: town.id, monsterId: 99000 };
}

describe("game over", () => {
  it("refuses every module's commands, endTurn, a battle action and the cheats with gameOver, the state unchanged", () => {
    const { world, heroId, townId, monsterId } = finishedGame();
    const hero = world.state.heroes.find((h) => h.id === heroId)!;
    const sample: Command[] = [
      // adventure: movement, sleep, a neutral stack
      { type: "planRoute", heroId, target: { x: hero.x, y: hero.y + 2 } },
      { type: "moveStep", heroId },
      { type: "setAsleep", heroId, asleep: true },
      { type: "letFlee", heroId, monsterId },
      // hero: army, artifacts, dismissal, level-up
      { type: "moveStack", from: { kind: "hero", heroId }, fromSlot: 0, to: { kind: "hero", heroId }, toSlot: 5 },
      { type: "unequipArtifact", heroId, slot: "spellbook" },
      { type: "dismissHero", heroId },
      { type: "chooseLevelUpSkill", heroId, choice: 0 },
      // town
      { type: "build", townId, building: "marketplace" },
      { type: "recruit", townId, creature: FACTIONS[FIRST_FACTION()].creatures[1].base, count: 1, to: "garrison" },
      { type: "hireHero", townId, slot: 0 },
      // magic
      { type: "castAdventureSpell", heroId, spell: "visions" },
      { type: "buySpellBook", townId, heroId },
      // battle start
      { type: "startBattle", heroId, target: { kind: "monster", id: monsterId } },
      { type: "quickBattle", heroId, target: { kind: "monster", id: monsterId } },
      // the end of turn, a battle action, the cheats
      { type: "endTurn" },
      { type: "battleAction", action: { type: "wait" } },
      { type: "cheatRevealMap" },
      { type: "cheatGrantResources", resources: { gold: 100 } },
      { type: "cheatEliminatePlayer", playerId: 0 },
    ];
    for (const cmd of sample) expectRefused(world, cmd, "gameOver");
  });
});

describe("commandCount", () => {
  it("an accepted command raises commandCount by exactly one, a refused one leaves it, and it survives a save", () => {
    const { state, heroId } = small();
    expect(state.commandCount).toBe(0);
    const world = createWorld(state);
    expect(dispatch(world, { type: "setAsleep", heroId, asleep: true }).ok).toBe(true);
    expect(world.state.commandCount).toBe(1);
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
    expect(world.state.commandCount).toBe(2);
    expectRefused(world, { type: "setAsleep", heroId: 12345, asleep: true }, "invalid");
    expect(world.state.commandCount).toBe(2);
    expect(deserializeGame(serializeGame(world.state)).commandCount).toBe(2);
  });
});

/**
 * sessionVersus() on the computer's turn: player 1 (computer, seeing the whole map) to move, its hero at
 * (4, 8) with `foeArmy`, next to the human hero at (3, 8) with 10 militia; each player holds a town.
 */
function aiTurnWorld(foeArmy: GameState["heroes"][number]["army"]): { world: World; heroId: number; foeId: number } {
  const { world, heroId, foeId } = sessionVersus();
  const { state } = world;
  state.players[1].explored.fill(1);
  state.currentPlayer = 1;
  state.heroes.find((h) => h.id === foeId)!.army = foeArmy;
  refreshWorld(world);
  return { world, heroId, foeId };
}

const STRONG_ARMY = () => [{ creature: "swordsman", count: 40 }];

describe("aiStep", () => {
  it("is null off the player's turn and changes nothing", () => {
    const { world } = aiTurnWorld(STRONG_ARMY());
    const before = JSON.stringify(world.state);
    expect(aiStep(world, 0)).toBeNull();
    expect(JSON.stringify(world.state)).toBe(before);
  });

  it("dispatches one command per call and ends the turn when the AI has nothing more to do", () => {
    const { world } = aiTurnWorld([{ creature: "militia", count: 1 }]);
    world.state.heroes.find((h) => h.owner === 1)!.mp = 0;
    const stops: (string | null)[] = [];
    for (let i = 0; i < 200 && world.state.currentPlayer === 1; i++) {
      const count = world.state.commandCount;
      const step = aiStep(world, 1);
      expect(step).not.toBeNull();
      if (!step) break;
      expect(step.result.ok).toBe(true);
      expect(world.state.commandCount).toBe(count + 1);
      stops.push(step.stop);
    }
    expect(stops[stops.length - 1]).toBe("endTurn");
    expect(stops.slice(0, -1).every((s) => s === null)).toBe(true);
    expect(world.state.currentPlayer).toBe(0);
  });

  it("stops at a battle with a human side and leaves it in progress", () => {
    const { world, heroId, foeId } = aiTurnWorld(STRONG_ARMY());
    let step = aiStep(world, 1);
    for (let i = 0; i < 50 && step?.stop === null; i++) step = aiStep(world, 1);
    expect(step?.command).toEqual({ type: "startBattle", heroId: foeId, target: { kind: "hero", id: heroId } });
    expect(step?.stop).toBe("humanBattle");
    expect(world.state.battle).not.toBeNull();
    expect(aiStep(world, 1)).toBeNull();
  });

  it("is null during a battle on the player's turn and changes nothing", () => {
    const { world } = aiTurnWorld(STRONG_ARMY());
    expect(runAiTurn(world, 1, { stopAtHumanBattle: true }).stoppedAt).toBe("humanBattle");
    expect(world.state.battle).not.toBeNull();
    expect(world.state.currentPlayer).toBe(1);
    const before = JSON.stringify(world.state);
    expect(aiStep(world, 1)).toBeNull();
    expect(JSON.stringify(world.state)).toBe(before);
  });

  it("is null after game over on the player's turn and changes nothing", () => {
    const { world, heroId } = aiTurnWorld(STRONG_ARMY());
    const { state } = world;
    // The human has only its town, undefended, a few steps from the computer's hero.
    state.heroes = state.heroes.filter((h) => h.id !== heroId);
    const town = state.objects.find((o) => o.kind === "town" && o.owner === 0)!;
    town.x = 8;
    town.y = 8;
    refreshWorld(world);
    expect(runAiTurn(world, 1, { stopAtHumanBattle: true }).stoppedAt).toBe("gameOver");
    expect(state.session.phase).toBe("over");
    expect(state.battle).toBeNull();
    expect(state.currentPlayer).toBe(1);
    const before = JSON.stringify(state);
    expect(aiStep(world, 1)).toBeNull();
    expect(JSON.stringify(state)).toBe(before);
  });

  it("the aiStep loop equals runAiTurn: the same commands and the same state", async () => {
    const a = aiTurnWorld([{ creature: "militia", count: 12 }]).world;
    const b = saved(a);
    const loop = await stepLoop(a, 1);
    const run = runAiTurn(b, 1, { stopAtHumanBattle: true });
    expect(loop.stop).toBe(run.stoppedAt);
    expect(loop.commands).toEqual(run.commands);
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });
});

/**
 * Loops aiStep as the shell does, yielding (`await Promise.resolve()`) between steps, until it stops (or finds
 * nothing), collecting its commands; the step results must be accepted.
 */
async function stepLoop(world: World, playerId: number): Promise<{ commands: Command[]; stop: string | null }> {
  const commands: Command[] = [];
  for (let i = 0; i < 1000; i++) {
    if (i > 0) await Promise.resolve();
    const step = aiStep(world, playerId);
    if (!step) return { commands, stop: null };
    expect(step.result.ok).toBe(true);
    commands.push(step.command);
    if (step.stop) return { commands, stop: step.stop };
  }
  throw new Error("aiStep loop did not stop");
}

describe("runAiTurn", () => {
  it("throws when it is not the player's turn", () => {
    const { world } = aiTurnWorld(STRONG_ARMY());
    expect(() => runAiTurn(world, 0, { stopAtHumanBattle: true })).toThrow();
  });

  it("stops at a human battle when asked, with the commands so far", () => {
    const { world } = aiTurnWorld(STRONG_ARMY());
    const run = runAiTurn(world, 1, { stopAtHumanBattle: true });
    expect(run.stoppedAt).toBe("humanBattle");
    expect(run.commands[run.commands.length - 1].type).toBe("startBattle");
    expect(world.state.battle).not.toBeNull();
  });

  it("plays a human battle headlessly, resolves the human heroes' level-ups and ends the turn", () => {
    const { world, heroId } = aiTurnWorld(STRONG_ARMY());
    // A second human hero, too strong for the computer to attack, waits on a level-up offer: resolved after the battle, recorded.
    const waiting = addHero(world.state, { x: 14, y: 14, owner: 0, army: [{ creature: "swordsman", count: 400 }] });
    waiting.levelUps = [{ level: 2, primary: "attack", skills: [{ skill: "offense", level: 1 }] }];
    refreshWorld(world);
    const run = runAiTurn(world, 1, { stopAtHumanBattle: false });
    expect(run.stoppedAt).toBe("endTurn");
    expect(run.commands.filter((c) => c.type === "battleAction").length).toBeGreaterThan(0);
    expect(run.commands).toContainEqual({ type: "chooseLevelUpSkill", heroId: waiting.id, choice: 0 });
    expect(run.commands[run.commands.length - 1]).toEqual({ type: "endTurn" });
    expect(world.state.battle).toBeNull();
    expect(world.state.heroes.some((h) => h.id === heroId)).toBe(false);
    expect(world.state.currentPlayer).toBe(0);
  });

  it("returns the commands it dispatched: replayed on a copy they give the identical state", () => {
    const a = aiTurnWorld(STRONG_ARMY()).world;
    const copy = saved(a);
    const run = runAiTurn(a, 1, { stopAtHumanBattle: false });
    expect(run.commands.length).toBe(a.state.commandCount - copy.state.commandCount);
    for (const cmd of run.commands) expect(dispatch(copy, cmd).ok).toBe(true);
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(a.state));
  });

  it("returns gameOver when the AI takes the last town of a player without heroes", () => {
    const { world, heroId } = aiTurnWorld(STRONG_ARMY());
    const { state } = world;
    // The human has only its town, undefended, a few steps from the computer's hero.
    state.heroes = state.heroes.filter((h) => h.id !== heroId);
    const town = state.objects.find((o) => o.kind === "town" && o.owner === 0)!;
    town.x = 8;
    town.y = 8;
    refreshWorld(world);
    const run = runAiTurn(world, 1, { stopAtHumanBattle: true });
    expect(run.stoppedAt).toBe("gameOver");
    expect(state.session.phase).toBe("over");
  });
});

describe("AI resume", () => {
  it("a turn stopped at a human battle, saved, played by the person and resumed equals the headless turn", () => {
    const a = aiTurnWorld(STRONG_ARMY()).world;
    // A second human hero, too strong for the computer to attack, waits on a level-up offer: the person resolves it before the AI resumes.
    const waiting = addHero(a.state, { x: 14, y: 14, owner: 0, army: [{ creature: "swordsman", count: 400 }] });
    waiting.levelUps = [{ level: 2, primary: "attack", skills: [{ skill: "offense", level: 1 }] }];
    refreshWorld(a);
    const b = saved(a);
    const first = runAiTurn(a, 1, { stopAtHumanBattle: true });
    expect(first.stoppedAt).toBe("humanBattle");
    const resumed = saved(a);
    const played: Command[] = [];
    const play = (cmd: Command) => {
      expect(dispatch(resumed, cmd).ok).toBe(true);
      played.push(cmd);
    };
    while (resumed.state.battle) play({ type: "battleAction", action: chooseAction(resumed.state, resumed.state.battle) });
    play({ type: "chooseLevelUpSkill", heroId: waiting.id, choice: 0 });
    const offense = resumed.state.heroes.find((h) => h.id === waiting.id)!.skills.find((sk) => sk.id === "offense");
    expect(offense).toBeDefined();
    const rest = runAiTurn(saved(resumed), 1, { stopAtHumanBattle: true });
    const again = runAiTurn(resumed, 1, { stopAtHumanBattle: true });
    expect(again).toEqual(rest);
    expect(rest.stoppedAt).toBe("endTurn");
    const whole = runAiTurn(b, 1, { stopAtHumanBattle: false });
    expect([...first.commands, ...played, ...rest.commands]).toEqual(whole.commands);
    expect(JSON.stringify(resumed.state)).toBe(JSON.stringify(b.state));
  });
});

describe("AI determinism", () => {
  // Four games of 12 AI turns each (two by runAiTurn, one by aiStep, one replayed) plus a save round trip
  // per turn: the work is inherent. Measured on an Apple M4: 3.6–4.1 s alone (once 7.1 s under load), and
  // 6.3–11.2 s inside a full parallel `npm test`, where vitest's 5000 ms default timed it out in every run.
  // 60 s is more than 3× the slowest measured run (11.2 s).
  it("two equal games give the same commands and states turn after turn, also through a save", { timeout: 60_000 }, async () => {
    const setup = (seed: number) => createWorld(newGame({ size: "S", players: aiPlayers(2, 0), difficulty: 1, seed, cheats: false }));
    const a = setup(7);
    let b = setup(7);
    let c = setup(7);
    const replay = setup(7);
    expect(a.state.players.every((p) => !p.isHuman)).toBe(true);
    for (let turn = 0; turn < 12 && a.state.session.phase === "playing"; turn++) {
      const p = a.state.currentPlayer;
      const run = runAiTurn(a, p, { stopAtHumanBattle: false });
      expect(runAiTurn(b, p, { stopAtHumanBattle: false })).toEqual(run);
      const loop = await stepLoop(c, p);
      expect(loop.commands).toEqual(run.commands);
      expect(loop.stop).toBe(run.stoppedAt);
      for (const cmd of run.commands) expect(dispatch(replay, cmd).ok).toBe(true);
      const json = JSON.stringify(a.state);
      expect(JSON.stringify(b.state)).toBe(json);
      expect(JSON.stringify(c.state)).toBe(json);
      expect(JSON.stringify(replay.state)).toBe(json);
      b = saved(b);
      c = saved(c);
    }
  });
});

/** `count` players for newGame, `humans` of them human (the first ones), factions in turn. */
function aiPlayers(count: number, humans: number): { color: string; faction: string; isHuman: boolean }[] {
  const colors = ["blue", "red", "green", "orange"];
  const factions = Object.keys(FACTIONS);
  return Array.from({ length: count }, (_, i) => ({ color: colors[i], faction: factions[i % factions.length], isHuman: i < humans }));
}

/** Every number in the value is finite and no field is undefined (a serialize round trip would lose them). */
function expectClean(value: unknown, path = "state"): void {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${path} is ${value}`);
  } else if (value === undefined) {
    throw new Error(`${path} is undefined`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => expectClean(v, `${path}[${i}]`));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) expectClean(v, `${path}.${k}`);
      else if (!Object.prototype.hasOwnProperty.call(value, k)) throw new Error(`${path}.${k} is undefined`);
    }
  }
}

/** What `playGame` counted: the days on which a player took a turn, and the save round trips it made. */
interface PlayStats {
  days: number;
  trips: number;
}

/**
 * Plays the game until `lastDay` or its end: computer players by runAiTurn (human battles played headlessly),
 * a human player by ending its turn. At the end of every played day (a new day begins, or the game ends) the
 * state survives a save round trip with nothing lost and every hero is in one place; `stats` counts the played days and the round trips.
 */
function playGame(world: World, lastDay: number, stats: PlayStats = { days: 0, trips: 0 }): World {
  let day = world.state.day;
  let counted = -1;
  while (world.state.session.phase === "playing" && world.state.day < lastDay) {
    if (world.state.day !== counted) {
      counted = world.state.day;
      stats.days++;
    }
    const p = world.state.currentPlayer;
    if (world.state.players.find((pl) => pl.id === p)!.isHuman) {
      for (const h of world.state.heroes.filter((x) => x.owner === p)) {
        for (let cmd = answer(h); cmd; cmd = answer(h)) expect(dispatch(world, cmd).ok).toBe(true);
      }
      expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
    } else {
      const { commands } = runAiTurn(world, p, { stopAtHumanBattle: false });
      // It neither lets a captive go nor forbids a ransom.
      expect(commands.filter((c) => c.type === "releaseCaptive" || c.type === "setRansomAllowed")).toEqual([]);
    }
    if (world.state.day !== day || world.state.session.phase !== "playing") {
      day = world.state.day;
      expectClean(world.state);
      // A hero is in one place at a time (docs/mechanics/captivity.md#edge-cases).
      expect(misplacedHeroes(world.state), "every hero in one place").toEqual([]);
      world = saved(world);
      stats.trips++;
    }
  }
  return world;
}

/** Prints a smoke report line on the test run's output (also when the test passes, unlike console output). */
function report(line: string): void {
  (globalThis as unknown as { process: { stdout: { write(text: string): void } } }).process.stdout.write(line);
}

/** Game days each smoke seed covers: three game months. */
const SMOKE_DAYS = 3 * WEEKS_PER_MONTH * DAYS_PER_WEEK;

describe("AI smoke", () => {
  for (const seed of [1, 2, 3]) {
    // A game that ends with a winner is followed by a new game on the same map size (map seed derived from the
    // smoke seed and the game number) until the played days (days on which a player took a turn) add up to
    // SMOKE_DAYS; the last game stops when its next day would exceed them.
    it(`seed ${seed}: two computer players play small maps for 84 game days in total, a new game after each win`, { timeout: 600_000 }, () => {
      let played = 0;
      let game = 0;
      while (played < SMOKE_DAYS) {
        game++;
        const mapSeed = game === 1 ? seed : hashSeed(seed, game);
        let world = createWorld(newGame({ size: "S", players: aiPlayers(2, 0), difficulty: 1, seed: mapSeed, cheats: false }));
        const first = world.state.day;
        const stats: PlayStats = { days: 0, trips: 0 };
        world = playGame(world, first + SMOKE_DAYS - played, stats);
        const { state } = world;
        played += stats.days;
        const computers = state.players.filter((p) => !p.isHuman).length;
        report(
          `AI smoke seed ${seed} game ${game} (map seed ${mapSeed}, size ${state.session.size} ${state.map.width}x${state.map.height}, ` +
            `${computers} computer players): days ${stats.days} (day ${first} to ${state.day}), phase ${state.session.phase}, ` +
            `winner ${state.session.winner ?? "none"}, round trips ${stats.trips}\n`,
        );
        expect(stats.trips).toBe(stats.days);
        if (state.session.phase === "over") expect(state.session.winner).not.toBeNull();
        else expect(played).toBe(SMOKE_DAYS);
      }
      report(`AI smoke seed ${seed}: ${game} games, ${played} days in total\n`);
      expect(played).toBe(SMOKE_DAYS);
    });
  }

  it("AI smoke passive player: a computer player beats a human who only ends turns before day 168", { timeout: 600_000 }, () => {
    // Seed 1 at the density it was chosen for: at the default one the computer's hero never leaves its threatened town here.
    let world = createWorld(newGame({ size: "S", players: aiPlayers(2, 1), difficulty: 1, seed: 1, cheats: false, density: "rare" }));
    world = playGame(world, 168);
    const { state } = world;
    report(`AI smoke passive player: day ${state.day}, phase ${state.session.phase}, winner ${state.session.winner ?? "none"}\n`);
    expect(state.session.phase).toBe("over");
    expect(state.session.winner).toBe(1);
    expect(state.day).toBeLessThan(168);
  });
});
