// Where saves are kept. The format (JSON + migrations) belongs to the core
// (game/save.ts); this adapter only stores text. IndexedDB and save slots
// replace this implementation later without touching the controller.
import { deserializeGame, serializeGame, type GameState } from "../game";

export interface SaveStore {
  has(slot: string): boolean;
  /** Throws SaveFormatError if the save cannot be read. */
  load(slot: string): GameState | null;
  save(slot: string, state: GameState): void;
}

const KEY_PREFIX = "realmforge.save.";
/** Key of the quick save before save slots existed. */
const LEGACY_QUICKSAVE_KEY = "realmforge.quicksave.v1";

export const QUICKSAVE = "quick";

export const localSaves: SaveStore = {
  has(slot) {
    return read(slot) !== null;
  },
  load(slot) {
    const text = read(slot);
    return text === null ? null : deserializeGame(text);
  },
  save(slot, state) {
    localStorage.setItem(KEY_PREFIX + slot, serializeGame(state));
  },
};

function read(slot: string): string | null {
  try {
    return localStorage.getItem(KEY_PREFIX + slot) ?? (slot === QUICKSAVE ? localStorage.getItem(LEGACY_QUICKSAVE_KEY) : null);
  } catch {
    return null;
  }
}
