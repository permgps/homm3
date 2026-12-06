import { describe, expect, it } from "vitest";
import { SAVE_VERSION } from "./core";
import { generateGame } from "./mapgen";
import { SaveFormatError, deserializeGame, serializeGame } from "./save";

describe("save format", () => {
  it("round-trips the current version", () => {
    const state = generateGame({ seed: 11 });
    expect(deserializeGame(serializeGame(state))).toEqual(state);
  });

  it("migrates a version 1 save", () => {
    const state = generateGame({ seed: 11 });
    const { battle: _battle, ...rest } = state;
    const v1 = {
      ...rest,
      version: 1,
      players: state.players.map(({ color: _color, ...p }) => ({ ...p, name: "Синий лорд", color: 0x3b7bd8, colorName: "Синие" })),
    };
    const loaded = deserializeGame(JSON.stringify(v1));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.battle).toBeNull();
    expect(loaded.players[0]).toEqual(state.players[0]);
  });

  it("refuses broken and future saves", () => {
    expect(() => deserializeGame("{oops")).toThrow(SaveFormatError);
    expect(() => deserializeGame(JSON.stringify({ version: SAVE_VERSION + 1 }))).toThrow(SaveFormatError);
  });
});
