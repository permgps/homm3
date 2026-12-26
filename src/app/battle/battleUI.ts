// View state of the battle screen that is not the battle: which card is open
// (a stack's, a hero's or a relief hex's), which exit waits for its confirmation, whether the
// «…» sheet is open, the stack picked in the tactics phase, and the forecast of
// the strike aimed now, whether the banner is being handed over, its outline and the status line. Never saved; cleared when a battle starts and ends.
import { create } from "zustand";
import type { BattleState, Hex, Side } from "../../game";
import type { StrikeForecast } from "./forecast";
import type { HexSpot } from "./forecastPlace";

export type BattleCard = { kind: "unit"; unitId: number } | { kind: "hero"; side: Side } | { kind: "relief"; hex: Hex } | null;

export interface BattleUIState {
  card: BattleCard;
  /** The exit waiting for «Бежать» / «Сдаться» to be confirmed. */
  confirm: "retreat" | "surrender" | null;
  /** The «…» sheet of the compact layouts. */
  sheet: boolean;
  /** Tactics phase: the own stack picked to be placed. */
  tacticsUnit: number | null;
  /** The forecast of the strike aimed now (null: none is aimed). */
  forecast: StrikeForecast | null;
  /** «Передать знамя» is pressed: the next own stack touched gets the banner. */
  passing: boolean;
  /** The outline of the player's banner as the field shows it now. */
  outline: { battle: BattleState; side: Side; hexes: Hex[] } | null;
  /** What the status line says without the zone of the banner, and the hex it is about (statusLine.ts). */
  line: { status: string; hex: Hex | null } | null;
  /** The hex the pointer rests on (null: none, or a finger). */
  pointer: Hex | null;
  /** Where a hex of the field stands on the screen now (null: no battle is shown). */
  hexSpot: ((hex: Hex) => HexSpot) | null;
}

const CLEAR: BattleUIState = { card: null, confirm: null, sheet: false, tacticsUnit: null, forecast: null, passing: false, outline: null, line: null, pointer: null, hexSpot: null };

export const useBattleUI = create<BattleUIState>(() => CLEAR);

export const battleUI = {
  openUnit(unitId: number): void {
    useBattleUI.setState({ card: { kind: "unit", unitId }, sheet: false });
  },
  openHero(side: Side): void {
    useBattleUI.setState({ card: { kind: "hero", side }, sheet: false });
  },
  openRelief(hex: Hex): void {
    useBattleUI.setState({ card: { kind: "relief", hex }, sheet: false });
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
  setForecast(forecast: StrikeForecast | null): void {
    if (useBattleUI.getState().forecast !== forecast) useBattleUI.setState({ forecast });
  },
  setPassing(passing: boolean): void {
    if (useBattleUI.getState().passing !== passing) useBattleUI.setState({ passing });
  },
  setOutline(outline: BattleUIState["outline"]): void {
    useBattleUI.setState({ outline });
  },
  setLine(line: BattleUIState["line"]): void {
    useBattleUI.setState({ line });
  },
  setPointer(pointer: Hex | null): void {
    useBattleUI.setState({ pointer });
  },
  setHexSpot(hexSpot: BattleUIState["hexSpot"]): void {
    useBattleUI.setState({ hexSpot });
  },
  reset(): void {
    useBattleUI.setState(CLEAR);
  },
  /** A card, a confirmation or the sheet is open: battle hotkeys and field taps wait. */
  modalOpen(): boolean {
    const s = useBattleUI.getState();
    return s.card !== null || s.confirm !== null || s.sheet;
  },
};
