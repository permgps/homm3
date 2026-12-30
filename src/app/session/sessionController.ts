// The game session in the shell: which screen is shown, a new game from the setup screen, what happens when a
// player's turn starts, and how a loaded or interrupted game goes on (battle → level-up and visit choices →
// the computer's run). GameController wires itself and its AI driver here when it is constructed; the session
// presenter calls this module's instance directly (PresenterHost has no session member).
import { create } from "zustand";
import { DEFAULT_MAP_DENSITY, SaveFormatError, createWorld, hasLevelChoice, newGame, newLandsGame, type GameSetup, type LandsSetup, type GameState, type MapDensity, type SessionEvent, type World } from "../../game";
import { t } from "../../i18n";
import type { AiDriver } from "../ai/aiDriver";
import { audio } from "../audio";
import { revealBonds } from "../bonds/news";
import { recallResult, settleResult } from "../challenge/models";
import { toast } from "../feedback";
import { starterSeats } from "../lands/starters";
import { shellSaves, type LegacySaveId, type SaveSlotId, type SaveSlotInfo, type SaveStore, type SavedGame, type Starters } from "../saves";
import { useUI } from "../store";
import { forgetUnread, revealUnread, takeUnread } from "../unread";
import { showWarnings } from "./warnings";

/** The saves window: whether it is open, in which mode, and the rows of the save store's list. */
export interface SavesViewState {
  open: boolean;
  mode: "save" | "load";
  rows: SaveSlotInfo[];
}

export const useSaves = create<SavesViewState>()(() => ({ open: false, mode: "load", rows: [] }));

/** Why the game cannot be saved now: no game on the screen, a computer player's turn on the map, or a battle that is not at the player's move, or whose last blow is still shown. */
export type SaveHold = "notInGame" | "opponentTurn" | "autoBattle" | "battlePlays" | "battleOver";

const HOLD_TEXT: Record<SaveHold, string> = {
  notInGame: t.saves.notInGame,
  opponentTurn: t.saves.busy,
  autoBattle: t.saves.held.autoBattle,
  battlePlays: t.saves.held.battlePlays,
  battleOver: t.saves.held.battleOver,
};

/** What the session needs from the game controller. */
export interface SessionHost {
  readonly state: GameState;
  readonly hasGame: boolean;
  /** The battle on the screen waits for the player's action: the picture shows the state as it is. */
  readonly battlePlayerTurn: boolean;
  /** A window opens over the battle: what the player is aiming or choosing in it is put down. */
  putDownAim(): void;
  /** Makes a fresh world the controller's world (new game, or a load with the unread messages of the slot). */
  setWorld(world: World, unread?: unknown): void;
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
  /** The heroes chosen for the game of regions on the screen; null for another game. */
  private starters: Starters | null = null;
  /** The density of the last ordinary game started or loaded: what the next one begins with. */
  private lastDensity: MapDensity = DEFAULT_MAP_DENSITY;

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

  /** How much is met on the map of the next new game until the player chooses otherwise: as on the last one. */
  get density(): MapDensity {
    return this.lastDensity;
  }

  /** The next new game keeps the density of this one; a game of regions has none and changes nothing. */
  private keepDensity({ lands, session }: GameState): void {
    if (!lands) this.lastDensity = session.density ?? DEFAULT_MAP_DENSITY;
  }

  /** A new game from the setup screen's choices (every random choice already resolved): the game screen shows it. */
  startNewGame(setup: GameSetup): void {
    this.begin(newGame(setup), null);
  }

  /**
   * The same for a game of regions. `starters` are the heroes the player chose, null for a seat whose hero was drawn:
   * the next game keeps the first and draws the second anew.
   */
  startLandsGame(setup: LandsSetup, starters: Starters = setup.players.map((seat) => seat.heroDefId ?? null)): void {
    this.begin(newLandsGame(setup), starters);
  }

  /** The game of regions on the screen again with the same seats, factions, chosen heroes, goal and difficulty, in another country. */
  rematch(seed = Math.floor(Math.random() * 1_000_000)): void {
    const { players, session } = this.need().state;
    const starters = starterSeats(this.starters, players.map((p) => p.faction));
    const seat = ({ id, color, faction, isHuman }: GameState["players"][number]) => ({ color, faction, isHuman, ...(starters[id] ? { heroDefId: starters[id] } : {}) });
    this.startLandsGame({ players: [seat(players[0]), seat(players[1])], difficulty: session.difficulty, goal: session.challenge.id as LandsSetup["goal"], seed, cheats: import.meta.env.DEV });
  }

  private begin(game: GameState, starters: Starters | null): void {
    const host = this.need();
    this.starters = starters;
    this.keepDensity(game);
    host.setWorld(createWorld(game));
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
    if (host.state.session.phase === "playing") revealUnread();
    // The start of each of the human's days is saved to the autosave slot, with the windows that have just opened.
    void this.autosave();
  }

  /**
   * Goes on from a state that was just loaded or after a run stopped: a battle in progress opens the battle
   * screen; then, on the human's own turn, the windows not read yet open; then the human heroes' pending level-ups and
   * titles open their dialogs (a pending visit choice opens its dialog from the state); then, when it is a computer
   * player's turn of a game in play, its run starts — always from the current real state.
   */
  async resumeFromState(): Promise<void> {
    const host = this.need();
    if (host.state.battle) await host.playBattle();
    const { state } = host;
    const humans = new Set(state.players.filter((p) => p.isHuman).map((p) => p.id));
    const choosing = state.heroes.filter((h) => humans.has(h.owner) && hasLevelChoice(h));
    if (state.session.phase === "playing") {
      showWarnings(() => host.state);
      if (humans.has(state.currentPlayer)) revealUnread();
      // The computer waits for a level won in the battle, and the level for the scenes: they cannot wait for the turn.
      else if (choosing.length > 0) revealBonds();
    }
    for (const hero of choosing) await host.showLevelUp(hero.id);
    if (state.session.phase === "playing" && this.isComputer(state, state.currentPlayer)) void this.driver?.startRun(state.currentPlayer);
  }

  /** The game is over: the summary screen. The messages, the returns and the level-ups still unread are dropped with it. */
  showSummary(): void {
    forgetUnread();
    this.host?.hero.dropWindows();
    // The finished game's score meets the best result kept on the device.
    if (this.host) settleResult(this.host.state);
    // The messages of the days are over with the game: the summary says what came of it.
    useUI.setState({ screen: "summary", toasts: [] });
  }

  /** The new-game setup screen (from the menu or the summary). */
  showSetup(): void {
    useUI.setState({ screen: "setup" });
  }

  /** Back to the main menu: the game is left (a run in progress is dropped). */
  returnToMenu(): void {
    this.driver?.reset();
    forgetUnread();
    useUI.setState({ screen: "menu", game: null, selectedHeroId: null, dialog: null, battle: null });
  }

  // ---------------------------------------------------------------------------
  // Saves

  /**
   * Why the game cannot be saved now, or null when it can: the one place that decides it for the key, the buttons and
   * the window. In a battle only the player's own move will do (the tactics phase included): while a blow, a spell or
   * a step is played, or the enemy or «Автобой» acts, the state is ahead of the picture, and a save would hold what
   * the player has not seen. A battle that is over is saved with the game after it, when its result has been read.
   */
  saveHold(): SaveHold | null {
    const ui = useUI.getState();
    if (ui.aiTurn !== null) return "opponentTurn";
    if (ui.screen !== "game" || !this.host?.hasGame) return "notInGame";
    const inBattle = ui.battle !== null || this.host.state.battle !== null;
    if (!inBattle || this.host.battlePlayerTurn) return null;
    if (ui.battle && ui.battle.winner !== null) return "battleOver";
    return ui.battleAuto ? "autoBattle" : "battlePlays";
  }

  /** Tells the player why something of the saves is held off; the message that is still on the screen is enough. */
  private refuse(hold: SaveHold): void {
    audio.play("error", 0.4);
    if (!useUI.getState().toasts.some((line) => line.text === HOLD_TEXT[hold])) toast(HOLD_TEXT[hold]);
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
    // The battle on the screen counts too: the state holds it no more while its last blow is shown.
    const { screen, battle } = useUI.getState();
    const inBattle = screen === "game" && (battle !== null || this.need().state.battle !== null);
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

  /** The slot's game becomes the game, with what the player had not read; the session goes on from there (resumeFromState). */
  async loadSlot(slot: SaveSlotId | LegacySaveId): Promise<void> {
    if (this.busy()) return;
    let saved: SavedGame;
    try {
      saved = await this.saves.load(slot);
    } catch (e) {
      if (!(e instanceof SaveFormatError)) throw e;
      audio.play("error", 0.4);
      toast(e.reason === "version" ? t.saves.incompatible : t.saves.broken);
      return;
    }
    useSaves.setState({ open: false });
    useUI.setState({ settingsOpen: false, kingdomOpen: false, drawerOpen: false });
    const { state, unread } = saved;
    const over = state.session.phase === "over";
    this.starters = saved.starters ?? null;
    this.keepDensity(state);
    this.need().setWorld(createWorld(state), over ? undefined : unread);
    if (over) {
      // Nothing is left to play: the summary, not the map.
      recallResult(state);
      useUI.setState({ screen: "summary", toasts: [] });
      return;
    }
    useUI.setState({ screen: "game" });
    toast(t.saves.loaded, "map");
    await this.resumeFromState();
  }

  /** The game is written to the slot, with a battle in progress and what the player has not read yet. */
  async saveSlot(slot: SaveSlotId): Promise<void> {
    if (this.saveHeld()) return;
    try {
      const { state } = this.need();
      await this.saves.save(slot, state, takeUnread(state), this.starters ?? undefined);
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
  async autosave(): Promise<void> {
    try {
      const { state } = this.need();
      await this.saves.save("auto", state, takeUnread(state), this.starters ?? undefined);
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
