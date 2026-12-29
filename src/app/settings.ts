// Player preferences: kept in localStorage, separate from save games.
// To add a setting: extend `Settings`, give it a default, validate it in
// `parseSettings`, apply it in controller.applySettings and add a control to
// ui/SettingsDialog.

import { BATTLE_TACTICS, type BattleTactic } from "../game";

export type Pace = "slow" | "normal" | "fast";

export interface Settings {
  /** 0–100. */
  musicVolume: number;
  /** 0–100. */
  sfxVolume: number;
  muted: boolean;
  showGrid: boolean;
  heroPace: Pace;
  battlePace: Pace;
  /** How the computer moves the player's stacks in auto-battle and quick battle. */
  battleTactic: BattleTactic;
  /** Short vibrations on phones (long-press, refused action, battle result). */
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 35,
  sfxVolume: 60,
  muted: false,
  showGrid: false,
  heroPace: "normal",
  battlePace: "normal",
  battleTactic: "guard",
  haptics: true,
};

/** Animation speed multiplier for a pace. */
export const PACE_FACTOR: Record<Pace, number> = { slow: 0.6, normal: 1, fast: 1.8 };

export const SETTINGS_KEY = "realmforge.settings.v1";

const PACES: Pace[] = ["slow", "normal", "fast"];

/** Reads stored settings, falling back to defaults for anything missing or invalid. */
export function parseSettings(raw: string | null): Settings {
  let data: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    // Corrupt value: use defaults.
  }
  const volume = (v: unknown, def: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : def;
  const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);
  const pace = (v: unknown, def: Pace) => (PACES.includes(v as Pace) ? (v as Pace) : def);
  const d = DEFAULT_SETTINGS;
  return {
    musicVolume: volume(data.musicVolume, d.musicVolume),
    sfxVolume: volume(data.sfxVolume, d.sfxVolume),
    muted: bool(data.muted, d.muted),
    showGrid: bool(data.showGrid, d.showGrid),
    heroPace: pace(data.heroPace, d.heroPace),
    battlePace: pace(data.battlePace, d.battlePace),
    battleTactic: BATTLE_TACTICS.includes(data.battleTactic as BattleTactic) ? (data.battleTactic as BattleTactic) : d.battleTactic,
    haptics: bool(data.haptics, d.haptics),
  };
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function storeSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Storage full or disabled: settings just won't persist.
  }
}
