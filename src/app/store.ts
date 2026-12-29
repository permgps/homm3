// UI-facing view model. The authoritative game state lives in the controller's
// World and is changed only by game commands; `version` is bumped after every
// change so React re-renders. Nothing here is saved with the game.
import type { LineOf } from "./lineTree";
import { create } from "zustand";
import type { BattleState, GameState, ResourceId } from "../game";
import type { InputMode, Layout } from "./layout";
import { loadSettings, type Settings } from "./settings";

export interface DialogButton {
  label: string;
  primary?: boolean;
  /** Escape presses this button; without a mark it presses the last one. */
  escape?: boolean;
  action?: () => void;
}

export interface Dialog {
  title: string;
  text: string;
  /** Icon from /assets/icons, shown in the header. */
  icon?: string;
  rewards?: { resource: ResourceId | "exp"; amount: number }[];
  /** The hero's titles (RANK_TITLES keys), each shown with its icon above the text. */
  ranks?: readonly string[];
  buttons: DialogButton[];
  /** The stack the window is about: it gets the button of the tree of its line. */
  line?: LineOf;
}

/** The button a key presses: Enter the primary one, Escape the one marked for it, else the last (the way out). */
export function dialogKeyButton(dialog: Pick<Dialog, "buttons">, key: "Enter" | "Escape"): DialogButton | undefined {
  return key === "Enter" ? dialog.buttons.find((b) => b.primary) : (dialog.buttons.find((b) => b.escape) ?? dialog.buttons[dialog.buttons.length - 1]);
}

/** One line of the battle log; round headers are styled apart. */
export interface BattleLogLine {
  text: string;
  round?: boolean;
}

export type SettingsPage = "adventure" | "battle" | "system";

/** Which screen the app shows: the main menu, the new-game setup, the game itself or the end-of-game summary. */
export type Screen = "menu" | "setup" | "game" | "summary";

export interface Toast {
  id: number;
  text: string;
  icon?: string;
  /** A hero (HEROES key) the message is about: its portrait in place of the icon. */
  hero?: string;
}

/** The entry of the hero or town list tapped last: a second tap on it opens its screen. One for both lists. */
export type ListTap = { kind: "hero" | "town"; id: number } | null;

export interface UIState {
  game: GameState | null;
  version: number;
  selectedHeroId: number | null;
  /** Set by a first tap in the hero or town list, forgotten when another hero or town is chosen. */
  listTap: ListTap;
  dialog: Dialog | null;
  toasts: Toast[];
  status: string;
  moving: boolean;
  settings: Settings;
  settingsOpen: boolean;
  /** Which options window is open: adventure (map, battle) or system (sound, saves). */
  settingsPage: SettingsPage;
  kingdomOpen: boolean;
  /** Battle in progress (GameState.battle, changed by battle commands; `version` bumps on change). */
  battle: BattleState | null;
  battleLog: BattleLogLine[];
  battleAuto: boolean;
  /** The battle screen waits for its pictures (battlefield, creatures, heroes) before the first turn. */
  battleLoading: boolean;
  /** Screen layout picked from the viewport (src/app/layout.ts). */
  layout: Layout;
  /** Primary input device: decides gestures, hints and two-tap confirmation. */
  inputMode: InputMode;
  /** Phone layouts: the slide-over adventure panel is open. */
  drawerOpen: boolean;
  /** Phone layouts: the full battle log sheet is open. */
  battleLogOpen: boolean;
  /** The portrait "rotate the phone" battle hint was dismissed (this session only). */
  rotateHintDismissed: boolean;
  /** The screen shown (the app opens on the main menu). */
  screen: Screen;
  /**
   * The computer player whose run of AI commands is being played (src/app/ai/aiDriver.ts), or null between
   * runs; while it is set the interface shows the opponent's turn as busy and holds the player's commands.
   */
  aiTurn: { playerId: number } | null;
  /** Whether an autosave can be continued from the main menu (set by the save store). */
  autosaveAvailable: boolean;
}

export const useUI = create<UIState>()(() => ({
  game: null,
  version: 0,
  selectedHeroId: null,
  listTap: null,
  dialog: null,
  toasts: [],
  status: "",
  moving: false,
  settings: loadSettings(),
  settingsOpen: false,
  settingsPage: "system",
  kingdomOpen: false,
  battle: null,
  battleLog: [],
  battleAuto: false,
  battleLoading: false,
  layout: "desktop",
  inputMode: "mouse",
  drawerOpen: false,
  battleLogOpen: false,
  rotateHintDismissed: false,
  screen: "menu",
  aiTurn: null,
  autosaveAvailable: false,
}));
