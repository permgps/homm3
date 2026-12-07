// Procedural map for the prototype. Deterministic for a given seed.
import {
  DIRS8,
  createRng,
  fractalNoise,
  hash2,
  inBounds,
  NEUTRAL_DISPOSITIONS,
  pick,
  randInt,
  shuffle,
  tileIndex,
  type GameMap,
  type GameState,
  type Hero,
  type MapObject,
  type Player,
  type Point,
  type ResourceId,
  type RoadKind,
  type Rng,
  SAVE_VERSION,
  type TerrainId,
  type Tile,
  type VisitableObject,
} from "../core";
import { ARTIFACTS, CREATURES, FACTIONS, HEROES, MAP_OBJECTS, NEUTRAL_CREATURES, RELIEF, RESOURCE_IDS, SKILLS, SPELLS, TERRAIN, TOWN_BUILDINGS, TOWN_NAMES, spellDef, type MapObjectDef } from "../content";
import {
  ARTIFACT_CLASS_AI_VALUE,
  CHEST_ARTIFACT_CLASS,
  CHEST_CONTENTS,
  DWELLING_GUARD_GROWTH_FACTOR,
  DWELLING_GUARD_TIERS,
  GENERATED_DISPOSITION_WEIGHTS,
  GUARD_MAX_AVERAGE_COUNT,
  GUARD_MIN_AVERAGE_COUNT,
  GUARD_MIN_TOTAL,
  GUARD_PROTECTION,
  GUARD_PROTECTION_INDEX,
  GUARD_SPREAD_DIVISOR,
  GUARD_SPREAD_FROM,
  NEUTRAL_STACK_WEEKS,
  NEUTRAL_TOWN_FORT_BUILDINGS,
  NEUTRAL_TOWN_GARRISON_TIERS,
  NEUTRAL_TOWN_GARRISON_WEEKS,
  PRISON_HERO_EXPERIENCE,
  SCOUT_RADIUS_TOWN,
  SPELL_SHRINE_LEVELS,
  STARTING_RESOURCES,
  TIER_GROWTH,
  TOWN_ROAD_RADIUS,
  WITCH_HUT_EXCLUDED_SKILLS,
} from "../config";
import { footprint, reveal } from "../world";
import { createHero, heroMovementPoints, scoutingRadius } from "../hero";
import { guildShelves, initialStock, refreshTavern, rollGuildLevel } from "../town";

export interface MapGenOptions {
  seed: number;
  width?: number;
  height?: number;
  /** Whether debug commands are accepted in this game (decided by the shell). Default false. */
  cheats?: boolean;
}

export function generateGame(opts: MapGenOptions): GameState {
  const width = opts.width ?? 72;
  const height = opts.height ?? 72;
  const seed = opts.seed >>> 0;
  const rng = createRng(seed);
  const salt = seed % 100000;

  const map: GameMap = { width, height, tiles: generateTerrain(width, height, salt) };
  const gen = new Builder(map, rng);

  // --- Towns ---------------------------------------------------------------
  const homeSpot = gen.findTownSpot({ x: 11, y: height - 11 });
  const farSpot = gen.findTownSpot({ x: width - 12, y: 11 });
  gen.prepareTownGround(homeSpot);
  gen.prepareTownGround(farSpot);
  // Factions: a player's towns by the player's index over the keys of FACTIONS
  // (until the game setup chooses them), neutral towns alternating over the keys.
  const factionIds = Object.keys(FACTIONS);
  const playerFaction = (playerIndex: number) => factionIds[playerIndex % factionIds.length];
  let neutralTowns = 0;
  const townFields = (owner: number | null) => {
    const faction = owner === null ? factionIds[neutralTowns++ % factionIds.length] : playerFaction(owner);
    const built = [...FACTIONS[faction].startingBuildings];
    // A neutral town stands fortified (fort and citadel, their prerequisites first) and holds a garrison of its
    // faction's basic lower tiers, a week's growth each (docs/mechanics/siege.md#what-we-adopt).
    if (owner === null) for (const id of NEUTRAL_TOWN_FORT_BUILDINGS) withPrerequisites(faction, id, built);
    const garrison =
      owner === null
        ? NEUTRAL_TOWN_GARRISON_TIERS.flatMap((tier) => {
            const creature = FACTIONS[faction].creatures[tier]?.base;
            const def = creature === undefined ? undefined : CREATURES[creature];
            return creature && def ? [{ creature, count: def.growth * NEUTRAL_TOWN_GARRISON_WEEKS }] : [];
          })
        : [];
    return {
      faction,
      built,
      builtToday: false,
      available: initialStock(faction, built),
      garrison,
      garrisonHeroId: null,
      visitingHeroId: null,
      // One empty spell list per built guild level (docs/mechanics/mage-guild.md#what-we-adopt).
      guild: guildShelves(faction, built),
      visitedBy: [],
    };
  };
  const home = gen.add({ kind: "town", x: homeSpot.x, y: homeSpot.y, name: TOWN_NAMES.home, owner: 0, ...townFields(0) });
  const far = gen.add({ kind: "town", x: farSpot.x, y: farSpot.y, name: TOWN_NAMES.far, owner: null, ...townFields(null) });

  const homeGate = { x: home.x, y: home.y + 1 };
  const farGate = { x: far.x, y: far.y + 1 };
  gen.road(homeGate, farGate);

  // --- Mines near each town, connected by roads ------------------------------
  for (const [town, gate] of [
    [home, homeGate],
    [far, farGate],
  ] as const) {
    for (const resource of ["wood", "ore"] as ResourceId[]) {
      const spot = gen.findFreeNear(town, 5, 9);
      if (!spot) continue;
      gen.add({ kind: "mine", x: spot.x, y: spot.y, resource, owner: null });
      gen.road(gate, { x: spot.x, y: spot.y + 1 });
    }
  }

  // Land reachable from home (terrain only) — everything else is placed there.
  gen.computeReach(homeGate);

  // --- Valuable mines in the middle, guarded ---------------------------------
  const center = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  for (const resource of ["gold", ...shuffle(rng, ["crystal", "gems", "sulfur", "mercury"] as ResourceId[])]) {
    const spot = resource === "gold" ? gen.findFreeNear(center, 0, 8) : gen.findFreeAnywhere(10);
    if (!spot) continue;
    gen.add({ kind: "mine", x: spot.x, y: spot.y, resource: resource as ResourceId, owner: null });
    gen.guard(spot, resource === "gold" ? 3 : 2);
  }

  // --- Treasures -------------------------------------------------------------
  for (let i = 0; i < 46; i++) {
    const spot = gen.findFreeAnywhere(5);
    if (!spot) break;
    const resource = pick(rng, ["gold", "gold", "wood", "wood", "ore", "ore", ...RESOURCE_IDS.slice(3)] as ResourceId[]);
    const amount =
      resource === "gold" ? randInt(rng, 5, 10) * 100 : resource === "wood" || resource === "ore" ? randInt(rng, 5, 10) : randInt(rng, 3, 6);
    gen.add({ kind: "pile", x: spot.x, y: spot.y, resource, amount });
  }
  for (let i = 0; i < 12; i++) {
    const spot = gen.findFreeAnywhere(6);
    if (!spot) break;
    const tier = randInt(rng, 1, 3);
    gen.add({ kind: "chest", x: spot.x, y: spot.y, gold: 500 + tier * 500, exp: tier * 500 });
    if (tier === 3) gen.guard(spot, 1);
  }
  for (let i = 0; i < 8; i++) {
    const spot = gen.findFreeAnywhere(5);
    if (!spot) break;
    gen.add({
      kind: "campfire",
      x: spot.x,
      y: spot.y,
      gold: randInt(rng, 4, 6) * 100,
      resource: pick(rng, RESOURCE_IDS.slice(1)),
      amount: randInt(rng, 4, 6),
    });
  }
  // Roaming stacks along the main road.
  for (let i = 0; i < 6; i++) {
    const spot = gen.findFreeAnywhere(8, true);
    if (!spot) break;
    gen.addMonster(spot, 1 + Math.floor(i / 2));
  }

  // --- Scenery ---------------------------------------------------------------
  gen.placeRelief(salt);
  gen.placeObstacles(salt);
  gen.placeDecor(salt);
  gen.ensureReachable(homeGate);

  // --- Visitable map objects (stage 7): one of each type on land reachable from home, drawn from a
  // stream of their own so the rest of the map stays as it was. Task 32 replaces this placement.
  const objectRng = createRng((seed ^ 0x2545f491) >>> 0);
  gen.withRng(objectRng, () => placeVisitables(gen, objectRng, homeGate));
  // --- Map dwellings and artifacts (stage 7, tasks 31–32): near home, from a stream of their own. Task 32 replaces this placement.
  const stageRng = createRng((seed ^ 0x6a09e667) >>> 0);
  gen.withRng(stageRng, () => placeDwellingsAndArtifacts(gen, stageRng, homeGate, home.faction));
  gen.ensureReachable(homeGate);

  // --- Player and heroes -----------------------------------------------------
  const explored = new Array(width * height).fill(0);
  const player: Player = {
    id: 0,
    color: "blue",
    isHuman: true,
    resources: { ...STARTING_RESOURCES },
    explored,
    faction: home.faction,
    // Filled by the tavern rules (docs/mechanics/tavern.md).
    tavern: [null, null],
    tavernRefill: [false, false],
    revealed: [],
  };

  // Starting heroes from content: the player's faction (the first one until
  // the game setup chooses it) gives one army per starting hero, and its first
  // heroes in table order lead them. They stand side by side at the town gate.
  const faction = player.faction;
  const armies = FACTIONS[faction].startingArmy;
  const defIds = Object.keys(HEROES)
    .filter((id) => HEROES[id].faction === faction)
    .slice(0, armies.length);
  const heroes: Hero[] = defIds.map((defId, i) => {
    let at = { x: homeGate.x + i, y: homeGate.y };
    // Every hero but the first must stand on free land.
    if (i > 0 && !gen.isFree(at.x, at.y)) at = gen.findFreeNear(homeGate, 1, 3, true) ?? homeGate;
    return createHero({ id: i + 1, defId, owner: player.id, at, army: armies[i] });
  });

  reveal(map, player, home.x, home.y, SCOUT_RADIUS_TOWN);

  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    map,
    objects: gen.objects,
    heroes,
    players: [player],
    day: 0,
    currentPlayer: 0,
    nextId: gen.nextId,
    battle: null,
    // Golden-ratio multiply and xor mix, so the state stream differs from createRng(seed).
    rngState: (Math.imul(seed, 0x9e3779b1) ^ 0x85ebca6b) >>> 0,
    cheats: opts.cheats ?? false,
    // Every hero definition not placed on the map waits in the pool.
    heroPool: Object.keys(HEROES)
      .filter((defId) => !defIds.includes(defId))
      .map((defId) => ({ defId })),
  };
  // Movement points and sight come from the hero rules, once the state exists.
  for (const hero of state.heroes) {
    hero.maxMp = heroMovementPoints(state, hero);
    hero.mp = hero.maxMp;
    reveal(map, player, hero.x, hero.y, scoutingRadius(state, hero.id));
  }
  // Every player's tavern offers its first heroes on day one, players in order (docs/mechanics/tavern.md#what-we-adopt).
  for (const p of state.players) refreshTavern(state, p.id);
  // Each prison holds a hero of the pool that no tavern offers; it leaves the pool (docs/mechanics/map-objects.md#what-we-adopt).
  for (const obj of state.objects) {
    if (obj.kind !== "visitable" || obj.prisonHero !== undefined) continue;
    const def = (MAP_OBJECTS as Record<string, MapObjectDef>)[obj.type];
    if (!def?.effects.some((e) => e.kind === "freeHero")) continue;
    const offered = new Set(state.players.flatMap((p) => p.tavern));
    const free = state.heroPool.filter((e) => !e.saved && !offered.has(e.defId)).map((e) => e.defId);
    if (free.length === 0) continue;
    const defId = pick(objectRng, free);
    obj.prisonHero = defId;
    state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  }
  // A guild level a town starts with is rolled at game creation (docs/mechanics/mage-guild.md#what-we-adopt).
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    for (let level = 1; level <= obj.guild.length; level++) rollGuildLevel(state, obj.id, level);
  }
  return state;
}

/**
 * One object of each MAP_OBJECTS type near the home gate (else anywhere reachable), with the data drawn
 * at creation (docs/mechanics/map-objects.md#what-we-adopt): a taught skill (not an excluded one), a
 * spell shrine's level and spell, a tree's fee option, a prisoner's experience. Reads effect kinds only.
 */
function placeVisitables(gen: Builder, rng: Rng, home: Point): void {
  const hutSkills = Object.keys(SKILLS).filter((id) => !WITCH_HUT_EXCLUDED_SKILLS.includes(id));
  for (const [type, def] of Object.entries(MAP_OBJECTS as Record<string, MapObjectDef>)) {
    const spot = gen.findFreeNear(home, 3, 14) ?? gen.findFreeAnywhere(4);
    if (!spot) continue;
    const obj: Omit<VisitableObject, "id"> = { kind: "visitable", x: spot.x, y: spot.y, type, visitedBy: [] };
    for (const effect of def.effects) {
      if (effect.kind === "learnSkill") obj.skill = pick(rng, hutSkills);
      if (effect.kind === "learnSpell") {
        const level = pick(rng, SPELL_SHRINE_LEVELS);
        const spells = Object.keys(SPELLS).filter((id) => spellDef(id)?.level === level && !spellDef(id)?.tags.includes("noGuild"));
        obj.level = level;
        if (spells.length > 0) obj.spell = pick(rng, spells);
      }
      if (effect.kind === "levelUp" && effect.fee.length > 0) obj.level = randInt(rng, 1, Math.min(3, effect.fee.length)) as 1 | 2 | 3;
      if (effect.kind === "freeHero") obj.prisonExp = pick(rng, PRISON_HERO_EXPERIENCE);
    }
    gen.add(obj);
  }
}

/** The ids of the artifacts of one value class that a map may hold: not the spell book, not a combination. */
function placeableArtifacts(cls: string): string[] {
  return Object.entries(ARTIFACTS as Record<string, { class: string; parts?: string[] }>)
    .filter(([id, def]) => def.class === cls && id !== "spellbook" && !def.parts?.length)
    .map(([id]) => id);
}

/**
 * The guard stack of a guarded object of the given AI value (docs/mechanics/map-artifacts.md#formula): the
 * generator rule's total at the fixed protection index, one creature drawn from the neutrals whose average count
 * lies in the allowed range, its count spread by the rule. Null when the total is under the minimum.
 */
function guardStack(rng: Rng, value: number): { creature: string; count: number }[] | null {
  const [m1, c1, m2, c2] = GUARD_PROTECTION[GUARD_PROTECTION_INDEX - 1];
  const total = Math.max(0, value - m1) * c1 + Math.max(0, value - m2) * c2;
  if (total < GUARD_MIN_TOTAL) return null;
  const fits = NEUTRAL_CREATURES.filter((id) => {
    const avg = Math.round(total / CREATURES[id].aiValue);
    return avg >= GUARD_MIN_AVERAGE_COUNT && avg < GUARD_MAX_AVERAGE_COUNT;
  });
  if (fits.length === 0) return null;
  const creature = pick(rng, fits);
  const avg = Math.round(total / CREATURES[creature].aiValue);
  if (avg < GUARD_SPREAD_FROM) return [{ creature, count: avg }];
  const quarter = Math.floor(avg / GUARD_SPREAD_DIVISOR);
  return [{ creature, count: avg + randInt(rng, 0, quarter) - randInt(rng, 0, quarter) }];
}

/**
 * Near the home gate, on land reachable from it: a free artifact, a guarded artifact, a chest holding an
 * artifact, an unguarded dwelling of a tier-1 creature of the player's faction and a guarded dwelling (the
 * faction's first tier that carries a guard). Reads classes and tiers only, never an id.
 */
function placeDwellingsAndArtifacts(gen: Builder, rng: Rng, home: Point, faction: string): void {
  const near = (min: number, max: number) => gen.findFreeNear(home, min, max) ?? gen.findFreeAnywhere(4);
  const free = near(3, 8);
  if (free) gen.add({ kind: "artifact", x: free.x, y: free.y, artifact: pick(rng, placeableArtifacts("treasure")) });
  const guarded = near(4, 10);
  if (guarded) {
    const guard = guardStack(rng, ARTIFACT_CLASS_AI_VALUE.minor);
    gen.add({ kind: "artifact", x: guarded.x, y: guarded.y, artifact: pick(rng, placeableArtifacts("minor")), ...(guard ? { guard } : {}) });
  }
  const box = near(4, 10);
  if (box) {
    const row = CHEST_CONTENTS[0];
    gen.add({ kind: "chest", x: box.x, y: box.y, gold: row.gold, exp: row.exp, artifact: pick(rng, placeableArtifacts(CHEST_ARTIFACT_CLASS)) });
  }
  const line = FACTIONS[faction].creatures;
  const open = near(4, 10);
  if (open) gen.add({ kind: "dwelling", x: open.x, y: open.y, creature: line[1].base, owner: null, available: CREATURES[line[1].base].growth });
  const strong = near(5, 12);
  const tier = DWELLING_GUARD_TIERS.find((t) => line[t as 1] !== undefined);
  if (strong && tier !== undefined) {
    const creature = line[tier as 5].base;
    const growth = CREATURES[creature].growth;
    gen.add({ kind: "dwelling", x: strong.x, y: strong.y, creature, owner: null, available: growth, guard: [{ creature, count: DWELLING_GUARD_GROWTH_FACTOR * growth }] });
  }
}

// ---------------------------------------------------------------------------
// Terrain

function generateTerrain(width: number, height: number, salt: number): Tile[] {
  const terrain: TerrainId[] = new Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const e = fractalNoise(x, y, 13, salt + 1);
      const m = fractalNoise(x, y, 9, salt + 2);
      const lat = y / height + (fractalNoise(x, y, 11, salt + 3) - 0.5) * 0.35;
      let t: TerrainId = "grass";
      if (e < 0.3) t = "water";
      else if (e < 0.335) t = "sand";
      else if (lat < 0.2) t = "snow";
      else if (e > 0.7 && lat > 0.55 && m < 0.45) t = "lava";
      else if (e > 0.7 && m > 0.6) t = "subterranean";
      else if (e > 0.7) t = "rough";
      else if (lat > 0.82 && m < 0.4) t = "sand";
      else if (m > 0.68 && e < 0.55) t = "swamp";
      else if (m < 0.33) t = "dirt";
      terrain[y * width + x] = t;
    }
  }
  // One majority pass removes single-tile specks.
  const smoothed = terrain.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const counts = new Map<TerrainId, number>();
      for (const d of DIRS8) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const t = terrain[ny * width + nx];
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      const own = terrain[y * width + x];
      if ((counts.get(own) ?? 0) <= 1) {
        let best = own;
        let bestN = 0;
        for (const [t, n] of counts) if (n > bestN) [best, bestN] = [t, n];
        smoothed[y * width + x] = best;
      }
    }
  }
  return smoothed.map((t, i) => ({
    terrain: t,
    road: null,
    variant: hash2(i % width, Math.floor(i / width), salt + 9) < 0.5 ? 0 : 1,
  }));
}

// ---------------------------------------------------------------------------
// Builder: keeps track of what is taken while objects are placed.

type NewObject = MapObject extends infer O ? (O extends MapObject ? Omit<O, "id"> : never) : never;

const OBSTACLE_SPRITES: Record<TerrainId, string[][]> = {
  grass: [
    ["oak", "oak", "oak"],
    ["oak", "fir", "oak"],
    ["fir", "oak", "oak"],
    ["oak", "oak"],
    ["oak", "blossom", "oak"],
    ["fir", "fir", "oak"],
  ],
  dirt: [["autumn", "autumn", "oak"], ["boulder"], ["autumn", "oak", "autumn"], ["autumn", "autumn"]],
  sand: [["boulderSand"], ["cragSand"], ["boulderSand", "stonesSand"]],
  rough: [["crag"], ["boulder"], ["crag", "stones"], ["boulder", "stones"]],
  snow: [["firSnow", "firSnow", "firSnow"], ["firSnow", "firSnow"], ["boulderSnow"]],
  swamp: [["willow", "bush", "willow"], ["willow", "willow"], ["bush", "willow", "bush"]],
  water: [],
  lava: [["boulderLava"], ["boulderLava", "stonesLava"], ["stonesLava", "boulderLava"]],
  subterranean: [["boulderCave"], ["boulderCave", "stonesCave"], ["stonesCave", "stonesCave"]],
};

/**
 * Big relief by terrain, as in genre maps: green mountains and hills in the
 * meadows, snowy ranges in the north, mesas in the desert, volcanoes and fire
 * craters on lava, stalagmites in caverns. Repeats weight the choice.
 */
const RELIEF_BY_TERRAIN: Record<TerrainId, string[]> = {
  grass: ["mountain", "hills", "mountain", "peak"],
  dirt: ["hills", "peak", "crater"],
  sand: ["mesa", "mesa", "crater"],
  rough: ["peak", "mountain", "crater", "peak"],
  snow: ["snowMountain", "snowPeak", "snowMountain"],
  swamp: [],
  water: [],
  lava: ["volcano", "lavaCrater", "volcano"],
  subterranean: ["stalagmites", "stalagmites", "crater"],
};

const DECOR_SPRITES: Record<TerrainId, string[]> = {
  grass: ["bush", "bush", "stump", "stones"],
  dirt: ["stump", "log", "stones", "bush"],
  sand: ["stonesSand", "stonesSand"],
  rough: ["stones", "stones", "stump"],
  snow: ["stones", "stump"],
  swamp: ["bush", "bush", "log"],
  water: [],
  lava: ["stonesLava"],
  subterranean: ["stonesCave", "stonesCave"],
};

/** One item drawn with chance proportional to its weight (one draw from `rng`). */
function weightedPick<T extends string>(rng: Rng, items: readonly T[], weights: Record<T, number>): T {
  const sum = items.reduce((s, item) => s + weights[item], 0);
  let r = rng() * sum;
  for (const item of items) {
    r -= weights[item];
    if (r < 0) return item;
  }
  return items.filter((item) => weights[item] > 0).pop() ?? items[0];
}

class Builder {
  objects: MapObject[] = [];
  nextId = 1;
  /** Tiles that objects occupy or that must stay clear. */
  private taken: Uint8Array;
  /** Tiles reachable from the home town over passable terrain. */
  private reach: Uint8Array | null = null;
  private map: GameMap;
  private rng: Rng;

  constructor(map: GameMap, rng: Rng) {
    this.map = map;
    this.rng = rng;
    this.taken = new Uint8Array(map.width * map.height);
  }

  /** Runs `fn` with another random stream (placement that must not shift the main stream's draws). */
  withRng(rng: Rng, fn: () => void): void {
    const main = this.rng;
    this.rng = rng;
    try {
      fn();
    } finally {
      this.rng = main;
    }
  }

  add<T extends NewObject>(obj: T): T & { id: number } {
    const full = { ...obj, id: this.nextId++ } as T & { id: number };
    this.objects.push(full as unknown as MapObject);
    const fp = footprint(full as unknown as MapObject);
    for (const p of [...fp.blocked, ...(fp.visit ? [fp.visit] : []), { x: full.x, y: full.y }]) this.take(p.x, p.y);
    return full;
  }

  /**
   * A wandering stack: its creature, a count of its tier's weekly growth times
   * a drawn number of weeks times the spot's guard strength, and a disposition
   * drawn by the generator's weights; no reaction is stored yet.
   * docs/mechanics/neutral-creatures.md#stack-size
   */
  addMonster(at: Point, strength: number): void {
    const creature = pick(this.rng, NEUTRAL_CREATURES);
    const perWeek = TIER_GROWTH[CREATURES[creature].tier] * strength;
    const count = randInt(this.rng, perWeek * NEUTRAL_STACK_WEEKS[0], perWeek * NEUTRAL_STACK_WEEKS[1]);
    const disposition = weightedPick(this.rng, NEUTRAL_DISPOSITIONS, GENERATED_DISPOSITION_WEIGHTS);
    this.add({ kind: "monster", x: at.x, y: at.y, creature, count, disposition, pendingReaction: null });
    // Keep the guard's surroundings clear so it is visible and reachable.
    for (const d of DIRS8) this.take(at.x + d.x, at.y + d.y, 2);
  }

  /** Places a monster on a free tile next to `target`. */
  guard(target: Point, strength: number): void {
    const dirs = shuffle(this.rng, [...DIRS8]);
    for (const d of dirs) {
      const p = { x: target.x + d.x, y: target.y + d.y };
      if (this.isFree(p.x, p.y)) {
        this.addMonster(p, strength);
        return;
      }
    }
  }

  private take(x: number, y: number, value = 1): void {
    if (inBounds(this.map, x, y)) {
      const i = tileIndex(this.map, x, y);
      this.taken[i] = Math.max(this.taken[i], value);
    }
  }

  isLand(x: number, y: number): boolean {
    return inBounds(this.map, x, y) && TERRAIN[this.map.tiles[tileIndex(this.map, x, y)].terrain].passable;
  }

  isFree(x: number, y: number): boolean {
    if (!this.isLand(x, y)) return false;
    const i = tileIndex(this.map, x, y);
    if (this.taken[i] === 1) return false;
    if (this.reach && !this.reach[i]) return false;
    return true;
  }

  /** Free tile whose 8 neighbours hold no other object (keeps things readable). */
  private isRoomy(x: number, y: number, allowRoad: boolean): boolean {
    if (!this.isFree(x, y)) return false;
    const i = tileIndex(this.map, x, y);
    if (this.taken[i] !== 0) return false;
    if (!allowRoad && this.map.tiles[i].road) return false;
    if (x < 2 || y < 2 || x >= this.map.width - 2 || y >= this.map.height - 2) return false;
    for (const d of DIRS8) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (!inBounds(this.map, nx, ny)) return false;
      if (this.taken[tileIndex(this.map, nx, ny)] === 1) return false;
    }
    return true;
  }

  findTownSpot(near: Point): Point {
    for (let r = 0; r < 12; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = near.x + dx;
          const y = near.y + dy;
          let ok = true;
          for (let yy = y - 2; yy <= y + 2 && ok; yy++)
            for (let xx = x - 2; xx <= x + 2 && ok; xx++) if (!this.isLand(xx, yy)) ok = false;
          if (ok) return { x, y };
        }
      }
    }
    return near; // prepareTownGround will force land anyway
  }

  /** Flattens the ground around a town into grass so it never sits in water or a swamp. */
  prepareTownGround(at: Point): void {
    for (let y = at.y - 3; y <= at.y + 3; y++) {
      for (let x = at.x - 3; x <= at.x + 3; x++) {
        if (!inBounds(this.map, x, y)) continue;
        const t = this.map.tiles[tileIndex(this.map, x, y)];
        if (Math.abs(x - at.x) + Math.abs(y - at.y) <= 4) t.terrain = "grass";
        this.take(x, y, Math.abs(x - at.x) <= 2 && Math.abs(y - at.y) <= 2 ? 2 : 0);
      }
    }
  }

  findFreeNear(center: Point, minR: number, maxR: number, allowRoad = false): Point | null {
    const candidates: Point[] = [];
    for (let y = center.y - maxR; y <= center.y + maxR; y++) {
      for (let x = center.x - maxR; x <= center.x + maxR; x++) {
        const d = Math.max(Math.abs(x - center.x), Math.abs(y - center.y));
        if (d < minR || d > maxR) continue;
        if (this.isRoomy(x, y, allowRoad) && this.isLand(x, y + 1)) candidates.push({ x, y });
      }
    }
    return candidates.length ? pick(this.rng, candidates) : null;
  }

  findFreeAnywhere(minDistFromTowns: number, onRoad = false): Point | null {
    const towns = this.objects.filter((o) => o.kind === "town");
    for (let attempt = 0; attempt < 400; attempt++) {
      const x = randInt(this.rng, 2, this.map.width - 3);
      const y = randInt(this.rng, 2, this.map.height - 3);
      if (onRoad && !this.map.tiles[tileIndex(this.map, x, y)].road) continue;
      if (!this.isRoomy(x, y, onRoad)) continue;
      if (towns.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < minDistFromTowns)) continue;
      return { x, y };
    }
    return null;
  }

  /** Lays a road between two points; water on the way becomes a causeway of dirt. */
  road(a: Point, b: Point): void {
    const { width, height, tiles } = this.map;
    const n = width * height;
    const cost = new Float64Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const start = tileIndex(this.map, a.x, a.y);
    const goal = tileIndex(this.map, b.x, b.y);
    const open: number[] = [start];
    cost[start] = 0;
    // Simple Dijkstra with a sorted open list: maps are small.
    while (open.length) {
      open.sort((p, q) => cost[q] - cost[p]);
      const cur = open.pop()!;
      if (cur === goal) break;
      const cx = cur % width;
      const cy = Math.floor(cur / width);
      for (const d of DIRS8) {
        const nx = cx + d.x;
        const ny = cy + d.y;
        if (!inBounds(this.map, nx, ny)) continue;
        const ni = ny * width + nx;
        if (this.taken[ni] === 1 && ni !== goal) continue;
        const t = tiles[ni];
        let c = t.road ? 30 : t.terrain === "water" ? 900 : TERRAIN[t.terrain].moveCost;
        if (d.x !== 0 && d.y !== 0) c *= 1.5; // prefer straight roads
        const next = cost[cur] + c;
        if (next < cost[ni]) {
          if (cost[ni] === Infinity) open.push(ni);
          cost[ni] = next;
          came[ni] = cur;
        }
      }
    }
    if (came[goal] === -1 && start !== goal) return;
    for (let i = goal; i !== -1; i = came[i]) {
      const t = tiles[i];
      if (t.terrain === "water") t.terrain = "dirt";
      t.road = this.roadKindAt(i % width, Math.floor(i / width));
      if (i === start) break;
    }
  }

  /** Cobblestone near a town, dirt elsewhere (docs/mechanics/core-numbers.md#our-own-values). */
  private roadKindAt(x: number, y: number): RoadKind {
    const nearTown = this.objects.some(
      (o) => o.kind === "town" && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) <= TOWN_ROAD_RADIUS,
    );
    return nearTown ? "cobblestone" : "dirt";
  }

  computeReach(from: Point): void {
    const { width, height } = this.map;
    const reach = new Uint8Array(width * height);
    const queue = [tileIndex(this.map, from.x, from.y)];
    reach[queue[0]] = 1;
    while (queue.length) {
      const cur = queue.pop()!;
      const cx = cur % width;
      const cy = Math.floor(cur / width);
      for (const d of DIRS8) {
        const nx = cx + d.x;
        const ny = cy + d.y;
        if (!this.isLand(nx, ny)) continue;
        const ni = ny * width + nx;
        if (reach[ni]) continue;
        reach[ni] = 1;
        queue.push(ni);
      }
    }
    this.reach = reach;
  }

  /**
   * Mountains, hills and craters: big impassable relief on open ground of one
   * terrain, with a clear ring around it so roads and objects stay reachable.
   */
  placeRelief(salt: number): void {
    const { width, height, tiles } = this.map;
    const spots: Point[] = [];
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) spots.push({ x, y });
    for (const { x, y } of shuffle(this.rng, spots)) {
      const terrain = tiles[y * width + x].terrain;
      const kinds = RELIEF_BY_TERRAIN[terrain];
      if (!kinds.length || fractalNoise(x, y, 7, salt + 23) < 0.52) continue;
      const kind = kinds[Math.floor(hash2(x, y, salt + 29) * kinds.length)];
      const { w, h } = RELIEF[kind];
      if (!this.fitsRelief(x, y, w, h, terrain)) continue;
      this.add({ kind: "obstacle", x, y, sprites: [kind], w, h });
    }
  }

  /** Footprint (bottom-left at x, y) on one terrain, plus a ring of free, roadless land. */
  private fitsRelief(x: number, y: number, w: number, h: number, terrain: TerrainId): boolean {
    for (let dy = -1; dy <= h; dy++)
      for (let dx = -1; dx <= w; dx++) {
        const tx = x + dx;
        const ty = y - dy;
        if (!inBounds(this.map, tx, ty)) return false;
        const i = tileIndex(this.map, tx, ty);
        const t = this.map.tiles[i];
        const inside = dx >= 0 && dx < w && dy >= 0 && dy < h;
        if (this.taken[i] !== 0 || t.road) return false;
        if (inside && t.terrain !== terrain) return false;
      }
    return true;
  }

  placeObstacles(salt: number): void {
    const { width, height, tiles } = this.map;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const t = tiles[i];
        if (t.road || this.taken[i] !== 0 || !TERRAIN[t.terrain].passable) continue;
        const density = fractalNoise(x, y, 6, salt + 7);
        const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
        if (density < 0.6 && !(edge && density > 0.35)) continue;
        if (!this.reach?.[i] && !edge && density < 0.66) continue;
        const sets = OBSTACLE_SPRITES[t.terrain];
        if (!sets.length) continue;
        const sprites = sets[Math.floor(hash2(x, y, salt + 11) * sets.length)];
        this.add({ kind: "obstacle", x, y, sprites });
      }
    }
  }

  placeDecor(salt: number): void {
    const { width, height, tiles } = this.map;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const t = tiles[i];
        if (t.road || this.taken[i] !== 0 || hash2(x, y, salt + 13) > 0.06) continue;
        const options = DECOR_SPRITES[t.terrain];
        if (!options.length) continue;
        this.objects.push({
          id: this.nextId++,
          kind: "decor",
          x,
          y,
          sprite: options[Math.floor(hash2(x, y, salt + 17) * options.length)],
        });
      }
    }
  }

  /**
   * Obstacles are placed blindly, so they may wall something off. For every
   * object that cannot be reached, cut a path through the obstacles.
   */
  ensureReachable(from: Point): void {
    for (let pass = 0; pass < 40; pass++) {
      const reach = this.walkable(from);
      const stuck = this.objects.find(
        (o) =>
          (o.kind === "mine" ||
            o.kind === "pile" ||
            o.kind === "chest" ||
            o.kind === "campfire" ||
            o.kind === "monster" ||
            o.kind === "town" ||
            o.kind === "visitable") &&
          !this.reachableTarget(reach, o),
      );
      if (!stuck) return;
      this.carveTo(reach, stuck);
    }
  }

  private blockedGrid(includeObstacles = true): Uint8Array {
    const { width, height } = this.map;
    const blocked = new Uint8Array(width * height);
    for (let i = 0; i < blocked.length; i++) if (!TERRAIN[this.map.tiles[i].terrain].passable) blocked[i] = 1;
    for (const o of this.objects) {
      if (o.kind === "decor" || (o.kind === "obstacle" && !includeObstacles)) continue;
      for (const p of footprint(o).blocked) if (inBounds(this.map, p.x, p.y)) blocked[tileIndex(this.map, p.x, p.y)] = 1;
      if (o.kind === "monster") blocked[tileIndex(this.map, o.x, o.y)] = 1;
    }
    return blocked;
  }

  /** Tiles a hero could walk on from `from`, treating visitable objects as passable. */
  private walkable(from: Point): Uint8Array {
    const { width } = this.map;
    const blocked = this.blockedGrid();
    const seen = new Uint8Array(blocked.length);
    const queue = [tileIndex(this.map, from.x, from.y)];
    seen[queue[0]] = 1;
    while (queue.length) {
      const cur = queue.pop()!;
      for (const d of DIRS8) {
        const nx = (cur % width) + d.x;
        const ny = Math.floor(cur / width) + d.y;
        if (!inBounds(this.map, nx, ny)) continue;
        const ni = ny * width + nx;
        if (seen[ni] || blocked[ni]) continue;
        seen[ni] = 1;
        queue.push(ni);
      }
    }
    return seen;
  }

  private reachableTarget(reach: Uint8Array, o: MapObject): boolean {
    if (o.kind !== "monster") return reach[tileIndex(this.map, o.x, o.y)] === 1;
    return DIRS8.some((d) => inBounds(this.map, o.x + d.x, o.y + d.y) && reach[tileIndex(this.map, o.x + d.x, o.y + d.y)] === 1);
  }

  /** BFS through obstacles from the reachable area to the object; removes obstacles on the way. */
  private carveTo(reach: Uint8Array, target: MapObject): void {
    const { width } = this.map;
    const hard = this.blockedGrid(false);
    const start = tileIndex(this.map, target.x, target.y);
    const came = new Int32Array(reach.length).fill(-2);
    came[start] = -1;
    const queue = [start];
    let found = -1;
    while (queue.length && found < 0) {
      const cur = queue.shift()!;
      for (const d of DIRS8) {
        const nx = (cur % width) + d.x;
        const ny = Math.floor(cur / width) + d.y;
        if (!this.isLand(nx, ny)) continue;
        const ni = ny * width + nx;
        if (came[ni] !== -2 || hard[ni]) continue;
        came[ni] = cur;
        if (reach[ni]) {
          found = ni;
          break;
        }
        queue.push(ni);
      }
    }
    if (found < 0) {
      // Truly isolated (should not happen): drop the object.
      this.objects = this.objects.filter((o) => o !== target);
      return;
    }
    const clear = new Set<number>();
    for (let i = came[found]; i !== -1 && i !== start; i = came[i]) clear.add(i);
    this.objects = this.objects.filter(
      (o) => !(o.kind === "obstacle" && footprint(o).blocked.some((p) => clear.has(tileIndex(this.map, p.x, p.y)))),
    );
  }
}

/** Adds building `id` of the faction's tree to `built`, its missing prerequisites first (depth-first, each once). */
function withPrerequisites(faction: string, id: string, built: string[]): void {
  if (built.includes(id)) return;
  const def = TOWN_BUILDINGS[faction]?.[id];
  if (!def) return;
  for (const req of def.requires) withPrerequisites(faction, req, built);
  built.push(id);
}
