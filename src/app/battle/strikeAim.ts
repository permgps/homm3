// The aim on the battle screen: gives the inputs of the mouse and of a finger to the pure state (aim.ts) and turns the
// state into what the field, the status line and the forecast window show. The session asks it first and sends the action.
import {
  hexIndex,
  hexStep,
  movePath,
  occupiedHexes,
  stacksOnLine,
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
import { NO_AIM, aimReduce, aimedStrike, choosesPlace, chosenLine, goesByLine, strikeType, touchInput, type AimInput, type AimState } from "./aim";
import { aimContext, bodyAt, hexPoint, type BattleAim } from "./aimContext";
import { battleUI, useBattleUI } from "./battleUI";
import { damageLabels, ownNames, strikeForecast, type StrikeForecast } from "./forecast";
import { strikeRefusal, unitLabel } from "./unitInfo";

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

  /** A turn has begun: the type chosen in the one before is over, whoever played it and however it ended (auto-battle, a turn lost). */
  newTurn(): void {
    this.aim = NO_AIM;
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

  /** The acting stack strikes along a line now: the pointer turns it, whatever it is over. */
  get byLine(): boolean {
    return this.battle !== null && goesByLine(strikeType(this.aim, this.battle));
  }

  /** The mouse is over a hex: what it aims at, or null when no enemy is there. */
  point(hit: BattleHit): AimShown | null {
    this.leaving = false;
    const foe = this.foeOn(hit.hex);
    this.put({ kind: "pointer", targetId: foe?.id ?? null, at: hit.at ?? hexPoint(hit.hex) }, false);
    if (this.byLine) return this.lineShown();
    return foe && this.shown(foe);
  }

  /** The mouse has left the field; false: for a card, under which the aim stays. */
  leave(): boolean {
    this.leaving = useBattleUI.getState().card !== null;
    if (this.leaving) return false;
    this.put({ kind: "drop" }, false);
    return true;
  }

  /** A finger on the field; `walkable`: the stack can go to the hex. */
  touch(hit: BattleHit, walkable: boolean): AimTouch {
    if (!this.battle) return { kind: "none" };
    const foe = this.foeOn(hit.hex);
    const wasAimed = this.aim.place !== null;
    const input = touchInput(this.aim, { hex: hit.hex, at: hit.at ?? hexPoint(hit.hex), reach: hit.reach ?? 0, enemyId: foe?.id ?? null, walkable }, this.battle);
    const act = this.put(input, true);
    if (act) return { kind: "act", action: act };
    if (this.byLine) {
      if (foe && this.aim.targetId === null) return { kind: "refused", shown: { ...this.lineShown(), status: t.battle.aim.refused(unitLabel(foe), t.battle.breath.notOnLine) } };
      const closed = input.kind === "tapMarker" && !this.battle.lines().some((l) => l.enemies.length > 0 && l.place.direction === ("direction" in input.place ? input.place.direction : -1));
      if (closed) return { kind: "refused", shown: { ...this.lineShown(), status: t.battle.breath.closed } };
      return this.aim.place ? { kind: "aimed", shown: this.lineShown() } : { kind: wasAimed ? "cancelled" : "none" };
    }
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
    if (this.byLine) return this.lineShown();
    const target = this.target();
    return target && this.shown(target);
  }

  /** What stays on the field while nothing is aimed: under a finger the markers of the lines to choose from. */
  idle(): AimView | null {
    return this.byLine && useUI.getState().inputMode === "touch" ? (this.lineShown().view ?? null) : null;
  }

  drop(): void {
    this.put({ kind: "drop" });
  }

  /** `Esc`: what one press takes back; null when there is nothing. */
  stepBack(): "aim" | "type" | null {
    if (!this.battle) return null;
    if (this.byTouch && this.aim.place !== null) return "aim";
    return strikeType(this.aim, this.battle) !== this.battle.defaultType ? "type" : null;
  }

  private target(): BattleUnit | null {
    return this.b.units.find((u) => u.id === this.aim.targetId) ?? null;
  }

  private put(input: AimInput, touch = this.byTouch): BattleAction | null {
    if (!this.battle) return null;
    const { aim, act } = aimReduce(this.aim, input, this.battle);
    this.byTouch = touch && aim.place !== null;
    this.aim = aim;
    this.publish();
    return act && strikeAction(act);
  }

  private publish(): void {
    const ctx = this.battle;
    if (!ctx) return battleUI.setAim(null);
    const type = strikeType(this.aim, ctx);
    const target = this.target();
    if (goesByLine(type)) return this.publishLine(ctx, type);
    const places = target && choosesPlace(type) ? ctx.places(type, target.id).map((p) => p.covers) : [];
    battleUI.setAim({
      options: ctx.options,
      type,
      targetId: this.aim.targetId,
      aimed: this.aim.place !== null,
      touch: this.byTouch,
      clash: target ? [...occupiedHexes(target), ...places.flat()] : [],
      marks: places,
      shooter: target && !choosesPlace(type) ? occupiedHexes(ctx.unit) : [],
    });
  }

  /** A small field comes closer to the breather with its markers and the line chosen, and to the stacks on it. */
  private publishLine(ctx: BattleAim, type: AimedStrike): void {
    const line = chosenLine(this.aim, ctx);
    const hit = line ? stacksOnLine(this.b, ctx.unit, line.hexes.map((h) => hexIndex(this.b, h.x, h.y))) : [];
    battleUI.setAim({
      options: ctx.options,
      type,
      targetId: this.aim.targetId,
      aimed: line !== null,
      touch: this.byTouch,
      clash: line ? [...occupiedHexes(ctx.unit), ...ctx.lines().flatMap((l) => [...l.covers]), ...line.hexes] : [],
      // On a hex an enemy stands on the marker is at the far edge.
      marks: line ? ctx.lines().map((l) => (this.foeOn(l.hexes[0]) ? [l.hexes[0], hexStep(l.hexes[0], l.place.direction)] : [l.hexes[0]])) : [],
      shooter: hit.flatMap((u) => occupiedHexes(u)),
    });
  }

  /** What a strike along a line shows: the line with the damage over every stack on it, and under a finger the markers of all lines. */
  private lineShown(): AimShown {
    const ctx = this.battle!;
    const line = chosenLine(this.aim, ctx);
    const choice = line && aimedStrike(this.aim, ctx);
    const touch = useUI.getState().inputMode === "touch";
    const key = JSON.stringify([line?.place.direction ?? null, choice, touch]);
    if (this.last?.key === key) return this.last.shown;
    const strike = choice && strikeForecast(this.game(), this.b, ctx.unit, choice);
    const marks = touch ? ctx.lines().map((l) => ({ hex: l.hexes[0], open: l.enemies.length > 0, chosen: l === line, direction: l.place.direction, edge: this.foeOn(l.hexes[0]) !== null })) : [];
    const view: AimView = {
      unitId: ctx.unit.id,
      targetId: strike?.targetId ?? null,
      type: "lineBreath",
      ghost: null,
      markers: [],
      hits: strike ? strike.hits.map(({ unitId, own }) => ({ unitId, own })) : [],
      line: { hexes: line?.hexes ?? [], open: strike !== null, marks, labels: strike ? damageLabels(strike) : [] },
    };
    const words = t.battle.breath;
    const own = strike ? ownNames(strike) : "";
    const shown: AimShown = strike
      ? { status: words.aimed(this.options.find((o) => o.type === "lineBreath")?.left ?? 0, own), cursor: CURSORS.shoot, strike, view }
      : { status: line ? words.closed : touch ? words.chooseTouch : words.choose, cursor: CURSORS.default, view };
    this.last = { key, shown };
    return shown;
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
    return refusal === "typeRefused" && closed ? strikeRefusal(type, closed) : t.battle.aim.refusal[refusal];
  }
}
