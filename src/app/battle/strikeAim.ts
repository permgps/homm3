// The aim on the battle screen: gives the inputs of the mouse and of a finger to the pure state (aim.ts) and turns the
// state into what the field, the status line and the forecast window show. The session asks it first and sends the action.
import {
  movePath,
  occupiedHexes,
  strikeAction,
  strikeStance,
  unitAt,
  type AimedStrike,
  type BattleAction,
  type BattleState,
  type BattleUnit,
  type GameState,
  type Hex,
  type MovePath,
  type StrikeOption,
} from "../../game";
import { t } from "../../i18n";
import type { AimView } from "../../render/battle/battleAim";
import type { BattleHit } from "../../render/MapRenderer";
import { CURSORS } from "../cursors";
import { useMagicUI } from "../magic/magicController";
import { useUI } from "../store";
import { NO_AIM, aimReduce, aimedStrike, choosesPlace, strikeType, touchInput, type AimInput, type AimState, type Point } from "./aim";
import { aimContext, bodyAt, hexPoint, type BattleAim } from "./aimContext";
import { battleUI, useBattleUI } from "./battleUI";
import { strikeForecast, type StrikeForecast } from "./forecast";
import { unitLabel } from "./unitInfo";

/** What the pointer or the finger is on; `at`: the exact point, `reach`: how near to a centre a finger means it (both in widths of a hex). */
export type AimHit = BattleHit & { at?: Point; reach?: number };

/** What an aimed strike shows; without `view` the enemy cannot be struck and the status line says why. */
export interface AimShown {
  status: string;
  cursor: string;
  strike?: StrikeForecast;
  /** The way to the place. */
  way?: MovePath;
  view?: AimView;
}

/** What a touch has done. */
export type AimTouch = { kind: "act"; action: BattleAction } | { kind: "aimed" | "refused"; shown: AimShown } | { kind: "cancelled" } | { kind: "none" };

/** The actions between which the turn of the stack goes on. */
const KEEPS_TURN: readonly BattleAction["type"][] = ["cast", "passBanner"];

/** A window lies over the battle; the cards of stacks, heroes and relief are no such windows. */
function covered(): boolean {
  const [ui, battle] = [useUI.getState(), useBattleUI.getState()];
  return ui.settingsOpen || ui.battleLogOpen || ui.dialog !== null || useMagicUI.getState().book !== null || battle.confirm !== null || battle.sheet;
}

export class StrikeAim {
  /** The one that listens for windows: a battle left by a load does not end, and its aim must not speak for the next one. */
  private static listening: StrikeAim | null = null;
  private aim: AimState = NO_AIM;
  private battle: BattleAim | null = null;
  private unitId = -1;
  /** The target was aimed at by a finger. */
  private byTouch = false;
  /** The mouse has left the field for a card over it: the aim goes when the card is closed. */
  private leaving = false;
  /** The strike shown last, and what it showed: the pointer moves many times over one choice. */
  private last: { key: string; shown: AimShown } | null = null;
  private readonly unsubscribe: (() => void)[];

  constructor(
    private readonly b: BattleState,
    private readonly game: () => GameState,
    /** A window has covered the battle, or the card is closed over which the mouse had left the field. */
    onDrop: () => void,
  ) {
    StrikeAim.listening?.close();
    StrikeAim.listening = this;
    let was = covered();
    const look = () => {
      const now = covered();
      const opened = now && !was;
      was = now;
      const left = this.leaving && useBattleUI.getState().card === null;
      if (left) this.leaving = false;
      if (opened || left) onDrop();
    };
    this.unsubscribe = [useUI.subscribe(look), useBattleUI.subscribe(look), useMagicUI.subscribe(look)];
  }

  /** The battle has left the screen. */
  close(): void {
    for (const off of this.unsubscribe) off();
  }

  /** The player's stack is to act (null: somebody else is, or it is no time for strikes). */
  begin(unit: BattleUnit | null): void {
    if (unit && unit.id !== this.unitId) this.aim = NO_AIM;
    this.unitId = unit?.id ?? this.unitId;
    const battle = unit && aimContext(this.game(), this.b, unit);
    this.battle = battle && battle.options.length > 0 ? battle : null;
    this.last = null;
    this.publish();
  }

  /** The action is sent: a spell of the hero and the banner leave the stack its turn and the chosen type. */
  end(action: BattleAction): void {
    this.put({ kind: KEEPS_TURN.includes(action.type) ? "drop" : "endTurn" });
    this.battle = null;
    this.publish();
  }

  /** The types of the acting stack; none while it cannot strike. */
  get options(): readonly StrikeOption[] {
    return this.battle?.options ?? [];
  }

  /** The enemy on the hex the acting stack could aim at. */
  foeOn(hex: Hex): BattleUnit | null {
    const unit = this.battle && unitAt(this.b, hex.x, hex.y);
    return unit && unit.side !== this.battle!.unit.side ? unit : null;
  }

  /** The mouse is over a hex: what it aims at, or null when no enemy is there. */
  point(hit: AimHit): AimShown | null {
    this.leaving = false;
    const foe = this.foeOn(hit.hex);
    this.put({ kind: "pointer", targetId: foe?.id ?? null, at: hit.at ?? hexPoint(hit.hex) }, false);
    return foe && this.shown(foe);
  }

  /** The mouse has left the field; false: for a card, under which the aim stays. */
  leave(): boolean {
    this.leaving = useBattleUI.getState().card !== null;
    if (this.leaving) return false;
    this.put({ kind: "pointer", targetId: null, at: { x: 0, y: 0 } }, false);
    return true;
  }

  /** A finger on the field; `walkable`: the stack can go to the hex. */
  touch(hit: AimHit, walkable: boolean): AimTouch {
    if (!this.battle) return { kind: "none" };
    const foe = this.foeOn(hit.hex);
    const wasAimed = this.aim.targetId !== null;
    const act = this.put(touchInput(this.aim, { hex: hit.hex, at: hit.at ?? hexPoint(hit.hex), reach: hit.reach ?? 0, enemyId: foe?.id ?? null, walkable }, this.battle), true);
    if (act) return { kind: "act", action: act };
    if (this.aim.targetId !== null) return { kind: "aimed", shown: this.shown(this.target()!) };
    if (foe) return { kind: "refused", shown: this.shown(foe) };
    return { kind: wasAimed ? "cancelled" : "none" };
  }

  /** The action of the strike as it is shown, or null when nothing is aimed at. */
  confirm(): BattleAction | null {
    return this.battle && this.put({ kind: "confirm" });
  }

  /** A button of «Чем бить»; what the target aimed at shows now, or null when there is none. */
  chooseType(type: AimedStrike | null): AimShown | null {
    this.put({ kind: "chooseType", type });
    const target = this.target();
    return target && this.shown(target);
  }

  drop(): void {
    this.put({ kind: "drop" });
  }

  /** `Esc`: what one press takes back; null when there is nothing. */
  stepBack(): "aim" | "type" | null {
    if (!this.battle) return null;
    if (this.byTouch && this.aim.targetId !== null) return "aim";
    return strikeType(this.aim, this.battle) !== this.battle.defaultType ? "type" : null;
  }

  private target(): BattleUnit | null {
    return this.b.units.find((u) => u.id === this.aim.targetId) ?? null;
  }

  private put(input: AimInput, touch = this.byTouch): BattleAction | null {
    if (!this.battle) return null;
    const { aim, act } = aimReduce(this.aim, input, this.battle);
    this.byTouch = touch && aim.targetId !== null;
    this.aim = aim;
    this.publish();
    return act && strikeAction(act);
  }

  private publish(): void {
    const ctx = this.battle;
    if (!ctx) return battleUI.setAim(null);
    const type = strikeType(this.aim, ctx);
    const target = this.target();
    const places = target && choosesPlace(type) ? ctx.places(type, target.id).flatMap((p) => [...p.covers]) : [];
    battleUI.setAim({
      options: ctx.options,
      type,
      targetId: this.aim.targetId,
      touch: this.byTouch,
      clash: target ? [...occupiedHexes(target), ...places] : [],
      shooter: target && !choosesPlace(type) ? occupiedHexes(ctx.unit) : [],
    });
  }

  /** What the strike aimed at the enemy shows, or why it cannot be struck. */
  private shown(foe: BattleUnit): AimShown {
    const ctx = this.battle!;
    const choice = this.aim.targetId === foe.id ? aimedStrike(this.aim, ctx) : null;
    const strike = choice && (this.last?.key === JSON.stringify(choice) ? this.last.shown : null);
    if (strike) return strike;
    const forecast = choice && strikeForecast(this.game(), this.b, ctx.unit, choice);
    if (!choice || !forecast) return { status: t.battle.aim.refused(unitLabel(foe), this.why(foe)), cursor: CURSORS.default };
    const shown = this.strikeShown(foe, choice.type, bodyAt(ctx.unit, choice.place), "from" in choice.place ? choice.place.from : ctx.unit, forecast);
    this.last = { key: JSON.stringify(choice), shown };
    return shown;
  }

  private strikeShown(foe: BattleUnit, type: AimedStrike, body: Hex[], from: Hex, strike: StrikeForecast): AimShown {
    const { unit, places } = this.battle!;
    const hits = strike.hits.map(({ unitId, own }) => ({ unitId, own }));
    const [k1, k2] = strike.kills;
    const text = t.battle.preview(unitLabel(foe), ...strike.damage, k1 === k2 ? `${k1}` : `${k1}–${k2}`);
    if (!choosesPlace(type)) {
      // A war machine's endless bolts read as «∞».
      const left = this.options.find((o) => o.type === type)?.left ?? "∞";
      return { status: t.battle.shoot(text, left), cursor: CURSORS.shoot, strike, view: { unitId: unit.id, targetId: foe.id, type, ghost: null, markers: [], hits } };
    }
    const stands = strikeStance(unit, foe, from).attacker;
    const same = (hexes: readonly Hex[]) => hexes.every((h, i) => h.x === body[i].x && h.y === body[i].y);
    const markers = places(type, foe.id).filter((p) => !same(p.covers)).map((p) => [...p.covers]);
    const way = from.x === unit.x && from.y === unit.y ? null : movePath(this.game(), this.b, unit, from);
    return {
      status: t.battle.attack(text),
      cursor: CURSORS.attack,
      strike,
      // The target is outlined as the target, the other holders of the place's zone as holders.
      way: way ? { ...way, stoppedBy: strike.holders } : undefined,
      view: { unitId: unit.id, targetId: foe.id, type, ghost: { hexes: occupiedHexes(stands), facing: stands.facing }, markers, hits },
    };
  }

  /** Why the enemy cannot be struck, in words. */
  private why(foe: BattleUnit): string {
    const ctx = this.battle!;
    const type = strikeType(this.aim, ctx);
    const refusal = ctx.refusal(type, foe.id) ?? "tooFar";
    const closed = ctx.options.find((o) => o.type === type)?.refusal;
    return refusal === "typeRefused" && closed ? t.battle.strikeTypes.refusal[closed] : t.battle.aim.refusal[refusal];
  }
}
