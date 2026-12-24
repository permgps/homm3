// The game session in the shell: which screen is shown, a new game from the setup screen, what happens when a
// player's turn starts, and how a loaded or interrupted game goes on (battle → level-up and visit choices →
// the computer's run). GameController wires itself and its AI driver here when it is constructed; the session
// presenter calls this module's instance directly (PresenterHost has no session member).
import { create } from "zustand";
import { SaveFormatError, createWorld, hasLevelChoice, newGame, type GameSetup, type GameState, type SessionEvent, type World } from "../../game";
import { t } from "../../i18n";
import type { AiDriver } from "../ai/aiDriver";
import { audio } from "../audio";
import { resetBonds, revealBonds } from "../bonds/news";
import { recallResult, settleResult } from "../challenge/models";
import { resetNews, revealNews } from "../captivity/news";
import { resetReturns, revealReturns } from "../errands/news";
import { toast } from "../feedback";
import { shellSaves, type LegacySaveId, type SaveSlotId, type SaveSlotInfo, type SaveStore } from "../saves";
import { useUI } from "../store";

/** The saves window: whether it is open, in which mode, and the rows of the save store's list. */
export interface SavesViewState {
  open: boolean;
  mode: "save" | "load";
  rows: SaveSlotInfo[];
}

export const useSaves = create<SavesViewState>()(() => ({ open: false, mode: "load", rows: [] }));

/** Why the game cannot be saved now: no game on the screen, a computer player's turn on the map, or a battle that is not at the player's move. */
export type SaveHold = "notInGame" | "opponentTurn" | "autoBattle" | "battlePlays";

const HOLD_TEXT: Record<SaveHold, string> = {
  notInGame: t.saves.notInGame,
  opponentTurn: t.saves.busy,
  autoBattle: t.saves.held.autoBattle,
  battlePlays: t.saves.held.battlePlays,
};

/** What the session needs from the game controller. */
export interface SessionHost {
  readonly state: GameState;
  readonly hasGame: boolean;
  /** The battle on the screen waits for the player's action: the picture shows the state as it is. */
  readonly battlePlayerTurn: boolean;
  /** A window opens over the battle: what the player is aiming or choosing in it is put down. */
  putDownAim(): void;
  /** Makes a fresh world the controller's world (new game or load). */
  setWorld(world: World): void;
  /** Plays the battle in progress on the battle screen; resolves when it ended and its events were presented. */
  playBattle(): Promise<void>;
  /** Shows the hero's pending level-up dialogs, titles included; resolves when none is left. */
  showLevelUp(heroId: number): Promise<void>;
  /** The hero screens: closed when the game ends. */
  readonly hero: { dropWindows(): void };
  /** The turn came back to the human player: the map shows its selected hero. */
  focusHumanTurn(): void;
}

class SessionController {
  private host: SessionHost | null = null;
  private driver: AiDriver | null = null;
  private store: SaveStore | null = null;

  /** The save store of the app (IndexedDB), created at first use. */
  private get saves(): SaveStore {
    return (this.store ??= shellSaves());
  }

  /** Called once by GameController's constructor. */
  attach(host: SessionHost, driver: AiDriver): void {
    this.host = host;
    this.driver = driver;
    // «Продолжить» of the menu shows only when there is an autosave to continue.
    if (typeof indexedDB !== "undefined") void this.refreshSaves();
  }

  /** A new game from the setup screen's choices (every random choice already resolved): the game screen shows it. */
  startNewGame(setup: GameSetup): void {
    const host = this.need();
    host.setWorld(createWorld(newGame(setup)));
    useUI.setState({ screen: "game" });
    const { state } = host;
    // The first day's autosave.
    void this.autosave();
    if (this.isComputer(state, state.currentPlayer)) void this.driver?.startRun(state.currentPlayer);
  }

  /** A player's turn started: a computer player's run is asked for; the human's turn needs nothing more. */
  onPlayerTurnStarted(event: Extract<SessionEvent, { type: "playerTurnStarted" }>): void {
    const host = this.need();
    if (this.isComputer(host.state, event.playerId)) {
      void this.driver?.startRun(event.playerId);
      return;
    }
    host.focusHumanTurn();
    // The day start that ended the game tells nothing more: the summary comes.
    if (host.state.session.phase === "playing") {
      revealNews();
      revealReturns();
      revealBonds();
    }
    // The start of each of the human's days is saved to the autosave slot.
    void this.autosave();
  }

  /**
   * Goes on from a state that was just loaded or after a run stopped: a battle in progress opens the battle
   * screen; then the human heroes' pending level-ups and titles open their dialogs (a pending visit choice opens its
   * dialog from the state); then, when it is a computer player's turn of a game in play, its run starts — always
   * from the current real state.
   */
  async resumeFromState(): Promise<void> {
    const host = this.need();
    if (host.state.battle) await host.playBattle();
    const humans = new Set(host.state.players.filter((p) => p.isHuman).map((p) => p.id));
    for (const hero of host.state.heroes.filter((h) => humans.has(h.owner) && hasLevelChoice(h))) await host.showLevelUp(hero.id);
    const { state } = host;
    if (state.session.phase === "playing" && this.isComputer(state, state.currentPlayer)) void this.driver?.startRun(state.currentPlayer);
  }

  /** The game is over: the summary screen. The messages, the returns and the level-ups still unread are dropped with it. */
  showSummary(): void {
    resetNews();
    resetReturns();
    resetBonds();
    this.host?.hero.dropWindows();
    // The finished game's score meets the best result kept on the device.
    if (this.host) settleResult(this.host.state);
    useUI.setState({ screen: "summary" });
  }

  /** The new-game setup screen (from the menu or the summary). */
  showSetup(): void {
    useUI.setState({ screen: "setup" });
  }

  /** Back to the main menu: the game is left (a run in progress is dropped). */
  returnToMenu(): void {
    this.driver?.reset();
    useUI.setState({ screen: "menu", game: null, selectedHeroId: null, dialog: null, battle: null });
  }

  // ---------------------------------------------------------------------------
  // Saves

  /**
   * Why the game cannot be saved now, or null when it can: the one place that decides it for the key, the buttons and
   * the window. In a battle only the player's own move will do (the tactics phase included): while a blow, a spell or
   * a step is played, or the enemy or «Автобой» acts, the state is ahead of the picture, and a save would hold what
   * the player has not seen.
   */
  saveHold(): SaveHold | null {
    const ui = useUI.getState();
    if (ui.aiTurn !== null) return "opponentTurn";
    if (ui.screen !== "game" || !this.host?.hasGame) return "notInGame";
    const inBattle = ui.battle !== null || this.host.state.battle !== null;
    if (!inBattle || this.host.battlePlayerTurn) return null;
    return ui.battleAuto ? "autoBattle" : "battlePlays";
  }

  /** Tells the player why something of the saves is held off. */
  private refuse(hold: SaveHold): void {
    audio.play("error", 0.4);
    toast(HOLD_TEXT[hold]);
  }

  /** Whether the hold stands in the way of a save; the player is told of it. */
  private saveHeld(): boolean {
    const hold = this.saveHold();
    if (hold) this.refuse(hold);
    return hold !== null;
  }

  /** Whether loading is held off: a computer player is playing its turn (the run is never interrupted). */
  private busy(): boolean {
    if (useUI.getState().aiTurn === null) return false;
    this.refuse("opponentTurn");
    return true;
  }

  /** The saves window in save or load mode with the store's rows. A battle can be saved at the player's move (saveHold) but not left for another game. */
  openSaves(mode: "save" | "load"): void {
    const inBattle = useUI.getState().screen === "game" && this.need().state.battle !== null;
    if (mode === "save" ? this.saveHeld() : this.busy() || inBattle) return;
    if (inBattle) this.need().putDownAim();
    useUI.setState({ settingsOpen: false });
    useSaves.setState({ open: true, mode, rows: [] });
    audio.play("open", 0.5);
    void this.refreshSaves();
  }

  closeSaves(): void {
    if (!useSaves.getState().open) return;
    useSaves.setState({ open: false });
    audio.play("close", 0.5);
  }

  /** Reads the store's list into the window and tells the menu whether an autosave can be continued. */
  async refreshSaves(): Promise<void> {
    const rows = await this.saves.list();
    useSaves.setState({ rows });
    useUI.setState({ autosaveAvailable: rows.some((r) => r.slot === "auto" && r.status === "ok") });
  }

  /** The slot's game becomes the game; the session goes on from the state alone (resumeFromState). */
  async loadSlot(slot: SaveSlotId | LegacySaveId): Promise<void> {
    if (this.busy()) return;
    let state: GameState;
    try {
      state = await this.saves.load(slot);
    } catch (e) {
      if (!(e instanceof SaveFormatError)) throw e;
      audio.play("error", 0.4);
      toast(e.reason === "version" ? t.saves.incompatible : t.saves.broken);
      return;
    }
    useSaves.setState({ open: false });
    useUI.setState({ settingsOpen: false, kingdomOpen: false, drawerOpen: false });
    this.need().setWorld(createWorld(state));
    if (state.session.phase === "over") {
      // Nothing is left to play: the summary, not the map.
      recallResult(state);
      useUI.setState({ screen: "summary" });
      return;
    }
    useUI.setState({ screen: "game" });
    toast(t.saves.loaded, "map");
    await this.resumeFromState();
  }

  /** The game is written to the slot, a battle in progress with it. */
  async saveSlot(slot: SaveSlotId): Promise<void> {
    if (this.saveHeld()) return;
    try {
      await this.saves.save(slot, this.need().state);
    } catch {
      audio.play("error", 0.4);
      toast(t.saves.writeFailed);
      return;
    }
    useSaves.setState({ open: false });
    toast(t.saves.saved, "map");
    audio.play("page");
    void this.refreshSaves();
  }

  /** The slot is emptied (a legacy save: its key is deleted) and the list refreshes. */
  async removeSlot(slot: SaveSlotId | LegacySaveId): Promise<void> {
    try {
      await this.saves.remove(slot);
    } catch {
      audio.play("error", 0.4);
      toast(t.saves.writeFailed);
    }
    await this.refreshSaves();
  }

  /** «Продолжить»: the autosave becomes the game. */
  continueGame(): Promise<void> {
    return this.loadSlot("auto");
  }

  /** Writes the autosave slot; a failure is shown and never holds the turn up. */
  private async autosave(): Promise<void> {
    try {
      await this.saves.save("auto", this.need().state);
    } catch {
      toast(t.saves.writeFailed);
      return;
    }
    useUI.setState({ autosaveAvailable: true });
    if (useSaves.getState().open) void this.refreshSaves();
  }

  private isComputer(state: GameState, playerId: number): boolean {
    const player = state.players.find((p) => p.id === playerId);
    return !!player && !player.isHuman && !player.eliminated;
  }

  private need(): SessionHost {
    if (!this.host) throw new Error("sessionController: not attached to a game controller");
    return this.host;
  }
}

/** The one session controller of the app (wired by GameController). */
export const sessionController = new SessionController();
