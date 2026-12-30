// Where saved games are kept: five numbered slots and a day-start autosave in the browser's IndexedDB.
// The save format (JSON text, version check) belongs to the core (game/save.ts); this adapter stores records.
//
// Record shape, one per slot id (`slot1` … `slot5`, `auto`) in the object store `saves` of the database
// `realmforge`, under that slot id as its key:
//   { text: serializeGame(state),
//     meta: { version: SAVE_VERSION, day, size, faction, savedAt, mode?, turn?, starters? },   // the last three: a game of regions
//     unread }
// `unread` (optional) is what the player has not been told yet (unread.ts): carried as it is, neither read nor checked
// here, and no part of the game; a record without it loads all the same.
// `day` is GameState.day, `size` the session's map size, `faction` the human player's first town's faction (its
// starting faction when it owns no town), `savedAt` the clock at the moment of saving (Date.now(); the shell
// may read the clock, the core may not). The list reads `meta`; the text is parsed to see that it loads and
// whether the game stands in the middle of a battle.
//
// Which versions load is the core's answer (canReadSave): an older save it can upgrade is listed and loaded like a
// present one, in a slot and as the autosave alike; loading never rewrites the record, the next save writes the
// present version. A record without `meta`, with a `meta.version` the core cannot read, a plain string, or a text
// that does not load is listed "incompatible" (shown, deletable, never loaded). The saves
// of the time before slots (localStorage keys `realmforge.save.*` and `realmforge.quicksave.v1`) are listed
// as `legacy:<key>` rows, incompatible, and may be deleted.
import {
  SAVE_VERSION,
  SaveFormatError,
  canReadSave,
  deserializeGame,
  serializeGame,
  type FactionId,
  type GameState,
  type MapSize,
} from "../game";

export type SaveSlotId = "slot1" | "slot2" | "slot3" | "slot4" | "slot5" | "auto";
/** A save of the time before slots: `legacy:` and its localStorage key. */
export type LegacySaveId = `legacy:${string}`;

export interface SaveSlotInfo {
  slot: SaveSlotId | LegacySaveId;
  status: "ok" | "incompatible" | "empty";
  /** Only with status "ok". */
  day?: number;
  size?: MapSize;
  faction?: FactionId;
  /** Wall-clock time of the save, ms since the epoch. */
  savedAt?: number;
  mode?: "ordinary" | "lands";
  turn?: number;
  /** The game was saved in the middle of a battle. */
  battle?: true;
}

/** The heroes chosen on the new-game screen, by seat (null: none): the state does not keep them, and the next game with the same seats begins with them. */
export type Starters = readonly (string | null)[];

/** What a slot holds: the game, the unread messages as they were stored, unchecked, and the heroes its seats began with. */
export interface SavedGame {
  state: GameState;
  unread: unknown;
  starters?: Starters;
}

export interface SaveStore {
  /** The six slot rows (slot1 … slot5, auto) and one row per legacy save; never throws. */
  list(): Promise<SaveSlotInfo[]>;
  /** Rejects with a SaveFormatError for every slot the list does not show as "ok". */
  load(slot: SaveSlotId | LegacySaveId): Promise<SavedGame>;
  save(slot: SaveSlotId, state: GameState, unread?: unknown, starters?: Starters): Promise<void>;
  remove(slot: SaveSlotId | LegacySaveId): Promise<void>;
}

/** The storage under the store: values are structured-cloneable data, keys are slot ids. */
export interface KeyValueBackend {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

/** The part of localStorage the legacy rows need (tests pass a fake). */
export type LegacySource = Pick<Storage, "length" | "key" | "removeItem">;

export const SAVE_SLOTS: readonly SaveSlotId[] = ["slot1", "slot2", "slot3", "slot4", "slot5", "auto"];

const LEGACY_PREFIX = "realmforge.save.";
const LEGACY_SINGLE_KEY = "realmforge.quicksave.v1";
const LEGACY_ID = "legacy:";

interface SaveMeta {
  version: number;
  day: number;
  size: MapSize;
  faction: FactionId;
  savedAt: number;
  /** Written for a game of regions only: a record without it is of an ordinary game. */
  mode?: "ordinary" | "lands";
  /** The turn of a game of regions. */
  turn?: number;
  starters?: Starters;
}

interface SaveRecord {
  text: string;
  meta: SaveMeta;
  unread?: unknown;
}

function isRecord(value: unknown): value is { text?: unknown; meta?: unknown } {
  return typeof value === "object" && value !== null;
}

/** A record's meta when the core can read its version, else null. */
function readableMeta(value: unknown): SaveMeta | null {
  if (!isRecord(value) || typeof value.text !== "string" || !isRecord(value.meta)) return null;
  const meta = value.meta as Partial<SaveMeta>;
  return typeof meta.version === "number" && canReadSave(meta.version) ? (meta as SaveMeta) : null;
}

/** The faction shown for a save: the human's first town's, or the human's starting faction. */
function humanFaction(state: GameState): FactionId {
  const human = state.players.find((p) => p.isHuman) ?? state.players[0];
  const town = state.objects.find((o) => o.kind === "town" && o.owner === human.id);
  return town?.kind === "town" ? town.faction : human.faction;
}

function legacyKeys(source: LegacySource | null): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; source && i < source.length; i++) {
      const key = source.key(i);
      if (key !== null && (key.startsWith(LEGACY_PREFIX) || key === LEGACY_SINGLE_KEY)) keys.push(key);
    }
  } catch {
    // Storage that cannot be read shows no legacy rows.
  }
  return keys;
}

function browserStorage(): LegacySource | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The save store over a key-value backend; `legacy` defaults to the browser's localStorage. */
export function indexedDbSaves(backend: KeyValueBackend, legacy: LegacySource | null = browserStorage()): SaveStore {
  async function read(slot: SaveSlotId): Promise<unknown> {
    try {
      return await backend.get(slot);
    } catch {
      return undefined;
    }
  }

  return {
    async list() {
      const rows: SaveSlotInfo[] = [];
      for (const slot of SAVE_SLOTS) {
        const value = await read(slot);
        if (value === undefined || value === null) {
          rows.push({ slot, status: "empty" });
          continue;
        }
        const meta = readableMeta(value);
        let state: GameState | null = null;
        try {
          if (meta) state = deserializeGame((value as SaveRecord).text);
        } catch {
          // A text that does not load: the row says so.
        }
        rows.push(meta && state ? { slot, status: "ok", day: meta.day, size: meta.size, faction: meta.faction, savedAt: meta.savedAt, ...(meta.mode ? { mode: meta.mode, turn: meta.turn } : {}), ...(state.battle ? { battle: true } : {}) } : { slot, status: "incompatible" });
      }
      for (const key of legacyKeys(legacy)) rows.push({ slot: `${LEGACY_ID}${key}`, status: "incompatible" });
      return rows;
    },

    async load(slot) {
      if (slot.startsWith(LEGACY_ID)) throw new SaveFormatError("A save of an earlier version cannot be loaded", "version");
      const value = await backend.get(slot);
      if (value === undefined || value === null) throw new SaveFormatError(`Save slot ${slot} is empty`, "format");
      if (!readableMeta(value)) throw new SaveFormatError(`Save slot ${slot} was written by a version that cannot be read`, "version");
      const { text, unread, meta } = value as SaveRecord;
      return { state: deserializeGame(text), unread, starters: Array.isArray(meta.starters) ? meta.starters : undefined };
    },

    async save(slot, state, unread, starters) {
      const record: SaveRecord = {
        text: serializeGame(state),
        meta: { version: SAVE_VERSION, day: state.day, size: state.session.size, faction: humanFaction(state), savedAt: Date.now(), ...(state.lands ? { mode: "lands" as const, turn: state.lands.turn, ...(starters ? { starters } : {}) } : {}) },
        unread,
      };
      await backend.set(slot, record);
    },

    async remove(slot) {
      if (slot.startsWith(LEGACY_ID)) {
        legacy?.removeItem(slot.slice(LEGACY_ID.length));
        return;
      }
      await backend.delete(slot);
    },
  };
}

/** A backend in memory (tests). */
export class MemoryBackend implements KeyValueBackend {
  private readonly map = new Map<string, unknown>();
  async get(key: string): Promise<unknown> {
    return this.map.get(key);
  }
  async set(key: string, value: unknown): Promise<void> {
    this.map.set(key, structuredClone(value));
  }
  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }
}

const DB_NAME = "realmforge";
const STORE = "saves";

/** The browser backend: the object store `saves` of the database `realmforge`, key = slot id. */
export class IdbBackend implements KeyValueBackend {
  private opened: Promise<IDBDatabase> | null = null;

  private db(): Promise<IDBDatabase> {
    this.opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.opened;
  }

  private async run<T>(mode: IDBTransactionMode, make: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = make(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get(key: string): Promise<unknown> {
    return this.run("readonly", (s) => s.get(key));
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.run("readwrite", (s) => s.put(value, key));
  }

  async delete(key: string): Promise<void> {
    await this.run("readwrite", (s) => s.delete(key));
  }
}

let shell: SaveStore | null = null;

/** The one save store of the app, created at first use in the browser. */
export function shellSaves(): SaveStore {
  shell ??= indexedDbSaves(new IdbBackend());
  return shell;
}
