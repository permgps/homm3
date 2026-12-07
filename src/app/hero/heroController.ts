// Hero screens of the shell: the level-up dialog. The pending level-ups live in
// the game state (Hero.levelUps); this controller only decides which hero's
// dialog is open, so the dialogs are always rebuilt from the state.
import { create } from "zustand";
import type { Command, GameState } from "../../game";

/** Controller-local UI state of the hero screens. */
export interface HeroUIState {
  /** The hero whose oldest pending level-up the dialog shows, or null when it is closed. */
  levelUpHeroId: number | null;
}

export const useHeroUI = create<HeroUIState>(() => ({ levelUpHeroId: null }));

/** What the hero controller needs from the game controller. */
export interface HeroControllerHost {
  readonly state: GameState;
  /** Dispatches a command and presents its events. */
  run(cmd: Command): Promise<void>;
}

export class HeroController {
  /** Dialog walks run one hero at a time, in the order they were asked for. */
  private queue: Promise<void> = Promise.resolve();
  /** Ends the walk on screen (its promise resolves). */
  private finishWalk: (() => void) | null = null;
  /** A choice is being dispatched: further taps wait. */
  private choosing = false;

  constructor(private readonly host: HeroControllerHost) {}

  private pending(heroId: number): boolean {
    return (this.host.state.heroes.find((h) => h.id === heroId)?.levelUps.length ?? 0) > 0;
  }

  /**
   * Shows the dialog of the hero's oldest pending level-up, then the next one
   * after each choice; resolves when the hero has none left.
   */
  showLevelUp(heroId: number): Promise<void> {
    const walk = this.queue.then(() => this.walk(heroId));
    this.queue = walk;
    return walk;
  }

  private walk(heroId: number): Promise<void> {
    if (!this.pending(heroId)) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.finishWalk = () => {
        this.finishWalk = null;
        useHeroUI.setState({ levelUpHeroId: null });
        resolve();
      };
      useHeroUI.setState({ levelUpHeroId: heroId });
    });
  }

  /** The dialog's choice: an offer index, or null for a level-up without offers. */
  async choose(choice: 0 | 1 | null): Promise<void> {
    const heroId = useHeroUI.getState().levelUpHeroId;
    if (heroId === null || this.choosing) return;
    this.choosing = true;
    try {
      await this.host.run({ type: "chooseLevelUpSkill", heroId, choice });
    } finally {
      this.choosing = false;
    }
    if (!this.pending(heroId)) this.finishWalk?.();
  }

  /**
   * After a new game or a load: closes any dialog of the previous game and
   * opens the dialogs of every hero of the current human player that waits
   * for a level-up choice.
   */
  resumePending(): void {
    this.finishWalk?.();
    this.queue = Promise.resolve();
    const { state } = this.host;
    if (!state.players[state.currentPlayer]?.isHuman) return;
    for (const hero of state.heroes) {
      if (hero.owner === state.currentPlayer && hero.levelUps.length > 0) void this.showLevelUp(hero.id);
    }
  }
}
