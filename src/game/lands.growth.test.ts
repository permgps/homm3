// The growth of the computer player's stacks in the regions mode, where a turn is a week: decision by decision through aiStep.
// docs/mechanics/adventure-ai.md#growth-of-stacks. The open map is in src/game/ai/growth.test.ts;
// the last part here plays whole turns of both modes, to show that none of them goes round in a circle.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  AI_MAX_COMMANDS_PER_TURN,
  CELL_FREE,
  CREATURES,
  LEVEL_EXP,
  STAGES,
  TOWN_BUILDINGS,
  aiStep,
  chooseAction,
  createRng,
  createWorld,
  dispatch,
  dwellingId,
  freshStack,
  hashSeed,
  mostThatFits,
  newGame,
  newLandsGame,
  newStack,
  nextForms,
  regionOfHero,
  stackLevel,
  tileIndex,
  type ArmySlot,
  type Command,
  type Difficulty,
  type GameState,
  type Hero,
  type Player,
  type Resources,
  type Tier,
  type TownObject,
  type World,
} from "../game";
import { addHero, addRegionHero, landsSetup, openLands, regionTown } from "./testing";

const AI = 1;
const NOTHING: Resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
const BASE = ["villageHall", "fort", "dwelling1"];
const UPGRADED = [...BASE, "dwelling1Upgrade1"];
const slingers = (count: number, exp = 30): ArmySlot => ({ creature: "slinger", count, exp });
/** Neutral and advanced stacks that leave no free place. */
const FILLED: ArmySlot[] = ["militia", "tusker", "poisonSwarm", "rogueBear", "bristleback", "royalSwarm"].map((creature) => ({ creature, count: 1 }));

let world: World;
let state: GameState;
/** The computer's regions: `home` with its hero at the gates and `upper`; both towns are the Order's and have built nothing but a hall. */
let home: TownObject;
let upper: TownObject;
let hero: Hero;

beforeEach(() => {
  world = createWorld(openLands());
  state = world.state;
  state.currentPlayer = AI;
  home = regionTown(state, 3, 2);
  upper = regionTown(state, 3, 1);
  hero = state.heroes.find((h) => h.owner === AI)!;
  for (const o of state.objects) {
    if (o.kind !== "town") continue;
    o.available = o.available.map(() => 0);
    // Nobody is worth an attack.
    o.garrison = o.owner === AI ? [] : [{ creature: "paladin", count: 500 }];
  }
  for (const town of [home, upper]) {
    town.faction = "order";
    town.built = ["villageHall"];
    town.builtToday = true;
  }
  for (const player of state.players) {
    player.resources = { ...NOTHING };
    player.errands = player.errands.map(() => null);
  }
});

/** The computer's commands to the end of its turn. */
function turn(): Command[] {
  const commands: Command[] = [];
  for (let i = 0; i < 300; i++) {
    const s = aiStep(world, AI)!;
    expect(s.result.ok, JSON.stringify(s.command)).toBe(true);
    commands.push(s.command);
    if (s.stop === "endTurn" || s.stop === "gameOver") return commands;
    for (let k = 0; k < 5000 && state.battle; k++) expect(dispatch(world, { type: "battleAction", action: chooseAction(state, state.battle) }).ok).toBe(true);
  }
  throw new Error("the turn does not end");
}

/** The state as text, without what may change without a meaning: the count of commands, the generator, the order of the stacks in an army. */
const bare = (s: GameState): string =>
  JSON.stringify({ ...s, map: null, commandCount: 0, rngState: 0 }, (key, value: unknown) => ((key === "army" || key === "garrison") && Array.isArray(value) ? value.map((stack) => JSON.stringify(stack)).sort() : value));

/** Plays the computer's turn to its end, to a state that was there before in it (`returned`: the command that led back), or through `most` commands. */
function watchedTurn(played: World, player: number, most: number): { commands: Command[]; returned: Command | null } {
  const commands: Command[] = [];
  const seen = new Set([bare(played.state)]);
  while (commands.length < most) {
    const s = aiStep(played, player)!;
    expect(s.result.ok, JSON.stringify(s.command)).toBe(true);
    commands.push(s.command);
    if (s.stop === "endTurn" || s.stop === "gameOver") break;
    for (let k = 0; k < 5000 && played.state.battle; k++) expect(dispatch(played, { type: "battleAction", action: chooseAction(played.state, played.state.battle) }).ok).toBe(true);
    const now = bare(played.state);
    if (seen.has(now)) return { commands, returned: s.command };
    seen.add(now);
  }
  return { commands, returned: null };
}

describe("the growth of stacks with a turn of a week", () => {
  it("a hero goes to the own region whose upgrade stands and advances its stack there", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10)];
    home.garrison = [{ creature: "crossbowman", count: 5 }];
    const commands = turn();
    expect(commands.filter((c) => c.type === "advanceStack")).toEqual([{ type: "advanceStack", townId: upper.id, ref: { kind: "hero", heroId: hero.id }, slot: 0, to: "hurler" }]);
    expect(hero.army).toContainEqual({ creature: "hurler", count: 10, exp: 30 });
    // While it was away the crossbowmen held the home.
    const gone = commands.findIndex((c) => c.type === "moveHeroToRegion");
    expect(commands[gone]).toMatchObject({ regionId: upper.id });
    expect(commands.slice(0, gone).some((c) => c.type === "moveStack")).toBe(false);
  });

  it("it does not leave a region with nobody in it", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10)];
    const commands = turn();
    expect(commands.filter((c) => c.type === "moveHeroToRegion" || c.type === "advanceStack")).toEqual([]);
    expect(hero.army).toEqual([slingers(10)]);
  });

  it("alone in its region it stays with all its stacks; it goes when a garrison or another hero is there", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10), { creature: "crossbowman", count: 9 }, { creature: "militia", count: 4 }];
    const first = (change: (played: GameState, town: TownObject) => void) => {
      const played = createWorld(structuredClone(state));
      change(played.state, regionTown(played.state, 3, 2));
      return watchedTurn(played, AI, 100).commands.filter((c) => c.type !== "beginCampaign")[0];
    };
    const goes = { type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id };
    expect(first(() => {})).toEqual({ type: "endTurn" });
    expect(first((_, town) => town.garrison.push({ creature: "crossbowman", count: 1 }))).toEqual(goes);
    expect(first((played, town) => addRegionHero(played, town, "garrison"))).toEqual(goes);
  });

  describe("a hero with a close stack and a victory beside a region whose gates are taken", () => {
    beforeEach(() => {
      // One militia beside the upper region, nothing beside the home; the hero at the upper gates has no free place.
      Object.assign(regionTown(state, 3, 0), { owner: null, visitingHeroId: null, garrisonHeroId: null, garrison: [{ creature: "militia", count: 1 }] });
      addRegionHero(state, upper, "visiting").army = [{ creature: "spearman", count: 1 }, ...FILLED];
    });
    const inside = { type: "moveHeroToRegion" } as const;

    it("goes inside when that thins out an advanced stack only, not when base creatures would join its close stack", () => {
      const close: ArmySlot = { creature: "hurler", count: 5, exp: 75 };
      const others: ArmySlot = { creature: "crossbowman", count: 60 };
      for (const [mine, theirs, goes] of [[close, { ...close, exp: 40 }, true], [slingers(5, 20), slingers(10, 0), false]] as const) {
        hero.army = [{ ...mine }, others];
        upper.garrison = [{ ...theirs }];
        const { command } = aiStep(createWorld(structuredClone(state)), AI)!;
        expect(command, mine.creature).toEqual(goes ? { ...inside, heroId: hero.id, regionId: upper.id } : { type: "beginCampaign" });
      }
    });

    it("is not sent on an errand while it waits", () => {
      home.built = ["villageHall", "tavern"];
      state.players[AI].errands = newLandsGame(landsSetup({ seed: 5 })).players[AI].errands;
      hero.army = [slingers(5, 20), { creature: "crossbowman", count: 60 }];
      upper.garrison = [slingers(10, 0)];
      expect(aiStep(world, AI)!.command).toEqual({ type: "beginCampaign" });
    });
  });

  it("a hero with a full army and nobody else in its region stays there, and the turn ends", () => {
    // The gates of the upper region are taken: a hero comes inside there, to two stacks of one kind of which the first is close.
    upper.built = [...UPGRADED, "dwelling2", "dwelling2Upgrade1"];
    addRegionHero(state, upper, "visiting").army = ["shieldbearer", "crossbowman", "wolfhound", "hornetSwarm", "boar", "falconer", "paladin"].map((creature) => ({ creature, count: 1 }));
    upper.garrison = [slingers(3, 20), slingers(10, 0)];
    state.players[AI].resources.gold = 20_000;
    for (const difficulty of [1, 2, 3, 4, 0] as const) {
      world = createWorld(structuredClone(state));
      world.state.session.difficulty = difficulty;
      const [own] = world.state.heroes.filter((h) => h.id === hero.id);
      own.army = [{ creature: "shieldbearer", count: 5, exp: 30 }, ...FILLED.map((s) => ({ ...s }))];
      const before = structuredClone(own.army);
      const { commands, returned } = watchedTurn(world, AI, 100);
      expect(returned, `difficulty ${difficulty}: a state came twice`).toBeNull();
      expect(commands.at(-1), `difficulty ${difficulty}: the end of the turn`).toEqual({ type: "endTurn" });
      expect(commands.filter((c) => c.type === "moveStack" || c.type === "moveHeroToRegion")).toEqual([]);
      expect(own.army).toEqual(before);
    }
  });

  describe("when another own region has the upgrade", () => {
    let third: TownObject;
    beforeEach(() => {
      third = regionTown(state, 2, 2);
      Object.assign(third, { owner: AI, faction: "order", built: [...UPGRADED], garrison: [], builtToday: true });
      addRegionHero(state, third, "visiting");
      // The hero stands on the border above, where nothing else calls it away; the home could order the upgrade.
      home.built = [...BASE, "tavern", "blacksmith", "marketplace", "mageGuild1", "knightsCourt", "drillYard", "dwelling2", "dwelling3", "dwelling4", "dwelling5", "dwelling6"];
      home.builtToday = false;
      home.visitingHeroId = null;
      upper.visitingHeroId = hero.id;
      Object.assign(hero, { x: upper.x, y: upper.y, army: [slingers(3)] });
      // The region it leaves keeps a garrison that finds no place with the hero.
      hero.army.push(...FILLED);
      upper.garrison = [{ creature: "crossbowman", count: 5 }];
      state.players[AI].resources = { ...NOTHING, gold: 2200, wood: 5 };
    });

    it("it goes there while there is a place: no second one is built", () => {
      expect(aiStep(world, AI)!.command).toEqual({ type: "moveHeroToRegion", heroId: hero.id, regionId: third.id });
    });

    it("it goes to a region that can build one when that region is full", () => {
      addRegionHero(state, third, "garrison");
      expect(turn().filter((c) => c.type !== "beginCampaign").slice(0, 3)).toMatchObject([
        { type: "moveHeroToRegion", heroId: hero.id, regionId: home.id },
        { type: "build", townId: home.id, building: "dwelling1Upgrade1" },
        { type: "advanceStack", townId: home.id },
      ]);
    });
  });

  it("it does not leave a region beside which a stronger rival stands", () => {
    for (const [count, goes] of [[1, true], [400, false]] as const) {
      upper.built = [...UPGRADED];
      state.players[AI].resources.gold = 5000;
      hero.army = [slingers(10), ...FILLED];
      home.garrison = [{ creature: "crossbowman", count: 30 }];
      // The region left of the home becomes the human's, with a hero in it.
      const beside = regionTown(state, 2, 2);
      beside.owner = 0;
      if (state.heroes.every((h) => regionOfHero(state, h.id)?.id !== beside.id)) addRegionHero(state, beside, "visiting");
      state.heroes.find((h) => regionOfHero(state, h.id)?.id === beside.id)!.army = [{ creature: "crossbowman", count }];
      const first = aiStep(createWorld(structuredClone(state)), AI)!.command;
      expect(JSON.stringify(first).includes(String(upper.id)), `${count} crossbowmen`).toBe(goes);
    }
  });

  it("recruits go into no close stack: they are led out of the garrison beside it", () => {
    home.built = [...BASE];
    home.available[0] = 10;
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(5, 20)];
    turn();
    expect(hero.army).toEqual([slingers(5, 20), { creature: "slinger", count: 10 }]);
  });

  it("a hero does not go inside to a garrison that would join its close stack, except to defend the region", () => {
    // The hero at the gates of the upper region has no place for the recruits there.
    addRegionHero(state, upper, "visiting").army = [{ creature: "spearman", count: 1 }, ...FILLED];
    hero.army = [slingers(5, 20), { creature: "crossbowman", count: 60 }];
    upper.garrison = [{ creature: "slinger", count: 10 }];
    turn();
    expect(hero.army).toContainEqual(slingers(5, 20));
    // Under threat the region comes before the experience.
    const beside = regionTown(state, 2, 1);
    beside.owner = 0;
    addRegionHero(state, beside, "visiting").army = [{ creature: "crossbowman", count: 40 }];
    state.currentPlayer = AI;
    state.lands!.phase = "gathering";
    expect(aiStep(createWorld(state), AI)!.command).toEqual({ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id });
  });

  it("an upgrade waits for a new dwelling that the income of the coming turn pays", () => {
    // 4000 beside the reserve and seven days of 1000 pay the 10 000 of the seventh dwelling, three days would not.
    const built = [...BASE, "tavern", "townHall", "dwelling2", "blacksmith", "dwelling4", "dwelling3", "mageGuild1", "dwelling5", "dwelling6"];
    const ordered = (ore: number) => {
      home.built = [...built];
      home.builtToday = false;
      state.players[AI].resources = { ...NOTHING, gold: 5000, wood: 10, ore };
      hero.army = [slingers(5, 20)];
      const { command } = aiStep(createWorld(structuredClone(state)), AI)!;
      return command.type === "build" ? command.building : null;
    };
    expect(ordered(10)).not.toBe("dwelling1Upgrade1");
    // Without the ore the dwelling is out of sight.
    expect(ordered(0)).toBe("dwelling1Upgrade1");
  });

  it("an advanced stack is replenished by two levels a turn, the garrison's go to the hero", () => {
    home.built = [...UPGRADED];
    home.available[0] = 100;
    state.players[AI].resources.gold = 60_000;
    hero.army = [{ creature: "hurler", count: 20, exp: 60 }];
    home.garrison = [{ creature: "spearman", count: 3 }];
    const commands = turn();
    expect(commands.filter((c) => c.type === "replenishStack")).toHaveLength(1);
    expect(hero.army[0].count).toBeGreaterThan(20);
    expect(stackLevel(hero.army[0].exp)).toBe(stackLevel(60) - 2);
    expect(hero.army.some((s) => s.creature === "spearman" && s.count === 3)).toBe(true);
  });
});

describe("within one turn of the computer no state returns and the turn ends", () => {
  const TURNS = { lands: 80, map: 12 };
  /** Well below AI_MAX_COMMANDS_PER_TURN: past it a turn is broken off. */
  const MOST = AI_MAX_COMMANDS_PER_TURN / 2;
  const LINES = Object.keys(CREATURES).filter((id) => CREATURES[id].faction !== "neutral" && CREATURES[id].stage === 0);
  const WILD = Object.keys(CREATURES).filter((id) => CREATURES[id].faction === "neutral");

  /** The draws of one state. */
  function draws(seed: number) {
    const rng = createRng(seed);
    const upTo = (n: number) => Math.floor(rng() * n);
    const pick = <T>(items: readonly T[]): T => items[upTo(items.length)];
    const chance = (percent: number) => rng() * 100 < percent;

    /** A stack ready for its next stage, close to it or far from it. */
    const stack = (creature: string, path: string[]): ArmySlot => {
      const { tier, stage } = CREATURES[creature];
      const limit = STAGES[stage].expLimit;
      const exp = WILD.includes(creature) ? 0 : pick([limit, limit, limit - 1 - upTo(10), limit - 11 - upTo(15), 0]);
      return newStack(creature, 1 + upTo(Math.ceil(60 / tier)), Math.max(freshStack(creature, 1).exp ?? 0, exp), path);
    };
    const kind = (): { creature: string; path: string[] } => {
      if (chance(15)) return { creature: pick(WILD), path: [] };
      let creature = pick(LINES);
      const path: string[] = [];
      for (let stage = pick([0, 0, 0, 1, 1, 2]); stage > 0; stage--) {
        if (CREATURES[creature].stage > 0) path.push(creature);
        creature = pick(nextForms(creature));
      }
      return { creature, path };
    };
    /** An army, more often than not a full one, with stacks of one kind among them; of a hero of the level, within its Authority. `full`: seven, hardly two of a kind. */
    const army = (level: number | null, least = 1, full = false): ArmySlot[] => {
      const out: ArmySlot[] = [];
      const kinds: ReturnType<typeof kind>[] = [];
      for (let n = full || (level !== null && chance(60)) ? 7 : least + upTo(8 - least); n > 0; n--) {
        kinds.push(kinds.length > 0 && chance(full ? 5 : 30) ? pick(kinds) : kind());
        const { creature, path } = kinds[kinds.length - 1];
        const drawn = stack(creature, path);
        drawn.count = level === null ? drawn.count : mostThatFits(out, drawn, level);
        if (drawn.count > 0) out.push(drawn);
      }
      return out.length > 0 || least === 0 ? out : [newStack("slinger", 5, 30)];
    };
    /** Nobody, any army, or base creatures of a few kinds, each in two stacks: one close to its stage or ready, and the hired. */
    const garrison = (what = upTo(3)): ArmySlot[] => {
      if (what < 2) return what === 0 ? [] : army(null, 0);
      const kinds = [...new Set([pick(LINES), pick(LINES), pick(LINES)])];
      return kinds.flatMap((creature) => [newStack(creature, 1 + upTo(5), 20 + upTo(11)), newStack(creature, 5 + upTo(20))]);
    };
    const town = (t: TownObject, owner: number | null, share = pick([20, 80, 95])): void => {
      const tree = TOWN_BUILDINGS[t.faction];
      Object.assign(t, { owner, visitingHeroId: null, garrisonHeroId: null, garrison: garrison(), builtToday: chance(50) });
      for (let pass = 0; pass < 6; pass++) for (const id of Object.keys(tree)) if (!t.built.includes(id) && chance(share) && tree[id].requires.every((r) => t.built.includes(r))) t.built.push(id);
      t.available = t.available.map((_, tier) => (t.built.includes(dwellingId((tier + 1) as Tier)) && chance(60) ? upTo(20) : 0));
    };
    /** The hero gets a level and an army; a `weak` one leads one creature a stack, a `full` one seven stacks. */
    const lead = (hero: Hero, weak: boolean, full = false): void => {
      hero.level = 1 + upTo(12);
      hero.exp = LEVEL_EXP[hero.level];
      hero.army = army(hero.level, 1, full).map((s) => ({ ...s, count: weak ? 1 : s.count }));
    };
    const purse = (player: Player): void => {
      player.resources = { gold: pick([500, 3000, 6000, 12_000, 40_000]), wood: upTo(20), ore: upTo(20), crystal: upTo(9), gems: upTo(9), sulfur: upTo(9), mercury: upTo(9) };
    };
    return { upTo, pick, chance, garrison, town, lead, purse };
  }

  const PLAYERS = [
    { color: "blue", faction: "order", isHuman: false },
    { color: "red", faction: "forest", isHuman: false },
  ] as const;

  /** Regions of both players and of nobody, with one to four heroes of the computer, often two in one region. */
  function drawnLands(seed: number, difficulty: Difficulty): GameState {
    const d = draws(seed);
    const s = openLands({ seed, difficulty, players: [{ ...PLAYERS[0] }, { ...PLAYERS[1] }] });
    s.currentPlayer = AI;
    s.heroes = [];
    const towns = s.objects.filter((o): o is TownObject => o.kind === "town");
    const first = d.upTo(towns.length);
    // Two of three states are small: two or three regions of the computer, nobody for hire, no orders left, a hero with seven
    // stacks at every gate; the first region has no garrison and few buildings, the others several stacks of one kind and many.
    const small = d.chance(67);
    const beside = s.lands!.regions.find((region) => region.townId === towns[first].id)!.neighbours.slice(0, 2);
    for (const [i, t] of towns.entries()) {
      const mine = i === first || (small && beside.includes(t.id));
      const theirs = i === (first + 1) % towns.length || small;
      if (small) t.faction = "order";
      d.town(t, mine ? AI : theirs ? 0 : d.pick([AI, AI, 0, null]), small ? (i === first ? 20 : 95) : undefined);
      if (small) Object.assign(t, { builtToday: true, available: t.available.map(() => 0), garrison: d.garrison(i === first ? 0 : 2) });
    }
    // Battles take most of the time: in three states of four no region is weak enough for an attack.
    const strong = d.chance(75);
    for (const t of towns) if (strong && t.owner !== AI) t.garrison = [newStack("paladin", 500)];
    // And in two of three the other player threatens nobody.
    const calm = d.chance(67);
    for (const player of s.players) {
      d.purse(player);
      const own = towns.filter((t) => t.owner === player.id);
      let last = own[0];
      for (let n = small && player.id === AI ? own.length : 1 + d.upTo(4); n > 0; n--) {
        if (small) last = own[n % own.length];
        else if (d.chance(50)) last = d.pick(own);
        const place = last.visitingHeroId === null ? "visiting" : last.garrisonHeroId === null ? "garrison" : null;
        if (place === null) continue;
        const rest = last.garrison;
        d.lead(addRegionHero(s, last, place), calm && player.id !== AI, small && player.id === AI);
        if (!small && d.chance(30)) last.garrison = rest;
        if (place === "visiting" && !small && d.chance(20)) [last.visitingHeroId, last.garrisonHeroId] = [null, last.visitingHeroId];
      }
    }
    return s;
  }

  /** A small map with every town in the hands of a player and one to four heroes of each, in the towns and near them. */
  function drawnMap(start: GameState, seed: number, difficulty: Difficulty): GameState {
    const d = draws(seed);
    const s = structuredClone(start);
    s.session.difficulty = difficulty;
    s.currentPlayer = AI;
    s.day = 1 + d.upTo(20);
    s.heroes = [];
    const towns = s.objects.filter((o): o is TownObject => o.kind === "town");
    for (const t of towns) d.town(t, t.owner ?? d.pick([AI, AI, 0]));
    const { occ } = createWorld(s);
    const calm = d.chance(67);
    const pool = s.heroPool.map((e) => e.defId).filter((id) => !s.players.some((p) => p.tavern.includes(id)));
    for (const player of s.players) {
      d.purse(player);
      if (d.chance(50)) player.explored.fill(1);
      const own = towns.filter((t) => t.owner === player.id);
      for (let n = 1 + d.upTo(4); n > 0; n--) {
        const t = d.pick(own);
        const place = d.pick(["gates", "inside", "near"] as const);
        const near = { x: t.x + d.upTo(13) - 6, y: t.y + d.upTo(13) - 6 };
        if (place === "gates" ? t.visitingHeroId !== null : place === "inside" ? t.garrisonHeroId !== null : near.x < 0 || near.y < 0 || near.x >= s.map.width || near.y >= s.map.height) continue;
        const at = place === "near" ? near : { x: t.x, y: t.y };
        const i = tileIndex(s.map, at.x, at.y);
        if (place === "near" && (occ.cell[i] !== CELL_FREE || s.heroes.some((h) => h.x === at.x && h.y === at.y))) continue;
        const defId = pool.pop()!;
        s.heroPool = s.heroPool.filter((e) => e.defId !== defId);
        // Every step of a walk is a decision: not all have the points of a whole day left.
        const drawn = addHero(s, { ...at, owner: player.id, defId, mp: d.pick([0, 400, 1500]), maxMp: 1500 });
        d.lead(drawn, calm && player.id !== AI);
        if (place === "gates") t.visitingHeroId = drawn.id;
        if (place === "inside") t.garrisonHeroId = drawn.id;
      }
    }
    return s;
  }

  const cases: [where: string, turns: number, prepare: () => (seed: number, difficulty: Difficulty) => GameState][] = [
    ["in the regions mode, from drawn states", TURNS.lands, () => drawnLands],
    [
      "on the open map, from drawn states",
      TURNS.map,
      () => {
        const starts = [1, 2, 3].map((seed) => newGame({ size: "S", players: PLAYERS.map((p) => ({ ...p })), difficulty: 1, seed, cheats: false }));
        return (seed, difficulty) => drawnMap(starts[seed % starts.length], seed, difficulty);
      },
    ],
  ];
  it.each(cases)("%s", { timeout: 120_000 }, (_, turns, prepare) => {
    const drawn = prepare();
    for (let i = 0; i < turns; i++) {
      const difficulty = (i % 5) as Difficulty;
      const played = createWorld(drawn(hashSeed(14, i), difficulty));
      const { commands, returned } = watchedTurn(played, AI, MOST);
      const last = JSON.stringify(commands.slice(-6));
      expect(returned, `state ${i}, difficulty ${difficulty}: a state came twice after ${last}`).toBeNull();
      expect(commands.at(-1)!.type === "endTurn" || played.state.session.phase === "over", `state ${i}, difficulty ${difficulty}: no end after ${commands.length} commands, the last ${last}`).toBe(true);
    }
  });
});
