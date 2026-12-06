import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings } from "./settings";

describe("settings", () => {
  it("falls back to defaults for missing or corrupt data", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("42")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values and repairs invalid ones", () => {
    const s = parseSettings(
      JSON.stringify({ musicVolume: 150, sfxVolume: 12.4, muted: true, showGrid: "yes", heroPace: "fast", battlePace: "warp" }),
    );
    expect(s).toEqual({
      musicVolume: 100,
      sfxVolume: 12,
      muted: true,
      showGrid: DEFAULT_SETTINGS.showGrid,
      heroPace: "fast",
      battlePace: DEFAULT_SETTINGS.battlePace,
      haptics: DEFAULT_SETTINGS.haptics,
    });
  });

  it("haptics default to on and keep a stored boolean", () => {
    expect(DEFAULT_SETTINGS.haptics).toBe(true);
    expect(parseSettings(JSON.stringify({ musicVolume: 10 })).haptics).toBe(true);
    expect(parseSettings(JSON.stringify({ haptics: "off" })).haptics).toBe(true);
    expect(parseSettings(JSON.stringify({ haptics: false })).haptics).toBe(false);
  });

  it("round-trips through JSON", () => {
    const s = { ...DEFAULT_SETTINGS, musicVolume: 0, heroPace: "slow" as const };
    expect(parseSettings(JSON.stringify(s))).toEqual(s);
  });
});
