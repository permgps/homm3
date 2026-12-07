import { describe, expect, it } from "vitest";
import { SAVE_VERSION } from "./core";
import { generateGame } from "./mapgen";
import { MIGRATIONS, SaveFormatError, deserializeGame, serializeGame } from "./save";

/** The error deserializeGame throws for a text, or null when it loads. */
function failure(text: string): SaveFormatError | null {
  try {
    deserializeGame(text);
    return null;
  } catch (e) {
    if (e instanceof SaveFormatError) return e;
    throw e;
  }
}

describe("save format", () => {
  it("round-trips the current version", () => {
    const state = generateGame({ seed: 11 });
    expect(deserializeGame(serializeGame(state))).toEqual(state);
  });

  it("refuses a version 1 save as incompatible", () => {
    const state = generateGame({ seed: 11 });
    const { battle: _battle, ...rest } = state;
    const v1 = {
      ...rest,
      version: 1,
      players: state.players.map(({ color: _color, ...p }) => ({ ...p, name: "Синий лорд", color: 0x3b7bd8, colorName: "Синие" })),
    };
    expect(failure(JSON.stringify(v1))?.reason).toBe("version");
  });

  it("refuses a version 2 save (the shape before stage 0) as incompatible", () => {
    const v2 = { ...generateGame({ seed: 11 }), version: 2 };
    expect(failure(JSON.stringify(v2))?.reason).toBe("version");
  });

  it("refuses a save from a newer version", () => {
    expect(failure(JSON.stringify({ ...generateGame({ seed: 11 }), version: SAVE_VERSION + 1 }))?.reason).toBe("version");
  });

  it("refuses text that is not a save", () => {
    expect(failure("{oops")?.reason).toBe("format");
  });

  it("migrations", () => {
    expect(Object.keys(MIGRATIONS)).toEqual(["1"]);
  });
});
