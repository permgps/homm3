// Save format: the GameState as JSON plus schema migrations. Pure (no
// storage access): the shell decides where the text is kept.
import { SAVE_VERSION, type GameState, type PlayerColor } from "./core";

/** Raised when a save cannot be read; the shell shows a message instead of crashing. */
export class SaveFormatError extends Error {}

/** Upgrades a save of version N to N+1. Never edit an existing migration. */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, Migration> = {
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
    throw new SaveFormatError("Save is not valid JSON");
  }
  let version = typeof raw.version === "number" ? raw.version : 0;
  if (version > SAVE_VERSION) throw new SaveFormatError(`Save version ${version} is newer than ${SAVE_VERSION}`);
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveFormatError(`No migration from save version ${version}`);
    raw = migrate(raw);
    version = raw.version as number;
  }
  return raw as unknown as GameState;
}
