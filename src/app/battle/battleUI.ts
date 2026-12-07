// View state of the battle screen that is not the battle: which card is open
// (a stack's or a hero's), which exit waits for its confirmation, whether the
// «…» sheet is open, and the stack picked in the tactics phase. Never saved;
// cleared when a battle starts and ends.
import { create } from "zustand";
import type { Side } from "../../game";

export type BattleCard = { kind: "unit"; unitId: number } | { kind: "hero"; side: Side } | null;

export interface BattleUIState {
  card: BattleCard;
  /** The exit waiting for «Бежать» / «Сдаться» to be confirmed. */
  confirm: "retreat" | "surrender" | null;
  /** The «…» sheet of the compact layouts. */
  sheet: boolean;
  /** Tactics phase: the own stack picked to be placed. */
  tacticsUnit: number | null;
}

export const useBattleUI = create<BattleUIState>(() => ({ card: null, confirm: null, sheet: false, tacticsUnit: null }));

export const battleUI = {
  openUnit(unitId: number): void {
    useBattleUI.setState({ card: { kind: "unit", unitId }, sheet: false });
  },
  openHero(side: Side): void {
    useBattleUI.setState({ card: { kind: "hero", side }, sheet: false });
  },
  closeCard(): void {
    useBattleUI.setState({ card: null });
  },
  ask(kind: "retreat" | "surrender"): void {
    useBattleUI.setState({ confirm: kind, sheet: false, card: null });
  },
  closeConfirm(): void {
    useBattleUI.setState({ confirm: null });
  },
  setSheet(open: boolean): void {
    useBattleUI.setState({ sheet: open });
  },
  pickTactics(unitId: number | null): void {
    useBattleUI.setState({ tacticsUnit: unitId });
  },
  reset(): void {
    useBattleUI.setState({ card: null, confirm: null, sheet: false, tacticsUnit: null });
  },
  /** A card, a confirmation or the sheet is open: battle hotkeys and field taps wait. */
  modalOpen(): boolean {
    const s = useBattleUI.getState();
    return s.card !== null || s.confirm !== null || s.sheet;
  },
};
