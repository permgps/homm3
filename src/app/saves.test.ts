import { describe, expect, it } from "vitest";
import { SAVE_VERSION, SaveFormatError, newGame, serializeGame, type GameState } from "../game";
import { MemoryBackend, indexedDbSaves, type LegacySource, type SaveSlotId } from "./saves";

const SLOTS: SaveSlotId[] = ["slot1", "slot2", "slot3", "slot4", "slot5", "auto"];

/** A small game of the human (order) against one computer player. */
function game(seed: number): GameState {
  return newGame({
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
    seed,
    cheats: false,
  });
}

/** A fake localStorage: the keys of the pre-slots saves. */
function fakeStorage(keys: string[]): LegacySource & { keys: string[] } {
  const held = [...keys];
  return {
    keys: held,
    get length() {
      return held.length;
    },
    key: (i) => held[i] ?? null,
    removeItem: (k) => {
      const i = held.indexOf(k);
      if (i >= 0) held.splice(i, 1);
    },
  };
}

async function rejection(promise: Promise<unknown>): Promise<SaveFormatError> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof SaveFormatError) return e;
    throw e;
  }
  throw new Error("expected a SaveFormatError");
}

describe("saves", () => {
  it("a fresh store lists six empty slots in order", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    const rows = await store.list();
    expect(rows.map((r) => r.slot)).toEqual(SLOTS);
    expect(rows.every((r) => r.status === "empty")).toBe(true);
  });

  it("saves into each slot and the list shows the day, size, faction and time", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    const before = Date.now();
    for (const [i, slot] of SLOTS.entries()) {
      const state = game(i + 1);
      state.day = 10 + i;
      await store.save(slot, state);
    }
    const rows = await store.list();
    expect(rows).toHaveLength(6);
    for (const [i, row] of rows.entries()) {
      expect(row.slot).toBe(SLOTS[i]);
      expect(row.status).toBe("ok");
      expect(row.day).toBe(10 + i);
      expect(row.size).toBe("S");
      expect(row.faction).toBe("order");
      expect(row.savedAt).toBeGreaterThanOrEqual(before);
      expect(row.savedAt).toBeLessThanOrEqual(Date.now());
    }
  });

  it("loads a state deep-equal to the saved one", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    for (const [i, slot] of SLOTS.entries()) {
      const state = game(i + 20);
      state.commandCount = i + 5;
      await store.save(slot, state);
      expect((await store.load(slot)).state).toEqual(state);
    }
  });

  it("an old save, a plain string and a record without meta are listed incompatible and refused with reason version", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, fakeStorage([]));
    const v2 = JSON.stringify({ ...game(3), version: 2 });
    await backend.set("slot1", { text: v2, meta: { version: 2, day: 1, size: "S", faction: "order", savedAt: 1 } });
    await backend.set("slot2", serializeGame(game(4)));
    await backend.set("slot3", { text: serializeGame(game(5)) });
    const rows = await store.list();
    expect(rows.slice(0, 3).map((r) => r.status)).toEqual(["incompatible", "incompatible", "incompatible"]);
    expect(rows[0].day).toBeUndefined();
    expect(rows[3].status).toBe("empty");
    for (const slot of ["slot1", "slot2", "slot3"] as const) {
      const error = await rejection(store.load(slot));
      expect(error.reason).toBe("version");
    }
  });

  it("a save of version 10 is listed and loaded in a slot and as the autosave, one of version 9 is refused; loading rewrites nothing", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, fakeStorage([]));
    /** The record version `version` of the game would have stored: a version 10 state lacks what version 11 added. */
    const old = (version: number) => {
      const { captives: _captives, absences: _absences, ...state } = game(6);
      const players = state.players.map(({ tavernMarks: _marks, mercyWeek: _week, ...player }) => player);
      return { text: JSON.stringify({ ...state, players, version }), meta: { version, day: 12, size: "S", faction: "forest", savedAt: 77 } };
    };
    await backend.set("slot1", old(10));
    await backend.set("slot2", old(9));
    await backend.set("auto", old(10));
    const rows = await store.list();
    expect(rows[0]).toEqual({ slot: "slot1", status: "ok", day: 12, size: "S", faction: "forest", savedAt: 77 });
    expect(rows[1]).toEqual({ slot: "slot2", status: "incompatible" });
    expect(rows[5]).toEqual({ slot: "auto", status: "ok", day: 12, size: "S", faction: "forest", savedAt: 77 });
    for (const slot of ["slot1", "auto"] as const) {
      const { state } = await store.load(slot);
      // The guard totals of the mines are filled in by the nearest town (game/save.test.ts).
      const unguarded = (s: GameState) => ({ ...s, objects: s.objects.map((o) => (o.kind === "mine" ? { ...o, guardTotal: 0 } : o)) });
      expect(unguarded(state)).toEqual(unguarded(game(6)));
      expect(await backend.get(slot)).toEqual(old(10));
    }
    expect((await rejection(store.load("slot2"))).reason).toBe("version");
    // The next save writes the present version.
    await store.save("slot1", (await store.load("slot1")).state);
    expect(((await backend.get("slot1")) as { meta: { version: number } }).meta.version).toBe(SAVE_VERSION);
  });

  it("a record that is current by meta but broken in its text is incompatible", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, fakeStorage([]));
    await backend.set("slot4", { text: "{oops", meta: { version: SAVE_VERSION, day: 1, size: "S", faction: "order", savedAt: 1 } });
    expect((await store.list())[3].status).toBe("incompatible");
    expect((await rejection(store.load("slot4"))).reason).toBe("format");
  });

  it("an empty slot's load is refused with reason format", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    expect((await rejection(store.load("slot5"))).reason).toBe("format");
  });

  it("a legacy key is listed as legacy:<key> incompatible and remove deletes it", async () => {
    const legacy = fakeStorage(["realmforge.quicksave.v1", "realmforge.save.quick", "realmforge.settings", "other"]);
    const store = indexedDbSaves(new MemoryBackend(), legacy);
    const rows = await store.list();
    expect(rows).toHaveLength(8);
    expect(rows.slice(6)).toEqual([
      { slot: "legacy:realmforge.quicksave.v1", status: "incompatible" },
      { slot: "legacy:realmforge.save.quick", status: "incompatible" },
    ]);
    expect((await rejection(store.load("legacy:realmforge.save.quick"))).reason).toBe("version");
    await store.remove("legacy:realmforge.save.quick");
    expect(legacy.keys).toEqual(["realmforge.quicksave.v1", "realmforge.settings", "other"]);
    expect((await store.list()).map((r) => r.slot).slice(6)).toEqual(["legacy:realmforge.quicksave.v1"]);
  });

  it("remove empties a slot", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    await store.save("slot2", game(8));
    expect((await store.list())[1].status).toBe("ok");
    await store.remove("slot2");
    expect((await store.list())[1].status).toBe("empty");
  });

  it("the list tells which game was saved in the middle of a battle, and reads each slot once", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, fakeStorage([]));
    const state = game(9);
    await store.save("slot2", state);
    await store.save("slot1", { ...state, battle: {} as GameState["battle"] });
    const reads: string[] = [];
    const get = backend.get.bind(backend);
    backend.get = (key) => (reads.push(key), get(key));
    expect((await store.list()).map((r) => r.battle)).toEqual([true, undefined, undefined, undefined, undefined, undefined]);
    expect(reads).toEqual([...SLOTS]);
  });

  it("the faction is that of the human's first town", async () => {
    const store = indexedDbSaves(new MemoryBackend(), fakeStorage([]));
    const state = game(9);
    state.players[0].faction = "forest";
    for (const o of state.objects) if (o.kind === "town" && o.owner === 0) o.faction = "forest";
    await store.save("slot1", state);
    expect((await store.list())[0].faction).toBe("forest");
  });
});
