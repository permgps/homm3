// Runs one tactical battle: alternates AI and player turns, turns pointer
// input into battle actions, sends them as commands and plays the resulting
// events on the scene. It never changes the battle state itself.
import {
  activeUnit,
  attackHexes,
  canShoot,
  castRefusal,
  chooseAction,
  damageRange,
  isBattleEvent,
  isLegal,
  killsFor,
  openingEvents,
  reachable,
  sideController,
  tacticsSide,
  unitAt,
  type BattleAction,
  type BattleState,
  type BattleUnit,
  type GameEvent,
  type GameState,
  type Hex,
  type Side,
} from "../../game";
import { creatureName, t } from "../../i18n";
import type { BattleScene, HoverKind } from "../../render/BattleScene";
import type { BattleHit } from "../../render/MapRenderer";
import { audio } from "../audio";
import { CURSORS } from "../cursors";
import { BATTLE_HANDLERS, type BattlePlaybackHost } from "../presenters/battle";
import { useUI, type BattleLogLine } from "../store";
import { setStatus, showDialog } from "../feedback";
import { haptic } from "../haptics";
import { TapConfirm } from "./touch";
import { unitInfoDialog } from "./unitInfo";

export interface BattleHooks {
  /** Sends the action as a battle command; null if the core refused it. */
  act(action: BattleAction): GameEvent[] | null;
  setCursor(cursor: string): void;
  /** Battle state or log changed: refresh the React panel. */
  changed(log: BattleLogLine[], auto: boolean): void;
  /** Animation speed multiplier from the settings (read every turn). */
  pace(): number;
}

interface Plan {
  action: BattleAction | null;
  status: string;
  cursor: string;
  kind: HoverKind;
  from?: Hex | null;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const same = (a: Hex, b: Hex) => a.x === b.x && a.y === b.y;
/** The live game state (the controller's world state) that battle rules read. */
const game = (): GameState => useUI.getState().game!;

export class BattleSession implements BattlePlaybackHost {
  auto = false;
  readonly log: BattleLogLine[] = [];
  private pending: ((a: BattleAction) => void) | null = null;
  private lastHit: BattleHit | null = null;
  /** Touch: the previewed tap waiting for its confirming second tap. */
  private taps = new TapConfirm();

  constructor(
    readonly b: BattleState,
    private scene: BattleScene,
    private hooks: BattleHooks,
  ) {}

  /**
   * Resolves when the battle is over, with the events that followed it on the
   * adventure map. Each turn belongs to a side — the active unit's, or in the
   * tactics phase the tactics side's; a human side (sideController) waits for
   * the player, an AI side's action comes from chooseAction and is sent as a
   * battle command like the player's.
   */
  async run(): Promise<GameEvent[]> {
    const after: GameEvent[] = [];
    await this.play(openingEvents(this.b));
    if (this.b.phase === "fight") this.write(t.battle.round(this.b.round), true);
    while (this.b.winner === null) {
      const tactics = this.b.phase === "tactics";
      const side: Side = tactics ? (tacticsSide(this.b) ?? 0) : activeUnit(this.b).side;
      const playerTurn = sideController(game(), this.b, side) === "human" && !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (tactics) this.scene.clearTurn();
      else {
        const unit = activeUnit(this.b);
        const reach = [...reachable(game(), this.b, unit).keys()].map((i) => ({ x: i % this.b.width, y: Math.floor(i / this.b.width) }));
        this.scene.showTurn(unit.id, reach, playerTurn);
      }
      this.taps.clear();
      this.notify();

      let action: BattleAction;
      if (playerTurn) {
        action = await new Promise<BattleAction>((resolve) => (this.pending = resolve));
        this.pending = null;
      } else {
        await delay((this.auto ? 60 : 350) / this.hooks.pace());
        action = chooseAction(game(), this.b);
      }
      this.scene.setHover(null, "none");
      this.taps.clear();
      setStatus("");
      this.hooks.setCursor(CURSORS.default);
      const events = this.hooks.act(action);
      if (!events) {
        audio.play("error", 0.3);
        haptic("error");
        continue;
      }
      await this.play(events);
      // The battle command that ends the fight also applies its result to the map.
      if (this.b.winner !== null) after.push(...events.filter((e) => !isBattleEvent(e)));
    }
    this.scene.clearTurn();
    this.notify();
    return after;
  }

  // ---------------------------------------------------------------------------
  // Input

  onHover(hit: BattleHit | null): void {
    this.lastHit = hit;
    if (!hit) {
      this.scene.setHover(null, "none");
      setStatus("");
      this.hooks.setCursor(CURSORS.default);
      return;
    }
    const plan = this.plan(hit);
    this.scene.setHover(hit.hex, plan.kind, plan.from);
    setStatus(plan.status);
    this.hooks.setCursor(plan.cursor);
  }

  onClick(hit: BattleHit, button: number): void {
    const unit = unitAt(this.b, hit.hex.x, hit.hex.y);
    if (button === 2) {
      if (unit) showDialog(unitInfoDialog(unit));
      return;
    }
    if (button !== 0 || !this.pending) return;
    const plan = this.plan(hit);
    if (plan.action) this.pending(plan.action);
    else this.refuse();
  }

  /**
   * Finger tap: the first tap previews (highlight, attack side, damage forecast),
   * a second tap on the same hex from the same side performs the action.
   */
  onTap(hit: BattleHit): void {
    const plan = this.plan(hit, true);
    const from = plan.action?.type === "attack" ? plan.action.from : null;
    const legal = plan.action !== null && this.pending !== null;
    if (this.taps.tap({ hex: hit.hex, from, legal }) === "act" && plan.action && this.pending) {
      this.pending(plan.action);
      return;
    }
    this.scene.setHover(hit.hex, plan.kind, plan.from);
    setStatus(plan.status);
    if (this.pending && plan.kind === "none") this.refuse();
  }

  /** Finger long-press: the stack card (the right click of the mouse). */
  onLongPress(hit: BattleHit): void {
    this.onClick(hit, 2);
  }

  /**
   * A spell action of the player's turn (the magic controller's cast): sent
   * when the core accepts it now; false when it is not the player's turn or
   * the core refuses it.
   */
  submit(action: Extract<BattleAction, { type: "cast" | "creatureCast" }>): boolean {
    if (!this.pending || castRefusal(game(), this.b, action) !== null) return false;
    this.pending(action);
    return true;
  }

  /** Spell targeting: the valid hexes, the previewed hex and the units a cast would reach (null clears). */
  showSpell(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void {
    this.scene.setSpellPreview(preview);
  }

  /** A panel button: wait, defend, the auto toggle, or the end of the tactics phase («Тактика: начать бой»). */
  command(kind: "wait" | "defend" | "auto" | "endTactics"): void {
    if (kind === "auto") {
      this.auto = !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (this.auto && this.pending) this.pending(chooseAction(game(), this.b));
      this.notify();
      return;
    }
    if (!this.pending) return;
    const action: BattleAction = { type: kind };
    if (isLegal(game(), this.b, action)) this.pending(action);
    else this.refuse();
  }

  private refuse(): void {
    audio.play("error", 0.3);
    haptic("error");
  }

  get playerTurn(): boolean {
    return this.pending !== null;
  }

  /** What a click / tap on `hit` would do; `touch` picks touch wording for hints. */
  private plan(hit: BattleHit, touch = false): Plan {
    const none: Plan = { action: null, status: "", cursor: CURSORS.default, kind: "none" };
    if (this.b.winner !== null) return none;
    // Before round 1 nobody is active: a stack only shows what it is (placement by tap comes with the battle screen).
    if (this.b.phase === "tactics") {
      const unit = unitAt(this.b, hit.hex.x, hit.hex.y);
      const hint = touch ? t.battle.unitHintTouch : t.battle.unitHint;
      return unit ? { ...none, kind: "info", status: hint(creatureName(unit.creature), unit.count) } : none;
    }
    const me = activeUnit(this.b);
    const target = unitAt(this.b, hit.hex.x, hit.hex.y);
    const playerTurn = this.pending !== null;

    if (target && (target.side === me.side || !playerTurn)) {
      const hint = touch ? t.battle.unitHintTouch : t.battle.unitHint;
      return { ...none, kind: "info", status: hint(creatureName(target.creature), target.count) };
    }
    if (!playerTurn) return none;

    if (target) {
      if (canShoot(this.b, me)) {
        return {
          action: { type: "shoot", targetId: target.id },
          status: t.battle.shoot(this.preview(me, target, true), me.shots),
          cursor: CURSORS.shoot,
          kind: "shoot",
        };
      }
      const options = attackHexes(game(), this.b, me, target);
      const from = hit.byPointer.find((h) => options.some((o) => same(o, h))) ?? options[0];
      if (!from) return { ...none, kind: "info", status: t.battle.outOfReach(creatureName(target.creature)) };
      return {
        action: { type: "attack", targetId: target.id, from },
        status: t.battle.attack(this.preview(me, target, false)),
        cursor: CURSORS.attack,
        kind: "attack",
        from: same(from, me) ? null : from,
      };
    }

    const reach = reachable(game(), this.b, me);
    if (reach.has(hit.hex.y * this.b.width + hit.hex.x)) {
      return { action: { type: "move", to: hit.hex }, status: t.battle.moveHere, cursor: CURSORS.move, kind: "move" };
    }
    return none;
  }

  private preview(me: BattleUnit, target: BattleUnit, ranged: boolean): string {
    const [lo, hi] = damageRange(game(), this.b, me, target, ranged);
    const k1 = killsFor(game(), this.b, target, lo);
    const k2 = killsFor(game(), this.b, target, hi);
    const kills = k1 === k2 ? `${k1}` : `${k1}–${k2}`;
    return t.battle.preview(creatureName(target.creature), lo, hi, kills);
  }

  // ---------------------------------------------------------------------------
  // Playback

  private async play(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      if (!isBattleEvent(e)) continue;
      await BATTLE_HANDLERS[e.type](e as never, this);
    }
    this.scene.sync(this.b);
    if (this.lastHit && this.pending) this.onHover(this.lastHit);
  }

  // BattlePlaybackHost: what the battle handlers use.

  get battle(): BattleState {
    return this.b;
  }

  animateMove(unitId: number, path: Hex[]): Promise<void> {
    return this.scene.animateMove(unitId, path);
  }

  animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number): Promise<void> {
    return this.scene.animateStrike(attackerId, target, ranged, damage, killed);
  }

  animateDeath(unitId: number): Promise<void> {
    return this.scene.animateDeath(unitId);
  }

  pulse(unitId: number, color: number, text: string): void {
    this.scene.pulse(unitId, color, text);
  }

  write(text: string, round = false): void {
    this.log.push({ text, round });
    if (this.log.length > 60) this.log.shift();
    this.notify();
  }

  private notify(): void {
    this.hooks.changed([...this.log], this.auto);
  }
}
