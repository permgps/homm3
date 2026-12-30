// The town screen of the shell: which town is open, which dialog is over it
// and which stack is picked. Everything shown is read from the game state on
// every render; every change is a command sent through the game controller
// (the same path the map uses), so the screens decide no rule. A refused
// command leaves its reason as text for the dialog it came from.
import { create } from "zustand";
import {
  HERO_HIRE_COST,
  type RecruitSource,
  type ArmyRef,
  type Command,
  type CommandResult,
  type GameState,
  type ResourceId,
  type TownObject,
  advanceCheck,
  MAX_ARMY_SLOTS,
} from "../../game";
import { t } from "../../i18n";
import { playTownMusic } from "../audio";
import { viewerId } from "../describe";
import { sendConfirm } from "../errands/models";
import type { CardText } from "../describe";
import { showDialog } from "../feedback";
import { phaseReason } from "../lands/shell";
import { refusalText } from "../partMove";
import { useUI } from "../store";
import { stacksOf, townOfRef } from "./stackModel";
import { askMerge } from "../stackLevels";

export type TownDialog = "grid" | "building" | "recruit" | "market" | "tavern" | "guild" | "blacksmith" | "stack" | "army";

/** What a dialog was opened for. */
export interface DialogArg {
  /** The building of a card. */
  building?: string;
  /** The card was opened from the construction grid: closing it returns there. */
  fromGrid?: boolean;
  /** The tier a recruit dialog opens on (none: the list of dwellings). */
  tier?: number;
  /** The stack card was opened from the army dialog (phone landscape): closing it returns there. */
  fromArmy?: boolean;
  /** The stack a stack-upgrade card is about. */
  ref?: ArmyRef;
  slot?: number;
}

/** A picked stack of the garrison rows. */
export interface PickedSlot {
  ref: ArmyRef;
  slot: number;
}

export interface TownUIState {
  /** The town whose screen is open, or null. */
  townId: number | null;
  dialog: TownDialog | null;
  arg: DialogArg | null;
  selected: PickedSlot | null;
  /** The reason text of the last refused command, shown in the dialog or row it came from. */
  error: string | null;
  /** Bumped by the presenters after town events, so the screen redraws. */
  rev: number;
  /** The building the last `buildingBuilt` event added (the panorama lets it appear). */
  justBuilt: { townId: number; building: string; seq: number } | null;
  /** An information card over the town screen (a long press), or null. */
  card: CardText | null;
  /** The map dwelling whose hire dialog is open (outside the town screen), or null. */
  dwellingId: number | null;
}

export const useTown = create<TownUIState>(() => ({
  townId: null,
  dialog: null,
  arg: null,
  selected: null,
  error: null,
  rev: 0,
  justBuilt: null,
  card: null,
  dwellingId: null,
}));

/** What the town controller needs from the game controller. */
export interface TownControllerHost {
  readonly state: GameState;
  /** Dispatches a command, presents its events and returns the outcome. */
  runResult(cmd: Command): Promise<CommandResult>;
}

const sameRef = (a: ArmyRef, b: ArmyRef): boolean =>
  a.kind === "garrison" ? b.kind === "garrison" && a.townId === b.townId : b.kind === "hero" && a.heroId === b.heroId;

/** The presenters call this after town events: the open town screen redraws (the panorama lets a new building appear). */
export function refreshTownScreen(built?: { townId: number; building: string }): void {
  useTown.setState((s) => ({ rev: s.rev + 1, ...(built ? { justBuilt: { ...built, seq: (s.justBuilt?.seq ?? 0) + 1 } } : {}) }));
}

export class TownController {
  constructor(private readonly host: TownControllerHost) {}

  private get townObject(): TownObject | undefined {
    const id = useTown.getState().townId;
    const obj = id === null ? undefined : this.host.state.objects.find((o) => o.id === id);
    return obj?.kind === "town" ? obj : undefined;
  }

  // ---------------------------------------------------------------------------
  // Opening and closing

  /** Opens the screen of one of the current player's towns; false when it is not one. */
  open(townId: number): boolean {
    const { state } = this.host;
    const obj = state.objects.find((o) => o.id === townId);
    if (obj?.kind !== "town" || obj.owner !== state.currentPlayer) return false;
    useTown.setState({ townId, dialog: null, arg: null, selected: null, error: null, card: null });
    playTownMusic(obj.faction);
    return true;
  }

  close(): void {
    useTown.setState({ townId: null, dialog: null, arg: null, selected: null, error: null, card: null });
  }

  /**
   * Opens the hire dialog of a map dwelling of the current player that one of its heroes stands at; false
   * otherwise. View state only: the hero that hires is the one standing there.
   */
  openDwelling(objectId: number): boolean {
    const { state } = this.host;
    const obj = state.objects.find((o) => o.id === objectId);
    if (obj?.kind !== "dwelling" || obj.owner !== state.currentPlayer) return false;
    if (!state.heroes.some((h) => h.owner === obj.owner && h.x === obj.x && h.y === obj.y)) return false;
    useTown.setState({ dwellingId: objectId, error: null });
    return true;
  }

  closeDwelling(): void {
    useTown.setState({ dwellingId: null, error: null, card: null });
  }

  openCard(card: CardText): void {
    useTown.setState({ card });
  }

  closeCard(): void {
    useTown.setState({ card: null });
  }

  openDialog(kind: TownDialog, arg: DialogArg | null = null): void {
    useTown.setState({ dialog: kind, arg, error: null });
  }

  /** Closes the dialog; a card opened from the grid returns to the grid, a stack card to the army dialog it came from. */
  closeDialog(): void {
    const { dialog, arg } = useTown.getState();
    if (dialog === "building" && arg?.fromGrid) {
      useTown.setState({ dialog: "grid", arg: null, error: null });
      return;
    }
    if (dialog === "stack" && arg?.fromArmy) {
      useTown.setState({ dialog: "army", arg: null, error: null });
      return;
    }
    useTown.setState({ dialog: null, arg: null, error: null });
  }

  /** Clears the reason line. */
  clearError(): void {
    if (useTown.getState().error !== null) useTown.setState({ error: null });
  }

  /**
   * The town list: a first tap selects, a second tap on the selected town opens it (true when it opened). A
   * hero chosen in between makes the next tap a first one again (UIState.listTap is shared with the hero list).
   */
  tapListTown(townId: number): boolean {
    const last = useUI.getState().listTap;
    if (last?.kind === "town" && last.id === townId) {
      useUI.setState({ listTap: null });
      return this.open(townId);
    }
    useUI.setState({ listTap: { kind: "town", id: townId } });
    return false;
  }

  // ---------------------------------------------------------------------------
  // Commands (each: send, then show the reason when refused)

  /** False also when the player declines the merge that would cost a stack an increase or its readiness: that is no refusal, no reason is shown. */
  private async send(cmd: Command): Promise<boolean> {
    const asked = askMerge(this.host.state, cmd);
    if (asked && !(await asked)) return false;
    const result = await this.host.runResult(cmd);
    useTown.setState({ error: result.ok ? null : refusalText(cmd, result.reason) });
    return result.ok;
  }

  // Captives: the same actions from the tavern and from the kingdom overview.

  ransom(heroId: number, townId: number): Promise<boolean> {
    return this.send({ type: "ransomHero", heroId, townId });
  }

  setRansomAllowed(heroId: number, allowed: boolean): Promise<boolean> {
    return this.send({ type: "setRansomAllowed", heroId, allowed });
  }

  /** Asks before the captive is taken into service. */
  askRecruit(heroId: number): void {
    const captive = this.host.state.captives.find((c) => c.hero.id === heroId);
    const town = this.host.state.objects.find((o) => o.id === captive?.townId);
    if (!captive || town?.kind !== "town") return;
    const x = t.captivity;
    this.confirm(x.confirmRecruitTitle, x.confirmRecruit(captive.hero.name, town.name, HERO_HIRE_COST), x.recruit(HERO_HIRE_COST), { type: "recruitCaptive", heroId });
  }

  /** Asks before the captive is let go. */
  askRelease(heroId: number): void {
    const captive = this.host.state.captives.find((c) => c.hero.id === heroId);
    if (!captive) return;
    const x = t.captivity;
    // A former owner out of the game gets no hero back: the core sends it to nobody.
    const gone = this.host.state.players.find((p) => p.id === captive.hero.owner)?.eliminated ?? true;
    const text = (gone ? x.confirmReleaseGone : x.confirmRelease)(captive.hero.name);
    this.confirm(x.confirmReleaseTitle, text, x.release, { type: "releaseCaptive", heroId });
  }

  // Errands.

  /** Asks before the hero of the open town leaves on the errand of the board's place. */
  askSend(heroId: number, slot: number): void {
    const town = this.townObject;
    const ask = town && sendConfirm(this.host.state, viewerId(this.host.state), town.id, heroId, slot);
    if (!town || !ask) return;
    this.confirm(ask.title, ask.text, t.errands.board.send, { type: "sendOnErrand", heroId, townId: town.id, slot });
  }

  private confirm(title: string, text: string, yes: string, cmd: Command): void {
    showDialog({ title, text, icon: "hero", buttons: [{ label: yes, primary: true, action: () => void this.send(cmd) }, { label: t.common.cancel }] });
  }

  /**
   * Builds in the open town. Once built every dialog closes (not back to the grid: a town builds once a
   * day), so the player watches the new building appear on the panorama.
   */
  async build(building: string): Promise<boolean> {
    const town = this.townObject;
    if (!town) return false;
    const ok = await this.send({ type: "build", townId: town.id, building });
    if (ok) useTown.setState({ dialog: null, arg: null, error: null });
    return ok;
  }

  recruit(creature: string, count: number, to: "garrison" | "visiting"): Promise<boolean> {
    const town = this.townObject;
    return town ? this.send({ type: "recruit", townId: town.id, creature, count, to }) : Promise.resolve(false);
  }

  /** Hires `count` creatures at the open dwelling for the hero standing at it. */
  recruitAtDwelling(count: number): Promise<boolean> {
    const { state } = this.host;
    const id = useTown.getState().dwellingId;
    const dwelling = id === null ? undefined : state.objects.find((o) => o.id === id);
    if (dwelling?.kind !== "dwelling") return Promise.resolve(false);
    const hero = state.heroes.find((h) => h.owner === dwelling.owner && h.x === dwelling.x && h.y === dwelling.y);
    return hero ? this.send({ type: "recruitAtDwelling", heroId: hero.id, objectId: dwelling.id, count }) : Promise.resolve(false);
  }

  trade(give: ResourceId, take: ResourceId, amount: number): Promise<boolean> {
    const town = this.townObject;
    return town ? this.send({ type: "trade", townId: town.id, give, take, amount }) : Promise.resolve(false);
  }

  hireHero(slot: 0 | 1): Promise<boolean> {
    const town = this.townObject;
    return town ? this.send({ type: "hireHero", townId: town.id, slot }) : Promise.resolve(false);
  }

  buyWarMachine(heroId: number, machine: string): Promise<boolean> {
    const town = this.townObject;
    return town ? this.send({ type: "buyWarMachine", townId: town.id, heroId, machine }) : Promise.resolve(false);
  }

  swapTownHeroes(): Promise<boolean> {
    const town = this.townObject;
    useTown.setState({ selected: null });
    return town ? this.send({ type: "swapTownHeroes", townId: town.id }) : Promise.resolve(false);
  }

  moveStack(from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number): Promise<boolean> {
    return this.send({ type: "moveStack", from, fromSlot, to, toSlot });
  }

  splitArmyStack(ref: ArmyRef, fromSlot: number, toSlot: number, count: number): Promise<boolean> {
    return this.send({ type: "splitArmyStack", ref, fromSlot, toSlot, count });
  }

  /** `count` creatures of the stack become `to`: the whole stack, or a part of it that is split off first. */
  async advanceStack(ref: ArmyRef, slot: number, count: number, to: string): Promise<boolean> {
    const town = this.townObject ?? this.townOfHero(ref);
    const army = stacksOf(this.host.state, ref);
    if (!town || !army[slot]) return false;
    let at = slot;
    if (count < army[slot].count) {
      // Two commands: the second is asked before the first, so that a refused advancement leaves the stack whole.
      const refusal = advanceCheck(this.host.state, town.id, ref, slot, count).find((o) => o.to === to)?.refusal;
      if (refusal !== null || army.length >= MAX_ARMY_SLOTS) {
        useTown.setState({ error: t.town.rejection[refusal ?? "invalid"] });
        return false;
      }
      at = army.length;
      if (!(await this.splitArmyStack(ref, slot, at, count))) return false;
    }
    return this.send({ type: "advanceStack", townId: town.id, ref, slot: at, to });
  }

  /** `count` base creatures of its line join the advanced stack. */
  replenishStack(ref: ArmyRef, slot: number, count: number, source: RecruitSource): Promise<boolean> {
    const town = this.townObject ?? this.townOfHero(ref);
    return town ? this.send({ type: "replenishStack", townId: town.id, ref, slot, count, source }) : Promise.resolve(false);
  }

  /** The town a hero stands in as its visiting or garrison hero (the hero screen's card of a stack). */
  townOfHero(ref: ArmyRef): TownObject | undefined {
    return townOfRef(this.host.state, ref);
  }

  // ---------------------------------------------------------------------------
  // The garrison rows

  /**
   * A tap on a slot of a row. Nothing picked: a stack is picked (an empty slot
   * does nothing). The picked stack tapped again opens its card. Otherwise the
   * picked stack moves to the slot (an empty slot passes the row's length: the
   * stack is appended; the core merges or swaps on a stack). In a phase of the
   * regions mode that moves no stacks a tap opens the stack's card at once.
   */
  async selectSlot(ref: ArmyRef, slot: number): Promise<void> {
    const { selected, dialog } = useTown.getState();
    const army = stacksOf(this.host.state, ref);
    if (!selected && phaseReason(this.host.state, "moveStack") !== null) {
      if (slot < army.length) this.openDialog("stack", { ref, slot, fromArmy: dialog === "army" });
      return;
    }
    if (!selected) {
      useTown.setState({ error: null, selected: slot < army.length ? { ref, slot } : null });
      return;
    }
    if (sameRef(selected.ref, ref) && selected.slot === slot) {
      useTown.setState({ selected: null });
      this.openDialog("stack", { ref, slot, fromArmy: dialog === "army" });
      return;
    }
    useTown.setState({ selected: null });
    await this.moveStack(selected.ref, selected.slot, ref, Math.min(slot, army.length));
  }

  /** Puts down the picked stack without a move. */
  clearSelection(): void {
    useTown.setState({ selected: null });
  }
}
