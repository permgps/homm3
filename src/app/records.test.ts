// The best results on the device: kept apart from the saves, and damaged storage means "no record".
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newGame } from "../game";
import { offerRecord, readRecord, type BestResult } from "./records";
import { MemoryBackend, indexedDbSaves } from "./saves";

const KEY = "realmforge.records.v1";
let held: Map<string, string>;

beforeEach(() => {
  held = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => void held.set(k, v),
    removeItem: (k: string) => void held.delete(k),
    key: (i: number) => [...held.keys()][i] ?? null,
    get length() {
      return held.size;
    },
  });
});

const result = (score: number, more: Partial<BestResult> = {}): BestResult => ({ score, medal: "bronze", days: 40, difficulty: 1, ...more });

describe("the best results", () => {
  it("nothing is kept at first", () => {
    expect(readRecord("ordinary", "lastRuler", "M")).toBeNull();
  });

  it("a result is stored under mode, challenge and size in one object", () => {
    expect(offerRecord("ordinary", "lastRuler", "M", result(150))).toBe(true);
    expect(JSON.parse(held.get(KEY)!)).toEqual({ "ordinary/lastRuler/M": result(150) });
    expect(readRecord("ordinary", "lastRuler", "M")).toEqual(result(150));
    expect(readRecord("ordinary", "lastRuler", "S")).toBeNull();
    expect(readRecord("ordinary", "treasury", "M")).toBeNull();
    expect(readRecord("lands", "lastRuler", "-")).toBeNull();
  });

  it("only a higher score replaces the kept one", () => {
    offerRecord("ordinary", "treasury", "S", result(150));
    expect(offerRecord("ordinary", "treasury", "S", result(150, { days: 5 }))).toBe(false);
    expect(offerRecord("ordinary", "treasury", "S", result(149))).toBe(false);
    expect(readRecord("ordinary", "treasury", "S")).toEqual(result(150));
    expect(offerRecord("ordinary", "treasury", "S", result(261, { medal: "gold", difficulty: 2 }))).toBe(true);
    expect(readRecord("ordinary", "treasury", "S")).toEqual(result(261, { medal: "gold", difficulty: 2 }));
  });

  it("the record outlives a deleted save slot", async () => {
    const saves = indexedDbSaves(new MemoryBackend(), localStorage);
    const state = newGame({ size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, seed: 3, cheats: false });
    offerRecord("ordinary", "lastRuler", "S", result(200));
    await saves.save("slot1", state);
    await saves.remove("slot1");
    expect((await saves.list()).every((r) => r.status === "empty")).toBe(true);
    expect(readRecord("ordinary", "lastRuler", "S")).toEqual(result(200));
  });

  for (const [name, text] of [
    ["text that is no JSON", "{oops"],
    ["a list", "[1,2]"],
    ["null", "null"],
    ["a record without a score", JSON.stringify({ "ordinary/lastRuler/M": { medal: null, days: 3, difficulty: 1 } })],
    ["a record with an unknown medal and difficulty", JSON.stringify({ "ordinary/lastRuler/M": { score: 900, medal: "tin", days: 3, difficulty: 9 } })],
  ]) {
    it(`damaged storage, ${name}: no record, and a new result takes its place`, () => {
      held.set(KEY, text);
      expect(readRecord("ordinary", "lastRuler", "M")).toBeNull();
      expect(offerRecord("ordinary", "lastRuler", "M", result(10))).toBe(true);
      expect(readRecord("ordinary", "lastRuler", "M")).toEqual(result(10));
    });
  }

  it("a device that refuses storage keeps no record and throws nothing", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("full");
      },
    });
    expect(readRecord("ordinary", "lastRuler", "M")).toBeNull();
    expect(offerRecord("ordinary", "lastRuler", "M", result(10))).toBe(false);
  });
});
