// Save format: the GameState as JSON plus schema migrations. Pure (no
// storage access): the shell decides where the text is kept.
//
// Save versions (version → stage → what changed). The gameplay run bumps the
// version once per stage that changes a persisted shape and writes no
// migration for its own versions: an older save is refused as incompatible.
//   1 → prototype → first format
//   2 → prototype → battle in progress in the state; player color ids (migration 1 → 2)
//   3 → stage 0   → Tile.road became RoadKind | null
//   4 → stage 1   → GameState.rngState, GameState.cheats (tasks 06–08 add hero fields, Hero.levelUps and BattleUnit.effects under this version)
//   5 → stage 2   → BattleUnit size, castsLeft, retaliationsLeft (renamed from retaliations), machine, summoned, facing, goodMoraleUsed;
//                   MonsterObject disposition, neverFlees, noGrowth, pendingReaction (added by task 12 under this version)
//   6 → stage 3   → towns, players, hero pool: TownObject faction, built, builtToday, available, garrison, garrisonHeroId,
//                   visitingHeroId, guild, visitedBy; Player faction, tavern; GameState.heroPool
//                   (task 16 adds Player.tavernRefill under this version)
//   7 → stage 4   → Hero.spells, Hero.spellUsesToday, guild spell lists (task 20); Player.revealed, the BattleState hero-cast
//                   flag pair, BattleState.spellObstacles (tasks 21–22)
//   8 → stage 5   → battle sides: BattleState.sides (BattleSideState: owner, heroId, monsterId, townId, castThisRound replacing
//                   the stage-4 hero-cast flags, spellsCast, tacticsColumns, bonuses, exit) replacing BattleState.heroId and
//                   monsterId; BattleState.phase; BattleState.siege (task 26); BattleUnit.ownerHeroId
//   9 → stage 7   → visitable map objects (MapObject kind "visitable": VisitableObject), Hero.pendingVisit, DwellingObject,
//                   ArtifactObject, ChestObject.artifact, BattleSideState.guardObjectId (task 31)
//  10 → stage 8   → GameState.session (SessionState: difficulty, size, phase, winner, turnOrder), Player.eliminated,
//                   Player.daysWithoutTown, GameState.commandCount
import { SAVE_VERSION, type GameState, type PlayerColor } from "./core";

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
};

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
  let version = typeof raw.version === "number" ? raw.version : 0;
  if (version > SAVE_VERSION) throw new SaveFormatError(`Save version ${version} is newer than ${SAVE_VERSION}`, "version");
  // Refuse before migrating when the chain of migrations does not reach the current version.
  for (let v = version; v < SAVE_VERSION; v++) {
    if (!MIGRATIONS[v]) throw new SaveFormatError(`No migration from save version ${v}`, "version");
  }
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveFormatError(`No migration from save version ${version}`, "version");
    raw = migrate(raw);
    version = raw.version as number;
  }
  return raw as unknown as GameState;
}
