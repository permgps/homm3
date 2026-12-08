// The game session in the shell: which screen is shown, a new game from the setup screen, what happens when a
// player's turn starts, and how a loaded or interrupted game goes on (battle → level-up and visit choices →
// the computer's run). GameController wires itself and its AI driver here when it is constructed; the session
// presenter calls this module's instance directly (PresenterHost has no session member).
import { createWorld, newGame, type GameSetup, type GameState, type SessionEvent, type World } from "../../game";
import type { AiDriver } from "../ai/aiDriver";
import { useUI } from "../store";

/** What the session needs from the game controller. */
export interface SessionHost {
  readonly state: GameState;
  /** Makes a fresh world the controller's world (new game or load). */
  setWorld(world: World): void;
  /** Plays the battle in progress on the battle screen; resolves when it ended and its events were presented. */
  playBattle(): Promise<void>;
  /** Shows the hero's pending level-up dialogs; resolves when none is left. */
  showLevelUp(heroId: number): Promise<void>;
  /** The turn came back to the human player: the map shows its selected hero. */
  focusHumanTurn(): void;
}

class SessionController {
  private host: SessionHost | null = null;
  private driver: AiDriver | null = null;

  /** Called once by GameController's constructor. */
  attach(host: SessionHost, driver: AiDriver): void {
    this.host = host;
    this.driver = driver;
  }

  /** A new game from the setup screen's choices (every random choice already resolved): the game screen shows it. */
  startNewGame(setup: GameSetup): void {
    const host = this.need();
    host.setWorld(createWorld(newGame(setup)));
    useUI.setState({ screen: "game" });
    const { state } = host;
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
  }

  /**
   * Goes on from a state that was just loaded or after a run stopped: a battle in progress opens the battle
   * screen; then the human heroes' pending level-ups open their dialogs (a pending visit choice opens its
   * dialog from the state); then, when it is a computer player's turn of a game in play, its run starts — always
   * from the current real state.
   */
  async resumeFromState(): Promise<void> {
    const host = this.need();
    if (host.state.battle) await host.playBattle();
    const humans = new Set(host.state.players.filter((p) => p.isHuman).map((p) => p.id));
    for (const hero of host.state.heroes.filter((h) => humans.has(h.owner) && h.levelUps.length > 0)) await host.showLevelUp(hero.id);
    const { state } = host;
    if (state.session.phase === "playing" && this.isComputer(state, state.currentPlayer)) void this.driver?.startRun(state.currentPlayer);
  }

  /** The game is over: the summary screen. */
  showSummary(): void {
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
