// View state of the battle screen that is not the battle: which card is open
// (a stack's, a hero's or a relief hex's), which exit waits for its confirmation, whether the
// «…» sheet is open, the stack picked in the tactics phase, and the forecast of
// the strike aimed now, whether the banner is being handed over, its outline and the status line. Never saved; cleared when a battle starts and ends.
import { create } from "zustand";
import type { AimedStrike, BattleState, Hex, Side, StrikeOption } from "../../game";
import type { FieldPlace, FreePart } from "../../render/battle/fieldView";
import type { StrikeForecast } from "./forecast";
import type { HexSpot } from "./forecastPlace";

export type BattleCard = { kind: "unit"; unitId: number } | { kind: "hero"; side: Side } | { kind: "relief"; hex: Hex } | null;

/** The aim of the acting stack as the panel and the forecast window show it. */
export interface AimUI {
  /** The types the stack has, in the order of their buttons. */
  options: readonly StrikeOption[];
  /** What the stack strikes with now. */
  type: AimedStrike;
  targetId: number | null;
  /** A strike is aimed: at a target, or a breath in a direction chosen by itself. */
  aimed: boolean;
  /** The strike was aimed by a finger: the buttons «Ударить» and «Отмена» are shown, and a small field comes closer. */
  touch: boolean;
  /** The hexes of the target and of every place to strike it from, or the breather with its markers and the line: kept in sight. */
  clash: readonly Hex[];
  /** The markers a finger touches, each in the middle of these hexes. */
  marks: readonly (readonly Hex[])[];
  /** Where a shot is made from: kept in sight when there is room for it too. */
  shooter: readonly Hex[];
}

/** The field on the screen: where it stands, and how it is brought closer. */
export interface FieldUI {
  now: () => FieldPlace;
  /** The nearest place the field may take with its edges at those of the free part of the screen; `loose`: a short field anywhere in it. */
  clamp: (place: FieldPlace, free: FreePart, loose: boolean) => FieldPlace;
  /** Moves the field there smoothly, until the aim is over. */
  focus: (place: FieldPlace, free: FreePart) => void;
  /** How many times the player has moved the field. */
  moves: () => number;
}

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
  /** The aim of the acting stack (null: it is not the player's turn, or the stack does not strike). */
  aim: AimUI | null;
  /** What a spell is aimed at: the hex and the stacks it would reach (none: no spell is aimed at a place). */
  spell: readonly Hex[];
  /** The field on the screen (null: no battle is shown). */
  field: FieldUI | null;
  /** Where a hex of the field stands on the screen now (null: no battle is shown). */
  hexSpot: ((hex: Hex) => HexSpot) | null;
}

const CLEAR: BattleUIState = { card: null, confirm: null, sheet: false, tacticsUnit: null, forecast: null, passing: false, outline: null, line: null, pointer: null, aim: null, spell: [], field: null, hexSpot: null };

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
  setAim(aim: AimUI | null): void {
    const { aim: was } = useBattleUI.getState();
    if (JSON.stringify(was) !== JSON.stringify(aim)) useBattleUI.setState({ aim });
  },
  setSpell(spell: readonly Hex[]): void {
    if (spell.length > 0 || useBattleUI.getState().spell.length > 0) useBattleUI.setState({ spell });
  },
  setField(hexSpot: BattleUIState["hexSpot"], field: FieldUI | null): void {
    useBattleUI.setState({ hexSpot, field });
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
