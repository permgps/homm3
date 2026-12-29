// Objects of a generated map by zone: towns, mines, the start kit, one of every
// visitable type, the dwelling share, treasure groups drawn by zone value, chest
// contents and prisoners, and the placement pools of artifacts and dwellings.
// Reads content tables, their classes, tiers and effect kinds, never an id.
// docs/mechanics/map-generator.md#what-we-adopt
import { newStack, pick, randInt, shuffle, type ArmySlot, type GameState, type MapObject, type Point, type ResourceId, type Rng, type Tier, type TownObject, type VisitableObject } from "../core";
import { CREATURES, FACTIONS, MAP_OBJECTS, RESOURCE_IDS, SKILLS, SPELLS, TOWN_BUILDINGS, GENERATED_TOWN_NAMES, randomArtifacts, spellDef, type MapObjectDef } from "../content";
import {
  ARTIFACT_CLASS_AI_VALUE,
  ARTIFACT_FREQUENCY,
  CAMPFIRE_FREQUENCY,
  CAMPFIRE_GOLD,
  CAMPFIRE_RESOURCE,
  CAMPFIRE_VALUE,
  CENTRE_ZONE_MINES,
  CHEST_ARTIFACT_CLASS,
  CHEST_ARTIFACT_WEIGHT,
  CHEST_CONTENTS,
  CHEST_FREQUENCY,
  CHEST_VALUE,
  DWELLING_FREQUENCY,
  DWELLING_GUARD_GROWTH_FACTOR,
  DWELLING_GUARD_TIERS,
  DWELLING_SHARE,
  GROUP_VALUE_DIVISOR,
  HOME_MINE_COST_SPREAD,
  HOME_MINE_DISTANCE,
  HOME_MINE_MAX_COST,
  HOME_MINES,
  INTERMEDIATE_ZONE_RARE_MINES,
  MINE_VALUE,
  NEUTRAL_TOWN_FORT_BUILDINGS,
  NEUTRAL_TOWN_FORT_CHANCE_PERCENT,
  NEUTRAL_TOWN_GARRISON_TIERS,
  NEUTRAL_TOWN_GARRISON_WEEKS,
  PRISON_HERO_EXPERIENCE,
  RESOURCE_PILE_AMOUNT,
  RESOURCE_PILE_FREQUENCY,
  RESOURCE_PILE_GOLD_STEP,
  RESOURCE_PILE_VALUE,
  SCOUT_RADIUS_TOWN,
  SPELL_SHRINE_LEVELS,
  WITCH_HUT_EXCLUDED_SKILLS,
  ZONE_GUARD_TIERS,
  ZONE_TILES_PER_TREASURE_GROUP,
  ZONE_TREASURE_BANDS,
} from "../config";
import { guildShelves, initialStock } from "../town";
import { mineGuardTotal } from "../world";
import { guardArmy, guardTotal, placeMonster, weightedPick, zoneProtectionIndex, type PoolEntry } from "./guards";
import type { Builder } from "./scenery";
import { ZONE_KINDS, type ZoneKind, type ZonePlan } from "./zones";
import type { MapGenOptions } from "./generate";

const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * The artifacts a map may hold of value class `cls`: every artifact of the class but the spell book and the
 * combinations (reached through their parts), and without `except` (the parts a challenge places by itself), weight 1
 * each (docs/mechanics/map-artifacts.md#what-we-adopt).
 */
export function artifactPlacementPool(cls: string, except: readonly string[] = []): PoolEntry[] {
  return randomArtifacts(cls, except).map((id) => ({ id, weight: 1 }));
}

/**
 * The creatures a map dwelling may house: every basic creature of tiers 1–7 of every faction and every neutral
 * that is not summoned only, weight 1 each (docs/mechanics/creature-dwellings.md#content-tables).
 */
export function dwellingPool(): PoolEntry[] {
  return Object.entries(CREATURES)
    .filter(([, def]) => def.stage === 0 && !def.summonOnly && TIERS.includes(def.tier as Tier))
    .map(([id]) => ({ id, weight: 1 }));
}

/** What the placement steps share: the builder, the random stream, the zone plan and each zone's town. */
export interface Placement {
  gen: Builder;
  rng: Rng;
  plan: ZonePlan;
  /** The town of each ring zone, by zone id (null for the centre). */
  zoneTown: (TownObject | null)[];
  /** Objects placed so far in each zone, by zone id (placement spreads over the zones of a kind). */
  placed: number[];
  /** The parts of the challenge's combination (goalParts): placed by parts.ts, drawn by nothing else. */
  parts: readonly string[];
}

/** One treasure group: its zone and the ids of what it put on the map, its guard among them. */
export interface TreasureGroup {
  zone: number;
  ids: number[];
}

const kindOf = (p: Placement, zone: number): ZoneKind => p.plan.zones[zone].kind;

/** Adds building `id` of the faction's tree to `built`, its missing prerequisites first (depth-first, each once). */
function withPrerequisites(faction: string, id: string, built: string[]): void {
  if (built.includes(id)) return;
  const def = TOWN_BUILDINGS[faction]?.[id];
  if (!def) return;
  for (const req of def.requires) withPrerequisites(faction, req, built);
  built.push(id);
}

/**
 * A new town's buildings. A player's town has its faction's starting buildings. A neutral town has them without the
 * tavern; the fortified one adds fort and citadel; every other one keeps its fort only on a roll of
 * NEUTRAL_TOWN_FORT_CHANCE_PERCENT from the generator's stream, and has no citadel
 * (docs/mechanics/map-generator.md#what-we-adopt).
 */
function startingBuilt(faction: string, owner: number | null, fortified: boolean, rng: Rng): string[] {
  const start = FACTIONS[faction].startingBuildings;
  if (owner !== null) return [...start];
  const kind = (id: string) => TOWN_BUILDINGS[faction]?.[id]?.kind;
  const fort = fortified || randInt(rng, 1, 100) <= NEUTRAL_TOWN_FORT_CHANCE_PERCENT;
  const built = start.filter((id) => kind(id) !== "tavern" && (fort || kind(id) !== "fort"));
  // The fort is the first of NEUTRAL_TOWN_FORT_BUILDINGS; the fortified town gets them all.
  for (const id of fortified ? NEUTRAL_TOWN_FORT_BUILDINGS : fort ? NEUTRAL_TOWN_FORT_BUILDINGS.slice(0, 1) : []) withPrerequisites(faction, id, built);
  return built;
}

/** The faction's basic creatures of these tiers, `weeks` weeks of their own growth each: the garrison of a neutral town. Pure. */
export function growthGarrison(faction: string, tiers: readonly Tier[], weeks: number): ArmySlot[] {
  return tiers.flatMap((tier) => {
    const creature = FACTIONS[faction].creatures[tier]?.base;
    const def = creature === undefined ? undefined : CREATURES[creature];
    return creature && def ? [newStack(creature, def.growth * weeks)] : [];
  });
}

/** A new town's fields: its buildings, their stock, the guild's shelves, its garrison; no hero in it. */
export function townFields(faction: string, built: string[], garrison: ArmySlot[]) {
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
}

/**
 * Towns: a start zone's town of its player's faction, owned by the player; intermediate zone k's town of the
 * k-th faction of FACTIONS (round the table), unowned, without a tavern, the first of them fortified with fort and
 * citadel, each other one with its fort by a roll (startingBuilt). Each town stands near its zone's site on grass
 * ground. Players' towns are named first.
 */
export function placeTowns(p: Placement, options: MapGenOptions): void {
  const factionIds = Object.keys(FACTIONS);
  const ring = p.plan.zones.filter((z) => z.kind !== "centre");
  const order = [...ring.filter((z) => z.kind === "start").sort((a, b) => (a.owner ?? 0) - (b.owner ?? 0)), ...ring.filter((z) => z.kind === "intermediate")];
  const spots = new Map<number, Point>();
  for (const z of order) {
    const spot = p.gen.findTownSpot(p.plan.sites[z.id], 3);
    p.gen.prepareTownGround(spot, (options.seed >>> 0) % 100000);
    spots.set(z.id, spot);
  }
  let neutral = 0;
  order.forEach((z, i) => {
    const spot = spots.get(z.id)!;
    const name = GENERATED_TOWN_NAMES[i % GENERATED_TOWN_NAMES.length];
    const faction = z.owner !== null ? options.players[z.owner].faction : factionIds[neutral % factionIds.length];
    const fortified = z.owner === null && neutral === 0;
    if (z.owner === null) neutral++;
    const built = startingBuilt(faction, z.owner, fortified, p.rng);
    // A neutral town holds a garrison of its faction's basic lower tiers, a week's growth each (docs/mechanics/siege.md#what-we-adopt).
    const garrison = z.owner === null ? growthGarrison(faction, NEUTRAL_TOWN_GARRISON_TIERS, NEUTRAL_TOWN_GARRISON_WEEKS) : [];
    p.zoneTown[z.id] = p.gen.add({ kind: "town", x: spot.x, y: spot.y, name, owner: z.owner, ...townFields(faction, built, garrison) });
    p.placed[z.id]++;
  });
}

/** The gate of a town (where its hero stands and its roads start), or a zone's site for the centre. */
export function zoneAnchor(p: Placement, zone: number): Point {
  const town = p.zoneTown[zone];
  return town ? { x: town.x, y: town.y + 1 } : p.plan.sites[zone];
}

/** The total of the stack beside an object of this value in the zone; 0 for none. */
const besideTotal = (p: Placement, zone: number, value: number): number => guardTotal(value, zoneProtectionIndex(kindOf(p, zone)));

/** A wandering stack beside the object at `at` when its value, at the zone's index, calls for a guard. */
function guardBeside(p: Placement, zone: number, at: Point, value: number): void {
  const total = besideTotal(p, zone, value);
  if (total <= 0) return;
  const spot = p.gen.findBeside(at);
  if (spot) placeMonster(p.gen, p.rng, spot, guardArmy(p.rng, total, ZONE_GUARD_TIERS[kindOf(p, zone)]));
}

/** A free spot in the zone, else in any zone of the same kind, else anywhere. */
function spotIn(p: Placement, zone: number): { zone: number; at: Point } | null {
  const at = p.gen.findFreeInZone(zone);
  if (at) return { zone, at };
  const kind = kindOf(p, zone);
  const others = [...p.plan.zones.filter((z) => z.kind === kind && z.id !== zone), ...p.plan.zones.filter((z) => z.kind !== kind)];
  for (const z of others) {
    const spot = p.gen.findFreeInZone(z.id);
    if (spot) return { zone: z.id, at: spot };
  }
  return null;
}

/** A mine with the guard its value calls for; one whose value is too low gets it from placeMineGuards. */
function addMine(p: Placement, zone: number, at: Point, resource: ResourceId): void {
  p.gen.add({ kind: "mine", x: at.x, y: at.y, resource, owner: null, guardTotal: mineGuardTotal(resource, kindOf(p, zone)) });
  p.placed[zone]++;
  guardBeside(p, zone, at, MINE_VALUE[resource]);
}

/** The places a town's home mine may take, under the limits; without the zone border when the zone has none. */
function homeMineSpots(p: Placement, zone: number): HomeMineSpot[] {
  const town = p.zoneTown[zone]!;
  const [min, max] = HOME_MINE_DISTANCE;
  const within = (only: number | null) => p.gen.homeMineSpots(town, min, max, SCOUT_RADIUS_TOWN, only).filter((s) => s.way.price <= HOME_MINE_MAX_COST);
  const own = within(zone);
  return own.length > 0 ? own : within(null);
}

type HomeMineSpot = ReturnType<Builder["homeMineSpots"]>[number];

/** The price one map aims at for a resource: drawn from the prices every player's town can offer. */
function homeMineTarget(p: Placement, spots: Map<number, HomeMineSpot[]>): number {
  const ranges = p.plan.zones
    .filter((z) => z.kind === "start" && spots.get(z.id)!.length > 0)
    .map((z) => spots.get(z.id)!.map((s) => s.way.price));
  if (ranges.length === 0) return HOME_MINE_MAX_COST;
  const low = Math.max(...ranges.map((prices) => Math.min(...prices)));
  const high = Math.min(...ranges.map((prices) => Math.max(...prices)));
  return low < high ? randInt(p.rng, low, high) : low;
}

/** The old rule, for a town with no place under the limits: any free place near it, else anywhere in its zone. */
function placeHomeMineAnywhere(p: Placement, zone: number, resource: ResourceId): void {
  const near = p.gen.findFreeNear(p.zoneTown[zone]!, 3, 9, zone);
  const found = near ? { zone, at: near } : spotIn(p, zone);
  if (!found) return;
  addMine(p, found.zone, found.at, resource);
  p.gen.road(zoneAnchor(p, zone), { x: found.at.x, y: found.at.y + 1 }, "local");
}

/**
 * Home mines: HOME_MINES near every town, a player's or a neutral one. A mine stands where the walk from the gate
 * costs at most HOME_MINE_MAX_COST and about the map's target price, in sight of its town, at the end of a road
 * that later objects, obstacles and wandering stacks leave open (docs/mechanics/map-generator.md#what-we-adopt).
 */
export function placeHomeMines(p: Placement): void {
  const zones = p.plan.zones.filter((z) => p.zoneTown[z.id]).map((z) => z.id);
  for (const resource of HOME_MINES) {
    const target = homeMineTarget(p, new Map(zones.map((zone) => [zone, homeMineSpots(p, zone)])));
    for (const zone of zones) {
      // Asked again: the mine of a neighbouring town may have taken a place.
      const spots = homeMineSpots(p, zone);
      if (spots.length === 0) {
        placeHomeMineAnywhere(p, zone, resource);
        continue;
      }
      const off = (s: HomeMineSpot) => Math.abs(s.way.price - target);
      const nearest = Math.min(...spots.map(off));
      const { at, way } = pick(p.rng, spots.filter((s) => off(s) <= Math.max(nearest, HOME_MINE_COST_SPREAD)));
      addMine(p, zone, at, resource);
      p.gen.openWay(way, at);
    }
  }
}

/**
 * The other mines: each intermediate zone's INTERMEDIATE_ZONE_RARE_MINES rare mines, taken in turn over the rare
 * resources, and the centre's CENTRE_ZONE_MINES. Each mine is guarded by its value at its zone's index.
 */
export function placeMines(p: Placement): void {
  const rare = RESOURCE_IDS.filter((r) => !HOME_MINES.includes(r) && !CENTRE_ZONE_MINES.includes(r));
  let k = 0;
  for (const z of p.plan.zones) {
    if (z.kind === "intermediate") {
      for (let m = 0; m < INTERMEDIATE_ZONE_RARE_MINES; m++) {
        const found = spotIn(p, z.id);
        if (found) addMine(p, found.zone, found.at, rare[(k * INTERMEDIATE_ZONE_RARE_MINES + m) % rare.length]);
      }
      k++;
    } else if (z.kind === "centre") {
      for (const resource of CENTRE_ZONE_MINES) {
        const near = p.gen.findFreeNear(p.plan.sites[z.id], 0, 8, z.id);
        const found = near ? { zone: z.id, at: near } : spotIn(p, z.id);
        if (found) addMine(p, found.zone, found.at, resource);
      }
    }
  }
}

/** The lowest value a zone kind's treasure ranges reach: an object of at least this value fits the kind. */
function kindFloor(kind: ZoneKind): number {
  return Math.min(...ZONE_TREASURE_BANDS[kind].map((b) => b[0]));
}

/**
 * The zone an object of this value goes to among the eligible ones: the highest zone kind whose ranges reach
 * down to the value, else the kinds below it, else those above; within a kind, the zone with the fewest objects.
 */
function zoneForValue(p: Placement, value: number, eligible: (zone: number) => boolean): number | null {
  let fit = 0;
  ZONE_KINDS.forEach((kind, i) => {
    if (kindFloor(kind) <= value) fit = i;
  });
  const order: number[] = [];
  for (let i = fit; i >= 0; i--) order.push(i);
  for (let i = fit + 1; i < ZONE_KINDS.length; i++) order.push(i);
  for (const i of order) {
    const zones = p.plan.zones.filter((z) => z.kind === ZONE_KINDS[i] && eligible(z.id));
    if (zones.length === 0) continue;
    return zones.reduce((a, b) => (p.placed[b.id] < p.placed[a.id] ? b : a)).id;
  }
  return null;
}

/** A visitable object of `type` with its data drawn at creation (docs/mechanics/map-objects.md#what-we-adopt). */
function addVisitable(p: Placement, zone: number, at: Point, type: string, def: MapObjectDef): void {
  const rng = p.rng;
  const obj: Omit<VisitableObject, "id"> = { kind: "visitable", x: at.x, y: at.y, type, visitedBy: [] };
  for (const effect of def.effects) {
    if (effect.kind === "learnSkill") obj.skill = pick(rng, Object.keys(SKILLS).filter((id) => !WITCH_HUT_EXCLUDED_SKILLS.includes(id)));
    if (effect.kind === "learnSpell") {
      const level = pick(rng, SPELL_SHRINE_LEVELS);
      const spells = Object.keys(SPELLS).filter((id) => spellDef(id)?.level === level && !spellDef(id)?.tags.includes("noGuild"));
      obj.level = level;
      if (spells.length > 0) obj.spell = pick(rng, spells);
    }
    if (effect.kind === "levelUp" && effect.fee.length > 0) obj.level = randInt(rng, 1, Math.min(3, effect.fee.length)) as 1 | 2 | 3;
    if (effect.kind === "freeHero") obj.prisonExp = pick(rng, PRISON_HERO_EXPERIENCE);
  }
  p.gen.add(obj);
  p.placed[zone]++;
  guardBeside(p, zone, at, def.value);
}

/** A map artifact of class `cls` from its pool, guarded as addGuardedArtifact does. */
function addArtifact(p: Placement, zone: number, at: Point, cls: string): boolean {
  const pool = artifactPlacementPool(cls, p.parts);
  if (pool.length === 0) return false;
  addGuardedArtifact(p, zone, at, cls, () => weightedPick(p.rng, pool));
  return true;
}

/** An artifact of class `cls`, chosen after its guard is drawn, carrying a guard sized by its class value at the zone's index. */
export function addGuardedArtifact(p: Placement, zone: number, at: Point, cls: string, choose: () => string): void {
  const kind = kindOf(p, zone);
  const total = guardTotal((ARTIFACT_CLASS_AI_VALUE as Record<string, number>)[cls] ?? 0, zoneProtectionIndex(kind));
  const guard = guardArmy(p.rng, total, ZONE_GUARD_TIERS[kind]);
  p.gen.add({ kind: "artifact", x: at.x, y: at.y, artifact: choose(), ...(guard.length ? { guard } : {}) });
  p.placed[zone]++;
}

/** A dwelling of a basic creature with a week's stock; tiers of DWELLING_GUARD_TIERS carry their own guard. */
function addDwelling(p: Placement, zone: number, at: Point, creature: string): void {
  const def = CREATURES[creature];
  const guard = DWELLING_GUARD_TIERS.includes(def.tier) ? [newStack(creature, DWELLING_GUARD_GROWTH_FACTOR * def.growth)] : null;
  p.gen.add({ kind: "dwelling", x: at.x, y: at.y, creature, owner: null, available: def.growth, ...(guard ? { guard } : {}) });
  p.placed[zone]++;
}

/** Whether a dwelling of `creature` may stand in `zone`: a faction's in a zone whose town is of it or the centre; a neutral's anywhere. */
function dwellingFits(p: Placement, creature: string, zone: number): boolean {
  const faction = CREATURES[creature].faction;
  if (!(faction in FACTIONS)) return true;
  const town = p.zoneTown[zone];
  return town ? town.faction === faction : kindOf(p, zone) === "centre";
}

/** A dwelling's generator value: AI value × (growth × (1 + n / N) + n / 2) (docs/mechanics/map-generator.md#formula). */
function dwellingValue(p: Placement, creature: string): number {
  const def = CREATURES[creature];
  const towns = p.zoneTown.filter((t): t is TownObject => t !== null);
  const big = towns.length;
  const n = towns.filter((t) => t.faction === def.faction).length;
  return def.aiValue * (def.growth * (1 + (big === 0 ? 0 : n / big)) + n / 2);
}

/** Chest contents drawn by the chances of map-artifacts.md: a gold-or-experience pair, or a treasure artifact. */
function chestFields({ rng, parts }: Placement): { gold: number; exp: number; artifact?: string } {
  const sum = CHEST_CONTENTS.reduce((s, c) => s + c.weight, 0) + CHEST_ARTIFACT_WEIGHT;
  let r = rng() * sum;
  for (const row of CHEST_CONTENTS) {
    r -= row.weight;
    if (r < 0) return { gold: row.gold, exp: row.exp };
  }
  const pool = artifactPlacementPool(CHEST_ARTIFACT_CLASS, parts);
  const row = CHEST_CONTENTS[0];
  return pool.length ? { gold: row.gold, exp: row.exp, artifact: weightedPick(rng, pool) } : { gold: row.gold, exp: row.exp };
}

/** Each start zone's kit near its town: an unguarded dwelling of its faction's tier-1 creature, a treasure and a minor artifact. */
export function placeStartKits(p: Placement): void {
  const classes = Object.keys(ARTIFACT_CLASS_AI_VALUE) as string[];
  for (const z of p.plan.zones) {
    if (z.kind !== "start") continue;
    const town = p.zoneTown[z.id]!;
    const near = (min: number, max: number) => {
      const at = p.gen.findFreeNear(town, min, max, z.id);
      return at ? { zone: z.id, at } : spotIn(p, z.id);
    };
    const basic = FACTIONS[town.faction].creatures[1]?.base;
    const open = near(3, 8);
    if (open && basic && CREATURES[basic]) addDwelling(p, open.zone, open.at, basic);
    const free = near(3, 8);
    if (free) addArtifact(p, free.zone, free.at, classes[0]);
    const guarded = near(4, 10);
    if (guarded) addArtifact(p, guarded.zone, guarded.at, classes[1]);
  }
}

/** One object of every MAP_OBJECTS type, each in the zone its value fits. */
export function placeEveryVisitable(p: Placement): void {
  for (const [type, def] of Object.entries(MAP_OBJECTS as Record<string, MapObjectDef>)) {
    const zone = zoneForValue(p, def.value, () => true);
    if (zone === null) continue;
    const found = spotIn(p, zone);
    if (found) addVisitable(p, found.zone, found.at, type, def);
  }
}

/**
 * A share DWELLING_SHARE[size] of the dwelling kinds of dwellingPool(), taken in turn over tiers 1–7 (each tier's
 * kinds shuffled), each in a zone its faction and value fit.
 */
export function placeDwellingShare(p: Placement, options: MapGenOptions): void {
  const pool = dwellingPool().map((e) => e.id);
  const byTier = TIERS.map((t) => shuffle(p.rng, pool.filter((id) => CREATURES[id].tier === t)));
  const order: string[] = [];
  for (let round = 0; order.length < pool.length; round++) for (const list of byTier) if (round < list.length) order.push(list[round]);
  const count = Math.ceil(DWELLING_SHARE[options.size] * pool.length);
  for (const creature of order.slice(0, count)) {
    const zone = zoneForValue(p, dwellingValue(p, creature), (z) => dwellingFits(p, creature, z));
    if (zone === null) continue;
    const at = p.gen.findFreeInZone(zone);
    if (at) addDwelling(p, zone, at, creature);
  }
}

/** A candidate object of a treasure group: its value, frequency, and how it is placed. */
export interface Candidate {
  value: number;
  frequency: number;
  /** Whether a wandering stack comes beside it (guardBeside); an artifact and a dwelling carry their own guard. */
  guarded: boolean;
  place: (zone: number, at: Point) => void;
}

/** The objects a zone's treasure groups may draw (docs/mechanics/map-generator.md#what-we-adopt). */
export function candidates(p: Placement, zone: number): Candidate[] {
  const rng = p.rng;
  const out: Candidate[] = [];
  const guarded = (value: number) => besideTotal(p, zone, value) > 0;
  for (const resource of RESOURCE_IDS) {
    out.push({
      value: RESOURCE_PILE_VALUE[resource],
      frequency: RESOURCE_PILE_FREQUENCY,
      guarded: guarded(RESOURCE_PILE_VALUE[resource]),
      place: (z, at) => {
        const [min, max] = RESOURCE_PILE_AMOUNT[resource];
        const step = resource === "gold" ? RESOURCE_PILE_GOLD_STEP : 1;
        const amount = randInt(rng, min / step, max / step) * step;
        p.gen.add({ kind: "pile", x: at.x, y: at.y, resource, amount });
        p.placed[z]++;
        guardBeside(p, z, at, RESOURCE_PILE_VALUE[resource]);
      },
    });
  }
  out.push({
    value: CHEST_VALUE,
    frequency: CHEST_FREQUENCY,
    guarded: guarded(CHEST_VALUE),
    place: (z, at) => {
      p.gen.add({ kind: "chest", x: at.x, y: at.y, ...chestFields(p) });
      p.placed[z]++;
      guardBeside(p, z, at, CHEST_VALUE);
    },
  });
  out.push({
    value: CAMPFIRE_VALUE,
    frequency: CAMPFIRE_FREQUENCY,
    guarded: guarded(CAMPFIRE_VALUE),
    place: (z, at) => {
      const gold = randInt(rng, CAMPFIRE_GOLD[0] / RESOURCE_PILE_GOLD_STEP, CAMPFIRE_GOLD[1] / RESOURCE_PILE_GOLD_STEP) * RESOURCE_PILE_GOLD_STEP;
      const resource = pick(rng, RESOURCE_IDS.slice(1));
      p.gen.add({ kind: "campfire", x: at.x, y: at.y, gold, resource, amount: randInt(rng, CAMPFIRE_RESOURCE[0], CAMPFIRE_RESOURCE[1]) });
      p.placed[z]++;
      guardBeside(p, z, at, CAMPFIRE_VALUE);
    },
  });
  for (const [cls, value] of Object.entries(ARTIFACT_CLASS_AI_VALUE as Record<string, number>)) {
    if (artifactPlacementPool(cls, p.parts).length > 0) out.push({ value, frequency: ARTIFACT_FREQUENCY, guarded: false, place: (z, at) => void addArtifact(p, z, at, cls) });
  }
  for (const [type, def] of Object.entries(MAP_OBJECTS as Record<string, MapObjectDef>)) {
    // A prison needs a free hero of the pool: only the one of placeEveryVisitable.
    if (def.effects.some((e) => e.kind === "freeHero")) continue;
    out.push({ value: def.value, frequency: def.frequency, guarded: guarded(def.value), place: (z, at) => addVisitable(p, z, at, type, def) });
  }
  for (const { id } of dwellingPool()) {
    if (!dwellingFits(p, id, zone)) continue;
    out.push({ value: dwellingValue(p, id), frequency: DWELLING_FREQUENCY, guarded: false, place: (z, at) => addDwelling(p, z, at, id) });
  }
  return out;
}

/**
 * What one treasure group of the zone holds: a range of its zone kind drawn by frequency, a total in it, and one
 * object of `all` worth between total ÷ GROUP_VALUE_DIVISOR and the total, by frequency; null when none is.
 */
export function drawTreasure(p: Placement, zone: number, all: readonly Candidate[]): Candidate | null {
  const bands = ZONE_TREASURE_BANDS[kindOf(p, zone)];
  const band = bands[Number(weightedPick(p.rng, bands.map((b, i) => ({ id: String(i), weight: b[2] }))))];
  const total = randInt(p.rng, band[0], band[1]);
  const fitting = all.filter((c) => c.value >= total / GROUP_VALUE_DIVISOR && c.value <= total);
  if (fitting.length === 0) return null;
  return fitting[Number(weightedPick(p.rng, fitting.map((c, i) => ({ id: String(i), weight: c.frequency }))))];
}

/**
 * Treasure groups of every zone: one per ZONE_TILES_PER_TREASURE_GROUP land tiles, each one object (drawTreasure)
 * guarded by its value at the zone's index; what each put on the map. The density comes later (density.ts).
 */
export function placeTreasure(p: Placement): TreasureGroup[] {
  const placed: TreasureGroup[] = [];
  for (const z of p.plan.zones) {
    const groups = Math.round(p.gen.landTiles(z.id) / ZONE_TILES_PER_TREASURE_GROUP);
    const all = candidates(p, z.id);
    for (let g = 0; g < groups; g++) {
      const chosen = drawTreasure(p, z.id, all);
      if (!chosen) continue;
      const at = p.gen.findFreeInZone(z.id);
      if (!at) break;
      const first = p.gen.nextId;
      chosen.place(z.id, at);
      placed.push({ zone: z.id, ids: Array.from({ length: p.gen.nextId - first }, (_, i) => first + i) });
    }
  }
  return placed;
}

/** When no chest drew an artifact, the first chest placed gets a treasure artifact (one per map at least); with no chest, one is placed. */
export function ensureChestArtifact(p: Placement): void {
  const chests = p.gen.objects.filter((o): o is Extract<MapObject, { kind: "chest" }> => o.kind === "chest");
  if (chests.some((c) => c.artifact !== undefined)) return;
  const pool = artifactPlacementPool(CHEST_ARTIFACT_CLASS, p.parts);
  if (pool.length === 0) return;
  if (chests.length > 0) {
    chests[0].artifact = weightedPick(p.rng, pool);
    return;
  }
  const start = p.plan.zones.find((z) => z.kind === "start");
  const found = start ? spotIn(p, start.id) : null;
  if (!found) return;
  const row = CHEST_CONTENTS[0];
  p.gen.add({ kind: "chest", x: found.at.x, y: found.at.y, gold: row.gold, exp: row.exp, artifact: weightedPick(p.rng, pool) });
  p.placed[found.zone]++;
}

/** Each prison holds a hero of the pool that no tavern offers; it leaves the pool (docs/mechanics/map-objects.md#what-we-adopt). */
export function fillPrisons(state: GameState, rng: Rng): void {
  for (const obj of state.objects) {
    if (obj.kind !== "visitable" || obj.prisonHero !== undefined) continue;
    const def = (MAP_OBJECTS as Record<string, MapObjectDef>)[obj.type];
    if (!def?.effects.some((e) => e.kind === "freeHero")) continue;
    const offered = new Set(state.players.flatMap((pl) => pl.tavern));
    const free = state.heroPool.filter((e) => !e.saved && !offered.has(e.defId)).map((e) => e.defId);
    if (free.length === 0) continue;
    const defId = pick(rng, free);
    obj.prisonHero = defId;
    state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  }
}
