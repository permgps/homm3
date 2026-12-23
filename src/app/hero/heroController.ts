// Hero screens of the shell: the level-up dialog and the hero screen. The
// pending level-ups, the paper doll, the backpack and the armies live in the
// game state; this controller only decides which hero's screen or dialog is
// open and what the player has picked up, so every view is rebuilt from the
// state and every change is a command.
import { create } from "zustand";
import type { ArmyRef, ArtifactLocation, Command, GameState, SlotId } from "../../game";
import { useUI } from "../store";

/** What the player has picked on the hero screen, waiting for a destination (tap, then tap). */
export type Picked =
  | { kind: "stack"; ref: ArmyRef; slot: number }
  | { kind: "artifact"; heroId: number; from: ArtifactLocation }
  | null;

/** Controller-local UI state of the hero screens. */
export interface HeroUIState {
  /** The hero whose oldest pending level-up the dialog shows, or null when it is closed. */
  levelUpHeroId: number | null;
  /** The hero whose screen is open, or null when it is closed. */
  heroScreenId: number | null;
  /** The stack or artifact waiting for its destination. */
  picked: Picked;
}

export const useHeroUI = create<HeroUIState>(() => ({ levelUpHeroId: null, heroScreenId: null, picked: null }));

/** What the hero controller needs from the game controller. */
export interface HeroControllerHost {
  readonly state: GameState;
  /** Dispatches a command and presents its events. */
  run(cmd: Command): Promise<void>;
  /** Selects one of the current player's heroes on the map; false when it cannot now (a hero is walking). */
  selectHero(heroId: number, center?: boolean): boolean;
}

const sameLocation = (a: ArtifactLocation, b: ArtifactLocation): boolean =>
  ("slot" in a && "slot" in b && a.slot === b.slot) || ("backpack" in a && "backpack" in b && a.backpack === b.backpack);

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

  // ---------------------------------------------------------------------------
  // The hero screen

  /** Opens the screen of one of the current player's heroes; of one away on an errand it is read-only. */
  showHero(heroId: number): void {
    const hero = this.host.state.heroes.find((h) => h.id === heroId) ?? this.host.state.absences.find((a) => a.hero.id === heroId)?.hero;
    if (!hero || hero.owner !== this.host.state.currentPlayer) return;
    useHeroUI.setState({ heroScreenId: heroId, picked: null });
  }

  /**
   * The hero list, like the town list: a first tap selects the hero and centres the map on it, a second
   * tap on the same hero opens its screen (true when it opened). Being the selected hero already is not
   * enough: the turn's active hero is selected without the player having looked at it, and a town tapped in
   * between took the map elsewhere (UIState.listTap is shared with the town list).
   */
  tapListHero(heroId: number): boolean {
    const last = useUI.getState().listTap;
    if (last?.kind === "hero" && last.id === heroId) {
      useUI.setState({ listTap: null });
      this.showHero(heroId);
      return true;
    }
    if (this.host.selectHero(heroId, true)) useUI.setState({ listTap: { kind: "hero", id: heroId } });
    return false;
  }

  /** A tap on a hero away, in a list: its screen opens at once, the map stays where it is. */
  openAbsent(heroId: number): void {
    // Another hero was chosen: the next tap on a hero of the list is a first one again.
    useUI.setState({ listTap: null });
    this.showHero(heroId);
  }

  closeHero(): void {
    useHeroUI.setState({ heroScreenId: null, picked: null });
  }

  /**
   * A tap on an army cell. With nothing picked, a stack is picked up; a tap on
   * the picked stack puts it down; otherwise the picked stack moves to the cell
   * (an empty cell passes the army's length as the slot: the stack is appended).
   */
  async tapStack(ref: ArmyRef, slot: number): Promise<void> {
    const { picked } = useHeroUI.getState();
    const army = this.host.state.heroes.find((h) => h.id === ref.heroId)?.army ?? [];
    if (picked?.kind !== "stack") {
      if (slot < army.length) useHeroUI.setState({ picked: { kind: "stack", ref, slot } });
      else useHeroUI.setState({ picked: null });
      return;
    }
    if (picked.ref.heroId === ref.heroId && picked.slot === slot) {
      useHeroUI.setState({ picked: null });
      return;
    }
    useHeroUI.setState({ picked: null });
    await this.host.run({ type: "moveStack", from: picked.ref, fromSlot: picked.slot, to: ref, toSlot: Math.min(slot, army.length) });
  }

  /**
   * A tap on a doll slot or a backpack place of a hero (`{ backpack: length }`
   * is the backpack's drop zone). With nothing picked, an artifact is picked
   * up; the picked artifact goes to a tapped slot (equip, a swap when
   * occupied) or to the backpack (unequip); a tap on the picked artifact puts
   * it down.
   */
  async tapArtifact(heroId: number, location: ArtifactLocation): Promise<void> {
    const { picked } = useHeroUI.getState();
    const hero = this.host.state.heroes.find((h) => h.id === heroId);
    if (!hero) return;
    const held = "slot" in location ? hero.artifacts.equipped[location.slot] : hero.artifacts.backpack[location.backpack];
    const pickHere = () => useHeroUI.setState({ picked: held === undefined ? null : { kind: "artifact", heroId, from: location } });
    if (picked?.kind !== "artifact" || picked.heroId !== heroId) {
      pickHere();
      return;
    }
    if (sameLocation(picked.from, location)) {
      useHeroUI.setState({ picked: null });
      return;
    }
    useHeroUI.setState({ picked: null });
    if ("slot" in location) {
      await this.host.run({ type: "equipArtifact", heroId, from: picked.from, to: location.slot });
    } else if ("slot" in picked.from) {
      await this.host.run({ type: "unequipArtifact", heroId, slot: picked.from.slot });
    } else {
      // From the backpack to the backpack: the tapped artifact is picked instead.
      pickHere();
    }
  }

  /** Splits `count` creatures off a stack into the army's first empty cell (`toSlot` = the army's length). */
  async split(ref: ArmyRef, fromSlot: number, toSlot: number, count: number): Promise<void> {
    useHeroUI.setState({ picked: null });
    await this.host.run({ type: "splitArmyStack", ref, fromSlot, toSlot, count });
  }

  /** Takes the assembled combination in a slot apart. */
  async disassemble(heroId: number, slot: SlotId): Promise<void> {
    useHeroUI.setState({ picked: null });
    await this.host.run({ type: "disassembleArtifact", heroId, slot });
  }

  /**
   * Dismisses the hero; after an accepted command the screen closes and the
   * first remaining hero of the current player is selected, as a tap in the
   * hero list does (none when no hero remains).
   */
  async dismiss(heroId: number): Promise<void> {
    await this.host.run({ type: "dismissHero", heroId });
    if (this.host.state.heroes.some((h) => h.id === heroId)) return;
    useHeroUI.setState({ heroScreenId: null, picked: null });
    const next = this.host.state.heroes.find((h) => h.owner === this.host.state.currentPlayer);
    if (next) this.host.selectHero(next.id);
  }

  /**
   * After a new game or a load: closes any dialog of the previous game and
   * opens the dialogs of every hero of the current human player that waits
   * for a level-up choice.
   */
  resumePending(): void {
    useHeroUI.setState({ heroScreenId: null, picked: null });
    this.finishWalk?.();
    this.queue = Promise.resolve();
    const { state } = this.host;
    if (!state.players[state.currentPlayer]?.isHuman) return;
    for (const hero of state.heroes) {
      if (hero.owner === state.currentPlayer && hero.levelUps.length > 0) void this.showLevelUp(hero.id);
    }
  }
}
