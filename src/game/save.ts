// Save format: the GameState as JSON plus schema migrations. Pure (no
// storage access): the shell decides where the text is kept.
//
// Save versions (version → what came with it → what changed). Versions 2 to 9 have no
// migration: such a save is refused as incompatible. From version 10 on every
// change of a persisted shape comes with one.
//   1 → prototype → first format
//   2 → prototype → battle in progress in the state; player color ids (migration 1 → 2)
//   3 → roads     → Tile.road became RoadKind | null
//   4 → heroes    → GameState.rngState, GameState.cheats; hero fields, Hero.levelUps and BattleUnit.effects
//   5 → creatures → BattleUnit size, castsLeft, retaliationsLeft (renamed from retaliations), machine, summoned, facing, goodMoraleUsed;
//                   MonsterObject disposition, neverFlees, noGrowth, pendingReaction
//   6 → towns     → TownObject faction, built, builtToday, available, garrison, garrisonHeroId,
//                   visitingHeroId, guild, visitedBy; Player faction, tavern; GameState.heroPool;
//                   Player.tavernRefill
//   7 → magic     → Hero.spells, Hero.spellUsesToday, guild spell lists; Player.revealed, the BattleState hero-cast
//                   flag pair, BattleState.spellObstacles
//   8 → sieges    → battle sides: BattleState.sides (BattleSideState: owner, heroId, monsterId, townId, castThisRound replacing
//                   the hero-cast flags of version 7, spellsCast, tacticsColumns, bonuses, exit) replacing BattleState.heroId and
//                   monsterId; BattleState.phase; BattleState.siege; BattleUnit.ownerHeroId
//   9 → the map   → visitable map objects (MapObject kind "visitable": VisitableObject), Hero.pendingVisit, DwellingObject,
//                   ArtifactObject, ChestObject.artifact, BattleSideState.guardObjectId
//  10 → session   → GameState.session (SessionState: difficulty, size, phase, winner, turnOrder), Player.eliminated,
//                   Player.daysWithoutTown, GameState.commandCount
//  11 → people and goals → GameState.captives, GameState.absences, Player.tavernMarks, Player.mercyWeek; a hero of a map
//                   prison is nowhere else, a player out of the game offers and keeps no hero; Player.errands,
//                   Player.errandChain, Player.errandChainsDone, the bonus duration in days, Hero.ranks (migration 10 → 11);
//                   ArmySlot.exp and BattleUnit.exp, where no field means no experience, so a save of version 10 needs no default;
//                   GameState.bondsMet, GameState.scenesShown; SessionState.challenge, SessionState.outcome; BattleState.relief;
//                   BattleSideState.banner, null on both sides of a battle in progress;
//                   GameState.lands, null in an ordinary game and so in every save of version 10. A save
//                   written under version 11 before that field existed opens as an ordinary game too (deserializeGame).
//   v11 → v12 fills: MineObject.guardTotal, by the mine's resource and its nearest town. New in a battle: BattleUnit.breathsLeft (absent = the full supply) and BattleUnit.burnt; the
//                   duration untilOwnTurnEnd and the source kind breath of an effect; the obstacle breathFire, a
//                   SpellObstacle with element and unitId and without spell. The experience of every stack in an army or a battle,
//                   kept within its stage: 0 to 30 for a base creature, 30 to 80 for one of stage I; dwelling<N>Upgrade1 for
//                   upgradedDwelling<N> in TownObject.built. New: ArmySlot.path, BattleUnit.path and MonsterObject.path, where no
//                   field means a creature of stage 0 or I, as every one of version 11 is. A pack and a guard keep their shape.
//   v12 → v13 drops: GameState.lands. The mode of regions is gone, and a game of it is refused as incompatible.
// A migration is never edited: a new shape means a new version.
import { SAVE_VERSION, type GameState, type MapSize, type MineObject, type PlayerColor, type Point } from "./core";
import { CREATURES, DEFAULT_CHALLENGE, HEROES } from "./content";
import { oldMineGuardTotal } from "./world";

/**
 * Raised when a save cannot be read; the shell shows a message instead of
 * crashing. `version`: made by another game version; `format`: not a save.
 */
export class SaveFormatError extends Error {
  constructor(
    message: string,
    readonly reason: "version" | "format",
  ) {
    super(message);
  }
}

/** Upgrades a save of version N to N+1. Never edit an existing migration. */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/** What the migration of version 10 reads of a state of that version. */
interface HeroPlacesV10 {
  objects: ({ prisonHero?: string } & Record<string, unknown>)[];
  heroes: ({ defId: string } & Record<string, unknown>)[];
  heroPool: { defId: string; saved?: { owner: number } & Record<string, unknown> }[];
  players: ({ id: number; eliminated: boolean; tavern: (string | null)[]; tavernRefill: boolean[] } & Record<string, unknown>)[];
}

/**
 * A player that was already out of the game in version 10 still showed its tavern's heroes and kept its saved ones, and
 * nobody redraws its tavern any more: its places are emptied and its saved heroes become novices of the pool, as when a
 * player leaves the game now. docs/mechanics/captivity.md#edge-cases
 */
function settleEliminated(raw: HeroPlacesV10): HeroPlacesV10 {
  const gone = new Set(raw.players.filter((p) => p.eliminated).map((p) => p.id));
  return {
    ...raw,
    players: raw.players.map((p) => (gone.has(p.id) ? { ...p, tavern: p.tavern.map(() => null), tavernRefill: p.tavernRefill.map(() => false) } : p)),
    heroPool: raw.heroPool.map((e) => (e.saved && gone.has(e.saved.owner) ? { defId: e.defId } : e)),
  };
}

/**
 * A map prison of version 10 could hold a hero that was in play, saved in the pool or on offer in a tavern too: it gets
 * the first hero (in the order of HEROES) with an unused pool entry that no tavern offers, or stands empty when there
 * is none. A prisoner with nothing but an unused, unoffered entry stays. Whoever is in a prison leaves the pool.
 * docs/mechanics/captivity.md#edge-cases
 */
function settlePrisons(raw: HeroPlacesV10): Pick<HeroPlacesV10, "objects" | "heroPool"> {
  const offered = new Set(raw.players.flatMap((p) => p.tavern));
  const elsewhere = new Set([...raw.heroes.map((h) => h.defId), ...raw.heroPool.filter((e) => e.saved).map((e) => e.defId)]);
  const held = new Set<string>();
  const doubles = new Set<object>();
  for (const obj of raw.objects) {
    const defId = obj.prisonHero;
    if (defId === undefined) continue;
    if (elsewhere.has(defId) || offered.has(defId) || held.has(defId)) doubles.add(obj);
    else held.add(defId);
  }
  const objects = raw.objects.map((obj) => {
    if (!doubles.has(obj)) return obj;
    const { prisonHero: _double, ...prison } = obj;
    const next = Object.keys(HEROES).find((id) => !held.has(id) && !offered.has(id) && raw.heroPool.some((e) => e.defId === id && !e.saved));
    if (next === undefined) return prison;
    held.add(next);
    return { ...prison, prisonHero: next };
  });
  return { objects, heroPool: raw.heroPool.filter((e) => !held.has(e.defId)) };
}

/** A battle in progress of version 10 is fought to its end without relief and without banners. */
function settleBattle(battle: Record<string, unknown>): Record<string, unknown> {
  const sides = (battle.sides as Record<string, unknown>[]).map((side) => ({ banner: null, ...side }));
  return { relief: [], ...battle, sides };
}

/** A stack of version 11: in an army or on the battlefield, where a war machine has no creature behind its id. */
type StackV11 = { creature: string; exp?: number } & Record<string, unknown>;

/** Experience knew no limit in version 11: it is brought within that of the stage, of which that version had two. */
function settleStack({ exp = 0, ...stack }: StackV11): StackV11 {
  const { creature } = stack as { creature: string };
  const settled = CREATURES[creature]?.stage === 1 ? Math.min(80, Math.max(30, exp)) : Math.min(30, exp);
  return { ...stack, creature, ...(CREATURES[creature] && settled > 0 && { exp: settled }) };
}

const settleArmy = <T extends { army: StackV11[] }>(hero: T): T => ({ ...hero, army: hero.army.map(settleStack) });

/** Every army and battle of a save of version 11 with its stacks settled, and the dwellings of its towns under their new ids. */
function settleStacks(raw: Record<string, unknown>): Record<string, unknown> {
  const { heroes, captives, absences, heroPool, objects, battle } = raw as unknown as {
    heroes: { army: StackV11[] }[];
    captives: { hero: { army: StackV11[] } }[];
    absences: { hero: { army: StackV11[] } }[];
    heroPool: { saved?: { army: StackV11[] } | null }[];
    objects: ({ kind: string; garrison?: StackV11[]; built?: string[] } & Record<string, unknown>)[];
    battle: { units: StackV11[] } | null;
  };
  return {
    ...raw,
    heroes: heroes.map(settleArmy),
    captives: captives.map((c) => ({ ...c, hero: settleArmy(c.hero) })),
    absences: absences.map((a) => ({ ...a, hero: settleArmy(a.hero) })),
    heroPool: heroPool.map((e) => (e.saved ? { ...e, saved: settleArmy(e.saved) } : e)),
    objects: objects.map((o) =>
      o.kind === "town" ? { ...o, garrison: o.garrison!.map(settleStack), built: o.built!.map((id) => id.replace(/^upgradedDwelling(\d+)$/, "dwelling$1Upgrade1")) } : o,
    ),
    battle: battle && { ...battle, units: battle.units.map(settleStack) },
  };
}

export const MIGRATIONS: Record<number, Migration> = {
  // v1 → v2: battle in progress became part of the state; players lost their
  // display name and hex color in favour of a color id.
  1: (raw) => {
    const hexToColor: Record<number, PlayerColor> = { 0x3b7bd8: "blue" };
    const players = (raw.players as Record<string, unknown>[]).map(({ name: _name, colorName: _colorName, color, ...rest }) => ({
      ...rest,
      color: hexToColor[color as number] ?? "blue",
    }));
    return { ...raw, players, battle: null, version: 2 };
  },
  // v10 → v11: captives, absent heroes, the marks of the tavern places and the week of the last mercy; one place per hero;
  // the errand board, empty until the next week start; no bond has met and no scene was shown; the goal of the last ruler without a limit; no hero has a title, so that a hero of level 5 or 10 is offered its missed ones;
  // a battle in progress is fought to its end without relief and without banners; every old game is an ordinary one, without regions.
  10: (raw) => {
    const settled = settleEliminated(raw as unknown as HeroPlacesV10);
    const { objects, heroPool } = settlePrisons(settled);
    return {
      ...raw,
      battle: raw.battle ? settleBattle(raw.battle as Record<string, unknown>) : null,
      objects,
      heroes: settled.heroes.map((hero) => ({ ranks: [], ...hero })),
      heroPool: heroPool.map((e) => (e.saved ? { ...e, saved: { ranks: [], ...e.saved } } : e)),
      session: { ...(raw.session as Record<string, unknown>), challenge: { id: DEFAULT_CHALLENGE, dayLimit: null, daysHeld: 0, hunts: [] }, outcome: null },
      bondsMet: [],
      scenesShown: [],
      lands: null,
      captives: [],
      absences: [],
      players: settled.players.map((player) => ({ errands: [], errandChain: null, errandChainsDone: [], ...player, tavernMarks: [null, null], mercyWeek: null })),
      version: 11,
    };
  },
  // v11 → v12: a breath along a line, for which nothing has to be filled in: in a battle in progress a unit without the
  // field breathsLeft has its full supply, and no effect of a breath lies on the field yet. Every mine gets the total its
  // guard comes back by (docs/mechanics/map-generator.md#guards-of-mines); the stacks on the map stay what they are.
  // The experience of every stack in an army or in the battle in progress comes within the limits of its stage, and the
  // upgraded dwellings get the ids of the first upgrade (docs/mechanics/creature-growth-paths.md#edge-cases).
  11: (old) => {
    const raw = settleStacks(old);
    const objects = raw.objects as ({ kind: string } & Record<string, unknown>)[];
    const towns = objects.filter((o) => o.kind === "town") as unknown as Point[];
    const { size } = raw.session as { size: MapSize };
    return {
      ...raw,
      objects: objects.map((o) => (o.kind === "mine" ? { ...o, guardTotal: oldMineGuardTotal(o as unknown as MineObject, towns, size) } : o)),
      version: 12,
    };
  },
  // v12 → v13: the mode of regions is gone. Every other game had null there, or nothing in a save of version 11 written before the field.
  12: ({ lands = null, ...raw }) => {
    if (lands !== null) throw new SaveFormatError("The save is a game of the regions mode, which is gone", "version");
    return { ...raw, version: 13 };
  },
};

/** Whether a save of this version loads: the current version, or one whose chain of migrations reaches it. */
export function canReadSave(version: number): boolean {
  let v = version;
  while (v < SAVE_VERSION && MIGRATIONS[v]) v++;
  return v === SAVE_VERSION;
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGame(text: string): GameState {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new SaveFormatError("Save is not valid JSON", "format");
  }
  if (raw === null || typeof raw !== "object") throw new SaveFormatError("Save is not a JSON object", "format");
  const version = typeof raw.version === "number" ? raw.version : 0;
  if (version > SAVE_VERSION) throw new SaveFormatError(`Save version ${version} is newer than ${SAVE_VERSION}`, "version");
  // Refuse before migrating when the chain of migrations does not reach the current version.
  if (!canReadSave(version)) throw new SaveFormatError(`No migration from save version ${version}`, "version");
  for (let v = version; v < SAVE_VERSION; v++) raw = MIGRATIONS[v](raw);
  return raw as unknown as GameState;
}
