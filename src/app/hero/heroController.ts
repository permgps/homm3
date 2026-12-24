// Hero screens of the shell: the level-up dialog and the hero screen. The
// pending level-ups, the paper doll, the backpack and the armies live in the
// game state; this controller only decides which hero's screen or dialog is
// open and what the player has picked up, so every view is rebuilt from the
// state and every change is a command.
import { create } from "zustand";
import { hasLevelChoice, type ArmyRef, type ArtifactLocation, type Command, type GameState, type SlotId } from "../../game";
import { sceneWaits } from "../bonds/news";
import { viewerId } from "../describe";
import { returnShown } from "../errands/news";
import { useUI } from "../store";

/** What the player has picked on the hero screen, waiting for a destination (tap, then tap). */
export type Picked =
  | { kind: "stack"; ref: ArmyRef; slot: number }
  | { kind: "artifact"; heroId: number; from: ArtifactLocation }
  | null;

/** Controller-local UI state of the hero screens. */
export interface HeroUIState {
  /** The hero whose oldest pending level-up or title the dialog shows, or null when it is closed. */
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
  closeKingdom(): void;
  closeDrawer(): void;
}

const sameLocation = (a: ArtifactLocation, b: ArtifactLocation): boolean =>
  ("slot" in a && "slot" in b && a.slot === b.slot) || ("backpack" in a && "backpack" in b && a.backpack === b.backpack);

export class HeroController {
  /** Dialog walks run one hero at a time, in the order they were asked for. */
  private queue: Promise<void> = Promise.resolve();
  /** Raised when the waiting walks are dropped: a walk asked for before that shows nothing. */
  private generation = 0;
  /** Ends the walk on screen (its promise resolves). */
  private finishWalk: (() => void) | null = null;
  /** A choice is being dispatched: further taps wait. */
  private choosing = false;

  constructor(private readonly host: HeroControllerHost) {}

  /**
   * Whether the hero is asked for a choice now: it has one to make and the core would take it. While a battle stands,
   * up to the return to the map, the core takes battle actions only: the battle goes first and offerWaiting asks after
   * it. Once the game is over the core takes no choice, so none is asked for.
   */
  private pending(heroId: number): boolean {
    const { state } = this.host;
    // A scene of bonded heroes and the window of the hero's own return are read first; closing them asks again
    // (controller.readBondScene, closeReturns).
    if (state.battle !== null || useUI.getState().battle !== null || sceneWaits() || returnShown(heroId)) return false;
    const hero = state.heroes.find((h) => h.id === heroId);
    return state.session.phase === "playing" && hero !== undefined && hasLevelChoice(hero);
  }

  /**
   * Shows the dialog of the hero's oldest pending level-up or title, then the
   * next one after each choice; resolves when the hero has none left.
   */
  showLevelUp(heroId: number): Promise<void> {
    const { generation } = this;
    const walk = this.queue.then(() => (generation === this.generation ? this.walk(heroId) : undefined));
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

  /** A battle came on the screen: the dialog on it closes, and those behind it do not open; offerWaiting asks again. */
  stepBack(): void {
    const { levelUpHeroId } = useHeroUI.getState();
    if (levelUpHeroId !== null && !this.pending(levelUpHeroId)) this.finishWalk?.();
  }

  /** Asks every hero of the human for the choices of its levels that wait, in the order of the heroes; resolves when none is left. */
  async offerWaiting(): Promise<void> {
    const { state } = this.host;
    const waiting = state.heroes.filter((h) => state.players[h.owner]?.isHuman && hasLevelChoice(h));
    await Promise.all(waiting.map((h) => this.showLevelUp(h.id)));
  }

  /** The dialog's choice: an offer index, or null for a level-up without offers. */
  choose(choice: 0 | 1 | null): Promise<void> {
    return this.answer((heroId) => ({ type: "chooseLevelUpSkill", heroId, choice }));
  }

  /** The dialog's choice of a title. */
  chooseRank(rank: string): Promise<void> {
    return this.answer((heroId) => ({ type: "chooseRank", heroId, rank }));
  }

  private async answer(command: (heroId: number) => Command): Promise<void> {
    const heroId = useHeroUI.getState().levelUpHeroId;
    if (heroId === null || this.choosing) return;
    this.choosing = true;
    try {
      await this.host.run(command(heroId));
    } finally {
      this.choosing = false;
    }
    if (!this.pending(heroId)) this.finishWalk?.();
  }

  // ---------------------------------------------------------------------------
  // The hero screen

  /**
   * Opens the screen of one of the human's heroes; false when it cannot be opened now. A hero on the map opens on
   * the human's own turn only; one away on an errand is read-only and opens also while computer players move.
   */
  showHero(heroId: number): boolean {
    const { state } = this.host;
    const me = viewerId(state);
    const onMap = state.currentPlayer === me && state.heroes.some((h) => h.id === heroId && h.owner === me);
    if (!onMap && !state.absences.some((a) => a.hero.id === heroId && a.owner === me)) return false;
    useHeroUI.setState({ heroScreenId: heroId, picked: null });
    return true;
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
      return this.showHero(heroId);
    }
    if (this.host.selectHero(heroId, true)) useUI.setState({ listTap: { kind: "hero", id: heroId } });
    return false;
  }

  /** A tap that opens a hero's screen at once, as on a hero away in a list (false when it cannot); the map stays where it is. */
  openDirect(heroId: number): boolean {
    // Another hero was chosen: the next tap on a hero of the list is a first one again.
    useUI.setState({ listTap: null });
    return this.showHero(heroId);
  }

  /** A tap on a hero in the kingdom overview: its screen takes the overview's place; when it cannot be opened now the overview stays. */
  openFromKingdom(heroId: number): boolean {
    if (!this.openDirect(heroId)) return false;
    this.host.closeKingdom();
    this.host.closeDrawer();
    return true;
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

  /** Closes the hero screen and the level-up dialog and forgets the dialogs that wait for their turn. */
  dropWindows(): void {
    useHeroUI.setState({ heroScreenId: null, picked: null });
    this.generation += 1;
    this.finishWalk?.();
    this.queue = Promise.resolve();
  }

  /**
   * After a new game or a load: closes any dialog of the previous game and
   * opens the dialogs of every hero of the current human player that waits
   * for a level-up choice or a title (with a battle in progress, playBattle
   * does it after the battle).
   */
  resumePending(): void {
    this.dropWindows();
    const { state } = this.host;
    if (state.players[state.currentPlayer]?.isHuman) void this.offerWaiting();
  }
}
